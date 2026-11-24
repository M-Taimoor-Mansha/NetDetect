# NetDetect Phase 2: Stage 2.1 Implementation Specification
## Lightweight Measurement Server (`netdetect-node`)

---

## 1. Executive Summary

Stage 2.1 delivers the standalone measurement daemon (`netdetect-node`) located at `server/netdetect-node/`. 

In strict adherence to NetDetect's core engineering principles:
* **Zero Fabricated Metrics:** No artificial delay loops, fake jitter figures, or simulated packet loss percentages are injected into server responses.
* **Rigorous Server-Side Enforcement:** Clients can never bypass bandwidth quotas, lengthen session duration, or request unbounded streams. Every measurement request requires a cryptographically signed HMAC token verified by the server.
* **Privacy by Design:** Raw IP addresses are **never retained on disk or written to log files**. Rate limiting operates on salted cryptographic hashes of network subnets (`/24` for IPv4 and `/64` for IPv6).
* **Zero Data Retention on Uplink:** Incoming client upload streams are consumed directly into an ephemeral counting sink without saving bytes to disk or retaining payloads in memory.

---

## 2. Technology Selection & Language Evaluation

As mandated by Section 3 of the Stage 2.1 specification, Go and Rust were evaluated against key operational, security, and systems criteria:

| Evaluation Criterion | Go (Selected) | Rust | Assessment & Rationale |
|---|---|---|---|
| **Maintainability** | Exceptional. Simple language syntax, unified formatting (`gofmt`), zero framework churn. Standard library provides production-ready HTTP, crypto, and streaming. | Moderate. Steep cognitive barrier due to borrow checker, complex async lifetimes across Tokio/Hyper boundaries, and higher refactoring friction. | **Go wins significantly** on developer accessibility and long-term codebase maintainability. |
| **Concurrency & Memory** | Goroutine-per-connection model. Stack starts at $\sim 2\text{ KB}$ per connection. Baseline memory footprint $\sim 15 - 25\text{ MB}$ RSS under concurrent multi-gigabit throughput. | Zero-cost abstractions, no garbage collector. Baseline memory footprint $\sim 5 - 12\text{ MB}$ RSS. | Rust has lower baseline RAM, but on a 12 GB RAM / 2 OCPU ARM instance or a 2 GB Hetzner VPS, Go's $20\text{ MB}$ footprint consumes $< 0.2\%$ of available memory. |
| **Streaming Performance** | Native non-blocking I/O (`epoll`/`kqueue`), `io.Copy`, and pre-allocated circular buffers easily saturate $10\text{ Gbps}$ line rate without GC pressure. | Extreme bare-metal throughput using Tokio/Bytes zero-copy slices. | Both easily saturate multi-gigabit interfaces; Go requires significantly less boilerplate. |
| **Security & Safety** | Memory-safe by default, bounds-checked arrays, audited standard library crypto (`crypto/hmac`, `crypto/subtle`). Zero buffer overflow vulnerabilities. | Compile-time memory safety. However, high-performance networking crates often rely on `unsafe` blocks internally. | Both languages provide exceptional memory security. |
| **ARM64 Compatibility** | Flawless, built-in cross-compilation (`CGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build`). Requires no external linkers, sysroots, or Docker. | Requires cross-compilation toolchains (`cross`, `aarch64-unknown-linux-gnu` target, and compatible GNU/musl C toolchains). | **Go is vastly superior** for cross-compilation ergonomics. |
| **Testing Tooling** | Built-in `testing` package with `httptest.ResponseRecorder`, subtests, race detector (`-race`), and native benchmarking (`testing.B`). | `cargo test` built-in, but async mock servers require multiple external crate dependencies (`wiremock`, `tokio-test`). | **Go wins** in zero-dependency testing simplicity. |
| **Operational Simplicity** | Produces a single static binary with zero external runtime dependencies. Compiles in seconds. | Produces a single static binary, but compilation times are $5 - 10\times$ longer. | **Go wins** in operational agility and build speed. |
| **Ecosystem Roadmap** | **Pion WebRTC (`pion/webrtc`)** is the premier pure-Go WebRTC implementation worldwide. NetDetect Stage 2.3 requires WebRTC DataChannels; Pion avoids all native C++ build hurdles. | `webrtc-rs` is a port of Pion with smaller adoption and slower evolution. | **Decisive factor:** Go provides seamless alignment with NetDetect Stage 2.3 WebRTC requirements. |

### Decision:
**Go was selected for `netdetect-node`** because it provides the optimal balance of ultra-low memory consumption ($< 25\text{ MB}$ RSS), built-in single-command ARM64 cross-compilation, zero-dependency standard library networking, and future-proof compatibility with pure-Go WebRTC (Pion) for Stage 2.3.

---

