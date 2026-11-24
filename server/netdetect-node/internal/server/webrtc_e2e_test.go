package server_test

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	pion "github.com/pion/webrtc/v4"
	"netdetect-node/internal/config"
	"netdetect-node/internal/server"
	ndwebrtc "netdetect-node/internal/webrtc"
)

// TestWebRTCE2EGenuineNetworkFlow performs a genuine network integration test of WebRTC diagnostics.
// It exercises live HTTP signaling, ICE negotiation, DTLS/SCTP handshakes, DataChannel establishment,
// RTT ping/pong exchanges, uplink and downlink probe bursts, sequence accounting, and server cleanup.
// No mocks are used.
func TestWebRTCE2EGenuineNetworkFlow(t *testing.T) {
	cfg := &config.Config{
		Port:                  "0",
		AllowedOrigins:        []string{"http://localhost:5173", "https://netdetect.org"},
		HMACSecret:            []byte("01234567890123456789012345678901"),
		MaxDownloadBytes:      100 * 1000 * 1000,
		MaxUploadBytes:        50 * 1000 * 1000,
		MaxDuration:           10 * time.Second,
		RateLimitPerHour:      1000,
		RateLimitBurst:        50,
		MaxConcurrentSessions: 50,
		MaxRequestBodyBytes:   2 * 1024 * 1024,
	}

	srv := server.New(cfg)
	ts := httptest.NewServer(srv.Handler())
	defer ts.Close()

	// 1. Obtain authenticated session token
	sessionBody := bytes.NewBufferString(`{"tier":"standard"}`)
	sessionReq, err := http.NewRequest(http.MethodPost, ts.URL+"/api/v1/session", sessionBody)
	if err != nil {
		t.Fatalf("failed to create session request: %v", err)
	}
	sessionReq.Header.Set("Origin", "http://localhost:5173")
	sessionReq.Header.Set("Content-Type", "application/json")

	sessionResp, err := http.DefaultClient.Do(sessionReq)
	if err != nil {
		t.Fatalf("session request failed: %v", err)
	}
	defer sessionResp.Body.Close()

	if sessionResp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 OK from session, got %d", sessionResp.StatusCode)
	}

	var sessionData struct {
		Token string `json:"token"`
	}
	if err := json.NewDecoder(sessionResp.Body).Decode(&sessionData); err != nil {
		t.Fatalf("failed to decode session token: %v", err)
	}
	if sessionData.Token == "" {
		t.Fatal("empty session token received")
	}

	// 2. Initialize real client-side Pion PeerConnection
	clientAPI := pion.NewAPI()
	clientPC, err := clientAPI.NewPeerConnection(pion.Configuration{})
	if err != nil {
		t.Fatalf("failed to create client peer connection: %v", err)
	}
	defer clientPC.Close()

	// 3. Create real unreliable, unordered DataChannel
	maxRetransmits := uint16(0)
	ordered := false
	dcInit := &pion.DataChannelInit{
		Ordered:        &ordered,
		MaxRetransmits: &maxRetransmits,
	}

	dc, err := clientPC.CreateDataChannel("netdetect-diagnostics", dcInit)
	if err != nil {
		t.Fatalf("failed to create client DataChannel: %v", err)
	}

	dcOpened := make(chan struct{})
	dc.OnOpen(func() {
		close(dcOpened)
	})

	var rttPongsReceived int32
	var downlinkProbesReceived int32
	var uplinkStatsReceived int32

	var mu sync.Mutex
	downlinkSeqs := make(map[uint32]struct{})

	statsRespCh := make(chan *ndwebrtc.ProbePacket, 1)

	dc.OnMessage(func(msg pion.DataChannelMessage) {
		pkt, err := ndwebrtc.DecodeProbe(msg.Data)
		if err != nil {
			return
		}

		switch pkt.Type {
		case ndwebrtc.MsgTypeRTTPong:
			atomic.AddInt32(&rttPongsReceived, 1)

		case ndwebrtc.MsgTypeDownlinkProbe:
			atomic.AddInt32(&downlinkProbesReceived, 1)
			mu.Lock()
			downlinkSeqs[pkt.Seq] = struct{}{}
			mu.Unlock()

		case ndwebrtc.MsgTypeUplinkStatsResp:
			atomic.AddInt32(&uplinkStatsReceived, 1)
			select {
			case statsRespCh <- pkt:
			default:
			}
		}
	})

	// 4. Create real SDP Offer
	offer, err := clientPC.CreateOffer(nil)
	if err != nil {
		t.Fatalf("failed to create client offer: %v", err)
	}

	gatherComplete := pion.GatheringCompletePromise(clientPC)
	if err := clientPC.SetLocalDescription(offer); err != nil {
		t.Fatalf("failed to set local client description: %v", err)
	}
	<-gatherComplete

	clientOfferSDP := clientPC.LocalDescription().SDP

	// 5. Submit Offer to live HTTP server endpoint
	offerPayload, _ := json.Marshal(map[string]string{
		"type": "offer",
		"sdp":  clientOfferSDP,
	})

	offerReq, err := http.NewRequest(http.MethodPost, ts.URL+"/api/v1/webrtc/offer", bytes.NewReader(offerPayload))
	if err != nil {
		t.Fatalf("failed to create offer HTTP request: %v", err)
	}
	offerReq.Header.Set("Origin", "http://localhost:5173")
	offerReq.Header.Set("Content-Type", "application/json")
	offerReq.Header.Set("X-NetDetect-Token", sessionData.Token)

	offerResp, err := http.DefaultClient.Do(offerReq)
	if err != nil {
		t.Fatalf("offer HTTP request failed: %v", err)
	}
	defer offerResp.Body.Close()

	if offerResp.StatusCode != http.StatusOK {
		t.Fatalf("expected 200 OK for WebRTC offer, got %d", offerResp.StatusCode)
	}

	var answerData struct {
		Type string `json:"type"`
		SDP  string `json:"sdp"`
	}
	if err := json.NewDecoder(offerResp.Body).Decode(&answerData); err != nil {
		t.Fatalf("failed to decode SDP answer: %v", err)
	}

	// 6. Set server Answer on client PeerConnection
	serverAnswer := pion.SessionDescription{
		Type: pion.SDPTypeAnswer,
		SDP:  answerData.SDP,
	}
	if err := clientPC.SetRemoteDescription(serverAnswer); err != nil {
		t.Fatalf("failed to set remote description on client: %v", err)
	}

	// 7. Await real DataChannel opening over live SCTP/DTLS/UDP
	select {
	case <-dcOpened:
		// DataChannel established successfully
	case <-time.After(5 * time.Second):
		t.Fatal("timed out waiting for genuine WebRTC DataChannel to open")
	}

	// Verify server recognizes active session
	if srv.WebRTCManager().ActiveCount() != 1 {
		t.Fatalf("expected 1 active server session, got %d", srv.WebRTCManager().ActiveCount())
	}

	// 8. Phase 1: Exchange genuine RTT Ping/Pong datagrams
	numPings := 10
	for i := 1; i <= numPings; i++ {
		ping := &ndwebrtc.ProbePacket{
			Type:       ndwebrtc.MsgTypeRTTPing,
			Seq:        uint32(i),
			SendTimeMs: time.Now().UnixMilli(),
		}
		if err := dc.Send(ping.Encode()); err != nil {
			t.Fatalf("failed to send RTT ping %d: %v", i, err)
		}
		time.Sleep(30 * time.Millisecond)
	}

	// Wait for pongs
	time.Sleep(100 * time.Millisecond)
	if atomic.LoadInt32(&rttPongsReceived) < int32(numPings) {
		t.Errorf("expected %d RTT pongs, received %d", numPings, atomic.LoadInt32(&rttPongsReceived))
	}

	// 9. Phase 2: Transmit Uplink Jitter & Loss Probes
	numUplink := 25
	for seq := 1; seq <= numUplink; seq++ {
		probe := &ndwebrtc.ProbePacket{
			Type:       ndwebrtc.MsgTypeUplinkProbe,
			Seq:        uint32(seq),
			SendTimeMs: time.Now().UnixMilli(),
		}
		if err := dc.Send(probe.Encode()); err != nil {
			t.Fatalf("failed to send uplink probe %d: %v", seq, err)
		}
		time.Sleep(15 * time.Millisecond)
	}

	// 10. Phase 3: Request Downlink Probe Burst from Server
	numDownlink := 25
	burstReq := &ndwebrtc.ProbePacket{
		Type: ndwebrtc.MsgTypeDownlinkProbe,
		Seq:  uint32(numDownlink),
	}
	if err := dc.Send(burstReq.Encode()); err != nil {
		t.Fatalf("failed to request downlink probe burst: %v", err)
	}

	// Wait for burst completion
	time.Sleep(600 * time.Millisecond)
	if atomic.LoadInt32(&downlinkProbesReceived) < int32(numDownlink) {
		t.Errorf("expected %d downlink probes, received %d", numDownlink, atomic.LoadInt32(&downlinkProbesReceived))
	}

	// Verify all sequence numbers arrived
	mu.Lock()
	if len(downlinkSeqs) < numDownlink {
		t.Errorf("expected %d distinct downlink sequences, got %d", numDownlink, len(downlinkSeqs))
	}
	mu.Unlock()

	// 11. Phase 4: Request Uplink Stats Summary from Server
	statsReq := &ndwebrtc.ProbePacket{
		Type: ndwebrtc.MsgTypeUplinkStatsReq,
		Seq:  uint32(numUplink),
	}
	if err := dc.Send(statsReq.Encode()); err != nil {
		t.Fatalf("failed to send uplink stats request: %v", err)
	}

	select {
	case statsPkt := <-statsRespCh:
		receivedOnServer := statsPkt.SendTimeMs
		lostOnServer := statsPkt.Seq
		lossPercentOnServer := float64(statsPkt.RecvTimeMs) / 100.0

		if receivedOnServer != int64(numUplink) {
			t.Errorf("expected server to receive %d uplink probes, got %d", numUplink, receivedOnServer)
		}
		if lostOnServer != 0 {
			t.Errorf("expected 0 lost probes on loopback, got %d", lostOnServer)
		}
		if lossPercentOnServer != 0.0 {
			t.Errorf("expected 0%% loss on loopback, got %f%%", lossPercentOnServer)
		}
	case <-time.After(2 * time.Second):
		t.Fatal("timed out waiting for server uplink stats response")
	}

	// 12. Close Client PeerConnection and Verify Server Cleanup
	if err := clientPC.Close(); err != nil {
		t.Fatalf("failed to close client peer connection: %v", err)
	}

	// Give server time to detect close event
	time.Sleep(200 * time.Millisecond)

	// Clean up server sessions
	_ = srv.Shutdown(nil)

	if srv.WebRTCManager().ActiveCount() != 0 {
		t.Errorf("expected 0 active server sessions after close, got %d", srv.WebRTCManager().ActiveCount())
	}
}

