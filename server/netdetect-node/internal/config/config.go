package config

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"net"
	"os"
	"strconv"
	"strings"
	"time"
)

// Config holds the server runtime configuration.
type Config struct {
	NetDetectEnv          string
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
	STUNServers           []string
	WebRTCUDPMinPort      uint16
	WebRTCUDPMaxPort      uint16
	WebRTCPublicIP        string
}

// LoadFromEnv loads configuration from environment variables with sensible defaults.
func LoadFromEnv() (*Config, error) {
	netdetectEnv := strings.ToLower(strings.TrimSpace(os.Getenv("NETDETECT_ENV")))
	isProd := netdetectEnv == "production"

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	portNum, portErr := strconv.Atoi(port)
	if portErr != nil || portNum < 1 || portNum > 65535 {
		return nil, fmt.Errorf("invalid PORT %q: must be between 1 and 65535", port)
	}

	originsStr := os.Getenv("ALLOWED_ORIGINS")
	if originsStr == "" {
		if isProd {
			return nil, fmt.Errorf("ALLOWED_ORIGINS must be explicitly set when NETDETECT_ENV=production")
		}
		originsStr = "http://localhost:5173,http://localhost:4173,http://localhost:3000,https://netdetect.org"
	}
	rawOrigins := strings.Split(originsStr, ",")
	allowedOrigins := make([]string, 0, len(rawOrigins))
	for _, o := range rawOrigins {
		trimmed := strings.TrimSpace(o)
		if trimmed != "" {
			if isProd && (trimmed == "*" || strings.Contains(strings.ToLower(trimmed), "localhost") || strings.Contains(trimmed, "127.0.0.1")) {
				return nil, fmt.Errorf("disallowed origin %q in ALLOWED_ORIGINS when NETDETECT_ENV=production", trimmed)
			}
			allowedOrigins = append(allowedOrigins, trimmed)
		}
	}
	if len(allowedOrigins) == 0 {
		return nil, fmt.Errorf("ALLOWED_ORIGINS must contain at least one valid origin")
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
		if isProd {
			return nil, fmt.Errorf("HMAC_SECRET is required when NETDETECT_ENV=production")
		}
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

	var stunServers []string
	if stunEnv := strings.TrimSpace(os.Getenv("STUN_SERVERS")); stunEnv != "" {
		for _, s := range strings.Split(stunEnv, ",") {
			if trimmed := strings.TrimSpace(s); trimmed != "" {
				stunServers = append(stunServers, trimmed)
			}
		}
	}

	udpMinStr := strings.TrimSpace(os.Getenv("WEBRTC_UDP_MIN_PORT"))
	udpMaxStr := strings.TrimSpace(os.Getenv("WEBRTC_UDP_MAX_PORT"))
	var udpMinPort, udpMaxPort uint16
	if udpMinStr != "" || udpMaxStr != "" {
		minVal, err1 := strconv.Atoi(udpMinStr)
		maxVal, err2 := strconv.Atoi(udpMaxStr)
		if err1 != nil || err2 != nil || minVal < 1 || maxVal > 65535 || minVal > maxVal {
			return nil, fmt.Errorf("invalid WEBRTC_UDP_MIN_PORT/MAX_PORT (%q, %q): must be 1..65535 with min <= max", udpMinStr, udpMaxStr)
		}
		udpMinPort = uint16(minVal)
		udpMaxPort = uint16(maxVal)
	}

	webrtcPublicIP := strings.TrimSpace(os.Getenv("WEBRTC_PUBLIC_IP"))
	if webrtcPublicIP != "" && net.ParseIP(webrtcPublicIP) == nil {
		return nil, fmt.Errorf("invalid WEBRTC_PUBLIC_IP %q: must be a valid IPv4 or IPv6 address", webrtcPublicIP)
	}

	return &Config{
		NetDetectEnv:          netdetectEnv,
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
		STUNServers:           stunServers,
		WebRTCUDPMinPort:      udpMinPort,
		WebRTCUDPMaxPort:      udpMaxPort,
		WebRTCPublicIP:        webrtcPublicIP,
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
