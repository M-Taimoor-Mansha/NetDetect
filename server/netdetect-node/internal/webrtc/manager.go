package webrtc

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"time"

	pion "github.com/pion/webrtc/v4"
)

var (
	ErrMaxWebRTCSessions = errors.New("maximum concurrent WebRTC sessions reached")
	ErrInvalidSDP        = errors.New("invalid or empty SDP offer")
	ErrDataChannelConfig = errors.New("invalid DataChannel configuration (must be unordered, 0 retransmits)")
)

// Config holds WebRTC operational limits.
type Config struct {
	MaxSessions    int
	STUNServers    []string
	SessionTimeout time.Duration
	UDPMinPort     uint16
	UDPMaxPort     uint16
	PublicIP       string
}

// Manager orchestrates WebRTC peer connections and diagnostic probing.
type Manager struct {
	mu          sync.Mutex
	cfg         Config
	active      map[string]*SessionContext
	api         *pion.API
	cleanTicker *time.Ticker
	stopClean   chan struct{}
}

// SessionContext encapsulates an active WebRTC diagnostic session.
type SessionContext struct {
	SessionID   string
	CreatedAt   time.Time
	PC          *pion.PeerConnection
	DC          *pion.DataChannel
	LossTracker *SequenceLossTracker
	Jitter      *RFC3550Jitter
	Ctx         context.Context
	Cancel      context.CancelFunc
	Done        chan struct{}
}

// NewManager initializes the WebRTC diagnostic manager.
func NewManager(cfg Config) *Manager {
	if cfg.MaxSessions <= 0 {
		cfg.MaxSessions = 50
	}
	if len(cfg.STUNServers) == 0 {
		cfg.STUNServers = []string{
			"stun:stun.l.google.com:19302",
			"stun:stun1.l.google.com:19302",
		}
	}
	if cfg.SessionTimeout <= 0 {
		cfg.SessionTimeout = 10 * time.Second
	}

	settingEngine := pion.SettingEngine{}
	if cfg.UDPMinPort > 0 && cfg.UDPMaxPort >= cfg.UDPMinPort {
		_ = settingEngine.SetEphemeralUDPPortRange(cfg.UDPMinPort, cfg.UDPMaxPort)
	}
	if cfg.PublicIP != "" {
		settingEngine.SetNAT1To1IPs([]string{cfg.PublicIP}, pion.ICECandidateTypeHost)
	}
	api := pion.NewAPI(pion.WithSettingEngine(settingEngine))

	m := &Manager{
		cfg:         cfg,
		active:      make(map[string]*SessionContext),
		api:         api,
		cleanTicker: time.NewTicker(15 * time.Second),
		stopClean:   make(chan struct{}),
	}

	go m.cleanupLoop()
	return m
}

// Close stops background tasks and terminates all active peer connections.
func (m *Manager) Close() {
	m.cleanTicker.Stop()
	close(m.stopClean)

	m.mu.Lock()
	defer m.mu.Unlock()

	for id, s := range m.active {
		s.Cancel()
		if s.PC != nil {
			_ = s.PC.Close()
		}
		delete(m.active, id)
	}
}

func (m *Manager) cleanupLoop() {
	for {
		select {
		case <-m.cleanTicker.C:
			m.evictStale()
		case <-m.stopClean:
			return
		}
	}
}

func (m *Manager) evictStale() {
	m.mu.Lock()
	defer m.mu.Unlock()

	now := time.Now()
	for id, s := range m.active {
		if now.Sub(s.CreatedAt) > m.cfg.SessionTimeout {
			s.Cancel()
			if s.PC != nil {
				_ = s.PC.Close()
			}
			delete(m.active, id)
		}
	}
}

// ActiveCount returns current active WebRTC connections.
func (m *Manager) ActiveCount() int {
	m.mu.Lock()
	defer m.mu.Unlock()
	return len(m.active)
}

