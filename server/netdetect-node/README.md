# NetDetect Measurement Server (`netdetect-node`)

The lightweight, privacy-first network throughput and diagnostic measurement server daemon for NetDetect.

---

## 1. Overview & Architectural Role

`netdetect-node` is designed as a standalone, zero-dependency edge daemon for high-bandwidth diagnostic measurement. It acts as the remote endpoint that browser clients probe to measure real downlink speed, uplink speed, and latency.

### Core Invariants:
- **Zero Fabrication:** Every measurement is backed by genuine transport-layer socket I/O.
- **Privacy-Preserving:** Raw IP addresses are **never stored on disk or logged**. Rate limiting operates on `/24` (IPv4) or `/64` (IPv6) subnet masks salted with process-lifetime ephemeral keys.
- **Server-Side Enforcement:** Clients can never dictate unlimited bandwidth or durations. All measurement sessions require cryptographically signed HMAC tokens with server-enforced byte ceilings.
- **Zero Payload Retention:** Uplink test bytes are discarded on the fly into a null sink; no uploaded data is ever written to disk or preserved in memory.

---

## 2. API Specifications

| Method | Path | Auth Required | Purpose | Response |
|---|---|---|---|---|
| `GET` / `HEAD` | `/health` | No | Minimal node availability probe (exposes zero internal telemetry) | `200 OK` + `{"status":"ok","timestamp":1731000000}` |
| `POST` | `/api/v1/session` | No (Rate-Limited) | Issues short-lived HMAC-signed measurement session token | `200 OK` + `{"token":"...","expires_in":60,...}` |
| `GET` / `HEAD` | `/api/v1/down` | Yes (`X-NetDetect-Token`) | Streams uncompressible PRNG binary bytes up to session quota | `200 OK` (binary chunked stream) |
| `POST` | `/api/v1/up` | Yes (`X-NetDetect-Token`) | Reads and counts incoming bytes into null sink up to session quota | `200 OK` + `{"bytes_received":...,"duration_ms":...}` |
| `GET` (Upgrade) | `/api/v1/ws` | Yes (`token` query param) | RFC 6455 authenticated WebSocket control channel & ping/pong heartbeats | `101 Switching Protocols` |

---

## 3. Configuration & Environment Variables

Copy `.env.example` to `.env` or supply variables directly:

```bash
PORT=8080
ALLOWED_ORIGINS=http://localhost:5173,https://netdetect.org
HMAC_SECRET=<64-char-hex-secret>
MAX_DOWNLOAD_BYTES=104857600
MAX_UPLOAD_BYTES=52428800
MAX_DURATION_MS=10000
RATE_LIMIT_PER_HOUR=60
RATE_LIMIT_BURST=10
MAX_CONCURRENT_SESSIONS=100
MAX_REQUEST_BODY_BYTES=104857600
```

---

## 4. Local Execution & Testing

### Run Tests:
```bash
go test -v ./...
```

### Run Static Analysis:
```bash
go vet ./...
```

### Build Locally:
```bash
go build -o netdetect-node ./cmd/server
```

### Cross-Compile for Linux ARM64 (Oracle Cloud / Hetzner):
```bash
CGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build -ldflags="-s -w" -o netdetect-node-linux-arm64 ./cmd/server
```
Produces a completely static binary with zero external runtime dependencies.

