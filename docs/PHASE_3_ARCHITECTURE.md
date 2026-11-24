# NetDetect Phase 3: Technical Architecture Blueprint
## Modular, Privacy-First Architecture for Troubleshooting, Hardware Intelligence & Bufferbloat

---

## 1. Architecture Overview & Verified System State

NetDetect Phase 3 builds directly upon the verified Phase 1 frontend shell and Phase 2 Go measurement node. The architectural design adheres to the following empirically verified facts:

### 1.1 Verified Go Server State & Constraints
- **Default Transfer Limits:** Default ceiling of **100 MiB (104,857,600 bytes) download** and **50 MiB (52,428,800 bytes) upload** enforced in [`server/netdetect-node/internal/config/config.go#L60-L61`](file:///D:/Projects/NetDetect/NetDetect/server/netdetect-node/internal/config/config.go#L60-L61). Server strictly clamps all client speed tier requests to this ceiling ([`handlers/session.go#L107-L112`](file:///D:/Projects/NetDetect/NetDetect/server/netdetect-node/internal/handlers/session.go#L107-L112)).
- **Session Lifespan & Eviction:** Session tokens have an HMAC-signed validity of **60 seconds** ([`handlers/session.go#L115`](file:///D:/Projects/NetDetect/NetDetect/server/netdetect-node/internal/handlers/session.go#L115)). Expired sessions are evicted every 30 seconds via a background ticker loop ([`session/tracker.go#L47`](file:///D:/Projects/NetDetect/NetDetect/server/netdetect-node/internal/session/tracker.go#L47)).
- **Cumulative Quotas & In-Memory State:** Quotas are **cumulative across all requests and parallel workers** for a given session ID. The server maintains **transient in-memory state in RAM** via `session.Tracker` protected by a `sync.RWMutex` to track cumulative consumed bytes and limit active workers to a maximum of 8 per session ([`session/tracker.go#L125`](file:///D:/Projects/NetDetect/NetDetect/server/netdetect-node/internal/session/tracker.go#L125)). No persistent database on disk is required.
- **Transport Verification:** The server strictly enforces unreliable WebRTC DataChannel semantics (`ordered: false`, `maxRetransmits: 0`) on label `"netdetect-diagnostics"` ([`webrtc/manager.go#L205-L215`](file:///D:/Projects/NetDetect/NetDetect/server/netdetect-node/internal/webrtc/manager.go#L205-L215)).

### 1.2 Frontend Execution Order & Refactoring Requirement
- **Current Flow:** In Phase 2 ([`useDiagnosticsRunner.ts#L170-L315`](file:///D:/Projects/NetDetect/NetDetect/src/features/diagnostics/hooks/useDiagnosticsRunner.ts#L170-L315)), download saturation, upload saturation, and WebRTC probing run *sequentially*. WebRTC probes execute *after* upload completes, meaning loaded latency is currently unmeasured.
- **Stage 3.1 Requirement:** Stage 3.1 refactors the execution pipeline so WebRTC DataChannel probing runs **concurrently** during active HTTP download saturation and upload saturation.

---

## 2. System Architecture Diagram

```mermaid
flowchart TD
    subgraph Client ["Client Application (React 19 + TypeScript + Vite)"]
        subgraph DiagnosticsModule ["1. Diagnostics & Bufferbloat Engine"]
            DiagEngine["NetDetectEngine Orchestrator"]
            WorkerPool["Download/Upload Worker Pool"]
            WebRTCEngine["WebRTC SCTP/UDP Engine"]
            BufferbloatCoordinator["Concurrent Bufferbloat Coordinator"]
        end

        subgraph TroubleshootingModule ["2. Evidence-Based Troubleshooting"]
            InferenceEngine["Deterministic Inference Engine"]
            RulesDatabase["12 Problem Profiles Matrix"]
            RemediationGuides["Actionable Step-by-Step UI"]
        end

        subgraph EquipmentModule ["3. Equipment Inspector & Finder"]
            CatalogEngine["Verified Equipment Catalog (JSON)"]
            RouterParser["Router Config Parser (Web Worker)"]
            AdvisorEngine["Neutral Hardware Advisor Engine"]
            InspectorUI["Equipment Specs & Bottleneck Inspector"]
        end

        subgraph OfflineTier ["4. Offline & Cache Architecture"]
            ServiceWorker["Service Worker (sw.js)"]
            CacheStorage["Cache Storage (Static Assets & Specs)"]
            LocalStorage["Private LocalStorage (FIFO 50 Runs)"]
        end

        DiagEngine -->|Concurrent Saturation + Probing| BufferbloatCoordinator
        BufferbloatCoordinator -->|Measured Telemetry Vector| LocalStorage
        LocalStorage -->|Measured Evidence| InferenceEngine
        RulesDatabase --> InferenceEngine
        InferenceEngine --> RemediationGuides
        CatalogEngine --> AdvisorEngine
        InferenceEngine -->|Bottleneck Indicators| AdvisorEngine
        RouterParser -->|Sanitized Config| InspectorUI
        AdvisorEngine --> InspectorUI
    end

    subgraph ServerNode ["NetDetect Measurement Node (Go Daemon :8080)"]
        GoServer["Go Measurement Server"]
        DownHandler["/api/v1/down (Zero-Copy Multi-Stream)"]
        UpHandler["/api/v1/up (Byte-Confirmed Sink)"]
        WebRTCHandler["/api/v1/webrtc/offer (Pion SCTP/UDP Echo)"]
        SessionTracker["In-Memory Cumulative Quota Tracker (sync.RWMutex)"]
    end

    WorkerPool <-->|Concurrent HTTP Saturation| DownHandler
    WorkerPool <-->|Concurrent HTTP Saturation| UpHandler
    WebRTCEngine <-->|Simultaneous SCTP UDP Echo Probes| WebRTCHandler
    DiagEngine <-->|HMAC Handshake & Quota Registration| SessionTracker
```

---

## 3. Loaded Latency & Bufferbloat Measurement Methodology

### 3.1 Scientific Definition & Distinction from ICMP Ping
- **WebRTC SCTP/UDP Latency:** NetDetect measures round-trip time of application-level SCTP packets encapsulated in DTLS over UDP, echoing off the user-space Go daemon. This includes browser network stack scheduling, DTLS encryption, UDP transit across the internet, and server echo turnaround.
- **Distinction:** WebRTC DataChannel RTT is **never** conflated with raw ICMP echo ping. It reflects real-world transport conditions experienced by modern interactive applications (gaming, WebRTC voice/video).

### 3.2 Four-Phase Measurement Protocol
1. **Unloaded Baseline Phase ($T_0 \to T_1$, 1.5 s):**
   - 30 UDP probe packets transmitted at 20 Hz ($50\text{ ms}$ intervals).
   - Validates baseline network stability and records unloaded percentiles ($R_{\text{unloaded}, 50}$, $R_{\text{unloaded}, 90}$).
   - *Minimum Threshold:* $\ge 15$ successful echoes required. If fewer, baseline is marked `insufficient-samples`.
2. **Download-Loaded Phase ($T_1 \to T_2$, 7.0 s):**
   - Multi-worker HTTP chunked download saturates the downlink pipe (capped at 100 MiB server ceiling).
   - Concurrently, WebRTC DataChannel probes continue at 10 Hz ($100\text{ ms}$ intervals) to minimize probe overhead on the saturated link.
   - Calculates download loaded percentiles ($R_{\text{dl}, 50}$, $R_{\text{dl}, 90}$) and download delta:
     $$\Delta\text{RTT}_{\text{dl}} = R_{\text{dl}, 50} - R_{\text{unloaded}, 50}$$
3. **Upload-Loaded Phase ($T_2 \to T_3$, 7.0 s):**
   - Multi-worker HTTP upload saturates the uplink pipe (capped at 50 MiB server ceiling).
   - Concurrently, WebRTC DataChannel probes continue at 10 Hz.
   - Calculates upload loaded percentiles ($R_{\text{ul}, 50}$, $R_{\text{ul}, 90}$) and upload delta:
     $$\Delta\text{RTT}_{\text{ul}} = R_{\text{ul}, 50} - R_{\text{unloaded}, 50}$$
4. **Statistical Consolidation:**
   - Both download and upload loaded latencies are presented separately in the user interface.
   - Overall bufferbloat severity evaluates the worst-case delta:
     $$\Delta\text{RTT}_{\text{max}} = \max(\Delta\text{RTT}_{\text{dl}}, \Delta\text{RTT}_{\text{ul}})$$

### 3.3 NetDetect Bufferbloat Grading Scale (NetDetect Heuristic)
> [!NOTE]
> The letter grades below are **NetDetect-specific heuristics** established upon the latency-under-load principles formulated by Bufferbloat.net and RFC 8290 (FQ-CoDel / CAKE), calibrated for residential broadband connections:

| Grade | Worst-Case $\Delta\text{RTT}_{\text{max}}$ | Interpretation | Impact on Interactive Traffic |
|---|---|---|---|
| **A+** | $\le 5\text{ ms}$ | Excellent Queue Management | Zero perceptible lag during household downloads/uploads. |
| **A** | $5\text{ ms} < \Delta\text{RTT} \le 15\text{ ms}$ | Very Good | Smooth video calls and competitive gaming under load. |
| **B** | $15\text{ ms} < \Delta\text{RTT} \le 40\text{ ms}$ | Moderate Buffering | Slight input lag in games, minor jitter in video calls. |
| **C** | $40\text{ ms} < \Delta\text{RTT} \le 100\text{ ms}$ | Noticeable Bufferbloat | Visible gaming rubberbanding; occasional audio dropouts. |
| **D** | $100\text{ ms} < \Delta\text{RTT} \le 250\text{ ms}$ | Severe Bufferbloat | High latency spikes; video conferencing freezes during uploads. |
| **F** | $> 250\text{ ms}$ | Catastrophic Bufferbloat | Seconds of queuing delay; connection appears non-responsive under load. |

### 3.4 Handling Background-Tab Throttling & Browser Scheduling Delays
- Modern browsers aggressively throttle `setTimeout` and worker execution when tabs are inactive (`document.visibilityState === 'hidden'`).
- **Mitigation:**
  - Before starting bufferbloat probes, the engine registers a `visibilitychange` listener.
  - If the tab becomes hidden during testing, the result is flagged with a warning: `reliability: 'unreliable-tab-backgrounded'`, informing the user that browser tab throttling artificially inflated latency numbers.
  - Packet transmission uses high-resolution monotonic timestamps (`performance.now()`) to detect thread execution stalls ($> 150\text{ ms}$ between ticks).

### 3.5 Server Saturation Detection
- Each probe echo packet returned by the Go server contains a server turnaround timestamp ($\Delta T_{\text{server}} = T_{\text{tx}} - T_{\text{rx}}$).
- If $\Delta T_{\text{server}} > 2.0\text{ ms}$, the server is experiencing CPU scheduling latency. If observed across $> 20\%$ of samples, the test is marked `server-congested` rather than penalizing the user's network grade.

### 3.6 Controlled Experiment Plan
Before deploying Stage 3.1:
1. **Apparatus:** Linux testbed with `iproute2` running `netdetect-node`.
2. **Baseline Validation:** Verify $\Delta\text{RTT} < 3\text{ ms}$ on raw Gigabit Ethernet.
3. **Induced Bufferbloat Validation:** Apply 200 ms FIFO bottleneck:
   ```bash
   sudo tc qdisc add dev eth0 root handle 1: tbf rate 50mbit burst 32kbit latency 400ms
   ```
   *Expected Outcome:* NetDetect must measure $\Delta\text{RTT} \approx 200\text{ ms}$ and assign Grade D or F.
4. **Induced SQM Validation:** Replace FIFO queue with CAKE:
   ```bash
   sudo tc qdisc replace dev eth0 root cake bandwidth 50mbit
   ```
   *Expected Outcome:* NetDetect must measure $\Delta\text{RTT} < 10\text{ ms}$ and assign Grade A or A+.

---

## 4. Evidence-Based Troubleshooting Engine: 12 Problem Profiles

The troubleshooting engine enforces strict separation between **Measured Evidence** and **Inferred Explanations**. If symptoms match multiple potential causes, the condition is explicitly marked **Undetermined**.

```mermaid
classDiagram
    class DiagnosticEvidence {
        +string metricName
        +number measuredValue
        +string threshold
        +boolean isAnomaly
    }
    class ProblemDiagnosis {
        +string profileId
        +string category
        +number confidenceScore
        +DiagnosticEvidence[] evidence
        +string inferredExplanation
        +string[] possibleCauses
        +RemediationStep[] remediation
    }
    ProblemDiagnosis --> DiagnosticEvidence
```

### Detailed Problem Profile Matrix

#### 1. Severe Uplink Bufferbloat (Queue Overflow)
- **Required Measurements:** Valid baseline RTT, valid upload loaded RTT ($\ge 15$ probe samples).
- **Supporting Evidence:** $\Delta\text{RTT}_{\text{ul}} > 100\text{ ms}$ while $S_{\text{ul}}$ is saturated.
- **Contradictory Evidence:** $\Delta\text{RTT}_{\text{ul}} \le 20\text{ ms}$; baseline RTT $> 150\text{ ms}$.
- **Do Not Show When:** Upload throughput $< 0.5\text{ Mbps}$ (insufficient pipe saturation) or tab backgrounded.
- **Inferred Explanation:** Upstream packets are queueing in router or modem FIFO buffers awaiting transmission.
- **Confidence:** $95\%$ if $\Delta\text{RTT}_{\text{ul}} > 150\text{ ms}$ and baseline jitter $< 5\text{ ms}$.
- **Verification & Remediation:** Enable Smart Queue Management (CAKE / FQ-CoDel) in router settings; set uplink ceiling to $90\%$ of provisioned speed.

#### 2. Severe Downlink Bufferbloat
- **Required Measurements:** Valid baseline RTT, valid download loaded RTT.
- **Supporting Evidence:** $\Delta\text{RTT}_{\text{dl}} > 100\text{ ms}$ while $S_{\text{dl}}$ is saturated.
- **Contradictory Evidence:** $\Delta\text{RTT}_{\text{dl}} \le 20\text{ ms}$.
- **Do Not Show When:** Download transfer truncated early due to session quota before sustained measurement.
- **Inferred Explanation:** Inbound packets are queueing at ISP DSLAM/CMTS or router downlink queue.
- **Confidence:** $90\%$ when sustained download $> 10\text{ Mbps}$ with $\Delta\text{RTT}_{\text{dl}} > 100\text{ ms}$.
- **Verification & Remediation:** Enable ingress SQM on compatible router; contact ISP if modem queue is locked.

#### 3. Fast Ethernet (100 Mbps) Port / Cable Bottleneck
- **Required Measurements:** Sustained download and upload throughput ($S_{\text{dl}}, S_{\text{ul}}$).
- **Supporting Evidence:** $S_{\text{dl}} \in [90, 95]\text{ Mbps}$ AND $S_{\text{ul}} \in [90, 95]\text{ Mbps}$ with flatline throughput variance $< 3\%$.
- **Contradictory Evidence:** $S_{\text{dl}} > 105\text{ Mbps}$; $S_{\text{dl}} < 80\text{ Mbps}$.
- **Do Not Show When:** User's ISP provisioned tier is known to be 100 Mbps or lower.
- **Inferred Explanation:** Physical Ethernet link negotiated at 100BASE-TX due to damaged Cat5 cable or 100 Mbps switch port.
- **Confidence:** $85\%$ (if user indicated Gigabit tier $\to 95\%$).
- **Verification & Remediation:** Check network adapter link speed in OS settings; replace Ethernet cable with certified Cat6; verify router LAN ports support Gigabit.

#### 4. Wi-Fi RF Interference / Co-Channel Congestion
- **Required Measurements:** WebRTC jitter ($J$), packet loss ($L$), baseline RTT ($R$).
- **Supporting Evidence:** RFC 3550 jitter $> 25\text{ ms}$ OR packet loss $> 3.0\%$ while baseline RTT is normal ($< 40\text{ ms}$).
- **Contradictory Evidence:** Jitter $\le 2.0\text{ ms}$, packet loss $0.0\%$.
- **Do Not Show When:** Connection is verified wired Ethernet.
- **Inferred Explanation:** Wireless frame collisions, co-channel interference on 2.4 GHz, or multipath RF reflection.
- **Confidence:** $75\%$ (cannot distinguish Wi-Fi noise from upstream ISP RF ingress on cable DOCSIS without router telemetry).
- **Verification & Remediation:** Connect to 5 GHz or 6 GHz band; reposition router away from obstructions; test via wired Ethernet to isolate Wi-Fi.

#### 5. Asymmetric Upstream Choke (TCP ACK Starvation)
- **Required Measurements:** Download throughput ($S_{\text{dl}}$), upload loaded delta ($\Delta\text{RTT}_{\text{ul}}$), packet loss under load.
- **Supporting Evidence:** $S_{\text{ul}} < 2.0\text{ Mbps}$, $\Delta\text{RTT}_{\text{ul}} > 300\text{ ms}$, and packet loss during upload $> 5\%$.
- **Contradictory Evidence:** Symmetric upload/download (e.g., synchronous fiber).
- **Do Not Show When:** Upload throughput $> 20\text{ Mbps}$.
- **Inferred Explanation:** Saturated upload channel delays downstream TCP ACK packets, severely throttling download speed.
- **Confidence:** $90\%$.
- **Verification & Remediation:** Limit background cloud backups; configure upload QoS prioritization for TCP ACKs.

#### 6. Suboptimal Peering or Long Physical Route
- **Required Measurements:** Baseline WebRTC RTT ($R_{\text{unloaded}}$), jitter ($J$), packet loss ($L$).
- **Supporting Evidence:** Baseline RTT $> 120\text{ ms}$ with clean transmission ($J < 3.0\text{ ms}$, $L = 0.0\%$).
- **Contradictory Evidence:** High packet loss ($> 5\%$) or high jitter ($> 30\text{ ms}$).
- **Do Not Show When:** Measurement node is selected in a distant foreign continent.
- **Inferred Explanation:** Clean transmission over high geographical distance or suboptimal BGP peering routing.
- **Confidence:** $80\%$.
- **Verification & Remediation:** Verify measurement server location; inspect DNS resolver peering.

#### 7. Severe Real-Time Packet Loss
- **Required Measurements:** WebRTC DataChannel sequence loss tracker ($L_{\text{down}}, L_{\text{up}}$).
- **Supporting Evidence:** Sustained sequence loss $> 5.0\%$ across $\ge 50$ probes.
- **Contradictory Evidence:** Packet loss $0.0\%$.
- **Do Not Show When:** WebRTC connection was blocked or dropped mid-test.
- **Inferred Explanation:** Physical layer signal degradation, faulty cabling, or dropped packets at ISP gateway.
- **Confidence:** $95\%$ (as application-level UDP loss).
- **Verification & Remediation:** Inspect cable connections; bypass home switches; contact ISP if loss persists on wired connection.

#### 8. Local Device CPU Scheduling Latency
- **Required Measurements:** Browser navigation timing, WebRTC probe inter-arrival variance, server turnaround $\Delta T_{\text{server}}$.
- **Supporting Evidence:** Probe dispatch intervals exhibit $> 100\text{ ms}$ spikes while server turnaround $\Delta T_{\text{server}} < 1\text{ ms}$.
- **Contradictory Evidence:** Probe dispatch intervals remain strictly within $50\text{ ms} \pm 5\text{ ms}$.
- **Do Not Show When:** Tab visibility was hidden (covered by background-tab warning).
- **Inferred Explanation:** High local CPU load or memory thrashing delaying browser thread execution.
- **Confidence:** $85\%$.
- **Verification & Remediation:** Close high-CPU browser tabs and applications; verify hardware acceleration in browser settings.

#### 9. DNS Resolver Latency Discrepancy
- **Required Measurements:** Health check HTTP RTT ($R_{\text{http}}$) vs baseline WebRTC RTT ($R_{\text{webrtc}}$).
- **Supporting Evidence:** $R_{\text{http}} - R_{\text{webrtc}} > 100\text{ ms}$ on initial request.
- **Contradictory Evidence:** $R_{\text{http}} \approx R_{\text{webrtc}}$.
- **Do Not Show When:** HTTP probe timed out or redirected.
- **Inferred Explanation:** DNS resolution time inflating initial connection handshake.
- **Confidence:** $70\%$ (requires independent DNS timing check).
- **Verification & Remediation:** Test alternative public DNS resolvers (1.1.1.1, 8.8.8.8, 9.9.9.9).

#### 10. Half-Duplex Link Degradation
- **Required Measurements:** Concurrent download/upload throughput and packet loss.
- **Supporting Evidence:** High throughput simplex, but severe packet loss ($> 15\%$) and throughput collapse during bidirectional transfer.
- **Contradictory Evidence:** Smooth bidirectional throughput.
- **Do Not Show When:** Single-direction diagnostic run.
- **Inferred Explanation:** Ethernet port negotiated half-duplex due to bent pin or damaged pair in Ethernet socket.
- **Confidence:** $75\%$.
- **Verification & Remediation:** Check Ethernet NIC duplex settings; inspect RJ45 connector pins.

#### 11. Intermittent Link Drop / Socket Reset
- **Required Measurements:** Worker error states, socket disconnections.
- **Supporting Evidence:** TCP connection abort or WebRTC ICE state transition to `disconnected`/`failed` during active test.
- **Contradictory Evidence:** All phases complete without socket interruption.
- **Do Not Show When:** Test was manually cancelled by user.
- **Inferred Explanation:** Physical link flapping or gateway rebooting under throughput load.
- **Confidence:** $90\%$.
- **Verification & Remediation:** Inspect router power supply; verify DSL/Coax cable tight fit; check router system log.

#### 12. Healthy / Optimal Connection
- **Required Measurements:** Complete diagnostic telemetry across all phases.
- **Supporting Evidence:** All metrics meet criteria: $\Delta\text{RTT}_{\text{max}} \le 15\text{ ms}$, jitter $\le 3\text{ ms}$, packet loss $\le 0.2\%$, throughput consistent.
- **Contradictory Evidence:** Any anomaly matching profiles 1 through 11.
- **Inferred Explanation:** Network connection is operating within optimal engineering parameters.
- **Confidence:** $100\%$.
- **Verification & Remediation:** No action required. Equipment is performing well.

---

## 5. Equipment Inspector: Credible Data-Quality Policy

### 5.1 Quality over Quantity
Rather than populating 150 unverified records, Phase 3 establishes a **curated, verified catalog of 25–40 high-volume models** across major vendors (Asus, GL.iNet, TP-Link, Netgear, Ubiquiti, AVM, Eero).

### 5.2 Verification Standards
1. **Source Citation:** Every entry must cite a verified technical source:
   - Manufacturer datasheet URL.
   - OpenWrt hardware table (`openwrt.org/toh/...`).
   - FCC certification database filing.
2. **Mandatory Unverified Labeling:** Any unknown specification must be explicitly marked `"unknown"` or `"unverified"`. Specs must never be fabricated.
3. **Dual Throughput Representation:**
   - *Manufacturer Theoretical PHY Rate:* Labeled clearly as theoretical maximum.
   - *Tested Real-World Throughput:* Derived from independent benchmark tests (e.g. SmallNetBuilder, Dong Knows Tech, Wi-Fi Alliance).
4. **Firmware & Vulnerability Management:**
   - Vulnerabilities must link to verified NIST NVD CVE identifiers (e.g. CVE-2017-5674 for Puma 6).
   - Records include a `verificationDate` field. Vulnerability data is reviewed on every minor NetDetect release.

---

## 6. Offline Support & Service Worker Architecture

### 6.1 Status: New Implementation in Phase 3
Phase 2 contains no Service Worker or PWA manifests. Phase 3 introduces a standards-compliant Service Worker (`sw.js`) in Stage 3.6.

### 6.2 Caching Strategy
- **Static Assets (HTML/JS/CSS/Fonts):** Stale-While-Revalidate with versioned cache names (`netdetect-v3-static-{{hash}}`).
- **Equipment Catalog (`equipment.json`):** Cache-First with background revalidation.
- **Measurement Endpoints (`/api/v1/*`, `/health`):** **Network-Only.** Never intercepted or cached by Service Worker to ensure measurement integrity.
- **Offline Behavior:**
  - When offline, users can fully access the Equipment Inspector, Smart Equipment Finder, and past local history.
  - The Diagnostics button displays an accessible disabled state: `"Diagnostics Unavailable Offline"`.

---

## 7. Web Worker Isolation Boundaries

Web Workers are employed strictly for **thread execution isolation** (preventing CPU-intensive parsing from freezing the React UI thread). They do **not** constitute an untrusted security sandbox against malicious input logic.

Security against malformed files is enforced through:
1. File size limit: Hard cap of **256 KB**.
2. Format-specific deterministic parsers (zero `eval()`, zero `new Function()`).
3. Immediate discarding of credential tokens from memory.
4. Input schema validation rejecting malformed syntax before object allocation.
