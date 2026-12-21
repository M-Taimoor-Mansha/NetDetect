package config

import (
	"testing"
	"time"
)

func TestLoadFromEnvDefaults(t *testing.T) {
	t.Setenv("PORT", "")
	t.Setenv("ALLOWED_ORIGINS", "")
	t.Setenv("HMAC_SECRET", "")
	t.Setenv("MAX_DOWNLOAD_BYTES", "")
	t.Setenv("MAX_UPLOAD_BYTES", "")
	t.Setenv("MAX_DURATION_MS", "")
	t.Setenv("RATE_LIMIT_PER_HOUR", "")
	t.Setenv("RATE_LIMIT_BURST", "")
	t.Setenv("MAX_CONCURRENT_SESSIONS", "")
	t.Setenv("MAX_REQUEST_BODY_BYTES", "")

	cfg, err := LoadFromEnv()
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}

	if cfg.MaxDuration != 30*time.Second {
		t.Errorf("expected default MaxDuration 30s, got %v", cfg.MaxDuration)
	}
	if cfg.MaxDownloadBytes != 100*1024*1024 {
		t.Errorf("expected default MaxDownloadBytes 100 MiB, got %d", cfg.MaxDownloadBytes)
	}
	if cfg.MaxUploadBytes != 50*1024*1024 {
		t.Errorf("expected default MaxUploadBytes 50 MiB, got %d", cfg.MaxUploadBytes)
	}
	if cfg.RateLimitPerHour != 60 {
		t.Errorf("expected default RateLimitPerHour 60, got %d", cfg.RateLimitPerHour)
	}
	if cfg.RateLimitBurst != 10 {
		t.Errorf("expected default RateLimitBurst 10, got %d", cfg.RateLimitBurst)
	}
	if cfg.MaxConcurrentSessions != 100 {
		t.Errorf("expected default MaxConcurrentSessions 100, got %d", cfg.MaxConcurrentSessions)
	}
	if cfg.MaxRequestBodyBytes != 100*1024*1024 {
		t.Errorf("expected default MaxRequestBodyBytes 100 MiB, got %d", cfg.MaxRequestBodyBytes)
	}
}

func TestLoadFromEnvExplicitAndInvalidValues(t *testing.T) {
	t.Setenv("MAX_DURATION_MS", "45000")
	t.Setenv("MAX_DOWNLOAD_BYTES", "20971520")
	t.Setenv("MAX_UPLOAD_BYTES", "10485760")
	t.Setenv("RATE_LIMIT_PER_HOUR", "120")
	t.Setenv("RATE_LIMIT_BURST", "20")
	t.Setenv("MAX_CONCURRENT_SESSIONS", "50")
	t.Setenv("HMAC_SECRET", "0123456789abcdef0123456789abcdef")

	cfg, err := LoadFromEnv()
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}

	if cfg.MaxDuration != 45*time.Second {
		t.Errorf("expected MaxDuration 45s, got %v", cfg.MaxDuration)
	}
	if cfg.MaxDownloadBytes != 20971520 || cfg.MaxUploadBytes != 10485760 {
		t.Errorf("expected explicit byte caps, got down=%d up=%d", cfg.MaxDownloadBytes, cfg.MaxUploadBytes)
	}
	if cfg.RateLimitPerHour != 120 || cfg.RateLimitBurst != 20 || cfg.MaxConcurrentSessions != 50 {
		t.Errorf("expected explicit limits, got rph=%d burst=%d conc=%d", cfg.RateLimitPerHour, cfg.RateLimitBurst, cfg.MaxConcurrentSessions)
	}

	// Invalid values (0, negative, non-numeric) must fall back to defaults
	t.Setenv("MAX_DURATION_MS", "-100")
	t.Setenv("MAX_DOWNLOAD_BYTES", "0")
	t.Setenv("RATE_LIMIT_PER_HOUR", "invalid")

	cfgFallback, err := LoadFromEnv()
	if err != nil {
		t.Fatalf("expected no error on invalid numeric fallback, got %v", err)
	}
	if cfgFallback.MaxDuration != 30*time.Second {
		t.Errorf("expected fallback MaxDuration 30s, got %v", cfgFallback.MaxDuration)
	}
	if cfgFallback.MaxDownloadBytes != 100*1024*1024 {
		t.Errorf("expected fallback MaxDownloadBytes 100 MiB, got %d", cfgFallback.MaxDownloadBytes)
	}
	if cfgFallback.RateLimitPerHour != 60 {
		t.Errorf("expected fallback RateLimitPerHour 60, got %d", cfgFallback.RateLimitPerHour)
	}

	// Short HMAC_SECRET must fail validation
	t.Setenv("HMAC_SECRET", "too-short")
	if _, err := LoadFromEnv(); err == nil {
		t.Errorf("expected error for HMAC_SECRET shorter than 32 chars")
	}
}

func TestLoadFromEnvProductionAndWebRTCValidation(t *testing.T) {
	t.Setenv("NETDETECT_ENV", "production")
	t.Setenv("HMAC_SECRET", "")
	t.Setenv("ALLOWED_ORIGINS", "https://netdetect.org")
	if _, err := LoadFromEnv(); err == nil {
		t.Errorf("expected error in production mode when HMAC_SECRET is missing")
	}

	t.Setenv("HMAC_SECRET", "0123456789abcdef0123456789abcdef")
	t.Setenv("ALLOWED_ORIGINS", "http://localhost:5173")
	if _, err := LoadFromEnv(); err == nil {
		t.Errorf("expected error in production mode when ALLOWED_ORIGINS contains localhost")
	}

	t.Setenv("ALLOWED_ORIGINS", "*")
	if _, err := LoadFromEnv(); err == nil {
		t.Errorf("expected error in production mode when ALLOWED_ORIGINS contains wildcard *")
	}

	t.Setenv("ALLOWED_ORIGINS", "https://netdetect.org")
	t.Setenv("WEBRTC_UDP_MIN_PORT", "10100")
	t.Setenv("WEBRTC_UDP_MAX_PORT", "10000")
	if _, err := LoadFromEnv(); err == nil {
		t.Errorf("expected error when WEBRTC_UDP_MIN_PORT > WEBRTC_UDP_MAX_PORT")
	}

	t.Setenv("WEBRTC_UDP_MIN_PORT", "10000")
	t.Setenv("WEBRTC_UDP_MAX_PORT", "10100")
	t.Setenv("WEBRTC_PUBLIC_IP", "not-an-ip")
	if _, err := LoadFromEnv(); err == nil {
		t.Errorf("expected error for invalid WEBRTC_PUBLIC_IP")
	}

	t.Setenv("WEBRTC_PUBLIC_IP", "203.0.113.10")
	t.Setenv("STUN_SERVERS", "stun:stun.example.com:3478")
	t.Setenv("TRUST_PROXY", "true")
	cfg, err := LoadFromEnv()
	if err != nil {
		t.Fatalf("expected valid production config, got %v", err)
	}
	if !cfg.TrustProxy || cfg.WebRTCUDPMinPort != 10000 || cfg.WebRTCUDPMaxPort != 10100 || cfg.WebRTCPublicIP != "203.0.113.10" {
		t.Errorf("unexpected parsed production WebRTC/proxy fields: %+v", cfg)
	}
}
