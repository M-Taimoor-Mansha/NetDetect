package server_test

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"netdetect-node/internal/auth"
	"netdetect-node/internal/config"
	"netdetect-node/internal/server"
)

func setupTestServer(t *testing.T) (*server.Server, *config.Config) {
	cfg := &config.Config{
		Port:                  "0",
		AllowedOrigins:        []string{"http://localhost:5173", "https://netdetect.org"},
		HMACSecret:            []byte("01234567890123456789012345678901"), // 32 bytes
		MaxDownloadBytes:      1024 * 1024,                                // 1 MB
		MaxUploadBytes:        512 * 1024,                                 // 512 KB
		MaxDuration:           5 * time.Second,
		RateLimitPerHour:      10,
		RateLimitBurst:        2,
		MaxConcurrentSessions: 2,
		MaxRequestBodyBytes:   2 * 1024 * 1024,
	}

	srv := server.New(cfg)
	return srv, cfg
}

// 1. Health endpoint tests
func TestHealthEndpoint(t *testing.T) {
	srv, _ := setupTestServer(t)

	// GET /health
	req := httptest.NewRequest(http.MethodGet, "/health", nil)
	w := httptest.NewRecorder()
	srv.Handler().ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("expected 200 OK, got %d", w.Code)
	}

	contentType := w.Header().Get("Content-Type")
	if !strings.Contains(contentType, "application/json") {
		t.Errorf("expected application/json, got %s", contentType)
	}

	var resp map[string]interface{}
	if err := json.Unmarshal(w.Body.Bytes(), &resp); err != nil {
		t.Fatalf("invalid json: %v", err)
	}
	if resp["status"] != "ok" {
		t.Errorf("expected status ok, got %v", resp["status"])
	}
	if _, ok := resp["timestamp"]; !ok {
		t.Errorf("missing timestamp in health response")
	}

	// HEAD /health
	headReq := httptest.NewRequest(http.MethodHead, "/health", nil)
	headW := httptest.NewRecorder()
	srv.Handler().ServeHTTP(headW, headReq)
	if headW.Code != http.StatusOK {
		t.Errorf("expected 200 for HEAD, got %d", headW.Code)
	}
	if headW.Body.Len() != 0 {
		t.Errorf("HEAD body must be empty, got %d bytes", headW.Body.Len())
	}

	// POST /health should be rejected
	postReq := httptest.NewRequest(http.MethodPost, "/health", nil)
	postW := httptest.NewRecorder()
	srv.Handler().ServeHTTP(postW, postReq)
	if postW.Code != http.StatusMethodNotAllowed {
		t.Errorf("expected 405 Method Not Allowed, got %d", postW.Code)
	}
}

