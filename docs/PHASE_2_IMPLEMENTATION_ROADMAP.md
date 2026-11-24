# NetDetect Phase 2: Implementation Roadmap & Execution Blueprint
## Staged Rollout, Component Specifications, and Quality Assurance Criteria

---

## 1. Roadmap Overview & Sequencing Logic

Phase 2 transitions NetDetect from an architectural preview to a fully operational, scientifically grounded diagnostics engine. 

To ensure safety, stability, and zero downtime, Phase 2 is decomposed into **five modular, independently testable stages**. No stage depends on untested assumptions from a prior stage, and every step includes an explicit rollback strategy.

```mermaid
flowchart TD
    S1["Stage 2.1: Server Daemon & Zero-Copy Protocol Sink"] --> S2["Stage 2.2: Client Web Worker Engine & Multi-Stream Saturation"]
    S2 --> S3["Stage 2.3: WebRTC Unreliable Loss & RFC 3550 Jitter Engine"]
    S3 --> S4["Stage 2.4: Dual UI Experience (Consumer & Deep Telemetry)"]
    S4 --> S5["Stage 2.5: Readiness Indices, History & End-to-End Validation"]
```

---

## 2. Stage Breakdown

### Stage 2.1: Lightweight Server Daemon (`netdetect-node`) & Zero-Copy Sinks

#### Objective:
Build and verify the lightweight, memory-safe measurement daemon in Go or Rust, deploying an initial node to Oracle Cloud Always-Free Tier.

#### Technical Scope:
* Implement high-performance endpoints:
  * `GET /health`: Node status, server timestamp, active concurrency.
  * `GET /down`: Streams random, high-entropy binary buffers using zero-copy `sendfile`/`splice`.
  * `POST /up`: Consumes incoming binary data streams directly into `/dev/null`.
  * `GET /ws`: WebSocket endpoint supporting binary streaming and keep-alive pinging.
  * `GET /rtc-handshake`: Ephemeral ICE/STUN offer/answer exchange.
* Implement in-memory token-bucket rate limiter per `/24` IPv4 and `/64` IPv6 subnet.
* Enforce HMAC token validation to block third-party hotlinking.

#### Files & Components Affected:
* New server repository: `netdetect-node` (standalone Go/Rust codebase).
* Production deployment configuration: Dockerfile, Systemd unit, Nginx/Caddy TLS termination or native TLS via Go `crypto/acme/autocert`.

#### Acceptance Criteria:
1. Daemon sustains $1\text{ Gbps}$ throughput with $\le 30\text{ MB}$ RAM consumption.
2. 50 concurrent connections handled without socket dropping or CPU starvation.
3. Unauthenticated requests without valid HMAC token receive HTTP 403.
4. Subnet rate limit kicks in on 4th consecutive request within 60 minutes with HTTP 429.

#### Risks & Rollback:
* *Risk:* Provider firewall blocks UDP ports for WebRTC.
* *Rollback:* Fallback to WebSocket-only multiplexed transport on port 443.

---

### Stage 2.2: Client Web Worker Engine & Multi-Stream Saturation

#### Objective:
Develop the client-side network measurement worker architecture in TypeScript, isolating high-throughput I/O from the React main thread.

#### Technical Scope:
* Create worker coordinator: `src/features/diagnostics/engine/coordinator.worker.ts`.
* Create I/O streamer pool: `src/features/diagnostics/engine/streamer.worker.ts` (spawns 4 to 8 instances).
* Implement slow-start ramp-up discard ($2.0\text{ seconds}$).
* Implement continuous $200\text{ ms}$ sliding window throughput calculation.
* Aggregate instantaneous, sustained, and 95th-percentile speeds.

#### Files & Components Likely to Change:
* `src/features/diagnostics/engine/coordinator.worker.ts` (New)
* `src/features/diagnostics/engine/streamer.worker.ts` (New)
* `src/features/diagnostics/engine/types.ts` (New)
* `src/features/diagnostics/hooks/useDiagnosticsEngine.ts` (New)

#### Acceptance Criteria:
1. Zero UI frame drops (`60 fps` maintained on main thread during multi-gigabit downloads).
2. Memory consumption in browser stays strictly below $100\text{ MB}$ (no memory leaks from uncollected ArrayBuffers).
3. Slow-start ramp-up accurately discarded from the sustained throughput calculation.
4. Total Megabytes transferred reported with 100% mathematical precision.

---

### Stage 2.3: WebRTC Unreliable Loss & RFC 3550 Jitter Engine

