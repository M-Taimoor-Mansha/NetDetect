# NetDetect Phase 2: Stage 2.2 Remediation & Preflight Audit Report

**Date:** 2026-11-10  
**Status:** Completed & Verified  
**Scope:** Stage 2.2 Preflight Security, Quota Enforcement, Unit Definitions & Measurement Integrity Audit  

---

## 1. Executive Summary

Prior to initiating Stage 2.3 (WebRTC UDP-based jitter and packet loss diagnostics), a comprehensive technical audit of the Stage 2.2 implementation and the Go measurement server (`server/netdetect-node`) was performed. Five critical areas were audited:

1. **Server-Side Cumulative Session Quota Enforcement:** Identified and resolved a token reuse vulnerability where multiple concurrent workers or sequential requests bypassed byte ceilings.
2. **Measurement Units and Throughput Ceilings:** Clarified decimal vs binary unit discrepancies (MB vs MiB, Gbps line rates) and recalculated theoretical throughput limits.
3. **Upload Fallback Semantics:** Documented the differences between continuous streaming and pipelined chunk POSTs, confirming reliance on server-acknowledged bytes.
4. **Browser Compatibility Verification:** Audited cross-browser streaming support (Chrome/Edge vs Firefox/Safari) and confirmed fallback behavior.
5. **Speed Tier Configuration & Validation:** Implemented strict input validation for the `tier` parameter to reject invalid inputs and prevent client overrides of server safety ceilings.

All confirmed issues have been remediated in code and validated with dedicated automated tests.

---

## 2. Audit Findings & Remediations

### 2.1 Server-Side Cumulative Quota Enforcement

#### Vulnerability Identified:
In the initial Stage 2.2 design, session tokens contained HMAC-signed claims for `MaxDownBytes` and `MaxUpBytes`. However, both `/api/v1/down` and `/api/v1/up` validated the token independently on every HTTP request without maintaining shared server-side state.
- **Worker Amplification:** If the client coordinator initialized 4 parallel workers using the same token, each worker could stream up to `MaxDownBytes`, resulting in $4 \times \text{quota}$ ($400\text{ MB}$ downloaded against a $100\text{ MB}$ nominal claim).
- **Request Replay:** A malicious client could reuse a valid bearer token hundreds of times within its 60-second validity window, draining server egress bandwidth.

#### Confirmed Fix:
Implemented an in-memory, thread-safe session tracker:
- **Location:** `server/netdetect-node/internal/session/tracker.go`
- **State Tracked:** Maps `SessionID` $\to$ `SessionState` tracking:
  - `CreatedAt` & `ExpiresAt`: Enforces total session duration from inception, regardless of individual request timings.
  - `MaxDownBytes` & `MaxUpBytes`: Hard limits established at session creation.
  - `DownloadedBytes` & `UploadedBytes`: Cumulative byte counters updated atomically.
  - `ActiveWorkers`: Capped at a maximum of 8 concurrent workers per session (`ErrMaxWorkersExceeded`).
- **Atomic Streaming Allocation:** During streaming download in `handlers/download.go`, chunk quotas are reserved dynamically via `tracker.AcquireDownloadChunk(sessionID, chunkSize)`. When `DownloadedBytes \ge MaxDownBytes`, the stream terminates immediately. Unwritten bytes resulting from broken sockets are refunded via `tracker.RefundDownload()`.
- **Upload Enforcement:** In `handlers/upload.go`, every received byte chunk is atomically recorded via `tracker.RecordUpload(sessionID, n)`. If the cumulative bytes exceed `MaxUpBytes`, the server halts reading and responds with `HTTP 413 Payload Too Large`.
- **Privacy Preservation:** Zero IP addresses or identifying information are retained. Only random 16-byte hex `SessionID` strings are tracked.
- **Bounded In-Memory Registry:** The tracker is bounded to a maximum of 10,000 concurrent sessions. A background sweeper routine evicts expired sessions every 30 seconds. If the registry reaches capacity, subsequent session requests receive `HTTP 503 Service Unavailable` with `Retry-After: 5`.
- **Multi-Instance Coordination Limitation:** The current tracker operates in-memory on a single `netdetect-node` instance. In multi-instance distributed cluster deployments, a low-latency shared key-value store (e.g., Redis cluster) or sticky session routing will be required.

---

### 2.2 Measurement Units and Throughput Documentation

#### Ambiguity Identified:
- In `config.go`, `100 * 1024 * 1024` ($104,857,600\text{ bytes}$) was labeled as `100 MB default cap`, conflating binary mebibytes (MiB) with decimal megabytes (MB).
- In `PHASE_2_STAGE_2_2_IMPLEMENTATION.md`, a $1.0\text{ GB}$ ($1,000\text{ MB}$) server quota was described as sufficient for a 10-second 1 Gbps measurement.

#### Standardized Definitions Enforced:
| Metric | Unit | Exact Value | Standard |
|---|---|---|---|
| **Decimal Megabyte** | MB | $1,000,000\text{ bytes}$ ($10^6\text{ B}$) | SI |
| **Binary Mebibyte** | MiB | $1,048,576\text{ bytes}$ ($2^{20}\text{ B}$) | IEC 80000-13 |
| **Decimal Gigabyte** | GB | $1,000,000,000\text{ bytes}$ ($10^9\text{ B}$) | SI |
| **Binary Gibibyte** | GiB | $1,073,741,824\text{ bytes}$ ($2^{30}\text{ B}$) | IEC 80000-13 |
| **Throughput** | Mbps | $1,000,000\text{ bits per second}$ ($10^6\text{ bps}$) | Telecommunications / SI |

