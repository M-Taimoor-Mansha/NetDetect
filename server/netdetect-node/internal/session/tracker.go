package session

import (
	"errors"
	"sync"
	"time"

	"netdetect-node/internal/auth"
)

var (
	ErrSessionNotFound      = errors.New("session not found")
	ErrSessionExpired       = errors.New("session has expired")
	ErrDownloadQuotaFull    = errors.New("session download quota exceeded")
	ErrUploadQuotaFull      = errors.New("session upload quota exceeded")
	ErrMaxWorkersExceeded   = errors.New("maximum concurrent workers for session exceeded")
	ErrRegistryCapacityFull = errors.New("session registry at maximum capacity")
)

// SessionState tracks the cumulative server-side state for an authenticated session.
type SessionState struct {
	SessionID       string
	Subnet          string
	CreatedAt       time.Time
	ExpiresAt       time.Time
	MaxDuration     time.Duration
	MaxDownBytes    int64
	MaxUpBytes      int64
	DownloadedBytes int64
	UploadedBytes   int64
	ActiveWorkers   int
	MaxWorkers      int
}

// Tracker enforces thread-safe cumulative quotas and duration limits across all requests
// and workers for a given session. Raw IP addresses are never retained.
type Tracker struct {
	mu           sync.RWMutex
	sessions     map[string]*SessionState
	maxCapacity  int
	cleanTicker  *time.Ticker
	stopCleaning chan struct{}
}

// NewTracker creates a new session quota tracker.
func NewTracker(maxCapacity int) *Tracker {
	if maxCapacity <= 0 {
		maxCapacity = 10000
	}

	t := &Tracker{
		sessions:     make(map[string]*SessionState),
		maxCapacity:  maxCapacity,
		cleanTicker:  time.NewTicker(30 * time.Second),
		stopCleaning: make(chan struct{}),
	}

	go t.cleanupLoop()
	return t
}

// Close stops the background eviction goroutine.
func (t *Tracker) Close() {
	t.cleanTicker.Stop()
	close(t.stopCleaning)
}

func (t *Tracker) cleanupLoop() {
	for {
		select {
		case <-t.cleanTicker.C:
			t.evictExpired()
		case <-t.stopCleaning:
			return
		}
	}
}

func (t *Tracker) evictExpired() {
	t.mu.Lock()
	defer t.mu.Unlock()

	now := time.Now()
	for id, s := range t.sessions {
		if now.After(s.ExpiresAt) || (s.MaxDuration > 0 && now.Sub(s.CreatedAt) > s.MaxDuration+60*time.Second) {
			delete(t.sessions, id)
		}
	}
}

// Register initializes tracking for a newly issued session token.
func (t *Tracker) Register(claims auth.SessionClaims) error {
	t.mu.Lock()
	defer t.mu.Unlock()

	// If already registered, return safely (idempotent)
	if _, exists := t.sessions[claims.SessionID]; exists {
		return nil
	}

	if len(t.sessions) >= t.maxCapacity {
		// Attempt eager cleanup of expired sessions before failing
		now := time.Now()
		for id, s := range t.sessions {
			if now.After(s.ExpiresAt) {
				delete(t.sessions, id)
			}
		}
		if len(t.sessions) >= t.maxCapacity {
			return ErrRegistryCapacityFull
		}
	}

	maxDuration := time.Duration(claims.MaxDurationSec) * time.Second
	if maxDuration <= 0 {
		maxDuration = 10 * time.Second
	}

	t.sessions[claims.SessionID] = &SessionState{
		SessionID:       claims.SessionID,
		Subnet:          claims.Subnet,
		CreatedAt:       time.Now(),
		ExpiresAt:       time.Unix(claims.ExpiresAt, 0),
		MaxDuration:     maxDuration,
		MaxDownBytes:    claims.MaxDownBytes,
		MaxUpBytes:      claims.MaxUpBytes,
		DownloadedBytes: 0,
		UploadedBytes:   0,
		ActiveWorkers:   0,
		MaxWorkers:      8, // Max 8 parallel workers per session
	}

	return nil
}

