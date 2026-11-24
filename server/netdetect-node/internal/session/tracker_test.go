package session_test

import (
	"sync"
	"testing"
	"time"

	"netdetect-node/internal/auth"
	"netdetect-node/internal/session"
)

func TestSessionTrackerCumulativeQuota(t *testing.T) {
	tracker := session.NewTracker(100)
	defer tracker.Close()

	claims := auth.SessionClaims{
		SessionID:      "test-session-1",
		Subnet:         "abc123",
		IssuedAt:       time.Now().Unix(),
		ExpiresAt:      time.Now().Add(10 * time.Second).Unix(),
		MaxDownBytes:   1000,
		MaxUpBytes:     500,
		MaxDurationSec: 10,
	}

	if err := tracker.Register(claims); err != nil {
		t.Fatalf("failed to register session: %v", err)
	}

	// 1. Concurrent download workers sharing the same 1000 byte quota
	var wg sync.WaitGroup
	var totalAllocated int64
	var allocMu sync.Mutex

	numWorkers := 4
	for i := 0; i < numWorkers; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for {
				n, err := tracker.AcquireDownloadChunk("test-session-1", 100)
				if err != nil || n == 0 {
					break
				}
				allocMu.Lock()
				totalAllocated += n
				allocMu.Unlock()
			}
		}()
	}
	wg.Wait()

	if totalAllocated != 1000 {
		t.Errorf("expected total allocated to be exactly 1000, got %d", totalAllocated)
	}

	// Any subsequent download must fail with ErrDownloadQuotaFull
	_, err := tracker.AcquireDownloadChunk("test-session-1", 100)
	if err != session.ErrDownloadQuotaFull {
		t.Errorf("expected ErrDownloadQuotaFull, got %v", err)
	}

	// 2. Cumulative upload checks
	err = tracker.RecordUpload("test-session-1", 300)
	if err != nil {
		t.Fatalf("expected upload of 300 to succeed, got %v", err)
	}

	err = tracker.RecordUpload("test-session-1", 200)
	if err != nil {
		t.Fatalf("expected upload of 200 to succeed (total 500), got %v", err)
	}

	// 501 bytes must exceed 500 byte limit
	err = tracker.RecordUpload("test-session-1", 1)
	if err != session.ErrUploadQuotaFull {
		t.Errorf("expected ErrUploadQuotaFull, got %v", err)
	}
}

func TestSessionTrackerWorkerConcurrencyLimits(t *testing.T) {
	tracker := session.NewTracker(100)
	defer tracker.Close()

	claims := auth.SessionClaims{
		SessionID:      "test-worker-limits",
		ExpiresAt:      time.Now().Add(10 * time.Second).Unix(),
		MaxDownBytes:   10000,
		MaxUpBytes:     10000,
		MaxDurationSec: 10,
	}
	_ = tracker.Register(claims)

	releases := make([]func(), 0, 8)
	// Acquire 8 workers (max)
	for i := 0; i < 8; i++ {
		rel, err := tracker.AcquireWorker("test-worker-limits")
		if err != nil {
			t.Fatalf("worker %d failed to acquire slot: %v", i, err)
		}
		releases = append(releases, rel)
	}

	// 9th worker must fail with ErrMaxWorkersExceeded
	_, err := tracker.AcquireWorker("test-worker-limits")
	if err != session.ErrMaxWorkersExceeded {
		t.Errorf("expected ErrMaxWorkersExceeded, got %v", err)
	}

	// Release 1 worker
	releases[0]()

	// Now 9th worker can acquire slot
	rel, err := tracker.AcquireWorker("test-worker-limits")
	if err != nil {
		t.Fatalf("expected acquisition after release to succeed, got %v", err)
	}
	rel()
}

func TestSessionTrackerExpiration(t *testing.T) {
	tracker := session.NewTracker(100)
	defer tracker.Close()

	claims := auth.SessionClaims{
		SessionID:      "test-expired-session",
		ExpiresAt:      time.Now().Add(-1 * time.Second).Unix(), // already expired
		MaxDownBytes:   10000,
		MaxUpBytes:     10000,
		MaxDurationSec: 10,
	}
	_ = tracker.Register(claims)

	_, err := tracker.AcquireDownloadChunk("test-expired-session", 100)
	if err != session.ErrSessionExpired {
		t.Errorf("expected ErrSessionExpired, got %v", err)
	}
}