// HandleOffer processes an incoming SDP offer and returns the complete local SDP answer.
func (m *Manager) HandleOffer(sessionID string, offerSDP string) (string, error) {
	if offerSDP == "" {
		return "", ErrInvalidSDP
	}

	m.mu.Lock()
	if len(m.active) >= m.cfg.MaxSessions {
		m.mu.Unlock()
		return "", ErrMaxWebRTCSessions
	}

	// Close existing session for this ID if present
	if old, exists := m.active[sessionID]; exists {
		old.Cancel()
		if old.PC != nil {
			_ = old.PC.Close()
		}
		delete(m.active, sessionID)
	}

	ctx, cancel := context.WithTimeout(context.Background(), m.cfg.SessionTimeout)

	sess := &SessionContext{
		SessionID:   sessionID,
		CreatedAt:   time.Now(),
		LossTracker: NewSequenceLossTracker(100),
		Jitter:      NewRFC3550Jitter(),
		Ctx:         ctx,
		Cancel:      cancel,
		Done:        make(chan struct{}),
	}
	m.active[sessionID] = sess
	m.mu.Unlock()

	// Configure ICE servers
	iceServers := make([]pion.ICEServer, len(m.cfg.STUNServers))
	for i, stunURL := range m.cfg.STUNServers {
		iceServers[i] = pion.ICEServer{URLs: []string{stunURL}}
	}

	pcConfig := pion.Configuration{
		ICEServers: iceServers,
	}

	pc, err := m.api.NewPeerConnection(pcConfig)
	if err != nil {
		cancel()
		m.removeSession(sessionID)
		return "", fmt.Errorf("failed to create peer connection: %w", err)
	}
	sess.PC = pc

	// Clean up on peer connection termination
	pc.OnConnectionStateChange(func(state pion.PeerConnectionState) {
		if state == pion.PeerConnectionStateFailed ||
			state == pion.PeerConnectionStateDisconnected ||
			state == pion.PeerConnectionStateClosed {
			m.removeSession(sessionID)
		}
	})

	// Handle incoming DataChannel created by browser client
	pc.OnDataChannel(func(dc *pion.DataChannel) {
		if dc.Label() != "netdetect-diagnostics" {
			_ = dc.Close()
			return
		}

		// Strictly enforce unordered, 0 retransmits (genuine UDP loss semantics)
		maxRetransmits := dc.MaxRetransmits()
		if dc.Ordered() || maxRetransmits == nil || *maxRetransmits != 0 {
			_ = dc.Close()
			return
		}

		sess.DC = dc

		dc.OnOpen(func() {
			// DataChannel opened and ready for diagnostic probes
		})

		dc.OnMessage(func(msg pion.DataChannelMessage) {
			m.handleDataChannelMessage(sess, dc, msg.Data)
		})
	})

	// Set remote description (Client's Offer)
	offer := pion.SessionDescription{
		Type: pion.SDPTypeOffer,
		SDP:  offerSDP,
	}
	if err := pc.SetRemoteDescription(offer); err != nil {
		m.removeSession(sessionID)
		return "", fmt.Errorf("failed to set remote description: %w", err)
	}

	// Create Answer
	answer, err := pc.CreateAnswer(nil)
	if err != nil {
		m.removeSession(sessionID)
		return "", fmt.Errorf("failed to create answer: %w", err)
	}

	// Create channel that signals when ICE gathering is complete
	gatherComplete := pion.GatheringCompletePromise(pc)

	// Set local description
	if err := pc.SetLocalDescription(answer); err != nil {
		m.removeSession(sessionID)
		return "", fmt.Errorf("failed to set local description: %w", err)
	}

	// Wait for ICE gathering to complete so all candidates are included in Answer SDP
	select {
	case <-gatherComplete:
	case <-ctx.Done():
		m.removeSession(sessionID)
		return "", fmt.Errorf("ICE candidate gathering timed out: %w", ctx.Err())
	}

	completeAnswer := pc.LocalDescription()
	if completeAnswer == nil {
		m.removeSession(sessionID)
		return "", errors.New("failed to retrieve complete local description")
	}

	return completeAnswer.SDP, nil
}

func (m *Manager) removeSession(sessionID string) {
	m.mu.Lock()
	defer m.mu.Unlock()

	if sess, exists := m.active[sessionID]; exists {
		sess.Cancel()
		if sess.PC != nil {
			_ = sess.PC.Close()
		}
		delete(m.active, sessionID)
	}
}

// handleDataChannelMessage processes incoming binary diagnostic probes
func (m *Manager) handleDataChannelMessage(sess *SessionContext, dc *pion.DataChannel, data []byte) {
	probe, err := DecodeProbe(data)
	if err != nil {
		return
	}

	nowMs := time.Now().UnixMilli()

	switch probe.Type {
	case MsgTypeRTTPing:
		rxTime := time.Now()
		// Echo RTT Pong immediately with client's send time preserved
		pong := &ProbePacket{
			Type:       MsgTypeRTTPong,
			Seq:        probe.Seq,
			SendTimeMs: probe.SendTimeMs,
			RecvTimeMs: rxTime.UnixMilli(),
		}
		turnaroundUs := time.Since(rxTime).Microseconds()
		pong.ExtraMetric = uint32(turnaroundUs)
		_ = dc.Send(pong.Encode())

	case MsgTypeUplinkProbe:
		// Client is sending an uplink probe to measure client -> server jitter & loss
		sess.LossTracker.RecordPacket(probe.Seq)
		sess.Jitter.Update(probe.SendTimeMs, nowMs)

	case MsgTypeUplinkStatsReq:
		// Client requests summary of server-observed uplink statistics
		lossStats := sess.LossTracker.CalculateStats(int(probe.Seq))
		jitterMs := sess.Jitter.JitterMs()

		resp := &ProbePacket{
			Type:        MsgTypeUplinkStatsResp,
			Seq:         uint32(lossStats.LostCount),
			SendTimeMs:  int64(lossStats.TotalReceived),
			RecvTimeMs:  int64(lossStats.LossPercent * 100), // Pack loss percentage * 100
			ExtraMetric: uint32(jitterMs * 100),             // Jitter * 100 in millisecond units
		}
		_ = dc.Send(resp.Encode())

	case MsgTypeDownlinkProbe:
		// Client requests a burst of N server -> client probes
		numProbes := int(probe.Seq)
		if numProbes <= 0 || numProbes > 100 {
			numProbes = 50
		}
		go m.sendDownlinkProbeBurst(sess.Ctx, dc, numProbes)
	}
}

// sendDownlinkProbeBurst transmits sequence-numbered probes to client at 20ms intervals
func (m *Manager) sendDownlinkProbeBurst(ctx context.Context, dc *pion.DataChannel, count int) {
	ticker := time.NewTicker(20 * time.Millisecond)
	defer ticker.Stop()

	for i := 1; i <= count; i++ {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			probe := &ProbePacket{
				Type:       MsgTypeDownlinkProbe,
				Seq:        uint32(i),
				SendTimeMs: time.Now().UnixMilli(),
			}
			if err := dc.Send(probe.Encode()); err != nil {
				return
			}
		}
	}
}
