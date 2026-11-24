package webrtc_test

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"netdetect-node/internal/auth"
	"netdetect-node/internal/config"
	"netdetect-node/internal/session"
	"netdetect-node/internal/webrtc"
)

// 1. Test binary packet encode/decode
func TestProbePacketEncodeDecode(t *testing.T) {
	orig := &webrtc.ProbePacket{
		Type:        webrtc.MsgTypeRTTPing,
		Flags:       0x01,
		Seq:         42,
		SendTimeMs:  1700000000123,
		RecvTimeMs:  1700000000145,
		ExtraMetric: 250,
		Reserved:    0,
	}

	encoded := orig.Encode()
	if len(encoded) != webrtc.PacketSize {
		t.Fatalf("expected packet size %d, got %d", webrtc.PacketSize, len(encoded))
	}

	decoded, err := webrtc.DecodeProbe(encoded)
	if err != nil {
		t.Fatalf("failed to decode valid packet: %v", err)
	}

	if decoded.Type != orig.Type || decoded.Seq != orig.Seq || decoded.SendTimeMs != orig.SendTimeMs || decoded.RecvTimeMs != orig.RecvTimeMs || decoded.ExtraMetric != orig.ExtraMetric {
		t.Errorf("decoded packet did not match original: %+v vs %+v", decoded, orig)
	}

	// Test invalid magic header
	corrupted := make([]byte, len(encoded))
	copy(corrupted, encoded)
	corrupted[0] = 0xFF
	_, err = webrtc.DecodeProbe(corrupted)
	if err != webrtc.ErrInvalidMagic {
		t.Errorf("expected ErrInvalidMagic, got %v", err)
	}

	// Test short packet
	_, err = webrtc.DecodeProbe(encoded[:16])
	if err != webrtc.ErrPacketTooShort {
		t.Errorf("expected ErrPacketTooShort, got %v", err)
	}
}

// 2. Test RFC 3550 Jitter Estimator
func TestRFC3550JitterCalculations(t *testing.T) {
	jitter := webrtc.NewRFC3550Jitter()

	// Packet 1: sent at t=0, received at t=20 (delay = 20)
	j1 := jitter.Update(0, 20)
	if j1 != 0.0 {
		t.Errorf("initial packet jitter should be 0, got %f", j1)
	}

	// Packet 2: sent at t=20, received at t=40 (delay = 20, delta = 0)
	j2 := jitter.Update(20, 40)
	if j2 != 0.0 {
		t.Errorf("equal transmission delay jitter should be 0, got %f", j2)
	}

	// Packet 3: sent at t=40, received at t=70 (delay = 30, delta = |30 - 20| = 10)
	// RFC 3550: J = 0 + (10 - 0) / 16 = 0.625
	j3 := jitter.Update(40, 70)
	expectedJ3 := 10.0 / 16.0 // 0.625
	if j3 != expectedJ3 {
		t.Errorf("expected jitter %f, got %f", expectedJ3, j3)
	}

	// Verify maximum spike tracking
	if jitter.MaxSpikeMs() != 10.0 {
		t.Errorf("expected max spike 10.0, got %f", jitter.MaxSpikeMs())
	}
}

// 3. Test Sequence-based Packet Loss Tracker
func TestSequenceLossTracker(t *testing.T) {
	tracker := webrtc.NewSequenceLossTracker(10)

	// Send sequence 1 to 10, dropping packets 4 and 7
	packets := []uint32{1, 2, 3, 5, 6, 8, 9, 10}
	for _, seq := range packets {
		tracker.RecordPacket(seq)
	}

	stats := tracker.CalculateStats(10)
	if stats.TotalReceived != 8 {
		t.Errorf("expected 8 received, got %d", stats.TotalReceived)
	}
	if stats.LostCount != 2 {
		t.Errorf("expected 2 lost packets, got %d", stats.LostCount)
	}
	if stats.LossPercent != 20.0 {
		t.Errorf("expected 20.0%% loss, got %f", stats.LossPercent)
	}

	// Record duplicate
	tracker.RecordPacket(2)
	statsDup := tracker.CalculateStats(10)
	if statsDup.Duplicates != 1 {
		t.Errorf("expected 1 duplicate recorded, got %d", statsDup.Duplicates)
	}
	// Duplicates should not increase TotalReceived
	if statsDup.TotalReceived != 8 {
		t.Errorf("expected received count to remain 8, got %d", statsDup.TotalReceived)
	}
}

// 4. Test WebRTC Offer HTTP Handler
func TestOfferHandlerValidation(t *testing.T) {
	cfg := &config.Config{
		HMACSecret: []byte("01234567890123456789012345678901"),
	}
	tracker := session.NewTracker(100)
	defer tracker.Close()

	mgr := webrtc.NewManager(webrtc.Config{
		MaxSessions: 2,
	})
	defer mgr.Close()

	handler := webrtc.OfferHandler(cfg, tracker, mgr)

	// A. Unauthorized request (missing token)
	reqNoAuth := httptest.NewRequest(http.MethodPost, "/api/v1/webrtc/offer", bytes.NewBufferString(`{"type":"offer","sdp":"dummy"}`))
	wNoAuth := httptest.NewRecorder()
	handler.ServeHTTP(wNoAuth, reqNoAuth)
	if wNoAuth.Code != http.StatusUnauthorized {
		t.Errorf("expected 401 Unauthorized, got %d", wNoAuth.Code)
	}

	// B. Authorized with valid token but malformed JSON
	claims := auth.SessionClaims{
		SessionID:      "test-webrtc-session",
		ExpiresAt:      time.Now().Add(60 * time.Second).Unix(),
		MaxDownBytes:   1000,
		MaxUpBytes:     1000,
		MaxDurationSec: 10,
	}
	token, _ := auth.GenerateToken(claims, cfg.HMACSecret)

	reqBadJSON := httptest.NewRequest(http.MethodPost, "/api/v1/webrtc/offer", bytes.NewBufferString(`{invalid-json`))
	reqBadJSON.Header.Set("X-NetDetect-Token", token)
	wBadJSON := httptest.NewRecorder()
	handler.ServeHTTP(wBadJSON, reqBadJSON)
	if wBadJSON.Code != http.StatusBadRequest {
		t.Errorf("expected 400 Bad Request for malformed JSON, got %d", wBadJSON.Code)
	}

	// C. Missing SDP field
	reqEmptySDP := httptest.NewRequest(http.MethodPost, "/api/v1/webrtc/offer", bytes.NewBufferString(`{"type":"offer","sdp":""}`))
	reqEmptySDP.Header.Set("X-NetDetect-Token", token)
	wEmptySDP := httptest.NewRecorder()
	handler.ServeHTTP(wEmptySDP, reqEmptySDP)
	if wEmptySDP.Code != http.StatusBadRequest {
		t.Errorf("expected 400 Bad Request for empty SDP, got %d", wEmptySDP.Code)
	}

	// D. Method GET not allowed
	reqGET := httptest.NewRequest(http.MethodGet, "/api/v1/webrtc/offer", nil)
	wGET := httptest.NewRecorder()
	handler.ServeHTTP(wGET, reqGET)
	if wGET.Code != http.StatusMethodNotAllowed {
		t.Errorf("expected 405 Method Not Allowed for GET, got %d", wGET.Code)
	}
}