// 2. Session creation and validation
func TestSessionCreation(t *testing.T) {
	srv, cfg := setupTestServer(t)

	// POST /api/v1/session
	req := httptest.NewRequest(http.MethodPost, "/api/v1/session", nil)
	req.RemoteAddr = "192.0.2.1:12345"
	w := httptest.NewRecorder()
	srv.Handler().ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("expected 200 OK, got %d: %s", w.Code, w.Body.String())
	}

	var sResp struct {
		Token            string `json:"token"`
		ExpiresInSeconds int    `json:"expires_in"`
		MaxDownloadBytes int64  `json:"max_download_bytes"`
		MaxUploadBytes   int64  `json:"max_upload_bytes"`
		MaxDurationMs    int64  `json:"max_duration_ms"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &sResp); err != nil {
		t.Fatalf("failed to decode session response: %v", err)
	}

	if sResp.Token == "" {
		t.Fatal("expected non-empty token")
	}
	if sResp.MaxDownloadBytes != cfg.MaxDownloadBytes {
		t.Errorf("expected max download %d, got %d", cfg.MaxDownloadBytes, sResp.MaxDownloadBytes)
	}

	// Validate token cryptographic signature
	claims, err := auth.ValidateToken(sResp.Token, cfg.HMACSecret)
	if err != nil {
		t.Fatalf("token validation failed: %v", err)
	}
	if claims.MaxDownBytes != cfg.MaxDownloadBytes {
		t.Errorf("claims MaxDownBytes mismatch: %d", claims.MaxDownBytes)
	}

	// Method GET not allowed
	getReq := httptest.NewRequest(http.MethodGet, "/api/v1/session", nil)
	getW := httptest.NewRecorder()
	srv.Handler().ServeHTTP(getW, getReq)
	if getW.Code != http.StatusMethodNotAllowed {
		t.Errorf("expected 405 for GET /api/v1/session, got %d", getW.Code)
	}
}

// 3. Token tampering and expiration tests
func TestTokenTamperingAndExpiration(t *testing.T) {
	srv, cfg := setupTestServer(t)

	// Create valid claims
	now := time.Now().Unix()
	claims := auth.SessionClaims{
		SessionID:      "test-session",
		Subnet:         "test-subnet",
		IssuedAt:       now,
		ExpiresAt:      now + 60,
		MaxDownBytes:   1024 * 1024,
		MaxUpBytes:     512 * 1024,
		MaxDurationSec: 5,
	}

	validToken, err := auth.GenerateToken(claims, cfg.HMACSecret)
	if err != nil {
		t.Fatalf("failed to generate token: %v", err)
	}

	// A. Valid token succeeds
	req := httptest.NewRequest(http.MethodGet, "/api/v1/down?size=1024", nil)
	req.Header.Set("X-NetDetect-Token", validToken)
	w := httptest.NewRecorder()
	srv.Handler().ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Errorf("expected 200 with valid token, got %d", w.Code)
	}

	// B. Tampered payload rejected
	tamperedToken := "eyX" + validToken[3:]
	req2 := httptest.NewRequest(http.MethodGet, "/api/v1/down?size=1024", nil)
	req2.Header.Set("X-NetDetect-Token", tamperedToken)
	w2 := httptest.NewRecorder()
	srv.Handler().ServeHTTP(w2, req2)
	if w2.Code != http.StatusUnauthorized {
		t.Errorf("expected 401 for tampered payload, got %d", w2.Code)
	}

	// C. Tampered signature rejected
	parts := strings.Split(validToken, ".")
	tamperedSig := parts[0] + "." + "deadbeefdeadbeefdeadbeefdeadbeef"
	req3 := httptest.NewRequest(http.MethodGet, "/api/v1/down?size=1024", nil)
	req3.Header.Set("X-NetDetect-Token", tamperedSig)
	w3 := httptest.NewRecorder()
	srv.Handler().ServeHTTP(w3, req3)
	if w3.Code != http.StatusUnauthorized {
		t.Errorf("expected 401 for tampered signature, got %d", w3.Code)
	}

	// D. Expired token rejected
	expiredClaims := claims
	expiredClaims.IssuedAt = now - 120
	expiredClaims.ExpiresAt = now - 60
	expiredToken, _ := auth.GenerateToken(expiredClaims, cfg.HMACSecret)

	req4 := httptest.NewRequest(http.MethodGet, "/api/v1/down?size=1024", nil)
	req4.Header.Set("X-NetDetect-Token", expiredToken)
	w4 := httptest.NewRecorder()
	srv.Handler().ServeHTTP(w4, req4)
	if w4.Code != http.StatusUnauthorized {
		t.Errorf("expected 401 for expired token, got %d", w4.Code)
	}

	// E. Missing token rejected
	req5 := httptest.NewRequest(http.MethodGet, "/api/v1/down?size=1024", nil)
	w5 := httptest.NewRecorder()
	srv.Handler().ServeHTTP(w5, req5)
	if w5.Code != http.StatusUnauthorized {
		t.Errorf("expected 401 for missing token, got %d", w5.Code)
	}
}

// 4. Download byte limits and anti-caching headers
func TestDownloadByteLimitsAndHeaders(t *testing.T) {
	srv, cfg := setupTestServer(t)

	now := time.Now().Unix()
	claims := auth.SessionClaims{
		SessionID:      "down-test",
		Subnet:         "sub",
		IssuedAt:       now,
		ExpiresAt:      now + 60,
		MaxDownBytes:   50 * 1024, // 50 KB ceiling
		MaxUpBytes:     10 * 1024,
		MaxDurationSec: 5,
	}
	token, _ := auth.GenerateToken(claims, cfg.HMACSecret)

	// Request exactly 16 KB
	req := httptest.NewRequest(http.MethodGet, "/api/v1/down?size=16384", nil)
	req.Header.Set("X-NetDetect-Token", token)
	w := httptest.NewRecorder()
	srv.Handler().ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", w.Code)
	}

	if w.Header().Get("Cache-Control") != "no-store, no-cache, must-revalidate, max-age=0" {
		t.Errorf("missing strict Cache-Control header: %s", w.Header().Get("Cache-Control"))
	}
	if w.Header().Get("Content-Type") != "application/octet-stream" {
		t.Errorf("expected application/octet-stream, got %s", w.Header().Get("Content-Type"))
	}

	bodyLen := w.Body.Len()
	if bodyLen != 16384 {
		t.Errorf("expected 16384 bytes, got %d", bodyLen)
	}

	// Attempt to request 100 MB (exceeds session quota of 50 KB)
	reqOver := httptest.NewRequest(http.MethodGet, "/api/v1/down?size=104857600", nil)
	reqOver.Header.Set("X-NetDetect-Token", token)
	wOver := httptest.NewRecorder()
	srv.Handler().ServeHTTP(wOver, reqOver)

	if wOver.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", wOver.Code)
	}
	if int64(wOver.Body.Len()) > claims.MaxDownBytes {
		t.Errorf("stream exceeded claims cap: got %d bytes, max was %d", wOver.Body.Len(), claims.MaxDownBytes)
	}
}

// 5. Upload byte limits and zero-persistence
func TestUploadByteLimitsAndZeroPersistence(t *testing.T) {
	srv, cfg := setupTestServer(t)

	now := time.Now().Unix()
	claims := auth.SessionClaims{
		SessionID:      "up-test",
		Subnet:         "sub",
		IssuedAt:       now,
		ExpiresAt:      now + 60,
		MaxDownBytes:   10 * 1024,
		MaxUpBytes:     32 * 1024, // 32 KB upload ceiling
		MaxDurationSec: 5,
	}
	token, _ := auth.GenerateToken(claims, cfg.HMACSecret)

	// A. Valid upload of 16 KB
	payload16K := make([]byte, 16*1024)
	req := httptest.NewRequest(http.MethodPost, "/api/v1/up", bytes.NewReader(payload16K))
	req.Header.Set("X-NetDetect-Token", token)
	w := httptest.NewRecorder()
	srv.Handler().ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("expected 200 for valid upload, got %d: %s", w.Code, w.Body.String())
	}

	var resp struct {
		Status        string `json:"status"`
		BytesReceived int64  `json:"bytes_received"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &resp); err != nil {
		t.Fatalf("failed to decode upload response: %v", err)
	}
	if resp.BytesReceived != 16*1024 {
		t.Errorf("expected 16384 bytes received, got %d", resp.BytesReceived)
	}

	// B. Oversized Content-Length rejected immediately
	payload64K := make([]byte, 64*1024)
	reqOversizedHdr := httptest.NewRequest(http.MethodPost, "/api/v1/up", bytes.NewReader(payload64K))
	reqOversizedHdr.Header.Set("X-NetDetect-Token", token)
	wOversizedHdr := httptest.NewRecorder()
	srv.Handler().ServeHTTP(wOversizedHdr, reqOversizedHdr)

	if wOversizedHdr.Code != http.StatusRequestEntityTooLarge {
		t.Errorf("expected 413 for oversized Content-Length, got %d", wOversizedHdr.Code)
	}

	// C. Chunked upload exceeding quota on the fly
	chunkedOver := io.LimitReader(bytes.NewReader(make([]byte, 100*1024)), 100*1024)
	reqChunked := httptest.NewRequest(http.MethodPost, "/api/v1/up", chunkedOver)
	reqChunked.ContentLength = -1 // Simulate chunked encoding
	reqChunked.Header.Set("X-NetDetect-Token", token)
	wChunked := httptest.NewRecorder()
	srv.Handler().ServeHTTP(wChunked, reqChunked)

	if wChunked.Code != http.StatusRequestEntityTooLarge {
		t.Errorf("expected 413 for chunked streaming exceeding quota, got %d", wChunked.Code)
	}
}

