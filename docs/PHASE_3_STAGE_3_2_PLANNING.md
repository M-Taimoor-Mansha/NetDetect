# NetDetect Phase 3, Stage 3.2: Architecture Review Corrections & Enhanced Specification

**Stage:** Phase 3, Stage 3.2: Evidence-Based Network Troubleshooting Engine  
**Status:** REVISED ARCHITECTURAL SPECIFICATION & PLANNING CORRECTIONS  
**Mode:** Planning corrections only (Implementation authorization NOT granted)  
**Project Root:** `D:\Projects\NetDetect\NetDetect`  
**Supercedes:** Initial draft in `docs/PHASE_3_STAGE_3_2_PLANNING.md`  
**Date:** 2026-11-11  

---

## 1. Executive Summary & Review Reconciliations

Following the Stage 3.2 technical architecture review, this document establishes the **corrected, evidence-first, deterministic foundation** for NetDetect's troubleshooting engine.

### Key Corrections Applied:
1. **Accurate Measurement Semantics:** Acknowledged the physical reality of browser WebRTC. WebRTC DataChannels execute over `SCTP/DTLS/UDP`. Because the channel is configured with `ordered: false` and `maxRetransmits: 0`, dropped messages are not retransmitted, but observed sequence gaps measure **application-level DataChannel message loss and interarrival delay variation**, which reflect transport-layer degradation without equating to raw kernel IP/ICMP packet statistics.
2. **Replacement of Arbitrary Confidence Formulas:** Discarded pseudo-mathematical percentage formulas. Implemented a **deterministic criteria-satisfaction decision model** with strict classification into `High`, `Medium`, `Low`, or `Undetermined`, guarded by hard disqualifiers, contradiction precedence, and anti-double-counting rules.
3. **Decoupled Evidence Model:** Separated **Origin** (`measured`, `derived`, `user-reported`), **Evaluation** (`supporting`, `contradictory`, `neutral`, `missing`, `invalid`), and **Reliability** (`reliable`, `degraded`, `unavailable`). Unavailable browser capabilities are explicitly represented as missing/unavailable evidence rather than inferred observations.
4. **Correction of All 12 Profiles:** Re-anchored every profile to empirically obtainable browser telemetry. Removed speculative claims (e.g., Fast Ethernet link pin failures, ISP routing gateway guarantees, automatic DNS failure inference, and CAKE/FQ-CoDel hardware detection).
5. **Stage 3.1 Reliability Dependency Enforcement:** Built a definitive measurement-dependency matrix guaranteeing that quota-exhausted, tab-backgrounded, or server-congested Stage 3.1 runs never produce false high-confidence troubleshooting diagnoses.
6. **Remediation Safety Overhaul:** Removed all administrative/terminal prompts (such as `ipconfig /flushdns`), removed rigid 90% SQM prescriptions, eliminated dangerous direct-to-modem bypass instructions, and added explicit DNS privacy/filtering trade-off warnings.
7. **Comprehensive Synthetic Fixtures & Localization:** Specified honest synthetic testing fixtures (distinguishing synthetic testing from real server quota capabilities) and defined full translation keys across all 12 profiles.

---

## 2. Skills Discovered, Read, and Applied

### Global Skills Verified (`C:\Users\CHAUDARY\.gemini\antigravity\builtin\skills`):
- `agy-customizations`, `antigravity_guide`, `automation`, `generative_ui`, `migrate-agent-settings`, `migrate-workflows`, `native_swarm`, `permissioned-github`, `plugin`, `run-workflow`, `swarm_monitor`, `swarm_narrator`, `ui-plugin-navigation`.

### Project-Local Skills Verified (`D:\Projects\NetDetect\NetDetect\.agents\skills`):
- `ask-sonner`, `banner-design`, `brand`, `design`, `design-system`, `slides`, `stageshow`, `ui-styling`, `ui-ux-pro-max`.

### Skills Read and Applied:
1. **`brand` & `design-system`:** Applied strict color-token mappings for the warm beige `#F2EBDD` aesthetic, ensuring semantic status pills (`bg-emerald-50 text-emerald-800`, `bg-amber-50 text-amber-800`, `bg-rose-50 text-rose-800`) maintain WCAG 2.1 AA accessible contrast against `bg-nd-surface`.
2. **`ui-ux-pro-max`:** Applied to design the progressive disclosure pattern, separating high-level plain-language findings from technical evidence inspectors, and ensuring zero layout shifts during async evidence evaluation.

---

## 3. Actual Measurement Semantics & Browser Sandbox Realities

A thorough code audit of NetDetect Phase 2 and Stage 3.1 establishes the precise boundaries of our telemetry:

