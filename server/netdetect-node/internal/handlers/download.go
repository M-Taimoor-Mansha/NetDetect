package handlers

import (
	"crypto/rand"
	"net/http"
	"strconv"
	"time"

	"netdetect-node/internal/config"
	"netdetect-node/internal/middleware"
	"netdetect-node/internal/session"
)

const chunkSize = 64 * 1024 // 64 KB per stream write chunk

// staticRandomChunk is pre-allocated high-entropy data that cannot be compressed.
var staticRandomChunk []byte

func init() {
	staticRandomChunk = make([]byte, chunkSize)
	_, _ = rand.Read(staticRandomChunk)
}

// DownloadHandler serves controlled streaming binary data for bandwidth measurement.
// It enforces both server-wide concurrency and per-session cumulative byte & worker limits.
func DownloadHandler(cfg *config.Config, limiter *middleware.SubnetRateLimiter, tracker *session.Tracker) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.Header().Set("Allow", "GET, HEAD")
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

		// Acquire session-level worker slot (max 8 concurrent workers per session)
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

		// Acquire server-wide connection slot
		if !limiter.AcquireConnection() {
			w.Header().Set("Retry-After", "5")
			http.Error(w, "Server concurrent connection capacity reached", http.StatusServiceUnavailable)
			return
		}
		defer limiter.ReleaseConnection()

		// Server strictly controls the ceiling
		maxAllowedBytes := claims.MaxDownBytes
		if maxAllowedBytes <= 0 || maxAllowedBytes > cfg.MaxDownloadBytes {
			maxAllowedBytes = cfg.MaxDownloadBytes
		}

		targetBytes := maxAllowedBytes
		if sizeParam := r.URL.Query().Get("size"); sizeParam != "" {
			if requested, parseErr := strconv.ParseInt(sizeParam, 10, 64); parseErr == nil && requested > 0 {
				if requested < targetBytes {
					targetBytes = requested
				}
			}
		}

		// Calculate hard deadline
		maxDuration := cfg.MaxDuration
		if claims.MaxDurationSec > 0 && time.Duration(claims.MaxDurationSec)*time.Second < maxDuration {
			maxDuration = time.Duration(claims.MaxDurationSec) * time.Second
		}
		deadline := time.Now().Add(maxDuration)

		// Set anti-caching and binary streaming headers
		w.Header().Set("Content-Type", "application/octet-stream")
		w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
		w.Header().Set("Pragma", "no-cache")
		w.Header().Set("Expires", "0")
		w.Header().Set("Content-Disposition", `attachment; filename="netdetect-down.bin"`)
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Content-Length", strconv.FormatInt(targetBytes, 10))
		w.WriteHeader(http.StatusOK)

		if r.Method == http.MethodHead {
			return
		}

		flusher, _ := w.(http.Flusher)
		ctx := r.Context()

		var bytesSent int64
		for bytesSent < targetBytes {
			select {
			case <-ctx.Done():
				// Client disconnected or cancelled request
				return
			default:
			}

			if time.Now().After(deadline) {
				// Hard session duration reached
				return
			}

			toWrite := int64(chunkSize)
			if remaining := targetBytes - bytesSent; remaining < toWrite {
				toWrite = remaining
			}

			// Acquire quota atomically from the cumulative session tracker
			allocated, allocErr := tracker.AcquireDownloadChunk(claims.SessionID, toWrite)
			if allocErr != nil || allocated <= 0 {
				// Session cumulative quota reached or session expired
				return
			}

			n, writeErr := w.Write(staticRandomChunk[:allocated])
			if writeErr != nil {
				// Refund any allocated bytes that could not be written to socket
				if int64(n) < allocated {
					tracker.RefundDownload(claims.SessionID, allocated-int64(n))
				}
				return
			}
			bytesSent += int64(n)

			if flusher != nil && bytesSent%(256*1024) == 0 {
				flusher.Flush()
			}
		}

		if flusher != nil {
			flusher.Flush()
		}
	}
}
