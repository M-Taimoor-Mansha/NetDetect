# NetDetect Phase 2: Stage 2.2 Implementation Specification
## Browser Web Worker Engine & Genuine Download/Upload Measurements

---

## 1. Executive Summary

Stage 2.2 implements the high-performance, privacy-first browser measurement engine in `src/features/diagnostics/engine/`.

Key Principles Enforced:
* **Zero Fabricated Metrics:** Measured speeds are calculated strictly from actual bytes received or acknowledged over genuine HTTP socket streams. Browser `navigator.connection.downlink` is never used.
* **Non-Blocking Multithreaded Execution:** All measurement network I/O, byte parsing, and buffer generation occur inside dedicated Web Workers, preserving a smooth 60 FPS UI on the main browser thread.
* **Zero Memory Retention:** Downloaded binary streams are consumed into counters and immediately released for garbage collection. Uplink test data is generated from a single pre-allocated synthetic high-entropy buffer; zero real user files are ever accessed.
* **Universal Browser Compatibility:** Gracefully handles browser discrepancies in streaming fetch request bodies (e.g., Safari/Firefox lack of `duplex: 'half'`) via high-speed pipelined chunk uploads with server byte confirmation.
* **Instant Cancellation:** A centralized `AbortController` hierarchy halts active network streams, aborts workers, and clears timers immediately upon user request.

---

## 2. Server/Client Measurement Compatibility Audit

A detailed audit of the Stage 2.1 Go measurement server (`server/netdetect-node`) was conducted:

1. **Protocol & Handshake Compatibility:**
   * `/health`: Verified `GET` and `HEAD` return application/json with minimal metadata. Client accurately reports Origin HTTP RTT.
   * `/api/v1/session`: Issues HMAC-SHA256 tokens encoding `max_download_bytes`, `max_upload_bytes`, and `max_duration_ms`.
   * `/api/v1/down`: Verified `X-NetDetect-Token` header validation, 64 KB pre-allocated uncompressible PRNG stream chunking, and strict anti-caching headers (`no-store, no-cache, must-revalidate`).
   * `/api/v1/up`: Verified null sink consumption with server-side byte counting and dynamic payload limit enforcement (`413 Payload Too Large`).
2. **Server Correction Implemented (Minimal & Backward-Compatible):**
   * Added `http://localhost:4173` (Vite preview port) to `ALLOWED_ORIGINS` in `config.go`.
   * Added optional `tier` request parameter parsing in `session.go` (`standard`, `high`, `gigabit`), safely bounded by the server's hard `MAX_DOWNLOAD_BYTES` ceiling. All existing Go unit tests pass 100%.

---

## 3. Theoretical Throughput Ceiling Analysis

Let $B$ be the maximum session byte quota and $t$ be the test phase duration in seconds.
Using standard decimal definitions ($1\text{ MB} = 1,000,000\text{ bytes}$, $1\text{ Mbps} = 1,000,000\text{ bits per second}$):
$$\text{Throughput (Mbps)} = \frac{B \times 8}{t \times 10^6}$$

Under the default standard server limits ($B_{\text{down}} = 100\text{ MB} = 100,000,000\text{ bytes}$, $B_{\text{up}} = 50\text{ MB} = 50,000,000\text{ bytes}$, $\text{Max Duration} = 10.0\text{ s}$):

| Test Phase Duration ($t$) | Max Measurable Downlink ($100\text{ MB}$) | Max Measurable Uplink ($50\text{ MB}$) | Time to Exhaust Quota at Line Rate ($1\text{ Gbps} = 125\text{ MB/s}$) |
|---|---|---|---|
| **$3.0\text{ seconds}$** | $266.67\text{ Mbps}$ | $133.33\text{ Mbps}$ | $0.80\text{ s}$ |
| **$5.0\text{ seconds}$** | $160.00\text{ Mbps}$ | $80.00\text{ Mbps}$ | $0.80\text{ s}$ |
| **$7.0\text{ seconds}$ ($2\text{s}$ warmup + $5\text{s}$ sustained)** | $114.29\text{ Mbps}$ | $57.14\text{ Mbps}$ | $0.80\text{ s}$ |
| **$10.0\text{ seconds}$ (Max session limit)** | $80.00\text{ Mbps}$ | $40.00\text{ Mbps}$ | $0.80\text{ s}$ |

### Architectural Conclusions:
1. **The 100 MB Downlink Cap limits measurement to $\le 115\text{ Mbps}$:** A Gigabit fiber connection ($1\text{ Gbps}$) exhausts the entire $100\text{ MB}$ quota in just **$0.80\text{ seconds}$**, terminating during the warmup phase.
2. **Honest Truncation Reporting:** When a test terminates prematurely because the server byte ceiling was reached, the engine flags `quotaReached: true` and explicitly informs the user that results were limited by server session quotas.
3. **Gigabit Line Math (1.25 GB Requirement):** A $1\text{ Gbps}$ line ($10^9\text{ bps} = 125\text{ MB/s}$) transfers $1,250\text{ MB}$ ($1.25\text{ GB}$) in $10\text{ seconds}$. A $1.0\text{ GB}$ ($1,000\text{ MB}$) quota is exhausted in $8.0\text{ seconds}$ and is insufficient for a full 10-second test. In multi-node production deployments, nodes configured for gigabit lines must set `MAX_DOWNLOAD_BYTES=1250000000` ($1.25\text{ GB}$) and `MAX_UPLOAD_BYTES=500000000` ($500\text{ MB}$).

---

