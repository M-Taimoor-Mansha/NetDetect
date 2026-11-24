package handlers

import (
	"encoding/json"
	"io"
	"net/http"
	"time"

	"netdetect-node/internal/auth"
	"netdetect-node/internal/config"
	"netdetect-node/internal/middleware"
	"netdetect-node/internal/session"
)

type sessionRequest struct {
	Tier string `json:"tier"` // "", "standard", "high", "gigabit"
}

type sessionResponse struct {
	Token            string `json:"token"`
	ExpiresInSeconds int    `json:"expires_in"`
	MaxDownloadBytes int64  `json:"max_download_bytes"`
	MaxUploadBytes   int64  `json:"max_upload_bytes"`
	MaxDurationMs    int64  `json:"max_duration_ms"`
}

// Decimal byte constants (1 MB = 1,000,000 bytes)
const (
	DecimalMB int64 = 1_000_000
	DecimalGB int64 = 1_000_000_000
)

// SessionHandler issues cryptographically signed session tokens for verified diagnostic runs
// and registers them with the server-side cumulative quota tracker.
func SessionHandler(cfg *config.Config, limiter *middleware.SubnetRateLimiter, tracker *session.Tracker) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", "POST")
			http.Error(w, "Method Not Allowed", http.StatusMethodNotAllowed)
			return
		}

		subnetHash := limiter.GetMaskedSubnetHash(r)

		// Enforce subnet token bucket rate limiting
		if !limiter.Allow(subnetHash) {
			w.Header().Set("Retry-After", "60")
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusTooManyRequests)
			_ = json.NewEncoder(w).Encode(map[string]string{
				"error":   "Rate limit exceeded for your network subnet",
				"message": "Too many measurement sessions initiated. Please wait before retrying.",
			})
			return
		}

		// Enforce server-side concurrency cap
		if limiter.ActiveConnections() >= cfg.MaxConcurrentSessions {
			w.Header().Set("Retry-After", "10")
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusServiceUnavailable)
			_ = json.NewEncoder(w).Encode(map[string]string{
				"error":   "Server capacity reached",
				"message": "All diagnostic measurement slots are currently in use. Please retry in a few moments.",
			})
			return
		}

		// Optional requested speed tier (safely clamped to server-configured ceiling)
		var sReq sessionRequest
		if r.Body != nil && r.ContentLength > 0 {
			if err := json.NewDecoder(io.LimitReader(r.Body, 4096)).Decode(&sReq); err != nil && err != io.EOF {
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(http.StatusBadRequest)
				_ = json.NewEncoder(w).Encode(map[string]string{
					"error":   "Bad Request",
					"message": "Malformed JSON payload in session request",
				})
				return
			}
		}

		// Validate requested tier strictly
		var maxDown int64
		var maxUp int64

		switch sReq.Tier {
		case "", "standard":
			maxDown = 100 * DecimalMB // 100 MB decimal
			maxUp = 50 * DecimalMB    // 50 MB decimal
		case "high":
			maxDown = 350 * DecimalMB // 350 MB decimal
			maxUp = 150 * DecimalMB   // 150 MB decimal
		case "gigabit":
			// 1 Gbps transfers ~1.25 GB in 10s (125 MB/s * 10s)
			maxDown = 1250 * DecimalMB // 1.25 GB decimal
			maxUp = 500 * DecimalMB    // 500 MB decimal
		default:
			// Reject unknown or invalid tier values
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusBadRequest)
			_ = json.NewEncoder(w).Encode(map[string]string{
				"error":   "Invalid speed tier",
				"message": "Tier must be one of: standard, high, gigabit",
			})
			return
		}

		// Hard clamp: Never allow a client parameter to override server safety limits
		if maxDown > cfg.MaxDownloadBytes {
			maxDown = cfg.MaxDownloadBytes
		}
		if maxUp > cfg.MaxUploadBytes {
			maxUp = cfg.MaxUploadBytes
		}

		now := time.Now().Unix()
		tokenLifespan := 60 // 60 seconds token lifespan

		claims := auth.SessionClaims{
			SessionID:      auth.GenerateSessionID(),
			Subnet:         subnetHash,
			IssuedAt:       now,
			ExpiresAt:      now + int64(tokenLifespan),
			MaxDownBytes:   maxDown,
			MaxUpBytes:     maxUp,
			MaxDurationSec: int(cfg.MaxDuration.Seconds()),
		}

		// Register session in cumulative tracker
		if err := tracker.Register(claims); err != nil {
			if err == session.ErrRegistryCapacityFull {
				w.Header().Set("Retry-After", "5")
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(http.StatusServiceUnavailable)
				_ = json.NewEncoder(w).Encode(map[string]string{
					"error":   "Server session capacity reached",
					"message": "Maximum active diagnostic sessions tracked. Please retry momentarily.",
				})
				return
			}
			http.Error(w, "Failed to register session", http.StatusInternalServerError)
			return
		}

		tokenStr, err := auth.GenerateToken(claims, cfg.HMACSecret)
		if err != nil {
			http.Error(w, "Internal token generation failure", http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate")
		w.WriteHeader(http.StatusOK)

		_ = json.NewEncoder(w).Encode(sessionResponse{
			Token:            tokenStr,
			ExpiresInSeconds: tokenLifespan,
			MaxDownloadBytes: claims.MaxDownBytes,
			MaxUploadBytes:   claims.MaxUpBytes,
			MaxDurationMs:    cfg.MaxDuration.Milliseconds(),
		})
	}
}

// ExtractAndValidateToken extracts the token from headers or query parameters and validates it.
func ExtractAndValidateToken(r *http.Request, secret []byte) (*auth.SessionClaims, error) {
	tokenStr := r.Header.Get("X-NetDetect-Token")
	if tokenStr == "" {
		tokenStr = r.URL.Query().Get("token")
	}
	if tokenStr == "" {
		authHdr := r.Header.Get("Authorization")
		if len(authHdr) > 7 && authHdr[:7] == "Bearer " {
			tokenStr = authHdr[7:]
		}
	}

	if tokenStr == "" {
		return nil, auth.ErrInvalidFormat
	}

	return auth.ValidateToken(tokenStr, secret)
}
