package webrtc

import (
	"encoding/json"
	"io"
	"net/http"

	"netdetect-node/internal/config"
	"netdetect-node/internal/handlers"
	"netdetect-node/internal/session"
)

type offerRequest struct {
	Type string `json:"type"` // "offer"
	SDP  string `json:"sdp"`
}

type answerResponse struct {
	Type string `json:"type"` // "answer"
	SDP  string `json:"sdp"`
}

// OfferHandler handles incoming WebRTC SDP offers and returns the negotiated SDP answer.
func OfferHandler(cfg *config.Config, tracker *session.Tracker, mgr *Manager) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			w.Header().Set("Allow", "POST")
			http.Error(w, "Method Not Allowed", http.StatusMethodNotAllowed)
			return
		}

		claims, err := handlers.ExtractAndValidateToken(r, cfg.HMACSecret)
		if err != nil {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusUnauthorized)
			_ = json.NewEncoder(w).Encode(map[string]string{
				"error":   "Unauthorized",
				"message": err.Error(),
			})
			return
		}

		// Ensure session is recognized and active
		tracker.EnsureRegistered(claims)

		// Limit SDP offer body size to 64 KB to prevent resource exhaustion attacks
		var req offerRequest
		if err := json.NewDecoder(io.LimitReader(r.Body, 64*1024)).Decode(&req); err != nil {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusBadRequest)
			_ = json.NewEncoder(w).Encode(map[string]string{
				"error":   "Bad Request",
				"message": "Malformed JSON payload in WebRTC offer",
			})
			return
		}

		if req.Type != "offer" || req.SDP == "" {
			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusBadRequest)
			_ = json.NewEncoder(w).Encode(map[string]string{
				"error":   "Bad Request",
				"message": "Type must be 'offer' and SDP cannot be empty",
			})
			return
		}

		answerSDP, err := mgr.HandleOffer(claims.SessionID, req.SDP)
		if err != nil {
			if err == ErrMaxWebRTCSessions {
				w.Header().Set("Retry-After", "5")
				w.Header().Set("Content-Type", "application/json")
				w.WriteHeader(http.StatusServiceUnavailable)
				_ = json.NewEncoder(w).Encode(map[string]string{
					"error":   "Capacity Exceeded",
					"message": "WebRTC diagnostic slots are currently full",
				})
				return
			}

			w.Header().Set("Content-Type", "application/json")
			w.WriteHeader(http.StatusBadRequest)
			_ = json.NewEncoder(w).Encode(map[string]string{
				"error":   "WebRTC Negotiation Failed",
				"message": err.Error(),
			})
			return
		}

		w.Header().Set("Content-Type", "application/json")
		w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate")
		w.WriteHeader(http.StatusOK)

		_ = json.NewEncoder(w).Encode(answerResponse{
			Type: "answer",
			SDP:  answerSDP,
		})
	}
}

