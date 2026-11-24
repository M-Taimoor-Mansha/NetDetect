# NetDetect Phase 2: Stage 2.3 Implementation Specification
## WebRTC DataChannel, UDP-Based Jitter and Packet Loss Measurement

---

## 1. Executive Summary

Stage 2.3 establishes the genuine UDP transport layer for the NetDetect global diagnostics platform. Unlike HTTP or WebSocket connections—which operate over TCP and inherently mask packet loss behind kernel retransmissions and jitter behind congestion-window smoothing—Stage 2.3 implements genuine, unsimulated network probing using an unreliable, unordered WebRTC DataChannel backed by the Go Pion WebRTC stack on the measurement server.

### Key Principles Enforced:
1. **Zero Fabricated Metrics:** Every reported packet loss percentage and jitter metric is derived from actual sequence accounting and arrival timestamp deltas over genuine network sockets. If WebRTC or UDP is blocked by a corporate firewall or unsupported in a client environment, NetDetect reports the measurement as unavailable rather than fabricating baseline estimates.
2. **True UDP Semantics:** Probing channels are strictly initialized with `ordered: false` and `maxRetransmits: 0`. The server verifies this configuration upon channel negotiation and rejects reliable/ordered channels to prevent TCP-like retransmission concealment.
3. **Clock-Independent RFC 3550 Jitter:** Inter-arrival jitter calculation uses the standard RFC 3550 estimator. By computing difference-of-differences in packet transit times, constant sender/receiver clock skew is eliminated without requiring NTP clock synchronization.
4. **Observation Window with Late-Arrival Grace Period:** Missing sequence numbers are not declared lost prematurely while probes are in flight; a dedicated observation window accommodates jitter buffers and out-of-order deliveries.
5. **Robust Abuse Prevention:** Server limits concurrent WebRTC sessions, restricts probe payload sizes to 32 bytes, bounds burst sizes, and terminates stale sessions via automated background sweepers.

---

## 2. Preflight Audit Remediations (Stage 2.2)

Before implementing Stage 2.3, the mandatory Stage 2.2 preflight audit was completed and documented in `docs/PHASE_2_STAGE_2_2_REMEDIATION.md`:
* **Server-Side Cumulative Session Quota:** Added `server/netdetect-node/internal/session/tracker.go` to enforce shared download and upload ceilings across all workers and sequential requests. Prevents token replay and multi-worker quota multiplication.
* **Strict Tier Validation:** Added validation in `handlers/session.go` for speed tiers (`standard`, `high`, `gigabit`), immediately rejecting invalid or injected tier values with `HTTP 400 Bad Request` and enforcing server safety ceilings.
* **Unit Precision:** Standardized all measurement math and documentation on unambiguous decimal units ($1\text{ MB} = 1,000,000\text{ bytes}$, $1\text{ Mbps} = 1,000,000\text{ bits/s}$) and corrected the gigabit quota ceiling ($1.25\text{ GB}$ required for a full 10-second $1\text{ Gbps}$ measurement).
* **Upload Fallback Semantics:** Clarified that pipelined chunk POSTs (required for Firefox and Safari) measure server-acknowledged bytes with HTTP framing overhead, distinct from Chromium's continuous `ReadableStream` upload.

---

## 3. WebRTC Architecture & Signaling Protocol

The WebRTC subsystem is implemented in two mirrored, cleanly separated packages:
- **Server:** `server/netdetect-node/internal/webrtc/`
- **Browser Client:** `src/features/diagnostics/engine/webrtc/`

```
┌─────────────────────────────────────────────────────────────────────────┐
│                          AUTHENTICATED SIGNALING                        │
│                                                                         │
│  Browser Client                                     netdetect-node      │
│         │                                                  │            │
│         │──── POST /api/v1/webrtc/offer (SDP Offer) ──────>│ (Token &   │
│         │     Header: X-NetDetect-Token                    │  CORS      │
│         │     Body: { type: "offer", sdp: "..." }          │  Check)    │
│         │                                                  │            │
│         │<─── HTTP 200 OK (Complete Answer SDP) ───────────│            │
│         │     Body: { type: "answer", sdp: "..." }         │            │
└─────────┼──────────────────────────────────────────────────┼────────────┘
          │                                                  │
┌─────────▼──────────────────────────────────────────────────▼───────────┐
│                      PEER CONNECTION & DATACHANNEL                      │
│                                                                         │
│  Browser Client                                     netdetect-node      │
│         │                                                  │            │
│         │◄══════════ ICE Connectivity (STUN UDP) ═════════►│            │
│         │                                                  │            │
│         │◄══════════ WebRTC DataChannel (SCTP/DTLS/UDP) ══►│            │
│         │            ordered: false, maxRetransmits: 0     │            │
└─────────────────────────────────────────────────────────────────────────┘
```

