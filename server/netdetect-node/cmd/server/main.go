package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"netdetect-node/internal/config"
	"netdetect-node/internal/server"
)

func main() {
	log.Println("[INFO] NetDetect Measurement Server (netdetect-node) initializing...")

	cfg, err := config.LoadFromEnv()
	if err != nil {
		log.Fatalf("[FATAL] Configuration load failed: %v", err)
	}
	if cfg.EphemeralSecret {
		log.Println("[WARN] HMAC_SECRET is not set; using an ephemeral secret (tokens will not survive restarts or multi-instance routing)")
	}

	srv := server.New(cfg)

	go func() {
		log.Printf("[INFO] Server listening on port :%s", cfg.Port)
		log.Printf("[INFO] Allowed CORS origins: %v", cfg.AllowedOrigins)
		log.Printf("[INFO] Download ceiling: %d bytes, Upload ceiling: %d bytes", cfg.MaxDownloadBytes, cfg.MaxUploadBytes)
		log.Printf("[INFO] Rate limit: %d/hr per subnet (burst: %d), Max concurrent: %d",
			cfg.RateLimitPerHour, cfg.RateLimitBurst, cfg.MaxConcurrentSessions)

		if err := srv.Start(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("[FATAL] HTTP server runtime error: %v", err)
		}
	}()

	// Wait for termination signal
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	log.Println("[INFO] Shutting down NetDetect server gracefully...")
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := srv.Shutdown(ctx); err != nil {
		log.Printf("[ERROR] Server shutdown error: %v", err)
	}

	log.Println("[INFO] Server stopped successfully.")
}