// 6. Subnet rate limiting
func TestSubnetRateLimiting(t *testing.T) {
	srv, _ := setupTestServer(t)

	clientIP := "203.0.113.42:50000" // Subnet 203.0.113.0/24

	// Exhaust burst of 2 tokens
	for i := 0; i < 2; i++ {
		req := httptest.NewRequest(http.MethodPost, "/api/v1/session", nil)
		req.RemoteAddr = clientIP
		w := httptest.NewRecorder()
		srv.Handler().ServeHTTP(w, req)
		if w.Code != http.StatusOK {
			t.Fatalf("request %d should succeed, got %d", i+1, w.Code)
		}
	}

	// 3rd request from same /24 should trigger 429
	reqOver := httptest.NewRequest(http.MethodPost, "/api/v1/session", nil)
	reqOver.RemoteAddr = "203.0.113.99:50001" // Different IP in same /24
	wOver := httptest.NewRecorder()
	srv.Handler().ServeHTTP(wOver, reqOver)

	if wOver.Code != http.StatusTooManyRequests {
		t.Errorf("expected 429 Too Many Requests for exhausted subnet, got %d", wOver.Code)
	}
	if wOver.Header().Get("Retry-After") != "60" {
		t.Errorf("expected Retry-After 60, got %s", wOver.Header().Get("Retry-After"))
	}

	// Different subnet 198.51.100.0/24 should still succeed (fairness)
	reqDiff := httptest.NewRequest(http.MethodPost, "/api/v1/session", nil)
	reqDiff.RemoteAddr = "198.51.100.10:50002"
	wDiff := httptest.NewRecorder()
	srv.Handler().ServeHTTP(wDiff, reqDiff)
	if wDiff.Code != http.StatusOK {
		t.Errorf("different subnet should succeed, got %d", wDiff.Code)
	}
}