### 3.1 Signaling Flow (`POST /api/v1/webrtc/offer`)
1. **Authentication:** The client provides the HMAC-SHA256 session bearer token obtained from `/api/v1/session`. The server validates token validity, subnet match, and unexpired session status via `session.Tracker`.
2. **Origin Validation:** Enforces CORS against `ALLOWED_ORIGINS` to prevent unauthorized cross-origin abuse.
3. **Payload Clamping:** Limits incoming SDP offer payloads to a maximum of $64\text{ KB}$ via `io.LimitReader` to defend against memory exhaustion attacks.
4. **Candidate Gathering:** The server initializes a Pion `PeerConnection` with configured STUN servers (`stun:stun.l.google.com:19302`), sets the remote offer, creates an answer, and awaits `GatheringCompletePromise(pc)` so that all server candidates (host and srflx) are included directly in the answer SDP.
5. **No Trickle ICE Required:** Returning complete SDP answers over standard HTTP POST simplifies signaling, eliminates the need for separate WebSocket signaling channels, and works transparently through reverse proxies.

---

## 4. Binary Probe Protocol

To eliminate serialization overhead, prevent UDP fragmentation, and maintain nanosecond/millisecond timing accuracy, probes use a packed **32-byte big-endian binary format**:

```
 0                   1                   2                   3
 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1 2 3 4 5 6 7 8 9 0 1
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|   Magic 'N'   |   Magic 'D'   |  Message Type |     Flags     |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                    Sequence Number (uint32)                   |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                                                               |
+                    Send Timestamp Ms (int64)                  +
|                                                               |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                                                               |
+                    Recv / Echo Timestamp Ms (int64)           +
|                                                               |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                      Extra Metric (uint32)                    |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
|                        Reserved (uint32)                      |
+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+-+
```

### Defined Message Types:
| Code | Identifier | Direction | Purpose |
|---|---|---|---|
| `0x01` | `MsgTypeRTTPing` | Client $\to$ Server | RTT latency ping probe |
| `0x02` | `MsgTypeRTTPong` | Server $\to$ Client | Echo pong containing client send time & server time |
| `0x03` | `MsgTypeUplinkProbe` | Client $\to$ Server | Client-to-server jitter & packet loss probe |
| `0x04` | `MsgTypeDownlinkProbe` | Server $\to$ Client | Server-to-client burst probe (paced at 20ms) |
| `0x05` | `MsgTypeUplinkStatsReq` | Client $\to$ Server | Request server-observed uplink statistics |
| `0x06` | `MsgTypeUplinkStatsResp`| Server $\to$ Client | Summary packet with server loss % & jitter |

---

## 5. Measurement Methodologies

### 5.1 RFC 3550 Inter-Arrival Jitter
Jitter is calculated in strict accordance with **RFC 3550 Section 6.4.1**:
For packet $i-1$ and packet $i$, let:
* $S_{i-1}, S_i$ be the transmission timestamps recorded by the sender.
* $R_{i-1}, R_i$ be the arrival timestamps recorded by the receiver.

The transit time difference $D(i-1, i)$ is:
$$D(i-1, i) = (R_i - R_{i-1}) - (S_i - S_{i-1})$$

The smoothed inter-arrival jitter $J_i$ is updated recursively:
$$J_i = J_{i-1} + \frac{|D(i-1, i)| - J_{i-1}}{16}$$

#### Clock Independence Proof:
$$\begin{aligned}
D(i-1, i) &= (R_i - S_i) - (R_{i-1} - S_{i-1}) \\
&= (R_i - R_{i-1}) - (S_i - S_{i-1})
\end{aligned}$$
Because the formula measures the difference between receiver elapsed time and sender elapsed time, any constant clock difference $T_{\text{offset}} = R - S$ cancels out completely:
$$(R_i + T_{\text{offset}} - (R_{i-1} + T_{\text{offset}})) = R_i - R_{i-1}$$
Therefore, **synchronized clocks (NTP/PTP) between the browser and server are mathematically unnecessary**. Monotonic millisecond clocks on both ends are sufficient.

### 5.2 Packet Loss & Observation Window
Packet loss is computed independently in both directions:
$$\text{Packet Loss (\%)} = \left(\frac{N_{\text{expected}} - N_{\text{received}}}{N_{\text{expected}}}\right) \times 100\%$$

* **Sequence Tracking:** Every probe carries a monotonically increasing sequence counter ($1 \dots N$).
* **Out-of-Order Handling:** Late-arriving packets are recorded in a hash set; out-of-order sequence arrivals increment an `outOfOrder` metric rather than being incorrectly declared as lost.
* **Duplicate Detection:** Replicated datagrams are logged in a `duplicates` counter and do not artificially inflate the received count.
* **Observation Window:** The receiver keeps the measurement window open for the entire duration of the burst plus a **$600\text{ ms}$ observation grace window**. Only upon closure of the observation window are sequence gaps finalized as lost.

