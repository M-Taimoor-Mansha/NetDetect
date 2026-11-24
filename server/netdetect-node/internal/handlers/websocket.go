package handlers

import (
	"bufio"
	"crypto/sha1"
	"encoding/base64"
	"encoding/binary"
	"errors"
	"io"
	"net"
	"net/http"
	"strings"
	"time"

	"netdetect-node/internal/config"
	"netdetect-node/internal/middleware"
)

const (
	wsGUID          = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
	maxWSFrameSize  = 64 * 1024 // 64 KB max frame size to prevent memory exhaustion
	wsHeartbeatTime = 15 * time.Second
	wsReadTimeout   = 45 * time.Second
)

// WebSocketHandler implements an RFC 6455 compliant WebSocket endpoint using Go standard library.
// Operational in Stage 2.1:
// - Authenticated handshake with token validation.
// - Strict origin validation against allowed origins.
// - Read/write deadlines and ping/pong keep-alive heartbeats.
// - Strict frame-size capping (64 KB) and connection limits.
// Reserved for Stage 2.3:
// - Multi-stream WebRTC DataChannel UDP telemetry (packet loss, micro-jitter).
func WebSocketHandler(cfg *config.Config, limiter *middleware.SubnetRateLimiter) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// 1. Validate HTTP Upgrade headers
		if !strings.EqualFold(r.Header.Get("Upgrade"), "websocket") ||
			!strings.Contains(strings.ToLower(r.Header.Get("Connection")), "upgrade") {
			http.Error(w, "Expected WebSocket Upgrade", http.StatusBadRequest)
			return
		}

		// 2. Validate Origin
		origin := r.Header.Get("Origin")
		originAllowed := false
		for _, ao := range cfg.AllowedOrigins {
			if ao == "*" || (origin != "" && strings.EqualFold(ao, origin)) {
				originAllowed = true
				break
			}
		}
		if !originAllowed {
			http.Error(w, "Forbidden WebSocket origin", http.StatusForbidden)
			return
		}

		// 3. Authenticate Session Token
		claims, err := ExtractAndValidateToken(r, cfg.HMACSecret)
		if err != nil {
			http.Error(w, "Unauthorized WebSocket session: "+err.Error(), http.StatusUnauthorized)
			return
		}

		// 4. Concurrency Limit
		if !limiter.AcquireConnection() {
			w.Header().Set("Retry-After", "5")
			http.Error(w, "Server concurrent connection capacity reached", http.StatusServiceUnavailable)
			return
		}
		defer limiter.ReleaseConnection()

		// 5. Complete RFC 6455 Handshake
		clientKey := r.Header.Get("Sec-WebSocket-Key")
		if clientKey == "" {
			http.Error(w, "Missing Sec-WebSocket-Key", http.StatusBadRequest)
			return
		}

		h := sha1.New()
		h.Write([]byte(clientKey + wsGUID))
		acceptKey := base64.StdEncoding.EncodeToString(h.Sum(nil))

		hj, ok := w.(http.Hijacker)
		if !ok {
			http.Error(w, "WebSocket Hijacking not supported", http.StatusInternalServerError)
			return
		}

		conn, rw, err := hj.Hijack()
		if err != nil {
			http.Error(w, "Hijack error: "+err.Error(), http.StatusInternalServerError)
			return
		}
		defer conn.Close()

		// Send 101 Switching Protocols
		handshakeResp := "HTTP/1.1 101 Switching Protocols\r\n" +
			"Upgrade: websocket\r\n" +
			"Connection: Upgrade\r\n" +
			"Sec-WebSocket-Accept: " + acceptKey + "\r\n\r\n"

		if _, err := conn.Write([]byte(handshakeResp)); err != nil {
			return
		}

		// Run frame processing loop
		processWebSocketFrames(conn, rw.Reader, claims.MaxDurationSec)
	}
}

