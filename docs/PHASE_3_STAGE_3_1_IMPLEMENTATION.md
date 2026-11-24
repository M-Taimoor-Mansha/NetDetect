# NetDetect Phase 3, Stage 3.1: Implementation Report
## Loaded Latency & Bufferbloat Diagnostics

**Implementation Date:** November 11, 2026  
**Audited Target:** NetDetect Stage 3.1  
**Project Root:** `D:\Projects\NetDetect\NetDetect`  
**Status:** Complete & Verified (100% Tests Passing: 92 Node Tests, 20 Playwright E2E Tests, Go Server Verified)

---

## 1. Executive Summary & Architecture Overview

Stage 3.1 completes the primary diagnostic capability gap identified in Phase 2: **scientific, transparent measurement of loaded latency (Bufferbloat)**.

In Phase 2, WebRTC SCTP/UDP probes were executed sequentially *after* throughput saturation finished, leaving latency-under-load unmeasured. Stage 3.1 refactors the measurement pipeline so that WebRTC DataChannel RTT probes run **concurrently** during active multi-worker HTTP download saturation and pipelined HTTP upload saturation.

### Key Architectural Deliverables
1. **Persistent Probe Session Orchestrator:** [`WebRtcProbeSession`](file:///D:/Projects/NetDetect/NetDetect/src/features/diagnostics/engine/webrtc/WebRtcProbeSession.ts) establishes an authenticated WebRTC connection prior to saturation, executes baseline probing, and continuously streams 10 Hz RTT pings during download and upload saturation.
2. **Deterministic Bufferbloat Math & Evaluation Engine:** [`bufferbloatCalculator.ts`](file:///D:/Projects/NetDetect/NetDetect/src/features/diagnostics/engine/bufferbloatCalculator.ts) computes exact percentiles ($p_{25}, p_{50}, p_{75}, p_{90}, p_{95}$), directional latency deltas ($\Delta\text{RTT}_{\text{dl}}, \Delta\text{RTT}_{\text{ul}}$), server turnaround congestion detection, and NetDetect heuristic letter grades (A+ to F).
3. **Consumer UI Bufferbloat Card:** [`BufferbloatCard.tsx`](file:///D:/Projects/NetDetect/NetDetect/src/features/diagnostics/components/BufferbloatCard.tsx) presents the tri-column comparison (Unloaded Baseline vs. Download Loaded vs. Upload Loaded), data transfer disclosures, and accessibility ARIA regions.
4. **In-Depth Diagnostics User Control:** Accessible toggle switch (`role="switch"`) with clear metered data warnings, disabled by default to protect users with restricted data plans.
5. **Go Server Turnaround Telemetry:** [`server/netdetect-node/internal/webrtc/manager.go`](file:///D:/Projects/NetDetect/NetDetect/server/netdetect-node/internal/webrtc/manager.go#L286-L295) updated to record server processing turnaround time in microseconds from the same server clock domain, enabling client-side detection of server congestion.

---

## 2. Measurement Protocol & Timing

### Protocol Phases

```
Session Start (POST /api/v1/session -> HMAC Token)
  │
  ▼
[Phase 1: WebRTC Setup & Baseline Probing (~1.5s)]
  • Authenticated SDP Offer/Answer over HTTP signaling
  • DataChannel: ordered: false, maxRetransmits: 0
  • Target: 30 probes at 20 Hz (50 ms interval)
  • Minimum valid sample threshold: >= 15 echoes
  • Computes baseline median (p50) and p90
  │
  ▼
[Phase 2: Download Saturation + Concurrent Probing (~7s)]
  • Concurrent HTTP download workers saturate pipe (100 MiB ceiling)
  • WebRTC probes dispatched at 10 Hz (100 ms interval)
  • Computes download-loaded median (p50) and p90
  • downloadDeltaRtt = downloadLoadedP50 - unloadedP50
  │
  ▼
[Phase 3: Upload Saturation + Concurrent Probing (~7s)]
  • Concurrent HTTP upload workers saturate pipe (50 MiB ceiling)
  • WebRTC probes dispatched at 10 Hz (100 ms interval)
  • Computes upload-loaded median (p50) and p90
  • uploadDeltaRtt = uploadLoadedP50 - unloadedP50
  │
  ▼
[Phase 4: Synthesis & Evaluation]
  • Worst-case delta: maxDeltaRtt = max(downloadDeltaRtt, uploadDeltaRtt)
  • Reliability classification & NetDetect heuristic grade (A+ through F)
  • Clean socket and worker termination
```

### Distinction from ICMP Ping
NetDetect explicitly discloses that loaded latency is measured via application-layer WebRTC DataChannels (SCTP over DTLS over UDP), including browser execution scheduling and user-space turnaround. It is **never** misrepresented as raw kernel ICMP ping.

---

## 3. Mathematical Formulas & Heuristic Grading Scale

### Percentiles (NIST Linear Interpolation Method)
For a sorted series of $N$ valid non-negative samples:
$$\text{Rank}(p) = \frac{p}{100} \times (N - 1), \quad k = \lfloor \text{Rank} \rfloor, \quad d = \text{Rank} - k$$
$$P_p = V_k \cdot (1 - d) + V_{k+1} \cdot d$$

### RTT Delta Calculation & Negative Delta Handling
$$\Delta\text{RTT}_{\text{raw}} = R_{\text{loaded}, 50} - R_{\text{unloaded}, 50}$$
$$\Delta\text{RTT}_{\text{display}} = \max(0, \Delta\text{RTT}_{\text{raw}})$$
*Negative Delta Policy:* While network jitter or route variation can occasionally result in $\Delta\text{RTT}_{\text{raw}} < 0$, the display delta is clamped to $0\text{ ms}$ for grading purposes, while the raw value is retained in telemetry exports.

### NetDetect-Specific Heuristic Grade Thresholds
Based on worst-case delta $\Delta\text{RTT}_{\text{max}} = \max(\Delta\text{RTT}_{\text{dl}}, \Delta\text{RTT}_{\text{ul}})$:

| Grade | Worst-Case $\Delta\text{RTT}_{\text{max}}$ | NetDetect Heuristic Interpretation |
|---|---|---|
| **A+** | $\le 5\text{ ms}$ | Excellent Queue Management (CAKE / FQ-CoDel active) |
| **A** | $> 5\text{ ms}$ and $\le 15\text{ ms}$ | Very Good (Minimal buffering; optimal for gaming/calls) |
| **B** | $> 15\text{ ms}$ and $\le 40\text{ ms}$ | Moderate Buffering (Noticeable gaming delay under load) |
| **C** | $> 40\text{ ms}$ and $\le 100\text{ ms}$ | Noticeable Bufferbloat (Visible jitter and audio hiccups) |
| **D** | $> 100\text{ ms}$ and $\le 250\text{ ms}$ | Severe Bufferbloat (Video calls stutter/freeze during uploads) |
| **F** | $> 250\text{ ms}$ | Catastrophic Bufferbloat (Excessive FIFO queue congestion) |

*Honesty Requirement:* If reliability is not `'reliable'`, grade is strictly assigned as `null` and displayed with an informative status label (e.g. "Insufficient Samples", "Background Tab", "Server Congested").

---

## 4. Reliability & Edge Case Handling

| Reliability Classification | Trigger Condition | Display Behavior |
|---|---|---|
| **reliable** | $\ge 15$ valid samples in all phases, tab remained visible, server turnaround $\le 2.0\text{ ms}$, no quota interruption. | Full grade badge (A+ to F) displayed with detailed waveform and percentiles. |
| **insufficient-samples** | $< 15$ valid echo replies in baseline, download, or upload phase. | Grade is `null`; displays "Insufficient Samples" notice. |
| **unreliable-tab-backgrounded** | Browser tab became hidden (`document.visibilityState === 'hidden'`) during test. | Grade is `null`; displays background scheduling throttling warning. |
| **server-congested** | Server turnaround ($\Delta T_{\text{server}}$) exceeded $2.0\text{ ms}$ for $> 20\%$ of probe samples. | Grade is `null`; explains server CPU congestion rather than penalizing network. |
| **transport-unavailable** | WebRTC DataChannel was blocked by network firewall or NAT traversal failed. | Grade is `null`; explains transport limitation. |
| **quota-exhausted** | Server session quota reached (100 MiB down / 50 MiB up default cap), truncating transfer early. | Grade is `null`; informs user of early quota truncation. |
| **incomplete-load** | Saturation workers halted before 7-second measurement duration completed. | Grade is `null`; marked incomplete. |
| **cancelled** | User clicked "Cancel Test". | Test aborts immediately; resources cleaned up; never saved to history. |
| **failed** | Network socket error or unreachable node. | Displays error alert with retry timer. |

---

## 5. Controlled Network Experiments Plan & Environment Status

### Environment Status
- **Host OS:** Windows 10/11.
- **WSL 2 Check:** Executed `wsl --status`. The WSL 2 kernel was not installed on this workstation (`"The WSL 2 kernel file is not found. To update or restore the kernel please run 'wsl --update'"`).
- **Compliance Action:** In accordance with Section 8 instructions: *"If a Linux testbed is unavailable, do not claim controlled experiments passed. Document the blocker and provide reproducible commands and test instructions for later execution."*

### Reproducible Controlled Experiment Instructions (Linux / `iproute2`)
To execute controlled bufferbloat validation on a Linux measurement host:

1. **Baseline Link Setup:**
   ```bash
   # Confirm clean 1 Gbps link without qdisc delay
   sudo tc qdisc del dev eth0 root 2>/dev/null
   # Expected NetDetect Measurement: baseline RTT <= 3 ms, deltaRTT <= 3 ms (Grade A+)
   ```

2. **Simulated Bufferbloat Injection (200 ms FIFO queue):**
   ```bash
   sudo tc qdisc add dev eth0 root handle 1: tbf rate 50mbit burst 32kbit latency 400ms
   # Run NetDetect In-Depth Diagnostics.
   # Expected NetDetect Measurement: deltaRTT between 180 ms and 240 ms (Grade D or F).
   ```

3. **Simulated Smart Queue Management (CAKE / FQ-CoDel):**
   ```bash
   sudo tc qdisc replace dev eth0 root cake bandwidth 50mbit
   # Run NetDetect In-Depth Diagnostics.
   # Expected NetDetect Measurement: deltaRTT <= 8 ms (Grade A+ or A).
   ```

---

## 6. Verification & Test Evidence

### Unit & Integration Tests (92 passing tests)
- **Percentile Math:** `src/features/diagnostics/engine/__tests__/bufferbloatCalculator.test.ts` (14 assertions verifying linear interpolation, dirty inputs, NaN filtering, grade boundaries, negative deltas).
- **Concurrency & Lifecycle Integration:** `src/features/diagnostics/engine/__tests__/bufferbloatIntegration.test.ts` (5 integration tests verifying full reports, quota truncation, cancellation, firewall blocks, Grade F queueing).
- **WebRTC Probe Session:** `src/features/diagnostics/engine/webrtc/__tests__/WebRtcProbeSession.test.ts` (5 tests verifying ping/pong sequencing, server turnaround ExtraMetric decoding, and clean disposal).
- **Results:**
  ```
  ℹ tests 92
  ℹ suites 24
  ℹ pass 92
  ℹ fail 0
  ```

### Playwright End-to-End Tests (20 passing tests)
- **Bufferbloat E2E Suite:** `e2e/bufferbloat.spec.ts` (3 tests verifying toggle visibility, default disabled state, data disclosure text, toggling on/off, in-depth diagnostic execution).
- **Existing Diagnostics & Profiles Suite:** `e2e/diagnostics.spec.ts` (13 tests) + `e2e/network-profiles.spec.ts` (4 tests) verified 100% with **zero regressions**.
- **Results:**
  ```
  20 passed (1.1m)
  ```

### Go Server Compilation & Tests
- `server/netdetect-node`: `go test ./...` and `go vet ./...` passed with **zero errors**.

---

## 7. Known Limitations & Technical Honesty Notes

1. **Browser Scheduling Jitter:** Heavy desktop multitasking or CPU throttling can induce scheduling latency in browser timers. This is mitigated by `document.visibilityState` monitoring and monotonic timestamps (`performance.now()`).
2. **Quota Truncation on Gigabit Connections:** Under high-speed gigabit connections ($> 500\text{ Mbps}$), the default 100 MiB download cap may be reached in $< 2$ seconds. In such cases, the test correctly reports `quota-exhausted` rather than extrapolating incomplete saturation.
3. **WebRTC Firewall Blocks:** Symmetrical NATs or strict corporate UDP-blocking firewalls prevent direct WebRTC DataChannel connections. When this occurs, NetDetect gracefully falls back to reporting `transport-unavailable` without failing HTTP throughput measurements.