### 5.3 Monotonic RTT Latency
* The client transmits $15$ RTT ping probes paced at $40\text{ ms}$ intervals over the DataChannel.
* For each ping, the client records the precise monotonic timestamp using `performance.now()`.
* Upon receiving the server's immediate pong echo, the client computes:
  $$\text{RTT} = T_{\text{recv}} - T_{\text{send}}$$
* Metrics computed: Min RTT, Median RTT, Mean RTT, Max RTT, and Standard Deviation.

---

## 6. Resource Limits & Abuse Protection

| Resource | Enforced Limit | Location |
|---|---|---|
| **Max Concurrent WebRTC Sessions** | 50 sessions | `webrtc.Manager` |
| **Max Probes per Measurement** | 50-100 probes | `engine.ts` / `manager.go` |
| **Probe Pacing Interval** | $20\text{ ms}$ ($50\text{ packets/sec}$) | `engine.ts` / `manager.go` |
| **Max Datagram Size** | $32\text{ bytes}$ | `protocol.go` |
| **Signaling SDP Body Limit** | $64\text{ KB}$ | `handler.go` |
| **Diagnostic Session Timeout** | $8.0\text{ seconds}$ client / $15.0\text{ seconds}$ server | `engine.ts` / `manager.go` |
| **Stale Session Eviction** | Automated sweeper every $15\text{ seconds}$ | `manager.go` |
| **DataChannel Isolation** | Single channel label: `"netdetect-diagnostics"` | `manager.go` |

All goroutines and peer connections are bound to `context.Context` lifecycles. Cancellation or socket failure triggers immediate cleanup of OS sockets, DataChannels, and memory allocations.

---

## 7. Automated Test Evidence

### 7.1 Go Server Test Suite (`go test -v ./...`)
- `internal/session`: 3 tests passing.
- `internal/webrtc`: 4 tests passing (binary packet serialization/deserialization, RFC 3550 jitter calculation, sequence loss tracking with duplicates, HTTP offer handler validation).
- `internal/server`: 12 tests passing.
- **Total:** **19 Go test suites passing (100% pass rate).**

### 7.2 Frontend TypeScript Engine Test Suite (`npm test`)
- Calculations & Throughput Engine: 6 tests passing.
- Node API Client: 6 tests passing.
- Worker Coordinator: 3 tests passing.
- NetDetectEngine High-Level Orchestrator: 3 tests passing.
- Live Go Server Transport Integration: 4 tests passing against live daemon.
- WebRTC Diagnostics Engine: 4 tests passing (feature detection, unsupported fallback, mutex, abort).
- WebRTC Binary Protocol: 5 tests passing (RTT ping/pong, probe types, magic header validation, buffer length checks).
- WebRTC Statistics & Formulas:
  - RFC 3550 Jitter Estimator: 2 tests passing.
  - Sequence-Based Packet Loss Accounting: 4 tests passing (in-order, gaps, out-of-order, duplicates).
  - RTT Latency Calculations: 2 tests passing (sample statistics, empty set safety).
- **Total:** **39 frontend tests passing (100% pass rate).**

### 7.3 Static Quality & Production Build
- `npm run lint`: **0 errors, 0 warnings** (strict ESLint rules).
- `go vet ./...`: **0 warnings**.
- `npm run build`: **Built production bundle in 1.51s** with strict TypeScript type checks.

---

## 8. Browser Compatibility & Real-World Limitations

| Capability | Chrome / Edge | Firefox | Safari (macOS / iOS) |
|---|---|---|---|
| **WebRTC PeerConnection** | Supported | Supported | Supported |
| **Unreliable DataChannel** (`ordered: false, maxRetransmits: 0`) | Supported | Supported | Supported |
| **Monotonic Timing (`performance.now()`)** | Supported ($\approx 5\text{-}20\mu s$ reduced) | Supported ($1\text{ms}$ precision default) | Supported ($1\text{ms}$ precision default) |
| **STUN Discovery (srflx candidate)** | Supported | Supported | Supported (subject to iOS tab focus) |
| **Private Sandbox Fallback** | Handled | Handled | Handled |

### Known Environmental Nuances:
1. **Enterprise Firewall / Strict NAT:** In symmetric NAT environments or where UDP ports $1024-65535$ are blocked by enterprise firewalls, direct UDP host/srflx binding will fail unless a TURN relay is configured. If only TCP TURN is reachable, NetDetect detects `candidateType: 'relay'` and flags `isDirectUdp: false`, honestly informing the user that packet loss measurements reflect relay transport rather than pure UDP.
2. **Localhost Testing vs Real Internet:** On loopback (`127.0.0.1`), transmission delay variance is negligible ($< 0.1\text{ ms}$) and packet loss is $0\%$. Genuine loss and jitter occur across multi-hop WAN links under real routing conditions.

