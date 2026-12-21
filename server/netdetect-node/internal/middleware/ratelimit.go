package middleware

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

// SubnetRateLimiter tracks consumption by masked subnet hashes.
// Note: This rate limiter is instance-local (in-memory) and maintains state only
// for the lifetime of this process. It is not distributed across multiple instances.
type SubnetRateLimiter struct {
	mu           sync.Mutex
	salt         []byte
	buckets      map[string]*tokenBucket
	ratePerHour  int
	burst        int
	activeConns  int
	maxConns     int
	trustProxy   bool
	cleanTicker  *time.Ticker
	stopCleaning chan struct{}
}

type tokenBucket struct {
	tokens     float64
	lastRefill time.Time
}

// NewSubnetRateLimiter initializes the in-memory subnet rate limiter.
func NewSubnetRateLimiter(ratePerHour, burst, maxConns int) *SubnetRateLimiter {
	salt := make([]byte, 16)
	_, _ = rand.Read(salt)

	rl := &SubnetRateLimiter{
		salt:         salt,
		buckets:      make(map[string]*tokenBucket),
		ratePerHour:  ratePerHour,
		burst:        burst,
		maxConns:     maxConns,
		cleanTicker:  time.NewTicker(10 * time.Minute),
		stopCleaning: make(chan struct{}),
	}

	go rl.cleanupLoop()
	return rl
}

// Close stops the periodic background cleanup routine.
func (rl *SubnetRateLimiter) Close() {
	rl.cleanTicker.Stop()
	close(rl.stopCleaning)
}

func (rl *SubnetRateLimiter) cleanupLoop() {
	for {
		select {
		case <-rl.cleanTicker.C:
			rl.mu.Lock()
			now := time.Now()
			for k, b := range rl.buckets {
				if now.Sub(b.lastRefill) > 2*time.Hour {
					delete(rl.buckets, k)
				}
			}
			rl.mu.Unlock()
		case <-rl.stopCleaning:
			return
		}
	}
}

// SetTrustProxy configures whether X-Forwarded-For is trusted for client IP extraction.
func (rl *SubnetRateLimiter) SetTrustProxy(trust bool) {
	rl.mu.Lock()
	defer rl.mu.Unlock()
	rl.trustProxy = trust
}

// GetMaskedSubnetHash extracts the client's IP, computes its /24 (IPv4) or /64 (IPv6) subnet,
// and returns an ephemeral cryptographic hash. Raw IP addresses are never retained.
func (rl *SubnetRateLimiter) GetMaskedSubnetHash(r *http.Request) string {
	var ipStr string
	rl.mu.Lock()
	trustProxy := rl.trustProxy
	rl.mu.Unlock()

	if trustProxy {
		xff := r.Header.Get("X-Forwarded-For")
		if xff != "" {
			parts := strings.Split(xff, ",")
			ipStr = strings.TrimSpace(parts[0])
		}
	}
	if ipStr == "" {
		host, _, err := net.SplitHostPort(r.RemoteAddr)
		if err == nil {
			ipStr = host
		} else {
			ipStr = r.RemoteAddr
		}
	}

	ip := net.ParseIP(ipStr)
	if ip == nil {
		return "unknown-subnet"
	}

	var maskedSubnet string
	if v4 := ip.To4(); v4 != nil {
		// Mask IPv4 to /24 (first 3 octets)
		maskedSubnet = fmt.Sprintf("%d.%d.%d.0/24", v4[0], v4[1], v4[2])
	} else {
		// Mask IPv6 to /64 (first 4 16-bit blocks = 8 bytes)
		ip16 := ip.To16()
		if len(ip16) == 16 {
			maskedSubnet = fmt.Sprintf("%x:%x:%x:%x::/64",
				uint16(ip16[0])<<8|uint16(ip16[1]),
				uint16(ip16[2])<<8|uint16(ip16[3]),
				uint16(ip16[4])<<8|uint16(ip16[5]),
				uint16(ip16[6])<<8|uint16(ip16[7]),
			)
		} else {
			maskedSubnet = "unknown-ipv6/64"
		}
	}

	// Compute HMAC or SHA-256 with instance ephemeral salt
	h := sha256.New()
	h.Write(rl.salt)
	h.Write([]byte(maskedSubnet))
	return hex.EncodeToString(h.Sum(nil))[:16]
}

// Allow checks if a request from the given subnet hash is permitted under the rate limit.
func (rl *SubnetRateLimiter) Allow(subnetHash string) bool {
	rl.mu.Lock()
	defer rl.mu.Unlock()

	now := time.Now()
	b, exists := rl.buckets[subnetHash]
	if !exists {
		if len(rl.buckets) >= 10000 {
			for k, existing := range rl.buckets {
				if now.Sub(existing.lastRefill) > time.Hour {
					delete(rl.buckets, k)
				}
			}
			if len(rl.buckets) >= 10000 {
				return false
			}
		}
		b = &tokenBucket{
			tokens:     float64(rl.burst),
			lastRefill: now,
		}
		rl.buckets[subnetHash] = b
	}

	// Refill tokens based on elapsed time: tokensPerSecond = ratePerHour / 3600.0
	elapsedSec := now.Sub(b.lastRefill).Seconds()
	tokensToAdd := elapsedSec * (float64(rl.ratePerHour) / 3600.0)
	b.tokens = b.tokens + tokensToAdd
	if b.tokens > float64(rl.burst) {
		b.tokens = float64(rl.burst)
	}
	b.lastRefill = now

	if b.tokens >= 1.0 {
		b.tokens -= 1.0
		return true
	}

	return false
}

// AcquireConnection attempts to increment the active connection count.
// Returns false if the concurrency cap is reached.
func (rl *SubnetRateLimiter) AcquireConnection() bool {
	rl.mu.Lock()
	defer rl.mu.Unlock()

	if rl.activeConns >= rl.maxConns {
		return false
	}
	rl.activeConns++
	return true
}

// ReleaseConnection decrements the active connection count.
func (rl *SubnetRateLimiter) ReleaseConnection() {
	rl.mu.Lock()
	defer rl.mu.Unlock()

	if rl.activeConns > 0 {
		rl.activeConns--
	}
}

// ActiveConnections returns the current active concurrent connections.
func (rl *SubnetRateLimiter) ActiveConnections() int {
	rl.mu.Lock()
	defer rl.mu.Unlock()
	return rl.activeConns
}