## 3. Server Architecture & Endpoints

`netdetect-node` is organized under a clean hexagonal architecture:

```
server/netdetect-node/
├── cmd/
│   └── server/
│       └── main.go                 # Entrypoint, signal handling, graceful shutdown
├── internal/
│   ├── auth/
│   │   └── token.go                # HMAC-SHA256 session token generation and verification
│   ├── config/
│   │   └── config.go               # Environment loader, type conversions, input validation
│   ├── handlers/
│   │   ├── health.go               # Privacy-safe health check endpoint
│   │   ├── session.go              # Session token generation & claim enforcement
│   │   ├── download.go             # High-entropy PRNG streaming with hard byte limits
│   │   ├── upload.go               # Null sink streaming counter with dynamic quota caps
│   │   └── websocket.go            # RFC 6455 authenticated WebSocket control handler
│   ├── middleware/
│   │   ├── cors.go                 # Strict origin whitelisting & preflight handler
│   │   └── ratelimit.go            # Subnet token bucket (/24 and /64) & concurrency limiter
│   └── server/
│       ├── server.go               # Router multiplexer, server lifecycle management
│       └── server_test.go          # Exhaustive automated test suite (10 test suites)
├── .env.example                    # Safe template for runtime configuration
├── go.mod                          # Go module definition (zero third-party dependencies)
└── README.md                       # Service operations manual
```

### 3.1 Endpoint Specifications

#### 1. Node Health Probe (`GET` / `HEAD /health`)
- **Authentication:** Public (No token required).
- **Behavior:** Returns `200 OK` with `{"status":"ok","timestamp":<unix_seconds>}`.
- **Privacy & Security:** Exposes zero internal IP addresses, hostnames, hardware specs, or OS telemetry. Disallows non-GET/HEAD methods with `405 Method Not Allowed`.

#### 2. Session Creation (`POST /api/v1/session`)
- **Authentication:** Public, but protected by Subnet Token-Bucket Rate Limiter.
- **Behavior:**
  - Evaluates client subnet hash. Rejects with `429 Too Many Requests` if the subnet exceeds hourly quota.
  - Verifies active server connections. Rejects with `503 Service Unavailable` if server capacity is saturated.
  - Issues a cryptographically signed HMAC-SHA256 token encoding:
    * `sid`: Unique random session ID.
    * `sub`: Cryptographic hash of client subnet.
    * `iat`: Issue timestamp.
    * `exp`: Expiration timestamp (strictly 60 seconds lifespan).
    * `mdb`: Maximum allowed download bytes.
    * `mub`: Maximum allowed upload bytes.
    * `mds`: Maximum allowed duration in seconds.
- **Response:**
  ```json
  {
    "token": "eyJzaWQi...89ab.9f8a3c...e4",
    "expires_in": 60,
    "max_download_bytes": 104857600,
    "max_upload_bytes": 52428800,
    "max_duration_ms": 10000
  }
  ```

#### 3. Streaming Download Endpoint (`GET /api/v1/down`)
- **Authentication:** Strict. Requires valid `X-NetDetect-Token` header, `Authorization: Bearer <token>`, or `?token=` parameter.
- **Payload Generation:** Streams from a pre-allocated 64 KB buffer populated at server startup with cryptographically random high-entropy bytes (`crypto/rand`). This guarantees that HTTP compression (gzip, brotli) or network appliance deduplication cannot deflate the data and inflate measured speed.
- **Ceiling Enforcement:**
  - Target byte limit is strictly clamped: `min(claims.MaxDownBytes, cfg.MaxDownloadBytes)`.
  - Client query parameter `?size=<bytes>` is strictly capped to the verified ceiling.
  - Stream automatically stops immediately upon reaching the byte quota or hard deadline.
- **Anti-Caching Headers:**
  - `Cache-Control: no-store, no-cache, must-revalidate, max-age=0`
  - `Pragma: no-cache`
  - `Expires: 0`
  - `Content-Type: application/octet-stream`
  - `X-Content-Type-Options: nosniff`
- **Cancellation Handling:** Observes `r.Context().Done()`. When a client cancels or socket disconnects, the handler releases concurrency slots and terminates streaming immediately without socket leakage.

#### 4. Streaming Upload Endpoint (`POST /api/v1/up`)
- **Authentication:** Strict. Requires valid token.
- **Zero-Storage Null Sink:** Reads incoming request body in 32 KB blocks into a reusable stack buffer, instantly discarding bytes. **No upload data is saved to disk or accumulated in RAM.**
- **Strict Byte Capping:**
  - If `Content-Length` header exceeds session upload quota, rejects immediately with `413 Payload Too Large`.
  - Dynamically counts bytes received on the fly. If incoming chunked stream exceeds the quota, aborts transmission with `413 Payload Too Large`. Never trusts `Content-Length` as the sole defense.
