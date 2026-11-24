# NetDetect Phase 2: Measurement Methodology & Scientific Integrity
## Mathematical Formulations, RFC Compliance, and Protocol Definitions

---

## 1. Principles of Technical Honesty

NetDetect operates under strict mathematical and scientific guidelines:
1. **Never conflate HTTP RTT with ICMP Ping:** An HTTP round-trip includes application parsing, TLS records, and browser event queueing. ICMP Echo is an IP-level protocol (Protocol 1) processed in the operating system kernel. NetDetect always labels measurements with their exact protocol layer.
2. **Never calculate Jitter from a single transaction:** Jitter is the statistical variance of packet inter-arrival times across a stream.
3. **Never claim Packet Loss on reliable TCP streams:** TCP automatically retransmits lost packets in the kernel. Without WebRTC unordered UDP or server TCP_INFO access, packet loss cannot be honestly reported.
4. **Discard TCP Slow Start:** Measuring the initial ramp-up distorts line capacity. NetDetect enforces statistical steady-state sampling.

---

## 2. Metric Specifications & Mathematical Formulations

### 2.1 Download Throughput (Megabits per Second - Mbps)

#### The Problem with Naive Tests:
A single TCP stream cannot saturate high-bandwidth, high-latency connections due to the Bandwidth-Delay Product (BDP) and TCP window scaling limits ($BDP = \text{Bandwidth} \times \text{RTT}$). Furthermore, transparent proxy caches and WAN accelerators can artificially inflate numbers if payloads are compressible.

#### NetDetect Methodology:
* **Stream Multiplexing:** Client spawns $N$ concurrent workers ($N = 4$ on mobile/tablets, $N = 8$ on multi-core desktops).
* **Payload Generation:** Server streams random, high-entropy cryptographic binary data (incompressible with GZIP/Brotli).
* **Warmup Phase (Slow-Start Exclusion):** The first $2.0\text{ seconds}$ of data transfer are categorized as TCP Slow Start ramp-up and excluded from the sustained throughput calculation.
* **Measurement Window:** Telemetry is sampled across continuous sliding windows of $\Delta t = 200\text{ ms}$.

#### Mathematical Formula:
For each sampling interval $k$ spanning $t_k - t_{k-1}$:
$$\text{Instantaneous Throughput}_k = \frac{\sum_{i=1}^{N} \Delta \text{Bytes}_{i,k} \times 8}{(t_k - t_{k-1}) \times 10^6} \quad [\text{Mbps}]$$

#### Final Reported Metrics:
1. **Sustained Throughput:** Trimmed mean (excluding the top 5% and bottom 5% outliers) over the steady-state period:
   $$\bar{T}_{\text{sustained}} = \frac{1}{|K_{\text{steady}}|} \sum_{k \in K_{\text{steady}}} T_k$$
2. **Peak Throughput:** 95th percentile instantaneous throughput:
   $$T_{\text{95th}} = \text{Percentile}_{95}(\{T_k\})$$
3. **Total Data Consumed:** Explicitly displayed in Megabytes ($\text{MB}$) to maintain complete data awareness.

---

### 2.2 Upload Throughput (Megabits per Second - Mbps)

#### Methodology:
* Workers generate client-side random `Uint8Array` memory buffers in Web Workers.
* Data is pushed via HTTP POST or WebSocket binary messages to the server's `/dev/null` stream sink.
* Upstream transfer progress is tracked using high-resolution monotonic timestamps (`performance.now()`).
* Slow-start ramp-up ($2.0\text{ seconds}$) is discarded similarly to the download pipeline.

$$\text{Upload Throughput} = \frac{\Delta \text{Bytes Uploaded} \times 8}{\Delta t \times 10^6} \quad [\text{Mbps}]$$

---

### 2.3 Latency (Unloaded vs Loaded)

#### A. Baseline Unloaded Latency ($L_{\text{unloaded}}$):
* Measured prior to any throughput saturation.
* 20 sequential probes are sent via **WebRTC DataChannel** (or persistent WebSocket over TLS) to the measurement node.
* Probes are spaced $100\text{ ms}$ apart to prevent queue buildup.
* **Formula:**
  $$L_{\text{unloaded}} = \text{Median}(\{RTT_1, RTT_2, \dots, RTT_{20}\})$$
  *(Median is used rather than mean to eliminate OS scheduling spikes).*