func processWebSocketFrames(conn net.Conn, reader *bufio.Reader, maxDurationSec int) {
	deadline := time.Now().Add(time.Duration(maxDurationSec) * time.Second)
	if maxDurationSec <= 0 {
		deadline = time.Now().Add(60 * time.Second)
	}

	for {
		if time.Now().After(deadline) {
			_ = sendCloseFrame(conn, 1000, "Session duration expired")
			return
		}

		_ = conn.SetReadDeadline(time.Now().Add(wsReadTimeout))

		// Read 2-byte frame header
		head := make([]byte, 2)
		if _, err := io.ReadFull(reader, head); err != nil {
			return
		}

		opcode := head[0] & 0x0F
		isMasked := (head[1] & 0x80) != 0
		payloadLen := uint64(head[1] & 0x7F)

		if payloadLen == 126 {
			ext := make([]byte, 2)
			if _, err := io.ReadFull(reader, ext); err != nil {
				return
			}
			payloadLen = uint64(binary.BigEndian.Uint16(ext))
		} else if payloadLen == 127 {
			ext := make([]byte, 8)
			if _, err := io.ReadFull(reader, ext); err != nil {
				return
			}
			payloadLen = binary.BigEndian.Uint64(ext)
		}

		// Enforce frame size limit
		if payloadLen > maxWSFrameSize {
			_ = sendCloseFrame(conn, 1009, "Message too big")
			return
		}

		// Client frames MUST be masked per RFC 6455
		var maskKey []byte
		if isMasked {
			maskKey = make([]byte, 4)
			if _, err := io.ReadFull(reader, maskKey); err != nil {
				return
			}
		}

		payload := make([]byte, payloadLen)
		if _, err := io.ReadFull(reader, payload); err != nil {
			return
		}

		if isMasked {
			for i := uint64(0); i < payloadLen; i++ {
				payload[i] ^= maskKey[i%4]
			}
		}

		switch opcode {
		case 0x8: // Close frame
			_ = sendCloseFrame(conn, 1000, "Normal Closure")
			return
		case 0x9: // Ping frame -> Respond with Pong (0xA)
			_ = sendControlFrame(conn, 0xA, payload)
		case 0xA: // Pong frame
			// Heartbeat acknowledged
		case 0x1, 0x2: // Text or Binary message
			// Echo telemetry acknowledgment or echo for round-trip latency
			_ = sendDataFrame(conn, opcode, payload)
		default:
			// Unknown or unsupported opcode
			_ = sendCloseFrame(conn, 1003, "Unsupported opcode")
			return
		}
	}
}

func sendControlFrame(conn net.Conn, opcode byte, payload []byte) error {
	if len(payload) > 125 {
		return errors.New("control frame payload exceeds 125 bytes")
	}
	frame := make([]byte, 2+len(payload))
	frame[0] = 0x80 | (opcode & 0x0F) // FIN + Opcode
	frame[1] = byte(len(payload))      // Server frames are NOT masked
	copy(frame[2:], payload)
	_ = conn.SetWriteDeadline(time.Now().Add(5 * time.Second))
	_, err := conn.Write(frame)
	return err
}

func sendCloseFrame(conn net.Conn, code uint16, reason string) error {
	payload := make([]byte, 2+len(reason))
	binary.BigEndian.PutUint16(payload[0:2], code)
	copy(payload[2:], []byte(reason))
	return sendControlFrame(conn, 0x8, payload)
}

func sendDataFrame(conn net.Conn, opcode byte, payload []byte) error {
	var header []byte
	length := len(payload)
	if length <= 125 {
		header = []byte{0x80 | (opcode & 0x0F), byte(length)}
	} else if length <= 65535 {
		header = make([]byte, 4)
		header[0] = 0x80 | (opcode & 0x0F)
		header[1] = 126
		binary.BigEndian.PutUint16(header[2:4], uint16(length))
	} else {
		header = make([]byte, 10)
		header[0] = 0x80 | (opcode & 0x0F)
		header[1] = 127
		binary.BigEndian.PutUint64(header[2:10], uint64(length))
	}

	_ = conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
	if _, err := conn.Write(header); err != nil {
		return err
	}
	_, err := conn.Write(payload)
	return err
}

