package auth

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
	"time"
)

var (
	ErrInvalidFormat    = errors.New("invalid token format")
	ErrInvalidSignature = errors.New("invalid token signature")
	ErrTokenExpired     = errors.New("token has expired")
	ErrTokenPremature   = errors.New("token issued in future")
	ErrMalformedPayload = errors.New("malformed token payload")
)

// SessionClaims encapsulates the verified permissions for a diagnostic measurement run.
type SessionClaims struct {
	SessionID      string `json:"sid"`
	Subnet         string `json:"sub"`
	IssuedAt       int64  `json:"iat"`
	ExpiresAt      int64  `json:"exp"`
	MaxDownBytes   int64  `json:"mdb"`
	MaxUpBytes     int64  `json:"mub"`
	MaxDurationSec int    `json:"mds"`
}

// GenerateSessionID returns a cryptographically secure random session identifier.
func GenerateSessionID() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

// GenerateToken creates an HMAC-SHA256 signed bearer token from session claims.
func GenerateToken(claims SessionClaims, secret []byte) (string, error) {
	if len(secret) == 0 {
		return "", errors.New("secret cannot be empty")
	}

	payloadJSON, err := json.Marshal(claims)
	if err != nil {
		return "", fmt.Errorf("failed to marshal claims: %w", err)
	}

	payloadB64 := base64.RawURLEncoding.EncodeToString(payloadJSON)

	mac := hmac.New(sha256.New, secret)
	mac.Write([]byte(payloadB64))
	sigHex := hex.EncodeToString(mac.Sum(nil))

	return payloadB64 + "." + sigHex, nil
}

// ValidateToken verifies the signature and expiration of a bearer token.
func ValidateToken(tokenStr string, secret []byte) (*SessionClaims, error) {
	if len(secret) == 0 {
		return nil, errors.New("secret cannot be empty")
	}

	parts := strings.Split(tokenStr, ".")
	if len(parts) != 2 {
		return nil, ErrInvalidFormat
	}

	payloadB64 := parts[0]
	sigHex := parts[1]

	expectedMAC := hmac.New(sha256.New, secret)
	expectedMAC.Write([]byte(payloadB64))
	expectedSig := expectedMAC.Sum(nil)

	actualSig, err := hex.DecodeString(sigHex)
	if err != nil {
		return nil, ErrInvalidSignature
	}

	if !hmac.Equal(actualSig, expectedSig) {
		return nil, ErrInvalidSignature
	}

	payloadJSON, err := base64.RawURLEncoding.DecodeString(payloadB64)
	if err != nil {
		return nil, ErrMalformedPayload
	}

	var claims SessionClaims
	if err := json.Unmarshal(payloadJSON, &claims); err != nil {
		return nil, ErrMalformedPayload
	}

	now := time.Now().Unix()
	// Allow 5 seconds clock drift
	if claims.IssuedAt > now+5 {
		return nil, ErrTokenPremature
	}

	if now > claims.ExpiresAt {
		return nil, ErrTokenExpired
	}

	return &claims, nil
}