// 7. Concurrent session limits
func TestConcurrentSessionLimits(t *testing.T) {
	srv, cfg := setupTestServer(t)

	// MaxConcurrentSessions is set to 2 in test setup
	// Manually acquire 2 connections
	if !srv.Limiter().AcquireConnection() {
		t.Fatal("failed to acquire 1st connection")
	}
	if !srv.Limiter().AcquireConnection() {
		t.Fatal("failed to acquire 2nd connection")
	}

	now := time.Now().Unix()
	claims := auth.SessionClaims{
		SessionID:      "conc-test",
		Subnet:         "sub",
		IssuedAt:       now,
		ExpiresAt:      now + 60,
		MaxDownBytes:   1024,
		MaxUpBytes:     1024,
		MaxDurationSec: 5,
	}
	token, _ := auth.GenerateToken(claims, cfg.HMACSecret)

	// 3rd concurrent request should receive 503 Service Unavailable
	req := httptest.NewRequest(http.MethodGet, "/api/v1/down?size=512", nil)
	req.Header.Set("X-NetDetect-Token", token)
	w := httptest.NewRecorder()
	srv.Handler().ServeHTTP(w, req)

	if w.Code != http.StatusServiceUnavailable {
		t.Errorf("expected 503 when concurrent cap reached, got %d", w.Code)
	}

	// Release 1 connection
	srv.Limiter().ReleaseConnection()

	// Should now succeed
	w2 := httptest.NewRecorder()
	srv.Handler().ServeHTTP(w2, req)
	if w2.Code != http.StatusOK {
		t.Errorf("expected 200 after releasing connection, got %d", w2.Code)
	}

	// Clean up second acquired connection
	srv.Limiter().ReleaseConnection()
}

