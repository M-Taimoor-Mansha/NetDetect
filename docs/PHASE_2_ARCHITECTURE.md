# NetDetect Phase 2: Technical Architecture Blueprint
## High-Precision, Privacy-First Global Internet Diagnostics Engine

---

## 1. Executive Summary & Architecture Philosophy

NetDetect Phase 2 establishes the technical core of the platform: a genuine, explainable, and reproducible browser-based internet diagnostics engine.

Most commercial speed-test platforms rely on closed-source Flash/Java legacy conventions, single-stream HTTP bursts that mask bufferbloat, or black-box algorithms designed to produce inflated marketing numbers for ISPs. Conversely, NetDetect's architecture is founded on **scientific network integrity**:
1. **Zero Fabrication:** Every displayed bit, millisecond, and packet percentile is derived directly from measurable socket events.
2. **True Protocol Transparency:** HTTP round-trip time is never conflated with ICMP ping. Packet loss is only reported when an unreliable transport protocol (WebRTC DataChannel / UDP) is used.
3. **Sandbox-Aware Engineering:** Browser execution is isolated to non-privileged Web APIs without deceptive claims of inspecting local router kernel state.
4. **Zero-Budget Initial Scalability:** Designed to operate on low-cost/free-tier unmetered infrastructure without succumbing to crippling cloud egress fees.

---

## 2. Browser Networking Primitives Evaluation

Web browsers execute within a strict operating system sandbox. They lack raw socket access (`SOCK_RAW`), raw ICMP echo access, and kernel packet-capture interfaces (`libpcap`). Therefore, an honest diagnostics engine must leverage valid browser-supported primitives.

| Technology | Underlying Protocol | Packet Loss Measurement | Bufferbloat Measurement | Throughput Testing | Browser Support | NetDetect Phase 2 Role |
|---|---|---|---|---|---|---|
| **WebRTC DataChannel** | SCTP over DTLS over UDP | **Yes** (Unordered, `maxRetransmits: 0`) | **Excellent** (Sub-millisecond UDP probes) | Moderate (CPU overhead from user-space SCTP encryption) | 98.4% (Chrome, Safari, Firefox, Edge, iOS, Android) | **Primary for Latency, Jitter, Packet Loss, and Real-Time Gaming/VoIP Scoring** |
| **WebSocket** | Framing over TLS over TCP | No (Kernel retransmits dropped packets) | **Good** (Persistent multiplexed connection) | **High** (Low framing overhead, streamable binary frames) | 99.2% (Universal) | **Primary for Loaded Latency & Uplink Throughput** |
| **Streaming Fetch (ReadableStream)** | HTTP/2 or HTTP/3 over TCP/QUIC | No (Reliable transport) | Fair (HTTP request overhead) | **Excellent** (Multi-stream multi-gigabit saturator) | 97.8% (Modern evergreen browsers) | **Primary for Multi-Stream Download Throughput Saturation** |
| **WebTransport** | HTTP/3 over QUIC (Datagrams & Streams) | **Yes** (Unreliable datagrams) | **Exceptional** (Zero head-of-line blocking) | **Exceptional** (High throughput) | 78.5% (Chromium & Firefox; Safari in progress) | **Phase 3 Future Upgrade Candidate** |

### Decision & Justification: The Hybrid Dual-Engine Architecture
NetDetect Phase 2 will implement a **Hybrid Engine**:
* **WebRTC Unreliable DataChannel:** Handles baseline unloaded latency, packet delay variation (jitter), and true sequence-tracked packet loss.
* **Concurrent Multi-Worker Fetch / WebSocket Pipeline:** Handles downstream and upstream saturation while WebRTC simultaneously measures loaded bufferbloat latency.

---

## 3. High-Level System Architecture

```mermaid
flowchart TD
    subgraph Client ["Client Browser (Browser Sandbox)"]
        UI["Main UI Thread (React 19 + Tailwind v4)"]
        Manager["Diagnostics Engine Coordinator"]
        WorkerPool["Web Worker Pool (4-8 Parallel Workers)"]
        WebRTC["WebRTC SCTP/UDP Engine"]
        
        UI <-->|SharedArrayBuffer / MessageChannel| Manager
        Manager <--> WorkerPool
        Manager <--> WebRTC
    end

    subgraph Discovery ["Edge Discovery & Arbitration"]
        EdgeAPI["Edge Discovery Endpoint (Cloudflare Pages/Workers)"]
    end

    subgraph ServerNode ["NetDetect Measurement Node (netdetect-node)"]
        Daemon["Lightweight Measurement Daemon (Go/Rust)"]
        WSServer["WebSocket Streamer (:443)"]
        RTCServer["WebRTC ICE/STUN/DataChannel (:443 / UDP :3478)"]
        HTTPSink["Zero-Copy HTTP /down & /up Sinks"]
        RateLimiter["Token-Bucket Subnet Rate Limiter"]
        
        Daemon --> WSServer
        Daemon --> RTCServer
        Daemon --> HTTPSink
        Daemon --> RateLimiter
    end

    Client -->|1. Geolocation & Server List| Discovery
    Client -->|2. Unloaded Ping, Jitter & Loss Probe| RTCServer
    Client -->|3. Multi-Stream Saturation| WorkerPool
    WorkerPool <-->|Parallel TCP/TLS Streams| HTTPSink
    Client -->|4. Concurrent Bufferbloat Probe| RTCServer
```