## 4. Browser Measurement Architecture

The engine is located under `src/features/diagnostics/engine/`:

```
src/features/diagnostics/engine/
├── types.ts                     # Interfaces, events, and worker message contracts
├── config.ts                    # Engine constants (concurrency, intervals, durations)
├── errors.ts                    # Strongly typed error hierarchy (erasableSyntaxOnly compliant)
├── calculations.ts              # Mathematical throughput formulas and sample smoothing
├── client.ts                    # HTTP client for /health and /api/v1/session
├── workers/
│   ├── download.worker.ts       # Streaming binary download Web Worker
│   └── upload.worker.ts         # High-entropy synthetic chunk upload Web Worker
├── coordinator.ts               # Multi-worker concurrency pool, quota partitioning, aggregation
├── engine.ts                    # Primary high-level orchestrator & state machine
├── index.ts                     # Public module barrel exports
└── __tests__/
    ├── calculations.test.ts     # Unit tests for statistical formulas and unit conversions
    ├── client.test.ts           # Unit tests for API error states and HTTP RTT probing
    ├── coordinator.test.ts      # Unit tests for worker lifecycle, concurrency, and abort
    ├── engine.test.ts           # Unit tests for high-level lifecycle and tab mutex
    └── integration.test.ts      # Live socket transport tests against running Go daemon
```

### 4.1 Multi-Worker Concurrency Model
* **Default Pool Size:** 4 Web Workers.
* **Evaluation (4 vs 8 Workers):** 4 parallel streams are optimal for mobile and desktop broadband. 8 workers on mobile hardware cause thread contention and memory pressure without increasing measured throughput.
* **Quota Division:** The coordinator divides the session byte budget equally:
  $$\text{Worker Budget} = \lfloor \text{Session Total Bytes} / \text{Worker Count} \rfloor$$

### 4.2 Uplink Browser Compatibility Strategy
Because Mozilla Firefox and Apple Safari (macOS & iOS) do not support `ReadableStream` request bodies in `fetch` (`duplex: 'half'`), NetDetect implements an **adaptive pipelined chunk upload architecture**:
* Workers generate synthetic high-entropy chunks ($64\text{ KB} - 512\text{ KB}$) in local memory.
* Chunks are posted to `/api/v1/up`.
* Throughput is calculated strictly from bytes confirmed received by the server (`resJson.bytes_received`).

---

## 5. Automated Verification Results

### 5.1 Node.js Engine Automated Test Suite (`npm test`)
```
▶ Calculations & Throughput Engine
  ✔ correctly converts bytes to bits (1.41ms)
  ✔ calculates decimal Mbps accurately (0.25ms)
  ✔ formats Mbps values consistently (0.23ms)
  ✔ calculates moving average smoothing correctly (0.37ms)
  ✔ separates warm-up and computes sustained throughput accurately (0.56ms)
  ✔ detects quota limitation when transfer runs out of bytes early (0.32ms)
✔ Calculations & Throughput Engine (6.88ms)

▶ Node API Client
  ✔ probes node health and measures HTTP RTT accurately (58.40ms)
  ✔ handles unreachable node in health check gracefully without unhandled exceptions (1.95ms)
  ✔ creates authenticated measurement session successfully (1.87ms)
  ✔ translates HTTP 429 into RateLimitError with Retry-After header (2.18ms)
  ✔ translates HTTP 503 into ServerCapacityError (1.00ms)
  ✔ rejects malformed response missing token (1.04ms)
✔ Node API Client (68.89ms)

▶ Worker Coordinator
  ✔ coordinates multi-worker download and divides quota evenly (34.37ms)
  ✔ aborts measurement immediately and terminates all workers on cancellation (0.48ms)
  ✔ propagates worker failure as WorkerError (14.16ms)
✔ Worker Coordinator (51.60ms)

▶ NetDetectEngine High-Level Orchestrator
  ✔ prevents concurrent measurements in the same browser tab (75.85ms)
  ✔ orchestrates complete diagnostic lifecycle with progress events (29.94ms)
  ✔ aborts active run cleanly when abort() is invoked (19.33ms)
✔ NetDetectEngine High-Level Orchestrator (129.05ms)

▶ Live Go Server Transport Integration
  ✔ probes real health endpoint on live Go daemon (6.66ms)
  ✔ obtains signed session token and executes real binary download stream (13.85ms)
  ✔ uploads real synthetic binary payload and verifies server-side byte accounting (6.98ms)
  ✔ verifies live server rejects download request with invalid token (1.91ms)
✔ Live Go Server Transport Integration (563.89ms)

ℹ tests 22
ℹ suites 5
ℹ pass 22
ℹ fail 0
ℹ duration_ms 842.06ms
```
**Total:** **22 of 22 tests passed (100% pass rate).**

### 5.2 Build & Static Verification
* `npm run lint`: **0 errors, 0 warnings** (exited code 0).
* `npm run build`: **Built production bundle in 962ms** with strict TypeScript type checks enabled.
* `go test -v ./...` (Go server): **10 of 10 test suites passed**.

---

## 6. Known Limitations & Next Stage Boundaries

1. **Stage 2.2 Scope:** Delivers the headless TypeScript/Web Worker measurement engine. The consumer React UI integration is scheduled for Stage 2.4.
2. **WebRTC Integration:** Pure UDP packet-loss and microsecond jitter testing are scheduled for Stage 2.3.
3. **Localhost Benchmarking:** Localhost integration test throughput figures demonstrate correct socket streaming and byte counting, but are not representative of real-world internet routing.

