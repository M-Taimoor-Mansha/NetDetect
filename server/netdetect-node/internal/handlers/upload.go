package handlers

import (
	"encoding/json"
	"io"
	"net/http"
	"time"

	"netdetect-node/internal/config"
	"netdetect-node/internal/middleware"
	"netdetect-node/internal/session"
)

type uploadResponse struct {
	Status        string `json:"status"`
	BytesReceived int64  `json:"bytes_received"`
	DurationMs    int64  `json:"duration_ms"`
}

// UploadHandler consumes incoming binary streams into a null sink to measure uplink throughput.
// It enforces cumulative server-side session upload quotas across all workers and requests.
// No uploaded payload is ever saved to disk or retained in memory.
func UploadHandler(cfg *config.Config, limiter *middleware.SubnetRateLimiter, tracker *session.Tracker) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", "POST")
			http.Error(w, "Method Not Allowed", http.StatusMethodNotAllowed)
			return
		}

		claims, err := ExtractAndValidateToken(r, cfg.HMACSecret)
		if err != nil {
			http.Error(w, "Unauthorized: "+err.Error(), http.StatusUnauthorized)
			return
		}

		// Ensure session is tracked
		tracker.EnsureRegistered(claims)

		// Acquire session-level worker slot
		releaseWorker, workerErr := tracker.AcquireWorker(claims.SessionID)
		if workerErr != nil {
			if workerErr == session.ErrMaxWorkersExceeded {
				w.Header().Set("Retry-After", "1")
				http.Error(w, "Session maximum concurrent workers reached", http.StatusTooManyRequests)
				return
			}
			if workerErr == session.ErrSessionExpired {
				http.Error(w, "Session expired", http.StatusUnauthorized)
				return
			}
			http.Error(w, "Session error: "+workerErr.Error(), http.StatusBadRequest)
			return
		}
		defer releaseWorker()

		if !limiter.AcquireConnection() {
			w.Header().Set("Retry-After", "5")
			http.Error(w, "Server concurrent connection capacity reached", http.StatusServiceUnavailable)
			return
		}
		defer limiter.ReleaseConnection()

		maxAllowedBytes := claims.MaxUpBytes
		if maxAllowedBytes <= 0 || maxAllowedBytes > cfg.MaxUploadBytes {
			maxAllowedBytes = cfg.MaxUploadBytes
		}

		// Quick check on Content-Length header, but NEVER trust it as the sole enforcement mechanism
		if r.ContentLength > maxAllowedBytes {
			http.Error(w, "Payload Too Large: Content-Length exceeds session quota", http.StatusRequestEntityTooLarge)
			return
		}

		maxDuration := cfg.MaxDuration
		if claims.MaxDurationSec > 0 && time.Duration(claims.MaxDurationSec)*time.Second < maxDuration {
			maxDuration = time.Duration(claims.MaxDurationSec) * time.Second
		}
		deadline := time.Now().Add(maxDuration)
		_ = http.NewResponseController(w).SetReadDeadline(deadline)

		startTime := time.Now()
		var bytesRead int64
		buf := make([]byte, 32*1024) // 32 KB reusable discard buffer
		ctx := r.Context()

		for {
			select {
			case <-ctx.Done():
				// Client disconnected early
				return
			default:
			}

			if time.Now().After(deadline) {
				// Upload session duration limit reached
				break
			}

			n, readErr := r.Body.Read(buf)
			if n > 0 {
				bytesRead += int64(n)
				if cfg.MaxRequestBodyBytes > 0 && bytesRead > cfg.MaxRequestBodyBytes {
					http.Error(w, "Payload Too Large: request body exceeded maximum allowed size", http.StatusRequestEntityTooLarge)
					return
				}

				// Enforce cumulative session quota dynamically on the fly
				if err := tracker.RecordUpload(claims.SessionID, int64(n)); err != nil {
					http.Error(w, "Payload Too Large: bytes received exceeded session cumulative quota", http.StatusRequestEntityTooLarge)
					return
				}
			}

			if readErr != nil {
				if readErr == io.EOF {
					break
				}
				// Client disconnect or socket error
				return
			}
		}

		elapsed := time.Since(startTime)

		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate")
		w.WriteHeader(http.StatusOK)

		_ = json.NewEncoder(w).Encode(uploadResponse{
			Status:        "ok",
			BytesReceived: bytesRead,
			DurationMs:    elapsed.Milliseconds(),
		})
	}
}