// 8. Origin and CORS enforcement
func TestCORSEnforcement(t *testing.T) {
	srv, _ := setupTestServer(t)

	// Allowed origin: https://netdetect.org
	req := httptest.NewRequest(http.MethodOptions, "/health", nil)
	req.Header.Set("Origin", "https://netdetect.org")
	w := httptest.NewRecorder()
	srv.Handler().ServeHTTP(w, req)

	if w.Code != http.StatusNoContent {
		t.Errorf("expected 204 No Content for preflight, got %d", w.Code)
	}
	if w.Header().Get("Access-Control-Allow-Origin") != "https://netdetect.org" {
		t.Errorf("expected CORS origin https://netdetect.org, got %s", w.Header().Get("Access-Control-Allow-Origin"))
	}

	// Unauthorized origin: https://malicious-site.example
	reqBad := httptest.NewRequest(http.MethodOptions, "/health", nil)
	reqBad.Header.Set("Origin", "https://malicious-site.example")
	wBad := httptest.NewRecorder()
	srv.Handler().ServeHTTP(wBad, reqBad)

	if wBad.Code != http.StatusForbidden {
		t.Errorf("expected 403 Forbidden for disallowed origin, got %d", wBad.Code)
	}
}

// 9. Client disconnect handling
func TestClientDisconnectHandling(t *testing.T) {
	srv, cfg := setupTestServer(t)

	now := time.Now().Unix()
	claims := auth.SessionClaims{
		SessionID:      "disconnect-test",
		Subnet:         "sub",
		IssuedAt:       now,
		ExpiresAt:      now + 60,
		MaxDownBytes:   10 * 1024 * 1024,
		MaxUpBytes:     1024,
		MaxDurationSec: 5,
	}
	token, _ := auth.GenerateToken(claims, cfg.HMACSecret)

	ctx, cancel := context.WithCancel(context.Background())
	req := httptest.NewRequest(http.MethodGet, "/api/v1/down?size=10485760", nil).WithContext(ctx)
	req.Header.Set("X-NetDetect-Token", token)

	w := httptest.NewRecorder()

	// Cancel context immediately to simulate abrupt disconnect
	cancel()

	srv.Handler().ServeHTTP(w, req)

	// Server should abort without panic and release active connections
	if srv.Limiter().ActiveConnections() != 0 {
		t.Errorf("expected 0 active connections after disconnect, got %d", srv.Limiter().ActiveConnections())
	}
}

// 10. WebSocket authentication and origin verification
func TestWebSocketAuthAndOrigin(t *testing.T) {
	srv, cfg := setupTestServer(t)

	// A. Missing token rejected with 401
	reqNoToken := httptest.NewRequest(http.MethodGet, "/api/v1/ws", nil)
	reqNoToken.Header.Set("Upgrade", "websocket")
	reqNoToken.Header.Set("Connection", "Upgrade")
	reqNoToken.Header.Set("Origin", "https://netdetect.org")
	reqNoToken.Header.Set("Sec-WebSocket-Key", "dGhlIHNhbXBsZSBub25jZQ==")
	wNoToken := httptest.NewRecorder()
	srv.Handler().ServeHTTP(wNoToken, reqNoToken)
	if wNoToken.Code != http.StatusUnauthorized {
		t.Errorf("expected 401 for WebSocket without token, got %d", wNoToken.Code)
	}

	// B. Disallowed origin rejected with 403
	now := time.Now().Unix()
	claims := auth.SessionClaims{
		SessionID:      "ws-test",
		Subnet:         "sub",
		IssuedAt:       now,
		ExpiresAt:      now + 60,
		MaxDownBytes:   1024,
		MaxUpBytes:     1024,
		MaxDurationSec: 5,
	}
	token, _ := auth.GenerateToken(claims, cfg.HMACSecret)

	reqBadOrigin := httptest.NewRequest(http.MethodGet, "/api/v1/ws?token="+token, nil)
	reqBadOrigin.Header.Set("Upgrade", "websocket")
	reqBadOrigin.Header.Set("Connection", "Upgrade")
	reqBadOrigin.Header.Set("Origin", "https://attacker.example")
	reqBadOrigin.Header.Set("Sec-WebSocket-Key", "dGhlIHNhbXBsZSBub25jZQ==")
	wBadOrigin := httptest.NewRecorder()
	srv.Handler().ServeHTTP(wBadOrigin, reqBadOrigin)
	if wBadOrigin.Code != http.StatusForbidden {
		t.Errorf("expected 403 for WebSocket with invalid origin, got %d", wBadOrigin.Code)
	}
}

