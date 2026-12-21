package middleware

import (
	"net/http"
	"strings"
)

// CORS returns a middleware handler that strictly enforces origin validation.
func CORS(allowedOrigins []string) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			origin := r.Header.Get("Origin")

			// Check if origin matches any allowed origin or if wildcard is explicitly enabled
			allowed := false
			matchedOrigin := ""

			for _, ao := range allowedOrigins {
				if ao == "*" {
					allowed = true
					matchedOrigin = "*"
					break
				}
				if origin != "" && strings.EqualFold(ao, origin) {
					allowed = true
					matchedOrigin = origin
					break
				}
			}

			if allowed {
				w.Header().Set("Access-Control-Allow-Origin", matchedOrigin)
				w.Header().Set("Access-Control-Allow-Methods", "GET, POST, HEAD, OPTIONS")
				w.Header().Set("Access-Control-Allow-Headers", "Content-Type, X-NetDetect-Token, Authorization")
				w.Header().Set("Access-Control-Expose-Headers", "Retry-After")
				w.Header().Set("Access-Control-Max-Age", "86400")
				w.Header().Set("Vary", "Origin")
			}

			// Handle preflight requests
			if r.Method == http.MethodOptions {
				if !allowed && origin != "" {
					http.Error(w, "Forbidden origin", http.StatusForbidden)
					return
				}
				w.WriteHeader(http.StatusNoContent)
				return
			}

			next.ServeHTTP(w, r)
		})
	}
}