#### Objective:
Implement true packet loss tracking and statistical delay variation measurement using unordered, unreliable WebRTC DataChannels.

#### Technical Scope:
* Establish peer connection via DTLS/SCTP.
* Open DataChannel with `{ ordered: false, maxRetransmits: 0 }`.
* Transmit 100 sequential timestamped datagrams at $20\text{ ms}$ intervals.
* Calculate:
  * Baseline Median Latency (unloaded).
  * RFC 3550 Smoothed Interarrival Jitter ($J$).
  * Monotonic Sequence Packet Loss Percentage.
* Simultaneously transmit probes during Stage 2.2 throughput saturation to measure **Bufferbloat Delta ($\Delta L$)**.

#### Files & Components Likely to Change:
* `src/features/diagnostics/engine/webrtc-probe.ts` (New)
* `src/features/diagnostics/engine/bufferbloat-analyzer.ts` (New)

#### Acceptance Criteria:
1. Packet loss mathematically verified against artificial server-side packet drop simulation.
2. Jitter calculated strictly per RFC 3550 formulation.
3. If WebRTC fails or is blocked by enterprise firewall, engine gracefully downgrades to WebSocket mode and explicitly labels packet loss as `"Unavailable in current browser sandbox"`.

---

### Stage 2.4: Dual UI Experience (Consumer Summary & Deep Telemetry)

#### Objective:
Design and build the interactive live diagnostics interface adhering to the approved warm-beige visual identity, anti-AI-slop standard, and accessibility guidelines.

#### Technical Scope:
* **Consumer Mode:**
  * Clean, calm dial/gauge showing current phase (Ping $\rightarrow$ Download $\rightarrow$ Upload).
  * High-contrast Bufferbloat Letter Grade Badge (A+ to F) with plain-English explanation.
  * Clear data usage pill (e.g. *"Session Data: 124 MB"*).
* **Technical Mode (Toggleable):**
  * Real-time throughput graph over time ($200\text{ ms}$ resolution).
  * Latency jitter histogram and packet arrival interval timeline.
  * Negotiated socket protocol (HTTP/2, TLS 1.3, WebRTC SCTP).
* Full keyboard navigation (`Space`/`Enter` to start, `Esc` to cancel).
* Native RTL layout symmetry for Arabic and Urdu.

#### Files & Components Likely to Change:
* `src/features/diagnostics/components/LiveDiagnosticsRunner.tsx` (New)
* `src/features/diagnostics/components/DiagnosticsGauge.tsx` (New)
* `src/features/diagnostics/components/BufferbloatGradeCard.tsx` (New)
* `src/features/diagnostics/components/TelemetryHistogram.tsx` (New)
* `src/features/diagnostics/HeroSection.tsx` (Wire CTA to live runner)

#### Acceptance Criteria:
1. Meets WCAG 2.2 AAA color contrast on warm beige (`#F2EBDD`).
2. High-legibility typography using Manrope for headings and JetBrains Mono for telemetry numbers.
3. Zero layout shifts (CLS = 0) during phase transitions.
4. Smooth graceful animations with full `prefers-reduced-motion` compliance.

---

### Stage 2.5: Application Readiness Indices, Local History & E2E Validation

#### Objective:
Compute standardized Gaming and Video Conferencing Readiness Scores (0-100), persist local test history in browser storage, and validate end-to-end reliability.

#### Technical Scope:
* Implement Gaming Readiness Index (0 - 100) based on weighted formula.
* Implement Video Conferencing Index (0 - 100).
* Persist last 10 test results in `localStorage` under `netdetect_history` with zero server transmission.
* Add "Clear History" and "Export Results (JSON/CSV)" capabilities.
* Playwright E2E test suite simulating various network profiles:
  * Fiber 1Gbps (Low latency, zero loss).
  * Congested DSL (High bufferbloat, 150ms spike).
  * Unstable Wi-Fi (5% packet loss, 35ms jitter).

#### Files & Components Likely to Change:
* `src/features/diagnostics/utils/scoring.ts` (New)
* `src/features/diagnostics/hooks/useTestHistory.ts` (New)
* `src/features/diagnostics/components/ReadinessCard.tsx` (New)
* `e2e/diagnostics.spec.ts` (New Playwright tests)

#### Acceptance Criteria:
1. Scoring algorithms produce consistent, reproducible index values.
2. History is 100% private to client browser with working export and purge actions.
3. Automated Playwright test suite passes across simulated network conditions.
4. Complete test passes on desktop (1440px), tablet (768px), and mobile (320px).

