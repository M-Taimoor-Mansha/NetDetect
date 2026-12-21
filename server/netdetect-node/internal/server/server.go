package server

import (
	"context"
	"net/http"
	"time"

	"netdetect-node/internal/config"
	"netdetect-node/internal/handlers"
	"netdetect-node/internal/middleware"
	"netdetect-node/internal/session"
	"netdetect-node/internal/webrtc"
)

// Server encapsulates the NetDetect diagnostic measurement server instance.
type Server struct {
	cfg            *config.Config
	limiter        *middleware.SubnetRateLimiter
	sessionTracker *session.Tracker
	webrtcMgr      *webrtc.Manager
	mux            *http.ServeMux
	httpSrv        *http.Server
}

// New creates and configures a new NetDetect measurement server.
func New(cfg *config.Config) *Server {
	limiter := middleware.NewSubnetRateLimiter(
		cfg.RateLimitPerHour,
		cfg.RateLimitBurst,
		cfg.MaxConcurrentSessions,
	)
	limiter.SetTrustProxy(cfg.TrustProxy)

	sessionTracker := session.NewTracker(10000)

	webrtcTimeout := cfg.MaxDuration + 15*time.Second
	if webrtcTimeout < 45*time.Second {
		webrtcTimeout = 45 * time.Second
	}
	webrtcMgr := webrtc.NewManager(webrtc.Config{
		MaxSessions:    50,
		STUNServers:    cfg.STUNServers,
		SessionTimeout: webrtcTimeout,
		UDPMinPort:     cfg.WebRTCUDPMinPort,
		UDPMaxPort:     cfg.WebRTCUDPMaxPort,
		PublicIP:       cfg.WebRTCPublicIP,
	})

	mux := http.NewServeMux()

	// Register Core Endpoints
	mux.HandleFunc("/health", handlers.HealthHandler())
	mux.HandleFunc("/api/v1/session", handlers.SessionHandler(cfg, limiter, sessionTracker))
	mux.HandleFunc("/api/v1/down", handlers.DownloadHandler(cfg, limiter, sessionTracker))
	mux.HandleFunc("/api/v1/up", handlers.UploadHandler(cfg, limiter, sessionTracker))
	mux.HandleFunc("/api/v1/ws", handlers.WebSocketHandler(cfg, limiter))
	mux.HandleFunc("/api/v1/webrtc/offer", webrtc.OfferHandler(cfg, sessionTracker, webrtcMgr))

	// Wrap in CORS middleware
	handlerWithCORS := middleware.CORS(cfg.AllowedOrigins)(mux)

	httpSrv := &http.Server{
		Addr:              ":" + cfg.Port,
		Handler:           handlerWithCORS,
		ReadHeaderTimeout: 5 * time.Second,
		IdleTimeout:       60 * time.Second,
		MaxHeaderBytes:    16 * 1024,
	}

	return &Server{
		cfg:            cfg,
		limiter:        limiter,
		sessionTracker: sessionTracker,
		webrtcMgr:      webrtcMgr,
		mux:            mux,
		httpSrv:        httpSrv,
	}
}

// Handler returns the underlying http.Handler (useful for httptest).
func (s *Server) Handler() http.Handler {
	return s.httpSrv.Handler
}

// Limiter returns the rate limiter instance.
func (s *Server) Limiter() *middleware.SubnetRateLimiter {
	return s.limiter
}

// SessionTracker returns the session tracker instance.
func (s *Server) SessionTracker() *session.Tracker {
	return s.sessionTracker
}

// WebRTCManager returns the WebRTC manager instance.
func (s *Server) WebRTCManager() *webrtc.Manager {
	return s.webrtcMgr
}

// Start begins listening on the configured TCP port.
func (s *Server) Start() error {
	return s.httpSrv.ListenAndServe()
}

// Shutdown gracefully stops the HTTP server and releases resources.
func (s *Server) Shutdown(ctx context.Context) error {
	err := s.httpSrv.Shutdown(ctx)
	s.limiter.Close()
	s.sessionTracker.Close()
	s.webrtcMgr.Close()
	return err
}