#### Throughput Ceiling Correction:
- Line rate for $1\text{ Gbps} = 1,000,000,000\text{ bps} = 125,000,000\text{ B/s} = 125\text{ MB/s}$.
- Over a standard $10.0\text{-second}$ measurement window, a saturated $1\text{ Gbps}$ connection transfers:
  $$\text{Total Transferred} = 125\text{ MB/s} \times 10\text{ s} = 1,250\text{ MB} = 1.25\text{ GB}$$
- **Conclusion:** A $1.0\text{ GB}$ ($1,000\text{ MB}$) quota is exhausted in **$8.00\text{ seconds}$** at $1\text{ Gbps}$. To sustain a genuine 10-second measurement on gigabit lines, the server quota must be at least **$1.25\text{ GB}$ ($1,250,000,000\text{ bytes}$)**.
- Default tier quotas have been set to explicit decimal byte counts in `handlers/session.go`:
  - `standard`: $100\text{ MB}$ ($100,000,000\text{ B}$) down, $50\text{ MB}$ ($50,000,000\text{ B}$) up.
  - `high`: $350\text{ MB}$ ($350,000,000\text{ B}$) down, $150\text{ MB}$ ($150,000,000\text{ B}$) up.
  - `gigabit`: $1,250\text{ MB}$ ($1,250,000,000\text{ B}$) down, $500\text{ MB}$ ($500,000,000\text{ B}$) up.

---

### 2.3 Upload Fallback Semantics

#### Analysis of Measurement Modes:
1. **Continuous Streaming Upload:**
   - Uses `fetch(..., { body: readableStream, duplex: 'half' })`.
   - Single TCP connection, continuous HTTP/2 or HTTP/1.1 chunked stream.
   - Measures raw sustained TCP uplink capacity with zero per-chunk HTTP overhead.
   - **Limitation:** Only supported in Chromium engines (Chrome, Edge, Opera, Samsung Internet).
2. **Pipelined Chunk POST Upload:**
   - Sends successive HTTP POST requests with pre-allocated synthetic high-entropy byte buffers ($64\text{ KB} - 512\text{ KB}$).
   - **Cross-Browser Universal Fallback:** Compatible with Mozilla Firefox and Apple Safari (macOS & iOS), which reject `ReadableStream` upload request bodies.
   - **Measurement Integrity:** Throughput is calculated using **server-confirmed bytes received** (`resJson.bytes_received`), never unverified client-generated bytes queued in local OS socket buffers.
   - **Overhead Accounting:** Each chunk incurs HTTP request/response framing and JSON round-trip confirmation. On high-RTT or high-loss connections, framing overhead slightly reduces measured transfer rate relative to raw streaming. NetDetect transparently documents this distinction.

---

### 2.4 Browser Compatibility Verification

| Feature | Chrome / Edge | Firefox | Safari (macOS / iOS) |
|---|---|---|---|
| **Web Workers (`Worker`)** | Supported | Supported | Supported |
| **Download Streaming (`ReadableStream`)** | Supported | Supported | Supported |
| **Upload Streaming (`duplex: 'half'`)** | Supported | Unsupported (falls back to chunk POST) | Unsupported (falls back to chunk POST) |
| **WebRTC DataChannel (`unordered`)** | Supported | Supported | Supported (subject to iOS tab suspension) |
| **Monotonic Timing (`performance.now`)** | Supported ($\approx 5\text{-}20\mu s$ jitter reduced) | Supported ($1\text{ms}$ precision default) | Supported ($1\text{ms}$ precision default) |

Universal compatibility is achieved without browser-specific hacks or user-agent sniffing; feature detection determines fallback paths cleanly.

---

### 2.5 Tier Parameter Validation & Server Safety Ceilings

#### Correction Implemented:
- The `sessionRequest.Tier` parameter in `handlers/session.go` is now strictly validated:
  - Permitted values: `""`, `"standard"`, `"high"`, `"gigabit"`.
  - Any unknown, malformed, or injected tier value (e.g., `"unlimited"`, `"admin"`) is rejected immediately with `HTTP 400 Bad Request`:
    ```json
    {
      "error": "Invalid speed tier",
      "message": "Tier must be one of: standard, high, gigabit"
    }
    ```
- Regardless of requested tier, the issued token claims are clamped against the node's hard environment limits:
  ```go
  if maxDown > cfg.MaxDownloadBytes { maxDown = cfg.MaxDownloadBytes }
  if maxUp > cfg.MaxUploadBytes { maxUp = cfg.MaxUploadBytes }
  ```
- Clients can never elevate quotas beyond node operator configurations.

---

## 3. Verification & Test Evidence

### 3.1 Go Server Unit & Integration Suite (`go test -v ./...`)
- `internal/session`: 3 tests passing (cumulative multi-worker quota division, worker concurrency ceiling of 8, expiration eviction).
- `internal/server`: 12 tests passing (health, session creation, token tampering, download byte limits, upload null-sink, subnet rate limiting, server concurrency caps, CORS allowlist, client disconnects, WebSocket origin, **tier validation**, **cumulative session quota enforcement**).
- **Result:** 100% pass across all packages.

### 3.2 Frontend Test Suite (`npm test`)
- Calculations & Statistical Formulas: 6 tests passing.
- API Client Error Mapping: 6 tests passing (including 429 Retry-After and 503 capacity).
- Multi-Worker Coordinator: 3 tests passing.
- High-Level Orchestrator & Mutex: 3 tests passing.
- Live Go Server Transport Integration: 4 tests passing against running Go daemon.
- **Result:** 22 of 22 tests passing.

---

## 4. Remediation Signoff

All identified Stage 2.2 blockers and architectural risks have been remediated. The codebase is clean, robust, and verified to proceed with **Stage 2.3: WebRTC DataChannel UDP Jitter & Packet Loss Diagnostics**.