- **Response:**
  ```json
  {
    "status": "ok",
    "bytes_received": 16384,
    "duration_ms": 142
  }
  ```

#### 5. WebSocket Transport Foundation (`GET /api/v1/ws`)
- **Status in Stage 2.1:** **Operational** for authenticated control channels, strict origin verification, connection caps, and ping/pong heartbeats.
- **Implementation:** Pure Go standard library RFC 6455 handshake and frame processor (using `http.Hijacker`, zero third-party dependencies).
- **Security Features:**
  - Origin verification against `ALLOWED_ORIGINS`.
  - Token validation during handshake.
  - Hard limit on frame sizes (64 KB ceiling; rejects oversized frames with WebSocket close code 1009).
  - Enforced read/write timeouts (heartbeats checked every 15s; 45s read deadline).
- **Reserved for Stage 2.3:** UDP-based WebRTC DataChannels for true unbuffered jitter and packet loss testing.

---

## 4. Security & Privacy Safeguards

### 4.1 Subnet Masking & Zero IP Logging
To guarantee GDPR, CCPA, and net neutrality compliance:
1. Incoming IP addresses from `RemoteAddr` or `X-Forwarded-For` are parsed into network prefixes:
   * IPv4 addresses are truncated to `/24` (e.g. `203.0.113.xxx` $\rightarrow$ `203.0.113.0/24`).
   * IPv6 addresses are truncated to `/64` prefix blocks.
2. The masked subnet is combined with an **ephemeral cryptographic salt** generated in RAM when the server starts, and hashed via SHA-256.
3. Only this ephemeral 16-character hexadecimal hash is used as the rate-limiter bucket key.
4. **No raw IP addresses are ever written to stdout, log files, or persistent storage.**

### 4.2 Shared NAT & CGNAT Fairness
Because mobile carriers and universities route thousands of devices through shared IPv4 `/24` egress gateways, overly restrictive rate limits (e.g. 3 tests/hour) would cause unfair denial of service for innocent users.
* NetDetect defaults to a generous **token bucket with a burst of 10 and 60 tokens per hour per subnet**.
* When limits are reached, the server returns HTTP 429 with a standard `Retry-After: 60` header.

### 4.3 In-Memory Architecture Scope
> [!IMPORTANT]
> The built-in rate limiter is **instance-local and in-memory**. It maintains state exclusively within the process heap. While optimal for single-node deployments and zero external dependencies, multi-instance clustered deployments require an edge proxy (e.g. Cloudflare WAF, HAProxy) or distributed cache (Redis) to synchronize rate limits globally.

---

## 5. Automated Verification & Test Results

The test suite in `server/netdetect-node/internal/server/server_test.go` provides 10 comprehensive test suites covering both success and failure states:

1. `TestHealthEndpoint`: Validates GET /health (200 JSON), HEAD /health (200 empty body), and POST /health rejection (405).
2. `TestSessionCreation`: Validates token structure, claims validity, and GET rejection (405).
3. `TestTokenTamperingAndExpiration`: Verifies rejection of tampered payloads (401), tampered signatures (401), expired tokens (401), and missing tokens (401).
4. `TestDownloadByteLimitsAndHeaders`: Verifies exact byte delivery on small requests, strict quota clipping on oversized requests, and all required anti-caching headers.
5. `TestUploadByteLimitsAndZeroPersistence`: Confirms proper byte counting into null sink, rejection of oversized Content-Length (413), and dynamic termination of chunked streams exceeding quota (413).
6. `TestSubnetRateLimiting`: Confirms token bucket exhaustion triggers HTTP 429 with Retry-After, and verifies fairness across independent subnets.
7. `TestConcurrentSessionLimits`: Verifies that exceeding maximum concurrent connections returns HTTP 503, and confirms slot release.
8. `TestCORSEnforcement`: Validates permitted origins return 204 preflight with headers, while unlisted origins receive 403 Forbidden.
9. `TestClientDisconnectHandling`: Confirms abrupt client cancellation aborts streaming and releases connection counter cleanly.
10. `TestWebSocketAuthAndOrigin`: Verifies rejection of unauthenticated WebSocket handshakes (401) and forbidden origins (403).

---

## 6. Known Limitations & Next Stage Dependencies

1. **Stage 2.1 Scope Boundary:** `netdetect-node` provides the server-side transport foundation. It does not yet connect to the React frontend UI, which is scheduled for Stage 2.4.
2. **WebRTC Integration:** Pure UDP packet probing and microsecond RFC 3550 jitter calculation are deferred to Stage 2.3 using Pion WebRTC.
3. **Multi-Node Coordination:** As documented, the token-bucket rate limiter is instance-local. In future multi-datacenter deployments, edge routing will handle global rate synchronization.