---

## 4. Client-Side Engine Architecture

To eliminate browser main-thread rendering lag from distorting microsecond network measurements, the engine isolates all network operations into dedicated **Web Workers**.

### 4.1 Thread Allocation
1. **Main UI Thread:**
   * Visual rendering (gauges, spectrum visualizers, grade badges).
   * User interaction controls (Start, Pause, Abort, View Raw Telemetry).
   * High-resolution display timer driven by `requestAnimationFrame`.
2. **Coordination Worker (`engine-coordinator.worker.ts`):**
   * Manages test finite state machine (FSM).
   * Coordinates phase sequencing: Edge Discovery $\rightarrow$ Baseline Latency $\rightarrow$ Download Ramp-up $\rightarrow$ Download Saturation + Bufferbloat $\rightarrow$ Upload Ramp-up $\rightarrow$ Upload Saturation + Bufferbloat $\rightarrow$ Results Aggregation.
3. **I/O Worker Pool (`io-streamer.worker.ts` - 4 to 8 instances):**
   * Maintains active TCP/TLS HTTP or WebSocket pipelines to the selected edge node.
   * Consumes chunks directly into pre-allocated memory buffers without generating JavaScript garbage collection pauses.
   * Reports discrete chunk byte counts and timestamps to the coordinator using high-resolution monotonic clocks (`performance.now()`).

### 4.2 State Machine Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Discovering : User clicks "Test Connection"
    Discovering --> ProbingLatency : Nearest Server Selected
    ProbingLatency --> DownloadRamp : Baseline Latency & Jitter Locked
    DownloadRamp --> DownloadSustained : Slow-Start Discarded (~2.0s)
    DownloadSustained --> UploadRamp : Bufferbloat Measured
    UploadRamp --> UploadSustained : Slow-Start Discarded (~2.0s)
    UploadSustained --> ComputingScores : Bufferbloat Measured
    ComputingScores --> Completed : Scores Normalized
    Completed --> Idle : Reset
    
    Discovering --> ErrorState : Endpoint Unreachable
    ProbingLatency --> ErrorState : Handshake Timeout
    DownloadSustained --> ErrorState : Socket Disconnected
    ErrorState --> Idle : User Acknowledges
```

---

## 5. Server-Side Daemon (`netdetect-node`)

The server-side measurement endpoint must be extremely lightweight, memory-safe, and capable of saturating 10 Gbps interfaces without CPU starvation.

### 5.1 Daemon Specifications
* **Implementation Language:** Go or Rust (single static binary, zero runtime dependencies).
* **Memory Footprint:** $\le 30\text{ MB}$ RSS under concurrent multi-gigabit load.
* **Network I/O:** Asynchronous non-blocking epoll (Linux) or kqueue (BSD/macOS).
* **Zero-Copy Generation:**
  * For download tests, the server reads from a static circular PRNG memory buffer (64 MB of random, non-compressible bytes) and sends it over sockets using `splice(2)` or `sendfile(2)`.
  * For upload tests, the server reads incoming bytes directly into `/dev/null` discarding data immediately without disk I/O.
* **Protocols Served:**
  * HTTPS (HTTP/1.1 and HTTP/2) on port 443.
  * WebSockets (`wss://`) on port 443.
  * WebRTC DataChannel (ICE/STUN on UDP port 3478 + DTLS/SCTP on UDP ports 20000–25000 or multiplexed on port 443 via TURN/DTLS).

---

## 6. Edge Server Discovery and Arbitration

Before testing commences, the client must locate the lowest-latency, unconstrained measurement node without relying on inaccurate commercial IP geolocation databases:

1. **Regional Manifest Request:**
   * Client fetches `/api/v1/nodes.json` from the central static origin (Cloudflare Pages).
   * Manifest lists verified NetDetect nodes with geographical coordinates, country, ISP/datacenter host, and active status.
2. **Latency Arbitration Probe:**
   * Client issues 3 consecutive rapid HTTP HEAD requests to `/health` on the 3 geographically closest nodes.
   * The node with the lowest median HTTP RTT and lowest variance is selected.
   * If a node returns HTTP 429 (Rate Limited) or fails health check, it is immediately bypassed for the next candidate.

---

## 7. Compatibility Matrix

| Platform / Browser | WebSocket Multi-Stream | WebRTC DataChannel | PerformanceNavigationTiming | Fallback Strategy |
|---|---|---|---|---|
| **Chrome / Edge (Desktop & Android)** | Supported | Supported | Supported | Full hybrid engine with true packet loss & bufferbloat. |
| **Safari (macOS & iOS WebKit)** | Supported | Supported | Supported | Full hybrid engine; iOS low-power mode adapts worker count to 4. |
| **Firefox (Desktop & Android)** | Supported | Supported | Supported | Full hybrid engine; worker allocation tuned to Firefox thread scheduler. |
| **Legacy / Restricted Browsers** | Supported | Unsupported | Partial | Falls back to Multi-Stream WebSocket engine; packet loss labeled "Unavailable in current browser sandbox". |

---

## 8. Architectural Integrity Summary

1. **No Kernel Mimicry:** The engine never pretends to have ICMP socket access.
2. **Transparent Computation:** Formulas are published in open client source files.
3. **Decoupled Architecture:** The frontend React UI remains purely a visual and interactive layer; all telemetry is computed in worker threads and formatted through standardized types.