#### B. Loaded Latency & Bufferbloat ($L_{\text{loaded}}$):
* Bufferbloat occurs when home routers or modems excessively buffer packets during heavy network traffic, delaying time-sensitive packets.
* During the peak sustained **Download Phase**, the engine concurrently transmits continuous latency probes every $100\text{ ms}$ to measure downstream buffer delay.
* During the peak sustained **Upload Phase**, continuous latency probes measure upstream buffer delay.

#### Bufferbloat Delta Calculation:
$$\Delta L_{\text{down}} = L_{\text{download\_loaded}} - L_{\text{unloaded}}$$
$$\Delta L_{\text{up}} = L_{\text{upload\_loaded}} - L_{\text{unloaded}}$$

#### Bufferbloat Grading Standard:

| Bufferbloat Delta ($\Delta L$) | Grade | Suitability | Impact on Real-Time Applications |
|---|---|---|---|
| $\le 5\text{ ms}$ | **A+** | Pristine | Zero lag spike during 4K streaming or downloads. |
| $6 - 15\text{ ms}$ | **A** | Excellent | Negligible impact on competitive gaming and voice calls. |
| $16 - 35\text{ ms}$ | **B** | Good | Slight jitter in voice calls during heavy family downloads. |
| $36 - 75\text{ ms}$ | **C** | Fair | Noticeable input lag in online gaming; call stutter. |
| $76 - 150\text{ ms}$ | **D** | Poor | Severe gaming rubberbanding; video conferencing freeze frames. |
| $> 150\text{ ms}$ | **F** | Degraded | Unusable real-time communications under network load. |

---

### 2.4 Jitter (Packet Delay Variation - PDV)

Jitter measures the inconsistency in packet arrival times. NetDetect adheres strictly to the **RFC 3550 (RTP/RTCP)** standard for interarrival jitter:

#### Mathematical Formulation:
For packet $i$ sent at time $S_i$ and received at time $R_i$, and previous packet $i-1$ sent at $S_{i-1}$ and received at $R_{i-1}$:
1. Difference in transmission delay:
   $$D(i-1, i) = (R_i - S_i) - (R_{i-1} - S_{i-1})$$
2. Exponentially smoothed moving average (RFC 3550 filter):
   $$J_i = J_{i-1} + \frac{|D(i-1, i)| - J_{i-1}}{16}$$

NetDetect displays both:
* **RFC 3550 Smoothed Jitter:** General voice/video stream stability.
* **Maximum Jitter Spike:** $\max(|D(i-1, i)|)$, critical for gaming hit registration.

---

### 2.5 Packet Loss Measurement (WebRTC Monotonic Tracking)

Packet loss cannot be measured over TCP because the TCP transmission control block automatically retransmits missing segments. 

#### NetDetect WebRTC Loss Architecture:
* Channel created with:
  ```ts
  const channel = pc.createDataChannel('loss-probe', {
    ordered: false,
    maxRetransmits: 0, // Unreliable UDP behavior
  });
  ```
* Client sends 100 structured binary datagrams at $20\text{ ms}$ intervals.
* Each packet contains:
  * A 32-bit monotonic sequence counter ($seq = 0, 1, 2, \dots, 99$).
  * A 64-bit high-resolution timestamp.
* The receiver verifies sequence arrivals. A packet not received within a $1,500\text{ ms}$ window following the final sequence is confirmed lost.

#### Mathematical Formulation:
$$\text{Packet Loss Rate (\%)} = \frac{N_{\text{sent}} - N_{\text{received}}}{N_{\text{sent}}} \times 100\%$$
*If WebRTC is disabled by enterprise browser policy, Packet Loss is explicitly flagged as `"Unavailable in current browser sandbox"`, never simulated.*

---

### 2.6 Application Readiness Indices

Rather than generic "good/bad" badges, NetDetect calculates index scores based on strict networking criteria:

#### A. Competitive Gaming Readiness Index (0 - 100)
Online multiplayer gaming requires low absolute latency, near-zero jitter, zero packet loss, and minimal bufferbloat:
$$\text{Score}_{\text{gaming}} = 100 - (0.45 \times \text{Min}(L_{\text{unloaded}}, 120)) - (1.2 \times \text{Min}(J, 30)) - (8.0 \times \text{Min}(\text{Loss}_{\%}, 10)) - (0.25 \times \text{Min}(\Delta L_{\text{loaded}}, 100))$$
* **Score $\ge 90$:** Competitive Tournament Ready.
* **Score $75 - 89$:** Casual Multiplayer Ready.
* **Score $50 - 74$:** Noticeable Disadvantage / Delay.
* **Score $< 50$:** Unfavorable / High Latency Desync.

#### B. Video Conferencing & Remote Work Readiness (0 - 100)
Video conferencing (Zoom, Google Meet, Teams) requires symmetrical bandwidth ($\ge 5\text{ Mbps}$ up and down), stable latency under $100\text{ ms}$, jitter $< 20\text{ ms}$, and packet loss $< 2\%$:
$$\text{Score}_{\text{video}} = 100 - (0.2 \times \text{Min}(L_{\text{unloaded}}, 150)) - (1.0 \times \text{Min}(J, 40)) - (10.0 \times \text{Min}(\text{Loss}_{\%}, 5)) - \text{Penalty}_{\text{bandwidth}}$$
*(Where $\text{Penalty}_{\text{bandwidth}} = 30$ if upload $< 3\text{ Mbps}$, $15$ if upload $< 5\text{ Mbps}$, $0$ if $\ge 10\text{ Mbps}$).*

---

## 3. Transparency & Confounding Factors

NetDetect embeds clear educational tooltips explaining external confounding variables:
1. **Wi-Fi Interference & Antennas:** Single-stream 1x1 MIMO Wi-Fi devices (e.g. budget IoT or smart TVs) will measure significantly lower speeds than a 2x2 MIMO laptop or 1GbE wired desktop on the exact same router.
2. **VPN & Proxy Tunneling:** Active VPNs encrypt packets and route traffic through remote intermediary gateways, increasing latency and reducing throughput.
3. **Browser Process Contention:** Heavy background tab CPU utilization can delay JavaScript event loop processing by tens of milliseconds. Web Worker isolation mitigates this.
4. **ISP Interconnects vs CDN Caches:** A test against a regional NetDetect node measures true ISP transit throughput, whereas browsing large streaming sites often hits on-net ISP edge caches.

---

## 4. Stage 2.2 Browser Engine & Throughput Ceiling Analysis

### 4.1 Theoretical Throughput Ceiling Analysis

Let $B$ be the maximum session byte quota and $t$ be the test phase duration in seconds.
Using standard decimal definitions ($1\text{ MB} = 1,000,000\text{ bytes}$, $1\text{ Mbps} = 1,000,000\text{ bits per second}$):
$$\text{Max Throughput (Mbps)} = \frac{B \times 8}{t \times 10^6}$$

Under the default standard server limits ($B_{\text{down}} = 100\text{ MB} = 100,000,000\text{ bytes}$, $B_{\text{up}} = 50\text{ MB} = 50,000,000\text{ bytes}$, $\text{Max Duration} = 10.0\text{ s}$):

| Test Phase Duration ($t$) | Max Measurable Downlink Throughput ($100\text{ MB}$) | Max Measurable Uplink Throughput ($50\text{ MB}$) | Time to Exhaust Quota at Line Rate ($1\text{ Gbps} = 125\text{ MB/s}$) |
|---|---|---|---|
| **$3.0\text{ seconds}$** | $266.67\text{ Mbps}$ | $133.33\text{ Mbps}$ | $0.80\text{ s}$ |
| **$5.0\text{ seconds}$** | $160.00\text{ Mbps}$ | $80.00\text{ Mbps}$ | $0.80\text{ s}$ |
| **$7.0\text{ seconds}$ ($2\text{s}$ warmup + $5\text{s}$ sustained)** | $114.29\text{ Mbps}$ | $57.14\text{ Mbps}$ | $0.80\text{ s}$ |
| **$10.0\text{ seconds}$ (Max session limit)** | $80.00\text{ Mbps}$ | $40.00\text{ Mbps}$ | $0.80\text{ s}$ |