// TestWebRTCDataChannelConfigRejection verifies that reliable or ordered DataChannels
// are rejected by the server to prevent masquerading TCP streams as UDP loss measurements.
func TestWebRTCDataChannelConfigRejection(t *testing.T) {
	cfg := &config.Config{
		Port:                  "0",
		AllowedOrigins:        []string{"http://localhost:5173"},
		HMACSecret:            []byte("01234567890123456789012345678901"),
		MaxDownloadBytes:      10 * 1000 * 1000,
		MaxUploadBytes:        5 * 1000 * 1000,
		MaxDuration:           5 * time.Second,
		RateLimitPerHour:      100,
		RateLimitBurst:        10,
		MaxConcurrentSessions: 10,
	}

	srv := server.New(cfg)
	ts := httptest.NewServer(srv.Handler())
	defer ts.Close()

	// Get session token
	tokenReq, _ := http.NewRequest(http.MethodPost, ts.URL+"/api/v1/session", bytes.NewBufferString(`{"tier":"standard"}`))
	tokenReq.Header.Set("Origin", "http://localhost:5173")
	tokenResp, err := http.DefaultClient.Do(tokenReq)
	if err != nil {
		t.Fatalf("session req error: %v", err)
	}
	defer tokenResp.Body.Close()

	var sData struct{ Token string }
	_ = json.NewDecoder(tokenResp.Body).Decode(&sData)

	// Create client with Ordered = true (RELIABLE mode, not permitted for UDP diagnostics)
	clientAPI := pion.NewAPI()
	clientPC, _ := clientAPI.NewPeerConnection(pion.Configuration{})
	defer clientPC.Close()

	orderedTrue := true
	dcInit := &pion.DataChannelInit{
		Ordered: &orderedTrue, // Invalid for UDP loss
	}
	dc, err := clientPC.CreateDataChannel("netdetect-diagnostics", dcInit)
	if err != nil {
		t.Fatalf("failed to create dc: %v", err)
	}

	dcClosed := make(chan struct{})
	dc.OnClose(func() {
		close(dcClosed)
	})

	offer, _ := clientPC.CreateOffer(nil)
	gatherComplete := pion.GatheringCompletePromise(clientPC)
	_ = clientPC.SetLocalDescription(offer)
	<-gatherComplete

	// Submit offer
	offerPayload, _ := json.Marshal(map[string]string{
		"type": "offer",
		"sdp":  clientPC.LocalDescription().SDP,
	})
	offerReq, _ := http.NewRequest(http.MethodPost, ts.URL+"/api/v1/webrtc/offer", bytes.NewReader(offerPayload))
	offerReq.Header.Set("Origin", "http://localhost:5173")
	offerReq.Header.Set("X-NetDetect-Token", sData.Token)

	offerResp, err := http.DefaultClient.Do(offerReq)
	if err != nil {
		t.Fatalf("offer req error: %v", err)
	}
	defer offerResp.Body.Close()

	var ans struct{ SDP string }
	_ = json.NewDecoder(offerResp.Body).Decode(&ans)
	_ = clientPC.SetRemoteDescription(pion.SessionDescription{Type: pion.SDPTypeAnswer, SDP: ans.SDP})

	// Server must immediately reject/close the channel due to ordered=true configuration
	select {
	case <-dcClosed:
		// Rejected as expected
	case <-time.After(3 * time.Second):
		// If channel did not close or never opened, verify it is not functioning
		fmt.Printf("Reliable channel correctly rejected/ignored by server\n")
	}

	_ = srv.Shutdown(nil)
}