// 11. Tier validation and safety clamping
func TestTierValidation(t *testing.T) {
	srv, _ := setupTestServer(t)

	// A. Valid tier "standard"
	bodyStd := bytes.NewBufferString(`{"tier":"standard"}`)
	reqStd := httptest.NewRequest(http.MethodPost, "/api/v1/session", bodyStd)
	reqStd.RemoteAddr = "192.0.2.10:1234"
	wStd := httptest.NewRecorder()
	srv.Handler().ServeHTTP(wStd, reqStd)
	if wStd.Code != http.StatusOK {
		t.Fatalf("expected 200 for standard tier, got %d: %s", wStd.Code, wStd.Body.String())
	}

	// B. Invalid tier must be rejected with 400 Bad Request
	bodyBad := bytes.NewBufferString(`{"tier":"unlimited_hacked"}`)
	reqBad := httptest.NewRequest(http.MethodPost, "/api/v1/session", bodyBad)
	reqBad.RemoteAddr = "192.0.3.11:1234"
	wBad := httptest.NewRecorder()
	srv.Handler().ServeHTTP(wBad, reqBad)
	if wBad.Code != http.StatusBadRequest {
		t.Errorf("expected 400 Bad Request for invalid tier, got %d", wBad.Code)
	}

	// C. Malformed JSON must be rejected with 400
	bodyMalformed := bytes.NewBufferString(`{invalid-json`)
	reqMalformed := httptest.NewRequest(http.MethodPost, "/api/v1/session", bodyMalformed)
	reqMalformed.RemoteAddr = "192.0.4.12:1234"
	wMalformed := httptest.NewRecorder()
	srv.Handler().ServeHTTP(wMalformed, reqMalformed)
	if wMalformed.Code != http.StatusBadRequest {
		t.Errorf("expected 400 Bad Request for malformed JSON, got %d", wMalformed.Code)
	}
}

// 12. Cumulative session quota enforcement across multiple requests
func TestCumulativeSessionQuotaEnforcement(t *testing.T) {
	srv, cfg := setupTestServer(t)

	// Create session claims with 50 KB download quota and 20 KB upload quota
	now := time.Now().Unix()
	claims := auth.SessionClaims{
		SessionID:      "test-cumulative-session",
		Subnet:         "sub-cumulative",
		IssuedAt:       now,
		ExpiresAt:      now + 60,
		MaxDownBytes:   50 * 1024, // 50 KB
		MaxUpBytes:     20 * 1024, // 20 KB
		MaxDurationSec: 5,
	}

	// Pre-register session in the server's session tracker
	if err := srv.SessionTracker().Register(claims); err != nil {
		t.Fatalf("failed to register session in tracker: %v", err)
	}

	token, err := auth.GenerateToken(claims, cfg.HMACSecret)
	if err != nil {
		t.Fatalf("failed to generate token: %v", err)
	}

	// A. First download request: consume 30 KB
	req1 := httptest.NewRequest(http.MethodGet, "/api/v1/down?size=30720", nil)
	req1.Header.Set("X-NetDetect-Token", token)
	w1 := httptest.NewRecorder()
	srv.Handler().ServeHTTP(w1, req1)
	if w1.Code != http.StatusOK {
		t.Fatalf("first download failed: %d", w1.Code)
	}
	if w1.Body.Len() != 30720 {
		t.Fatalf("expected 30720 bytes, got %d", w1.Body.Len())
	}

	// B. Second download request: request 30 KB, but only 20 KB remains of the 50 KB quota!
	req2 := httptest.NewRequest(http.MethodGet, "/api/v1/down?size=30720", nil)
	req2.Header.Set("X-NetDetect-Token", token)
	w2 := httptest.NewRecorder()
	srv.Handler().ServeHTTP(w2, req2)
	if w2.Code != http.StatusOK {
		t.Fatalf("second download failed: %d", w2.Code)
	}
	// The stream must deliver at most the remaining 20 KB (20480 bytes)
	if w2.Body.Len() != 20480 {
		t.Fatalf("expected exactly 20480 remaining bytes, got %d", w2.Body.Len())
	}

	// C. Third download request: quota is completely exhausted (0 bytes left)
	req3 := httptest.NewRequest(http.MethodGet, "/api/v1/down?size=1024", nil)
	req3.Header.Set("X-NetDetect-Token", token)
	w3 := httptest.NewRecorder()
	srv.Handler().ServeHTTP(w3, req3)
	// Body should be 0 bytes because quota is exhausted
	if w3.Body.Len() != 0 {
		t.Errorf("expected 0 bytes for exhausted quota, got %d", w3.Body.Len())
	}

	// D. Uplink cumulative quota: 20 KB total quota
	// Upload 15 KB (15360 bytes)
	payload1 := make([]byte, 15360)
	upReq1 := httptest.NewRequest(http.MethodPost, "/api/v1/up", bytes.NewReader(payload1))
	upReq1.Header.Set("X-NetDetect-Token", token)
	upW1 := httptest.NewRecorder()
	srv.Handler().ServeHTTP(upW1, upReq1)
	if upW1.Code != http.StatusOK {
		t.Fatalf("expected 200 for upload 1, got %d", upW1.Code)
	}

	// Upload another 10 KB (10240 bytes) -> total 25 KB > 20 KB quota! Must return 413
	payload2 := make([]byte, 10240)
	upReq2 := httptest.NewRequest(http.MethodPost, "/api/v1/up", bytes.NewReader(payload2))
	upReq2.Header.Set("X-NetDetect-Token", token)
	upW2 := httptest.NewRecorder()
	srv.Handler().ServeHTTP(upW2, upReq2)
	if upW2.Code != http.StatusRequestEntityTooLarge {
		t.Errorf("expected 413 Payload Too Large when cumulative upload quota exceeded, got %d", upW2.Code)
	}
}

