package config

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"
)

// Config holds the server runtime configuration.
type Config struct {
	Port                  string
	AllowedOrigins        []string
	HMACSecret            []byte
	MaxDownloadBytes      int64
	MaxUploadBytes        int64
	MaxDuration           time.Duration
	RateLimitPerHour      int
	RateLimitBurst        int
	MaxConcurrentSessions int
	MaxRequestBodyBytes   int64
	TrustProxy            bool
	EphemeralSecret       bool
}

// LoadFromEnv loads configuration from environment variables with sensible defaults.
func LoadFromEnv() (*Config, error) {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	originsStr := os.Getenv("ALLOWED_ORIGINS")
	if originsStr == "" {
		originsStr = "http://localhost:5173,http://localhost:4173,http://localhost:3000,https://netdetect.org"
	}
	rawOrigins := strings.Split(originsStr, ",")
	allowedOrigins := make([]string, 0, len(rawOrigins))
	for _, o := range rawOrigins {
		trimmed := strings.TrimSpace(o)
		if trimmed != "" {
			allowedOrigins = append(allowedOrigins, trimmed)
		}
	}

	rawSecret := os.Getenv("HMAC_SECRET")
	var hmacSecret []byte
	ephemeralSecret := false
	if rawSecret != "" {
		hmacSecret = []byte(rawSecret)
		if len(hmacSecret) < 32 {
			return nil, fmt.Errorf("HMAC_SECRET must be at least 32 characters long for security")
		}
	} else {
		// Generate an ephemeral secret for local development/testing if not provided.
		// Logs will indicate that this is an ephemeral secret.
		ephemeral := make([]byte, 32)
		if _, err := rand.Read(ephemeral); err != nil {
			return nil, fmt.Errorf("failed to generate ephemeral HMAC secret: %w", err)
		}
		hmacSecret = ephemeral
		ephemeralSecret = true
	}

	maxDownBytes := parseEnvInt64("MAX_DOWNLOAD_BYTES", 100*1024*1024)   // 100 MB default cap
	maxUpBytes := parseEnvInt64("MAX_UPLOAD_BYTES", 50*1024*1024)        // 50 MB default cap
	maxDurationMs := parseEnvInt64("MAX_DURATION_MS", 30000)             // 30 seconds default max (covers 7s DL + 7s UL + ~4s WebRTC + margin)
	rateLimitPerHour := parseEnvInt("RATE_LIMIT_PER_HOUR", 60)           // 60 sessions per hour per /24
	rateLimitBurst := parseEnvInt("RATE_LIMIT_BURST", 10)                // burst of 10
	maxConcurrent := parseEnvInt("MAX_CONCURRENT_SESSIONS", 100)         // 100 active connections
	maxReqBody := parseEnvInt64("MAX_REQUEST_BODY_BYTES", 100*1024*1024) // 100 MB max request body
	trustProxy := strings.EqualFold(os.Getenv("TRUST_PROXY"), "true")

	return &Config{
		Port:                  port,
		AllowedOrigins:        allowedOrigins,
		HMACSecret:            hmacSecret,
		MaxDownloadBytes:      maxDownBytes,
		MaxUploadBytes:        maxUpBytes,
		MaxDuration:           time.Duration(maxDurationMs) * time.Millisecond,
		RateLimitPerHour:      rateLimitPerHour,
		RateLimitBurst:        rateLimitBurst,
		MaxConcurrentSessions: maxConcurrent,
		MaxRequestBodyBytes:   maxReqBody,
		TrustProxy:            trustProxy,
		EphemeralSecret:       ephemeralSecret,
	}, nil
}

// GetHMACSecretHex returns the hex representation of the secret (for test introspection only).
func (c *Config) GetHMACSecretHex() string {
	return hex.EncodeToString(c.HMACSecret)
}

func parseEnvInt(key string, defaultVal int) int {
	v := os.Getenv(key)
	if v == "" {
		return defaultVal
	}
	n, err := strconv.Atoi(v)
	if err != nil || n <= 0 {
		return defaultVal
	}
	return n
}

func parseEnvInt64(key string, defaultVal int64) int64 {
	v := os.Getenv(key)
	if v == "" {
		return defaultVal
	}
	n, err := strconv.ParseInt(v, 10, 64)
	if err != nil || n <= 0 {
		return defaultVal
	}
	return n
}