### 3.1 WebRTC Jitter vs. RFC 3550
- **Implementation:** [`src/features/diagnostics/engine/webrtc/statistics.ts#L18-L57`](file:///D:/Projects/NetDetect/NetDetect/src/features/diagnostics/engine/webrtc/statistics.ts#L18-L57) implements the exact mathematical recurrence filter from RFC 3550 Section 6.4.1:  
  $$D(i-1, i) = (R_i - R_{i-1}) - (S_i - S_{i-1}), \quad J_i = J_{i-1} + \frac{|D(i-1, i)| - J_{i-1}}{16}$$
- **Physical Reality:** In RFC 3550, this filter is defined for RTP audio/video streams over raw UDP. In NetDetect, it is evaluated on binary timestamped probe messages over a WebRTC DataChannel (`SCTP/DTLS/UDP`).
- **Correction:** We must term this **"DataChannel Interarrival Delay Variation (RFC 3550 Filtered)"**, acknowledging that while the mathematical smoothing is RFC 3550-compliant, it measures user-space message interarrival spacing rather than kernel-level RTP packet jitter.

### 3.2 Sequence Gaps vs. Raw IP Packet Loss
- **Implementation:** [`src/features/diagnostics/engine/webrtc/statistics.ts#L62-L110`](file:///D:/Projects/NetDetect/NetDetect/src/features/diagnostics/engine/webrtc/statistics.ts#L62-L110) tracks sequence numbers in `SequenceLossTracker`.
- **Physical Reality:** The DataChannel is created with `{ ordered: false, maxRetransmits: 0 }` ([`engine.ts#L120-L123`](file:///D:/Projects/NetDetect/NetDetect/src/features/diagnostics/engine/webrtc/engine.ts#L120-L123)). Under SCTP unreliability, missing messages represent un-retransmitted user messages.
- **Correction:** Term this **"Application Message Sequence Loss"**. While highly correlated with UDP drop rates on unchoked links, SCTP chunk encapsulation and local browser UDP socket buffering mean it must not be represented as raw physical IP packet loss.

### 3.3 HTTP RTT vs. WebRTC UDP RTT
- **Endpoints:** HTTP RTT probes `GET /health` on the Go server ([`client.ts`](file:///D:/Projects/NetDetect/NetDetect/src/features/diagnostics/engine/client.ts)). WebRTC DataChannel probes echo packets via Pion WebRTC on the same Go server ([`manager.go`](file:///D:/Projects/NetDetect/NetDetect/server/netdetect-node/internal/webrtc/manager.go)).
- **Path Difference:** HTTP RTT traverses TCP (with TLS handshake, TCP slow start, and HTTP parser overhead). WebRTC traverses DTLS/SCTP/UDP. They target the *same node*, but measure *different transport layers*. HTTP RTT will always be higher and more variable than WebRTC UDP RTT.

### 3.4 Transport Types and Relay Caveats
- Direct UDP (`'host'` or `'srflx'`) communicates directly with the measurement node.
- Relayed (`'relay'`) routes via a TURN server. TURN traversal introduces intermediate network queueing and processing delay, rendering jitter, packet loss, and bufferbloat metrics unrepresentative of the user's direct line.

---

## 4. Revised Evidence Architecture

To prevent conflating what was measured with how it is evaluated, the evidence model is restructured into distinct, orthogonal facets:

```typescript
/** Origin of the observation */
export type EvidenceOrigin = 
  | 'measured'       // Directly gathered by NetDetect engines (HTTP, WebRTC, Bufferbloat)
  | 'derived'        // Computed from valid primary metrics (e.g. deltaLatencyMedianMs)
  | 'user-reported'; // Supplied by user context form (e.g. connection type, plan tier)

/** Evaluative polarity relative to a specific diagnostic profile */
export type EvidenceEvaluation = 
  | 'supporting'     // Directly corroborates the profile hypothesis
  | 'contradictory'  // Disconfirms, conflicts with, or weakens the hypothesis
  | 'neutral'        // Informational, contextual, or baseline metric
  | 'missing'        // Metric required or desirable, but not collected
  | 'invalid';       // Metric collected but invalidated by reliability flags

/** Reliability status of the underlying source metric */
export type EvidenceReliability = 
  | 'reliable'       // Passed all Stage 3.1 & Phase 2 validity checks
  | 'degraded'       // Usable with caveats (e.g. TURN relay, low sample count)
  | 'unavailable';   // Inoperable (e.g. blocked WebRTC, backgrounded tab, W3C sandbox limit)

export interface DiagnosticEvidenceItem {
  id: string;
  profileId: string;
  labelKey: string;                 // Translation key for localized rendering
  origin: EvidenceOrigin;
  evaluation: EvidenceEvaluation;
  reliability: EvidenceReliability;
  sourceEngine: 'http' | 'webrtc' | 'bufferbloat' | 'browser-env' | 'user-context';
  measuredValueFormatted: string;   // e.g. "48.2 ms", "0.0%", "Wired Ethernet"
  rawNumericValue?: number;
  unit?: string;
  explanationKey: string;           // Localized technical explanation
  reliabilityReasonKey?: string;    // Why it was degraded or invalidated
  disqualifier: boolean;            // If true, forces profile into Undetermined
}
```

---

## 5. Deterministic Confidence Methodology

Rather than arbitrary weighted percentage calculations, each profile is evaluated using a **deterministic, rule-based state machine**:

```mermaid
flowchart TD
    Start["Evaluate Profile Rules"] --> CheckDisqualifiers{"Any Hard Disqualifiers or Invalid Required Evidence?"}
    CheckDisqualifiers -- Yes --> Undetermined["Verdict: UNDETERMINED"]
    CheckDisqualifiers -- No --> CheckContradictions{"Any Hard Contradictory Evidence?"}
    CheckContradictions -- Yes --> NotApplicable["Verdict: NOT DETECTED (Contradicted)"]
    CheckContradictions -- No --> CheckRequired{"Are ALL Required Evidence Items Present & Reliable?"}
    CheckRequired -- No --> LowMissing["Verdict: LOW CONFIDENCE (Missing Core Data)"]
    CheckRequired -- Yes --> CheckCorroborating{"Are Supporting Corroborating Items Present?"}
    CheckCorroborating -- Yes --> HighConf["Verdict: HIGH CONFIDENCE"]
    CheckCorroborating -- No --> MedConf["Verdict: MEDIUM CONFIDENCE"]
```

### 5.1 Precedence Policy:
1. **Hard Disqualifiers (Precedence 1):** If any required metric is `invalid` (e.g., tab was hidden during jitter measurement) or a physical impossibility exists (e.g., diagnosing Wi-Fi interference on confirmed wired Ethernet), the result is **`UNDETERMINED`**.
2. **Hard Contradictions (Precedence 2):** If reliable metrics directly refute the profile (e.g., measured packet loss is $0.0\%$ when evaluating Packet Loss profile), the profile is marked **`CONTRADICTED`** and excluded from findings.
3. **Anti-Double-Counting Rule:** Correlated metrics cannot be counted as separate supporting evidence items:
   - *Example:* `webrtc.rtt.median`, `httpRtt.rttMs`, and `gamingReadiness.score` cannot all count as independent evidence for latency. `webrtc.rtt.median` is the primary metric; the others are treated as dependent corroborations.
4. **Classification Standards:**
   - **High Confidence:** All required metrics present and reliable; at least one independent corroborating metric present; zero contradictions; direct transport verified.
   - **Medium Confidence:** All required metrics present and reliable; no contradictions; but corroborating metrics are missing or indirect.
   - **Low Confidence:** Indirect evidence only (e.g. inferring jitter from HTTP RTT variance because WebRTC was blocked).
   - **Undetermined:** Required evidence is missing, degraded, or invalidated by Stage 3.1 reliability state.

---

## 6. Corrected 12 Troubleshooting Profiles

---

### Profile 1: Elevated Base Round-Trip Latency
- **User Explanation:** Baseline network delay is significantly higher than normal for regional broadband, adding delay to all interactive tasks even when the connection is idle.
- **Required Evidence:** Reliable unloaded WebRTC DataChannel median RTT (`measured`).
- **Supporting Evidence:**
  - WebRTC median RTT $> 80\text{ ms}$ (`measured`, `supporting`).
  - RFC 3550 jitter $\le 5\text{ ms}$ and loss $= 0\%$ (`measured`, `supporting`), demonstrating line stability despite high delay.
- **Contradictory Evidence:**
  - WebRTC median RTT $\le 35\text{ ms}$ (`measured`, `contradictory`).
- **Missing / Unavailable in Browser:**
  - Physical geographic distance between user and server; Layer 3 traceroute hops; ISP interconnect peering points.
- **Hard Disqualifiers:**
  - WebRTC transport is `'relay'` (TURN server adds artificial proxy delay).
  - Target server location is unknown or intercontinental.
- **Confidence Determination:**
  - **High:** Direct UDP verified, RTT $> 100\text{ ms}$, jitter $< 5\text{ ms}$, foreground tab.
  - **Medium:** RTT between $70\text{ ms}$ and $100\text{ ms}$.
  - **Undetermined:** TURN relay active, or WebRTC unavailable.
- **Alternative Explanations:** User connected to a distant VPN; server node is geographically remote; geostationary satellite broadband.
- **Safe Troubleshooting Actions:**
  1. Check if an active VPN or corporate proxy is running; disconnect and re-test.
  2. Confirm the selected measurement node is within your home country/region.
  3. Restart modem and router to establish a fresh ISP session.
- **ISP Escalation Guidance:** Contact ISP if baseline latency exceeds $80\text{ ms}$ to a local city node over a direct wired connection without VPN.

---

### Profile 2: Elevated DataChannel Delay Variation (Jitter)
- **User Explanation:** Packets arrive with inconsistent timing, causing audio dropouts in voice calls and sudden stutter in real-time streams.
- **Required Evidence:** WebRTC DataChannel probe stream with RFC 3550 recurrence filter calculation.
- **Supporting Evidence:**
  - RFC 3550 filtered jitter $> 15\text{ ms}$ (`measured`, `supporting`).
  - Maximum delay variation spike $> 45\text{ ms}$ (`derived`, `supporting`).
- **Contradictory Evidence:**
  - Jitter $\le 3\text{ ms}$ across $\ge 30$ probes (`measured`, `contradictory`).
- **Missing / Unavailable in Browser:**
  - Radio frequency noise floor, Wi-Fi channel airtime contention, router internal CPU thread scheduling.
- **Hard Disqualifiers:**
  - `tabBackgrounded === true` (OS scheduler throttles background timers, producing artificial jitter).
  - Fewer than 15 valid probes collected.
- **Confidence Determination:**
  - **High:** Direct UDP verified, foreground tab, $\ge 40$ probes, jitter $> 20\text{ ms}$.
  - **Medium:** Jitter between $12\text{ ms}$ and $20\text{ ms}$.
  - **Undetermined:** Backgrounded tab or TURN relay active.
- **Alternative Explanations:** Local Wi-Fi radio interference; heavy competing traffic on local network without QoS.
- **Safe Troubleshooting Actions:**
  1. Connect to the 5 GHz or 6 GHz Wi-Fi band instead of 2.4 GHz.
  2. Test using an Ethernet cable to confirm if wireless transmission is the source.
  3. Pause other heavy network activities in the home.
- **ISP Escalation Guidance:** Contact ISP only if jitter persists $>20\text{ ms}$ over direct Ethernet.

---

### Profile 3: DataChannel Message Sequence Loss
- **User Explanation:** A measurable fraction of real-time UDP test probes are failing to reach the destination, causing voice dropouts, glitching, or interactive lag.
- **Required Evidence:** WebRTC sequence loss accounting (`webrtc.packetLoss`).
- **Supporting Evidence:**
  - Downlink or uplink message sequence loss $\ge 2.5\%$ across $\ge 50$ probes (`measured`, `supporting`).
- **Contradictory Evidence:**
  - Message sequence loss $= 0.0\%$ (`measured`, `contradictory`).
- **Missing / Unavailable in Browser:**
  - Kernel-level IP packet drops, physical line signal-to-noise ratio (SNR), cable modem forward error correction (FEC) counters.
- **Hard Disqualifiers:**
  - WebRTC DataChannel failed to establish.
  - Tab was hidden during probe burst.
- **Confidence Determination:**
  - **High:** Direct UDP verified, loss $\ge 5.0\%$, $\ge 50$ probes sent.
  - **Medium:** Loss between $2.0\%$ and $5.0\%$.
  - **Undetermined:** WebRTC unavailable; test was cancelled.
- **Alternative Explanations:** Weak Wi-Fi signal at boundary range; damaged Ethernet patch cable; transient ISP node congestion.
- **Safe Troubleshooting Actions:**
  1. Inspect Ethernet cable ends for damage or broken retention clips.
  2. Move closer to the Wi-Fi router.
  3. Power-cycle the home router to clear full buffer memory pools.
- **ISP Escalation Guidance:** Contact ISP if message loss exceeds $2\%$ consistently over wired Ethernet directly to the router.

---

### Profile 4: Downlink Bufferbloat (Download Congestion)
- **User Explanation:** When heavy downloading occurs, router buffers fill with packets, dramatically increasing delay for all other users on the network.
- **Required Evidence:** Stage 3.1 Bufferbloat download loaded latency result with `reliability === 'reliable'`.
- **Supporting Evidence:**
  - Download phase $\Delta\text{RTT}_{\text{median}} > 35\text{ ms}$ (`derived`, `supporting`).
  - Worst-case grade is C, D, or F (`derived`, `supporting`).
  - Active download saturation confirmed ($\ge 15\text{ Mbps}$) (`measured`, `supporting`).
- **Contradictory Evidence:**
  - Download phase $\Delta\text{RTT}_{\text{median}} \le 10\text{ ms}$ (Grade A or A+) (`derived`, `contradictory`).
- **Missing / Unavailable in Browser:**
  - Router active queue length in bytes, kernel qdisc configuration (CAKE, FQ-CoDel, FIFO).
- **Hard Disqualifiers:**
  - Stage 3.1 `reliability` is `'quota-exhausted'`, `'unreliable-tab-backgrounded'`, `'server-congested'`, or `'insufficient-samples'`.
- **Confidence Determination:**
  - **High:** Stage 3.1 reliable, download delta $> 50\text{ ms}$, server turnaround delay $< 1.0\text{ ms}$.
  - **Medium:** Delta between $30\text{ ms}$ and $50\text{ ms}$.
  - **Undetermined:** Stage 3.1 reliability is not reliable.
- **Alternative Explanations:** Modem downstream queue buffer sizing; Wi-Fi link-layer retransmissions under load.
- **Safe Troubleshooting Actions:**
  1. Consult router documentation to see if Smart Queue Management (SQM) or QoS is supported.
  2. If supported, enable SQM with bandwidth limits matched to your sustainable download rate.
- **ISP Escalation Guidance:** Typically a customer-premises equipment (router) characteristic; not an ISP line fault.

---

### Profile 5: Uplink Bufferbloat (Upload Congestion)
- **User Explanation:** Uploading files or backing up photos fills the outbound queue, causing severe latency spikes that freeze games and video calls.
- **Required Evidence:** Stage 3.1 Bufferbloat upload loaded latency result with `reliability === 'reliable'`.
- **Supporting Evidence:**
  - Upload phase $\Delta\text{RTT}_{\text{median}} > 40\text{ ms}$ (`derived`, `supporting`).
  - Worst-case grade is C, D, or F (`derived`, `supporting`).
- **Contradictory Evidence:**
  - Upload phase $\Delta\text{RTT}_{\text{median}} \le 10\text{ ms}$ (`derived`, `contradictory`).
- **Missing / Unavailable in Browser:**
  - DOCSIS upstream grant-request scheduling delay, upstream hardware buffer depth.
- **Hard Disqualifiers:**
  - Stage 3.1 upload phase was skipped, aborted, or truncated by quota.
- **Confidence Determination:**
  - **High:** Stage 3.1 reliable, upload delta $> 60\text{ ms}$, pipe fully saturated.
  - **Medium:** Delta between $30\text{ ms}$ and $60\text{ ms}$.
  - **Undetermined:** Quota reached early; tab hidden.
- **Alternative Explanations:** Asymmetric line (e.g. cable internet with low upload speed relative to download).
- **Safe Troubleshooting Actions:**
  1. Pause automatic cloud photo/file backups while gaming or taking video calls.
  2. Enable SQM or upstream bandwidth limiting on your router if supported.
- **ISP Escalation Guidance:** Inquire about upgrading upload tier if household regularly exhausts upstream bandwidth.

---

### Profile 6: Potential 100 Mbps Physical Link Bottleneck
- **User Explanation:** Download speeds level off just below 95–98 Mbps despite having a faster broadband subscription, which often indicates an Ethernet cable or port negotiated at 100 Mbps Fast Ethernet instead of 1 Gbps.
- **Required Evidence:** Sustained download throughput between $88\text{ Mbps}$ and $96\text{ Mbps}$, AND user confirms subscription $\ge 200\text{ Mbps}$.
- **Supporting Evidence:**
  - Measured download throughput strictly bounded between $88.0\text{ Mbps}$ and $96.5\text{ Mbps}$ with $<3\%$ variance (`measured`, `supporting`).
  - User reports connection is wired Ethernet (`user-reported`, `supporting`).
  - User reports plan speed tier $\ge 200\text{ Mbps}$ (`user-reported`, `supporting`).
- **Contradictory Evidence:**
  - Measured throughput $> 105\text{ Mbps}$ (`measured`, `contradictory`).
  - Measured throughput $< 70\text{ Mbps}$ (`measured`, `contradictory`).
- **Missing / Unavailable in Browser:**
  - Network interface card (NIC) MII register link status (100BASE-TX vs 1000BASE-T).
- **Hard Disqualifiers:**
  - User confirms connection is Wi-Fi (Wi-Fi frequently exhibits natural 90 Mbps ceilings due to 20 MHz channel widths or 2.4 GHz radio limits).
  - User plan tier is $100\text{ Mbps}$ or unknown.
- **Confidence Determination:**
  - **Medium:** User confirms wired connection, plan $\ge 200\text{ Mbps}$, throughput between $88\text{ and }96\text{ Mbps}$. (Capped at Medium because browser cannot read NIC hardware link speed).
  - **Low:** Throughput between $88\text{ and }96\text{ Mbps}$, but plan or connection mode is unconfirmed.
  - **Undetermined:** Connection is Wi-Fi or measured speed $>100\text{ Mbps}$.
- **Alternative Explanations:** Router CPU limit; intermediate 100 Mbps legacy switch; ISP provisioned speed cap.
- **Safe Troubleshooting Actions:**
  1. Inspect network cable jacket to verify it is rated Cat5e, Cat6, or Cat6A (older Cat5 cables lack twists required for 1 Gbps).
  2. Verify that any intermediate switches between your computer and router support Gigabit Ethernet (1000 Mbps).
  3. Check the network adapter status window in your operating system settings to see the negotiated link speed (100 Mbps vs 1000 Mbps).
- **ISP Escalation Guidance:** Contact ISP if direct Ethernet connection to modem LAN port still negotiates at 100 Mbps.

---

### Profile 7: Asymmetric Upload Bandwidth Constraint
- **User Explanation:** Upload capacity is dramatically smaller than download capacity, meaning small uploads can quickly saturate the link and cause downstream responsiveness to stall.
- **Required Evidence:** Valid download and upload throughput measurements.
- **Supporting Evidence:**
  - Ratio of download to upload speed $\ge 20:1$ (e.g. $200\text{ Mbps}$ down vs $<10\text{ Mbps}$ up) (`derived`, `supporting`).
  - Upload loaded latency delta is substantially higher than download delta (`derived`, `supporting`).
- **Contradictory Evidence:**
  - Symmetrical throughput ratio $\le 3:1$ (`derived`, `contradictory`).
- **Missing / Unavailable in Browser:**
  - Direct measurement of TCP ACK packet drops.
- **Hard Disqualifiers:**
  - Upload test was not executed, failed, or was cancelled.
- **Confidence Determination:**
  - **High:** Ratio $\ge 25:1$ AND upload bufferbloat delta $> 100\text{ ms}$.
  - **Medium:** Ratio between $15:1$ and $25:1$.
  - **Undetermined:** Upload test was incomplete.
- **Alternative Explanations:** Normal DOCSIS cable internet plan provisioning.
- **Safe Troubleshooting Actions:**
  1. Schedule large file uploads or cloud synchronizations during off-peak hours.
  2. Set upload limits in cloud backup applications to leave headroom for normal traffic.
- **ISP Escalation Guidance:** Contact ISP to review plan tiers if your household requires higher upload capacity for work or streaming.

---

### Profile 8: Potential DNS or Connection Initiation Delay
- **User Explanation:** Web pages hesitate before opening, even though speed and streaming are fast once the connection begins.
- **Required Evidence:** Navigation Timing API domain lookup timing from the test origin page.
- **Supporting Evidence:**
  - Navigation Timing API `domainLookupEnd - domainLookupStart > 120\text{ ms}` (`measured`, `supporting`).
  - HTTP initial handshake latency $> 2.5\times$ higher than baseline WebRTC UDP RTT (`derived`, `supporting`).
- **Contradictory Evidence:**
  - Navigation Timing DNS lookup $< 20\text{ ms}` (`measured`, `contradictory`).
- **Missing / Unavailable in Browser:**
  - Raw UDP port 53 / DoH queries to arbitrary public DNS servers (CORS security prevents querying third-party DNS endpoints directly).
- **Hard Disqualifiers:**
  - Domain lookup timing was $0\text{ ms}$ (origin was cached or pre-resolved by browser prior to measurement).
- **Confidence Determination:**
  - **Medium:** Navigation Timing shows non-zero DNS resolution time $> 150\text{ ms}$.
  - **Low:** Inferred from HTTP vs UDP delta when DNS timing is cached.
  - **Undetermined:** All DNS timings are $0\text{ ms}$ (cached).
- **Alternative Explanations:** Overloaded local router DNS forwarder; high latency to ISP recursive resolver.
- **Safe Troubleshooting Actions:**
  1. Review your router or operating system DNS settings; consider trusted public resolvers (such as Quad9 `9.9.9.9` or Cloudflare `1.1.1.1`) if your ISP resolver is sluggish.
  2. Be aware that changing DNS resolvers may bypass ISP parental controls or local content caching.
- **ISP Escalation Guidance:** Inquire if the ISP has known outages with their regional recursive DNS servers.

---

### Profile 9: Intermittent Transport Drops
- **User Explanation:** Connection drops out completely for brief moments, causing games to disconnect or video calls to show "reconnecting".
- **Required Evidence:** WebRTC ICE connection state transitions or socket transport errors during active testing.
- **Supporting Evidence:**
  - WebRTC PeerConnection transitioned to `'disconnected'` or `'failed'` during an active run (`measured`, `supporting`).
  - Burst of $10+$ consecutive dropped probes followed by resumption (`measured`, `supporting`).
- **Contradictory Evidence:**
  - Diagnostic completed smoothly with zero transport state changes and zero loss (`measured`, `contradictory`).
- **Missing / Unavailable in Browser:**
  - Physical modem carrier drops, DOCSIS ranging errors, fiber optical loss-of-signal events.
- **Hard Disqualifiers:**
  - User clicked Cancel (aborts produce intentional transport closures).
- **Confidence Determination:**
  - **High:** Unprovoked ICE failure or DataChannel closure during active streaming.
  - **Medium:** Isolated burst of $10+$ dropped probes without complete closure.
  - **Undetermined:** Test was cancelled by user.
- **Alternative Explanations:** Wi-Fi roaming between access points; router memory reboot; client power-saving mode.
- **Safe Troubleshooting Actions:**
  1. Check power cables to modem and router to ensure plugs are secure.
  2. Inspect router system status page for WAN uptime or reconnection timestamps.
- **ISP Escalation Guidance:** Contact ISP if modem status lights show DSL/Cable sync loss or fiber LOS lights blinking red.

---

### Profile 10: Potential Local Wireless Link Degradation
- **User Explanation:** Wireless link between your computer and router may be weak or experiencing interference, degrading connection quality.
- **Required Evidence:** User confirms connection is Wi-Fi, accompanied by elevated jitter and loss at modest throughput.
- **Supporting Evidence:**
  - User reports connection mode is **Wi-Fi** (`user-reported`, `supporting`).
  - Elevated jitter ($>15\text{ ms}$) AND message loss ($>2\%$) occurring during low-speed throughput ($<30\text{ Mbps}$) (`measured`, `supporting`).
- **Contradictory Evidence:**
  - User reports connection mode is **Wired Ethernet** (`user-reported`, `contradictory`).
  - Measured jitter $< 3\text{ ms}$ and loss $= 0\%$ (`measured`, `contradictory`).
- **Missing / Unavailable in Browser:**
  - 802.11 signal strength (RSSI), signal-to-noise ratio (SNR), channel frequency, channel width.
- **Hard Disqualifiers:**
  - User confirms connection is wired (Wi-Fi degradation is physically impossible on a wired cable).
- **Confidence Determination:**
  - **Medium:** User confirms Wi-Fi, and jitter/loss are elevated at low throughput. (Capped at Medium because browser cannot read RSSI).
  - **Low:** Jitter and loss are elevated, but connection mode is unconfirmed.
  - **Undetermined:** User is on Ethernet.
- **Alternative Explanations:** Distant access point location; physical wall obstructions; interference from household appliances.
- **Safe Troubleshooting Actions:**
  1. Move your computer closer to the Wi-Fi router to see if performance improves.
  2. Connect to the 5 GHz or 6 GHz band rather than the 2.4 GHz band.
  3. Connect an Ethernet cable temporarily to test whether the issue disappears.
- **ISP Escalation Guidance:** ISP is not responsible for home Wi-Fi physical radio coverage unless they provide the mesh hardware.

---

### Profile 11: Real-Time Multiplayer Gaming Constraints
- **User Explanation:** Connection characteristics do not meet the low-latency, low-jitter requirements needed for responsive multiplayer gaming.
- **Required Evidence:** Stage 2.5 Gaming Readiness Index, WebRTC UDP RTT, jitter, and bufferbloat grade.
- **Supporting Evidence:**
  - Gaming Readiness Score $< 70 / 100$ (`derived`, `supporting`).
  - WebRTC RTT $> 65\text{ ms}$ OR Jitter $> 10\text{ ms}$ OR Message Loss $> 1.0\%$ (`measured`, `supporting`).
  - Bufferbloat Grade is D or F (`derived`, `supporting`).
- **Contradictory Evidence:**
  - Gaming Readiness Score $\ge 85 / 100$, Bufferbloat Grade A/A+, Loss $= 0\%$ (`derived`, `contradictory`).
- **Missing / Unavailable in Browser:**
  - Matchmaking game server location, game-specific tick-rate, custom netcode packet pacing.
- **Hard Disqualifiers:**
  - WebRTC DataChannel was unsupported or blocked by firewall.
- **Confidence Determination:**
  - **High:** Direct UDP verified, Gaming Readiness score $<65$, Bufferbloat Grade D or F.
  - **Medium:** Gaming Readiness score $<70$, but bufferbloat was not measured.
  - **Undetermined:** WebRTC unavailable.
- **Alternative Explanations:** Game servers are located on another continent; local PC frame drops.
- **Safe Troubleshooting Actions:**
  1. Play over a wired Ethernet connection rather than Wi-Fi.
  2. Select game matchmaking regions closest to your physical location.
  3. Ensure no background downloads are occurring during play.
- **ISP Escalation Guidance:** Contact ISP only if baseline ping to local regional servers is consistently high on wired Ethernet.

---

### Profile 12: Real-Time Video Calling & Collaboration Constraints
- **User Explanation:** Connection metrics indicate risk of audio stutter, robotic voice, or video freezing during conferencing calls (Zoom, Teams, Meet).
- **Required Evidence:** Stage 2.5 Video Readiness Index, throughput, jitter, and message loss.
- **Supporting Evidence:**
  - Video Readiness Score $< 70 / 100$ (`derived`, `supporting`).
  - Upload throughput $< 3.0\text{ Mbps}$ OR Download throughput $< 5.0\text{ Mbps}$ (`measured`, `supporting`).
  - Message loss $> 2.5\%$ OR Jitter $> 20\text{ ms}$ (`measured`, `supporting`).
- **Contradictory Evidence:**
  - Video Readiness Score $\ge 85 / 100$, upload $\ge 15\text{ Mbps}$, loss $< 0.5\%$ (`derived`, `contradictory`).
- **Missing / Unavailable in Browser:**
  - Laptop video encoder hardware performance, local CPU thermal throttling.
- **Hard Disqualifiers:**
  - Both throughput and WebRTC measurements failed.
- **Confidence Determination:**
  - **High:** Measured upload $< 2\text{ Mbps}$ OR message loss $> 4\%$.
  - **Medium:** Score between $60$ and $70$.
  - **Undetermined:** Essential metrics uncollected.
- **Alternative Explanations:** Computer CPU overloaded by background tasks or screen sharing.
- **Safe Troubleshooting Actions:**
  1. Disable HD video or virtual backgrounds in call software when bandwidth is limited.
  2. Connect via wired Ethernet to prevent wireless retransmissions.
  3. Close unused browser tabs and heavy desktop apps during meetings.
- **ISP Escalation Guidance:** Contact ISP if contracted upload speed is below 5 Mbps.

---

## 7. Measurement Dependency & Reliability Matrix

The table below governs how Stage 3.1 and Phase 2 reliability states propagate into Stage 3.2 troubleshooting profiles:

| Profile | Requires HTTP RTT | Requires Downlink Mbps | Requires Uplink Mbps | Requires WebRTC UDP RTT | Requires WebRTC Jitter/Loss | Requires Stage 3.1 Bufferbloat | Action on Stage 3.1 Quota Exhausted | Action on Tab Backgrounded | Action on WebRTC Blocked |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **1. Base Latency** | Optional | No | No | **Yes** | Corroborating | No | None (unaffected) | **Undetermined** | **Undetermined** |
| **2. High Jitter** | No | No | No | Corroborating | **Yes** | No | None (unaffected) | **Undetermined** | **Undetermined** |
| **3. Packet Loss** | No | No | No | No | **Yes** | No | None (unaffected) | **Undetermined** | **Undetermined** |
| **4. Down Bufferbloat** | No | Corroborating | No | Corroborating | No | **Yes (Down)** | **Undetermined** | **Undetermined** | **Undetermined** |
| **5. Up Bufferbloat** | No | No | Corroborating | Corroborating | No | **Yes (Up)** | **Undetermined** | **Undetermined** | **Undetermined** |
| **6. 100M Bottleneck** | No | **Yes** | No | No | No | No | Note Quota Limit | Evaluated | Evaluated |
| **7. Asymmetric Choke**| No | **Yes** | **Yes** | No | No | Corroborating | Downgrade Conf | Evaluated | Evaluated |
| **8. DNS Delay** | **Yes** | No | No | Corroborating | No | No | None (unaffected) | Evaluated | Evaluated |
| **9. Transport Drops**| No | Corroborating | Corroborating | Corroborating | **Yes** | No | None (unaffected) | **Undetermined** | **Undetermined** |
| **10. Wireless Degr.** | No | Corroborating | No | No | **Yes** | Corroborating | None (unaffected) | **Undetermined** | **Undetermined** |
| **11. Gaming** | Optional | No | No | **Yes** | **Yes** | Corroborating | Disclaim Bloat | **Undetermined** | **Undetermined** |
| **12. Video Calling** | Optional | **Yes** | **Yes** | Optional | **Yes** | Corroborating | Disclaim Bloat | **Undetermined** | Evaluate (HTTP only) |

---

## 8. Revised Remediation Safety Policy

To ensure user safety and compliance with non-invasive principles:

1. **Terminal Command Prohibition:** All references prompting users to execute commands (such as `ipconfig /flushdns` or PowerShell network resets) are strictly prohibited and removed. Users are guided via standard browser UI settings (e.g. clearing browser cache) or operating system graphical settings.
2. **No Guaranteed Routing Claims:** Removed language claiming that power-cycling network equipment "guarantees a new ISP routing gateway." Replaced with: *"Restarting network equipment allows the router and modem to establish a fresh session with your ISP's regional gateway."*
3. **No Universal SQM Numbers:** Removed arbitrary "set to 90–95%" rules. Replaced with: *"If your router supports Smart Queue Management (SQM), configure it using the sustainable upload and download speeds measured on your line, leaving sufficient headroom for queue stability."*
4. **Transparent DNS Trade-Offs:** Replaced automatic DNS change advice with balanced disclosures: *"Configuring third-party DNS resolvers (like Quad9 or Cloudflare) can resolve local DNS lookup delays, but may bypass ISP parental controls or regional content delivery optimizations."*
5. **No Direct-to-Modem Bypasses Without Safety Warnings:** Connecting a computer directly to a raw standalone cable/fiber modem without a router firewall exposes the operating system directly to public WAN scanning. Recommendations advise testing via wired Ethernet to the *router*, not bypassing the router firewall.
6. **No Credential Harvesting:** NetDetect will never ask for router administrator usernames, passwords, or Wi-Fi security keys.

---

## 9. Synthetic Test Fixture Specification

Test fixtures are stored in `src/features/troubleshooting/__tests__/fixtures/` and are strictly labeled as **synthetic fixtures for rules-engine verification**:

```typescript
/**
 * SYNTHETIC FIXTURE DISCLAIMER:
 * These fixtures contain synthetic telemetry vectors designed exclusively to test
 * the deterministic inference engine across boundary conditions. They do not
 * represent live server runs or physical network limits under default quotas.
 */
```

### Codified Fixture Suite:
1. `syntheticGigabitSymmetrical`: 940/940 Mbps, 6ms RTT, 0.4ms jitter, 0% loss, Bufferbloat A+ $\implies$ *Healthy Connection*.
2. `syntheticSevereUploadBufferbloat`: 250/12 Mbps, $\Delta\text{RTT}_{\text{ul}} = +280\text{ ms}$, Grade F $\implies$ *Profile 5 (High Confidence)*.
3. `synthetic100MbpsFastEthernetClamp`: 93.4 Mbps down, plan $\ge 300\text{ Mbps}$, wired Ethernet $\implies$ *Profile 6 (Medium Confidence)*.
4. `syntheticWifiInterference`: 24 Mbps, Wi-Fi confirmed, 22ms jitter, 3.8% loss $\implies$ *Profile 10 (Medium Confidence)*.
5. `syntheticBackgroundTabThrottled`: `tabBackgrounded === true` $\implies$ *Profiles 1, 2, 4, 5, 11 emit Undetermined*.
6. `syntheticServerTurnaroundCongested`: `serverCongested === true` $\implies$ *Bufferbloat profiles emit Undetermined*.
7. `syntheticQuotaTruncated`: `quotaReached === true` $\implies$ *Bufferbloat profiles emit Low/Undetermined*.
8. `syntheticTurnRelayed`: `transportType === 'relay'` $\implies$ *Profile 1 Base Latency emits Undetermined*.
9. `syntheticMissingWebRtc`: `webrtc.supported === false` $\implies$ *UDP profiles emit Undetermined; HTTP profiles evaluate*.
10. `syntheticContradictionWiredWifi`: User reports Wired Ethernet; wireless degradation profile emits *Contradicted*.

---

## 10. Comprehensive Localization Strategy

No user-facing text will be hardcoded inside engine logic. Rule definitions will store string identifier keys referencing `src/locales/`:

```typescript
export interface RuleLocalizationKeys {
  titleKey: string;             // e.g. "troubleshooting.profiles.high_latency.title"
  summaryKey: string;           // e.g. "troubleshooting.profiles.high_latency.summary"
  explanationKey: string;       // e.g. "troubleshooting.profiles.high_latency.explanation"
  remediationKeys: string[];    // e.g. ["troubleshooting.profiles.high_latency.remediation_1", ...]
  ispEscalationKey: string;     // e.g. "troubleshooting.profiles.high_latency.isp_guidance"
  limitationsKey: string;       // e.g. "troubleshooting.profiles.high_latency.limitations"
}
```

Translation dictionaries will be added to `src/locales/en/troubleshooting.json` and mirrored across the existing 10 supported languages (`ar`, `de`, `es`, `fr`, `hi`, `ja`, `pt`, `ru`, `zh`), respecting RTL layout rules for Arabic.

---

## 11. Staged Implementation Sequence & Effort Estimate

Implementation will proceed through 6 distinct checkpoints upon authorization:

| Checkpoint | Scope | Estimated Effort |
| :--- | :--- | :---: |
| **Checkpoint 1** | Types, Evidence schemas, Extractor & Normalizer | 1.5 Days |
| **Checkpoint 2** | Deterministic Decision Engine & Contradiction Resolver | 1.5 Days |
| **Checkpoint 3** | Codification of All 12 Profiles & Synthetic Fixture Unit Tests | 2.0 Days |
| **Checkpoint 4** | UI Presentation: `TroubleshootingView`, `ProblemCard`, Evidence Inspector | 2.0 Days |
| **Checkpoint 5** | Remediation Checklist, "Did this help?" interactive state | 1.0 Day |
| **Checkpoint 6** | E2E Tests (Playwright), Accessibility, Localization & Regression Audit | 2.0 Days |
| **Total** | | **10 Engineering Days** |

---

## 12. Definition of Done for Stage 3.2

Stage 3.2 implementation will be complete when:
1. All 12 problem profiles are codified using the decoupled Evidence model (`Origin`, `Evaluation`, `Reliability`).
2. Inference engine executes deterministically with 100% test pass rate across all 10 synthetic fixtures.
3. Precedence policy correctly handles hard disqualifiers and contradictions with zero crashes.
4. Stage 3.1 reliability states (`'quota-exhausted'`, `'unreliable-tab-backgrounded'`, `'server-congested'`) strictly invalidate affected profiles without false positives.
5. All remediation advice adheres to the Non-Invasive Safety Policy (no terminal commands, no credential harvesting).
6. UI renders with complete WCAG 2.1 AA keyboard accessibility on `#F2EBDD` canvas.
7. Verification suite passes: `npm test`, `npx tsc --noEmit`, `npm run lint`, and `npm run test:e2e`.

---

## 13. Unresolved Questions & Risks

1. **Navigation Timing DNS Accuracy:** If the user refreshes the page or navigates via SPA, the test origin DNS lookup timing is reported as $0\text{ ms}$ (cached). In such cases, Profile 8 must cleanly emit `Undetermined` rather than guessing.
2. **User Context Subjectivity:** Users may not know their subscribed plan tier. The engine handles `'unsure'` gracefully by omitting tier-dependent rules (like the 100 Mbps Fast Ethernet clamp check) rather than forcing an assumption.
3. **TURN Server Traffic Overhead:** In restricted corporate firewalls where WebRTC falls back to TURN, diagnostic data traverses a relay. Stage 3.2 transparently demotes readiness scores and disqualifies base latency profiles, protecting measurement integrity.

---

## 14. Document Versioning & Changes

- **Modified File:** [`docs/PHASE_3_STAGE_3_2_PLANNING.md`](file:///D:/Projects/NetDetect/NetDetect/docs/PHASE_3_STAGE_3_2_PLANNING.md) (Updated with verified measurement semantics, decoupled evidence model, deterministic decision trees, corrected 12 profiles, safety remediation overhaul, and localized translation keys).
- **Application Source Code Status:** Untouched. No application code modified, no dependencies changed, no server changes made.
- **Git Status:** Clean, read-only planning state preserved.