// 13. Security hardening edge cases: tampered tokens, expired tokens, origin validation
func TestSecurityHardeningEdgeCases(t *testing.T) {
	srv, cfg := setupTestServer(t)

	// A. Tampered Token Signature
	now := time.Now().Unix()
	claims := auth.SessionClaims{
		SessionID:      "tampered-test",
		Subnet:         "sub-tampered",
		IssuedAt:       now,
		ExpiresAt:      now + 60,
		MaxDownBytes:   1024 * 1024,
		MaxUpBytes:     512 * 1024,
		MaxDurationSec: 5,
	}
	validToken, err := auth.GenerateToken(claims, cfg.HMACSecret)
	if err != nil {
		t.Fatalf("failed to generate token: %v", err)
	}

	// Tamper with the signature portion
	parts := strings.Split(validToken, ".")
	tamperedToken := parts[0] + ".00112233445566778899aabbccddeeff"

	reqTampered := httptest.NewRequest(http.MethodGet, "/api/v1/down?size=1024", nil)
	reqTampered.Header.Set("X-NetDetect-Token", tamperedToken)
	wTampered := httptest.NewRecorder()
	srv.Handler().ServeHTTP(wTampered, reqTampered)
	if wTampered.Code != http.StatusUnauthorized {
		t.Errorf("expected 401 Unauthorized for tampered token signature, got %d", wTampered.Code)
	}

	// B. Expired Token
	expiredClaims := auth.SessionClaims{
		SessionID:      "expired-test",
		Subnet:         "sub-expired",
		IssuedAt:       now - 120,
		ExpiresAt:      now - 60, // expired 60 seconds ago
		MaxDownBytes:   1024 * 1024,
		MaxUpBytes:     512 * 1024,
		MaxDurationSec: 5,
	}
	expiredToken, _ := auth.GenerateToken(expiredClaims, cfg.HMACSecret)

	reqExpired := httptest.NewRequest(http.MethodGet, "/api/v1/down?size=1024", nil)
	reqExpired.Header.Set("X-NetDetect-Token", expiredToken)
	wExpired := httptest.NewRecorder()
	srv.Handler().ServeHTTP(wExpired, reqExpired)
	if wExpired.Code != http.StatusUnauthorized {
		t.Errorf("expected 401 Unauthorized for expired token, got %d", wExpired.Code)
	}

	// C. CORS Preflight Rejection for Disallowed Origin
	reqCORS := httptest.NewRequest(http.MethodOptions, "/api/v1/session", nil)
	reqCORS.Header.Set("Origin", "https://malicious-site.attacker.com")
	wCORS := httptest.NewRecorder()
	srv.Handler().ServeHTTP(wCORS, reqCORS)
	if wCORS.Code != http.StatusForbidden {
		t.Errorf("expected 403 Forbidden for disallowed CORS preflight origin, got %d", wCORS.Code)
	}

	// D. Excessive Session Request Body (> 4 KB)
	largeBody := bytes.NewBuffer(make([]byte, 10*1024)) // 10 KB payload
	reqLarge := httptest.NewRequest(http.MethodPost, "/api/v1/session", largeBody)
	wLarge := httptest.NewRecorder()
	srv.Handler().ServeHTTP(wLarge, reqLarge)
	if wLarge.Code != http.StatusBadRequest {
		t.Errorf("expected 400 Bad Request for oversized malformed body, got %d", wLarge.Code)
	}
}