// EnsureRegistered guarantees the session is tracked even if issued by another node in multi-instance setup.
func (t *Tracker) EnsureRegistered(claims *auth.SessionClaims) *SessionState {
	t.mu.Lock()
	defer t.mu.Unlock()

	s, exists := t.sessions[claims.SessionID]
	if !exists {
		if len(t.sessions) >= t.maxCapacity {
			now := time.Now()
			for id, st := range t.sessions {
				if now.After(st.ExpiresAt) {
					delete(t.sessions, id)
				}
			}
		}
		maxDuration := time.Duration(claims.MaxDurationSec) * time.Second
		if maxDuration <= 0 {
			maxDuration = 10 * time.Second
		}
		createdAt := time.Now()
		if claims.IssuedAt > 0 {
			createdAt = time.Unix(claims.IssuedAt, 0)
		}
		s = &SessionState{
			SessionID:       claims.SessionID,
			Subnet:          claims.Subnet,
			CreatedAt:       createdAt,
			ExpiresAt:       time.Unix(claims.ExpiresAt, 0),
			MaxDuration:     maxDuration,
			MaxDownBytes:    claims.MaxDownBytes,
			MaxUpBytes:      claims.MaxUpBytes,
			DownloadedBytes: 0,
			UploadedBytes:   0,
			ActiveWorkers:   0,
			MaxWorkers:      8,
		}
		if len(t.sessions) < t.maxCapacity {
			t.sessions[claims.SessionID] = s
		}
	}
	return s
}

// AcquireWorker reserves a worker concurrency slot for this session.
// Returns a release callback function that decrements the worker count upon completion.
func (t *Tracker) AcquireWorker(sessionID string) (func(), error) {
	t.mu.Lock()
	defer t.mu.Unlock()

	s, exists := t.sessions[sessionID]
	if !exists {
		return nil, ErrSessionNotFound
	}

	now := time.Now()
	if now.After(s.ExpiresAt) || now.Sub(s.CreatedAt) > s.MaxDuration {
		return nil, ErrSessionExpired
	}

	if s.ActiveWorkers >= s.MaxWorkers {
		return nil, ErrMaxWorkersExceeded
	}

	s.ActiveWorkers++

	var once sync.Once
	release := func() {
		once.Do(func() {
			t.mu.Lock()
			defer t.mu.Unlock()
			if state, ok := t.sessions[sessionID]; ok && state.ActiveWorkers > 0 {
				state.ActiveWorkers--
			}
		})
	}

	return release, nil
}

// AcquireDownloadChunk checks session expiration and allocates up to requestedBytes from the remaining cumulative quota.
// Returns the actual allowed bytes (which may be less than requested if remaining quota is small).
func (t *Tracker) AcquireDownloadChunk(sessionID string, requestedBytes int64) (int64, error) {
	t.mu.Lock()
	defer t.mu.Unlock()

	s, exists := t.sessions[sessionID]
	if !exists {
		return 0, ErrSessionNotFound
	}

	now := time.Now()
	if now.After(s.ExpiresAt) || now.Sub(s.CreatedAt) > s.MaxDuration {
		return 0, ErrSessionExpired
	}

	remaining := s.MaxDownBytes - s.DownloadedBytes
	if remaining <= 0 {
		return 0, ErrDownloadQuotaFull
	}

	allocated := requestedBytes
	if allocated > remaining {
		allocated = remaining
	}

	s.DownloadedBytes += allocated
	return allocated, nil
}

// RefundDownload returns unwritten bytes back to the cumulative pool (e.g. if socket write errored).
func (t *Tracker) RefundDownload(sessionID string, unusedBytes int64) {
	if unusedBytes <= 0 {
		return
	}
	t.mu.Lock()
	defer t.mu.Unlock()

	if s, exists := t.sessions[sessionID]; exists {
		s.DownloadedBytes -= unusedBytes
		if s.DownloadedBytes < 0 {
			s.DownloadedBytes = 0
		}
	}
}

// RecordUpload adds received bytes to the cumulative uplink quota counter.
// Returns ErrUploadQuotaFull if the new total exceeds the session limit.
func (t *Tracker) RecordUpload(sessionID string, bytes int64) error {
	t.mu.Lock()
	defer t.mu.Unlock()

	s, exists := t.sessions[sessionID]
	if !exists {
		return ErrSessionNotFound
	}

	now := time.Now()
	if now.After(s.ExpiresAt) || now.Sub(s.CreatedAt) > s.MaxDuration {
		return ErrSessionExpired
	}

	if s.UploadedBytes+bytes > s.MaxUpBytes {
		s.UploadedBytes += bytes // Record overflow before returning error
		return ErrUploadQuotaFull
	}

	s.UploadedBytes += bytes
	return nil
}

// GetSnapshot returns a read-only copy of current session metrics.
func (t *Tracker) GetSnapshot(sessionID string) (*SessionState, error) {
	t.mu.RLock()
	defer t.mu.RUnlock()

	s, exists := t.sessions[sessionID]
	if !exists {
		return nil, ErrSessionNotFound
	}

	cp := *s
	return &cp, nil
}

// ActiveSessionCount returns the number of currently tracked sessions in memory.
func (t *Tracker) ActiveSessionCount() int {
	t.mu.RLock()
	defer t.mu.RUnlock()
	return len(t.sessions)
}