#### Critical Engineering Findings:
1. **The 100 MB Downlink Cap cannot measure high-speed broadband:** A user on a Gigabit fiber connection ($1\text{ Gbps}$) exhausts the entire $100\text{ MB}$ quota in just **$0.80\text{ seconds}$**, terminating the test before even completing the $2.0\text{ s}$ TCP slow-start warmup!
2. **Honest Truncation Detection:** If a test terminates early because the server byte ceiling was reached, the browser client **must never** claim the user's connection was capped at that speed. It must explicitly report: *"Test limited by server session quota (<quota> MB reached in <t>s)"*.
3. **Gigabit Line Math (1.25 GB Requirement):** A $1\text{ Gbps}$ line ($10^9\text{ bps} = 125\text{ MB/s}$) transfers $1,250\text{ MB}$ ($1.25\text{ GB}$) in $10\text{ seconds}$. A $1.0\text{ GB}$ ($1,000\text{ MB}$) quota exhausts in $8.0\text{ seconds}$ and is mathematically insufficient for a full 10-second run.
4. **Tiered Quota Architecture:** To support gigabit measurement without unbounded cloud egress costs, NetDetect implements three server-enforced tiers:
   - **Standard Tier (Default):** $100\text{ MB}$ down / $50\text{ MB}$ up (supports up to $114\text{ Mbps}$).
   - **High-Speed Tier:** $350\text{ MB}$ down / $150\text{ MB}$ up (supports up to $400\text{ Mbps}$).
   - **Gigabit Tier:** $1,250\text{ MB}$ ($1.25\text{ GB}$) down / $500\text{ MB}$ up.

---

### 4.2 Web Worker Concurrency Model (4 vs 8 Workers)

To measure high-bandwidth connections, multiple parallel HTTP/TCP connections are necessary to overcome TCP window scaling restrictions and latency-induced throughput caps.

* **4 Workers (Default Standard):**
  - Optimal across both desktop and mobile platforms.
  - Slices session quotas into 4 equal worker sub-budgets.
  - Squeezes maximum throughput out of modern broadband while avoiding CPU thread contention or UI thread starvation on budget mobile devices.
* **8 Workers:**
  - Evaluated on desktop multi-gigabit connections ($> 1\text{ Gbps}$).
  - On low-power mobile devices, 8 workers can cause garbage-collection pressure and thread context switching that paradoxically degrades measurement accuracy.
  - **Verdict:** NetDetect defaults to 4 workers, with dynamic scaling to 8 workers reserved strictly for confirmed multi-gigabit desktop environments.

---

### 4.3 Browser Compatibility Matrix

| Feature / Browser | Google Chrome (105+) | Microsoft Edge (105+) | Mozilla Firefox | Apple Safari (macOS & iOS) | Android WebViews |
|---|---|---|---|---|---|
| **Web Workers** | Supported | Supported | Supported | Supported | Supported |
| **Fetch Response Streaming (`ReadableStream`)** | Supported | Supported | Supported | Supported | Supported |
| **Request Body Streaming (`duplex: 'half'`)** | **Supported** | **Supported** | **Unsupported** (Bug 1388309) | **Unsupported** (TypeError on stream) | Supported (Chromium based) |
| **Pipelined ArrayBuffer Uplink Fallback** | Supported | Supported | **Supported (Primary)** | **Supported (Primary)** | Supported |
| **AbortController** | Supported | Supported | Supported | Supported | Supported |

#### Uplink Measurement Implementation:
Because Safari and Firefox reject `ReadableStream` request bodies in `fetch`, NetDetect implements an **adaptive pipelined chunk upload architecture**:
* On Chromium, streams can utilize native fetch streaming.
* On Firefox, Safari, and Mobile WebKit, workers transmit pipelined chunk POST requests ($64\text{ KB} - 512\text{ KB}$ pre-allocated high-entropy slices).
* Uplink throughput is computed exclusively from bytes confirmed by the server response (`resJson.bytes_received`), completely avoiding inaccurate local client write buffer assumptions.