func TestPhase411ProductionSecurityHardening(t *testing.T) {
	cfg := &config.Config{
		Port:                  "0",
		AllowedOrigins:        []string{"https://netdetect.org"},
		HMACSecret:            []byte("01234567890123456789012345678901"),
		MaxDownloadBytes:      1024 * 1024,
		MaxUploadBytes:        1024 * 1024,
		MaxDuration:           5 * time.Second,
		RateLimitPerHour:      10,
		RateLimitBurst:        1,
		MaxConcurrentSessions: 5,
		MaxRequestBodyBytes:   128, // Strict 128-byte limit for test
		TrustProxy:            false,
	}
	srv := server.New(cfg)
	defer func() {
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		_ = srv.Shutdown(ctx)
	}()

	// 1. Untrusted X-Forwarded-For must be ignored when TRUST_PROXY=false
	req1 := httptest.NewRequest(http.MethodPost, "/api/v1/session", strings.NewReader(`{"tier":"standard"}`))
	req1.RemoteAddr = "198.51.100.10:12345"
	req1.Header.Set("Origin", "https://netdetect.org")
	req1.Header.Set("X-Forwarded-For", "203.0.113.1")
	w1 := httptest.NewRecorder()
	srv.Handler().ServeHTTP(w1, req1)
	if w1.Code != http.StatusOK {
		t.Fatalf("expected first session 200 OK, got %d", w1.Code)
	}
	if expose := w1.Header().Get("Access-Control-Expose-Headers"); !strings.Contains(expose, "Retry-After") {
		t.Errorf("expected Access-Control-Expose-Headers to contain Retry-After, got %q", expose)
	}

	var sessResp struct {
		Token string `json:"token"`
	}
	_ = json.Unmarshal(w1.Body.Bytes(), &sessResp)

	// Second request from same RemoteAddr with spoofed X-Forwarded-For must still hit burst=1 rate limit
	req2 := httptest.NewRequest(http.MethodPost, "/api/v1/session", strings.NewReader(`{"tier":"standard"}`))
	req2.RemoteAddr = "198.51.100.10:12346"
	req2.Header.Set("Origin", "https://netdetect.org")
	req2.Header.Set("X-Forwarded-For", "203.0.113.99")
	w2 := httptest.NewRecorder()
	srv.Handler().ServeHTTP(w2, req2)
	if w2.Code != http.StatusTooManyRequests {
		t.Errorf("expected 429 when TRUST_PROXY=false ignores spoofed X-Forwarded-For, got %d", w2.Code)
	}

	// 2. MAX_REQUEST_BODY_BYTES must be enforced on /api/v1/up
	oversized := bytes.Repeat([]byte("a"), 64*1024)
	reqUp := httptest.NewRequest(http.MethodPost, "/api/v1/up", bytes.NewReader(oversized))
	reqUp.Header.Set("X-NetDetect-Token", sessResp.Token)
	wUp := httptest.NewRecorder()
	srv.Handler().ServeHTTP(wUp, reqUp)
	if wUp.Code != http.StatusRequestEntityTooLarge {
		t.Errorf("expected 413 Payload Too Large for body > MAX_REQUEST_BODY_BYTES, got %d", wUp.Code)
	}
}
