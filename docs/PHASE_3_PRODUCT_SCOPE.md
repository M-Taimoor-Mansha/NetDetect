# NetDetect Phase 3: Product Scope & Strategic Direction
## Vision: Understand. Diagnose. Optimize. Upgrade.

---

## 1. Executive Summary & Product Positioning

NetDetect's foundational vision is to serve as the definitive, privacy-first, scientifically transparent network intelligence platform:
> **Tagline:** *Understand. Diagnose. Optimize. Upgrade.*

Phases 1 and 2 successfully built and verified the **"Understand & Diagnose"** foundation:
- **Phase 1:** Core responsive client shell (React 19 + Tailwind v4), token-based architecture, mock diagnostics, and 10-locale internationalization.
- **Phase 2:** High-performance Go measurement node (`server/netdetect-node`), chunked multi-stream HTTP download/upload saturation engines, WebRTC DataChannel SCTP/UDP latency, RFC 3550 jitter, and sequence-loss telemetry, consumer-facing diagnostics dashboard, and application readiness indices (Gaming and Video Conferencing).

Phase 3 transitions NetDetect into an integrated **Network Intelligence, Troubleshooting & Hardware Optimization Platform**.

---

## 2. Technical Feasibility & Browser Sandbox Realities

NetDetect adheres strictly to **absolute technical honesty**: we never simulate, fabricate, or exaggerate capabilities. Designing Phase 3 requires an unyielding audit of what web browsers can and cannot legitimately do within the W3C security sandbox:

| Capability | Browser Feasibility | Operating System / Browser Boundary | NetDetect Honest Strategy |
|---|---|---|---|
| **Raw Subnet / ARP Scan** | **Impossible in Browser** | Web security model forbids raw sockets (`SOCK_RAW`), ARP access, and raw L2/L3 packet crafting. Cross-origin subnet port scanning violates CORS, triggers browser firewall warnings, and constitutes malicious port-knocking. | Never simulate fake network sweeps. Provide structured, assisted user-provided inventory (DHCP lease imports, OpenWrt config exports, manual entry). |
| **Wi-Fi SSID / BSSID / RSSI** | **Impossible in Web Standards** | Standard Web APIs have no access to 802.11 management frames, Wi-Fi channel numbers, or RSSI signal strength (Network Information API only exposes coarse `effectiveType`). | Disclose sandbox limitation clearly. Allow user to enter Wi-Fi generation or import router telemetry. |
| **Router Admin Telemetry** | **Restricted / Variable** | Universal UPnP/SSDP is blocked in modern browsers. Automated router scraping via cross-origin requests is blocked by Same-Origin Policy (SOP). | Support authorized router telemetry via standard, opt-in config export uploads (OpenWrt `uci`, generic CSV/JSON DHCP tables) processed 100% in local browser memory. |
| **Local Gateway Latency** | **Partially Feasible (Heuristic)** | Measuring local gateway RTT separately from ISP RTT is difficult without ICMP. WebRTC local candidate reflection provides candidate pairing info, but not raw gateway ICMP ping. | Calculate loaded latency (bufferbloat) against edge nodes; distinguish bufferbloat from persistent line latency. |
| **Loaded Latency (Bufferbloat)** | **Fully Feasible** | WebRTC DataChannel UDP probes executed simultaneously during active HTTP download and upload saturation. | **First-class core measurement in Stage 3.1**, completing the diagnostic gap identified in Phase 2. |
| **Equipment Intelligence** | **Fully Feasible** | Schema-validated, verified static catalog of networking hardware executed entirely client-side. | Deliver verified technical specs, Wi-Fi generation classification, known silicon/firmware bugs, and real-world throughput limits without backend database dependencies. |
| **Evidence-Based Diagnostics** | **Fully Feasible** | Deterministic decision trees correlating real Phase 2 metrics (unloaded RTT, loaded bufferbloat, jitter, packet loss, uplink/downlink symmetry). | Rule-based troubleshooting engine that isolates bottlenecks with explicit confidence scores, separating measured evidence from inferred explanations. |
| **Neutral Equipment Advisor** | **Fully Feasible** | Multi-attribute constraint satisfaction engine running client-side, matching living space, bandwidth tier, and client device density to verified equipment specs. | **Zero affiliate bias.** Includes explicit "Do Not Upgrade / Your Router Is Sufficient" recommendations. |

---

## 3. Product Pillars & Phase 3 Boundaries

### Pillar A: Internet Diagnostics (Refinement & Bufferbloat)
* **Status:** Mature (Phase 2 delivered).
* **Phase 3 Scope:**
  - **Included:** Real-time **Loaded Latency & Bufferbloat Engine** (measuring latency-under-load during download and upload streams using WebRTC DataChannel UDP probes).
  - **Included:** Bufferbloat grading scale (A+ through F based on latency delta percentiles: $p_{50}, p_{90}, \Delta\text{RTT}$), clearly labeled as NetDetect-specific heuristics referencing RFC 8290 / CAKE principles.
  - **Actual Server Limits:** Governed by verified Go server limits: default ceiling of 100 MiB download and 50 MiB upload per 60-second session token lifespan.
  - **Excluded:** Fabricated ICMP ping emulation; simulated packet loss.

### Pillar B: Network Monitor (Assisted User-Provided Inventory)
* **Status:** Inception (Phase 1 mock preview).
* **Phase 3 Scope:**
  - **Included (Assisted User Inventory):**
    1. **Assisted Network Inventory:** User-guided topology mapper allowing users to manually document and visualize their LAN nodes (gateway, switches, access points, smart home devices, PCs).
    2. **Router Config & DHCP Parser:** Client-side privacy-preserving parser for exported router status/DHCP leases (supporting OpenWrt `uci export` and standard CSV/JSON DHCP tables) that parses device lists, IP/MAC allocations, and hostnames locally without uploading bytes to any server.
    3. **WebRTC Local Candidate Connection Diagnostics:** Inspecting local gathering candidates (host, srflx, relay) to surface local interface connection diagnostics (e.g. host candidate IP reflecting local network interface or mDNS mask), explicitly labeled as connection diagnostics rather than universal LAN discovery.
  - **Data Retention & Privacy Specification:**
    - *Extracted:* Hostnames, allocated LAN IPs, interface port speeds, router model/firmware.
    - *Masked:* MAC addresses are masked upon ingestion (e.g., `00:1A:2B:XX:XX:XX`).
    - *Discarded Immediately:* All passwords, passphrases, WPA keys, authentication tokens, and public WAN IP addresses are stripped and never kept in memory or storage.
    - *Retained:* Sanitized topology graph stored strictly in browser `localStorage` if opted in.
  - **Strictly Prohibited:**
    - Automated cross-origin subnet port scanning or port-knocking.
    - Automated promiscuous device sniffing.
    - Claiming universal physical topology discovery from a web browser.

### Pillar C: Equipment Inspector & Verified Data Quality Policy
* **Status:** New Core Capability.
* **Phase 3 Scope:**
  - **Credible Data-Quality Policy:** Rather than targeting an arbitrary quantity (such as 150 unverified records), Phase 3 prioritizes a curated, verified catalog of 25–40 popular residential routers, mesh systems, and fiber/cable gateways.
  - **Data Integrity Standards:**
    - Every record must have verified source documentation (manufacturer datasheets, OpenWrt hardware table, FCC filings, or independent lab test reports).
    - Unverified fields are strictly labeled as `"unknown"` or `"unverified"`—never guessed or fabricated.
    - Manufacturer theoretical maximum PHY rates are strictly distinguished from independently tested real-world throughput.
  - **Fields Maintained:**
    - Manufacturer, exact model name, hardware revision(s).
    - SoC manufacturer, model, CPU cores, clock speed (when verified).
    - RAM and Flash storage capacities (when verified).
    - Wi-Fi generation, supported frequency bands, and spatial stream configuration ($2\times 2$, $4\times 4$).
    - Ethernet interface port configuration (1 GbE, 2.5 GbE, 10 GbE WAN/LAN).
    - Smart Queue Management (SQM) capability and implementation (CAKE, fq_codel, or unsupported).
    - Open-source firmware support status (OpenWrt official, community, or unsupported).
    - Known hardware vulnerabilities (verified CVEs, e.g., Intel Puma 6 latency defect).
    - Verification date, citation source URLs, and verification confidence status.
  - **Update Policy:** Managed via versioned JSON schemas in the repository, with manual security reviews for CVE updates on each release.

### Pillar D: Troubleshooting and Optimization
* **Status:** New Core Capability.
* **Phase 3 Scope:**
  - **Included:**
    1. **Deterministic Inference Engine:** Evaluates diagnostic telemetry across 12 distinct problem profiles.
    2. **Separation of Evidence and Inferences:** The engine strictly distinguishes:
       - *Measured Evidence:* Concrete facts derived from test metrics (e.g., "WebRTC RTT under upload increased by $+240\text{ ms}$").
       - *Inferred Explanations:* Plausible explanations based on engineering heuristics (e.g., "Your router's upstream buffer may be filling with packets during upload").
       - *Undetermined Status:* When symptoms overlap (e.g., high unloaded RTT could stem from distant server placement or ISP peering degradation), the engine explicitly states that the exact cause is undetermined without external traceroute data.
    3. **Safe Remediation Instructions:** Plain-language, risk-free steps (enabling SQM in router settings, switching from 2.4 GHz to 5 GHz Wi-Fi band, testing Ethernet cables) without risky registry modifications or speculative advice.

### Pillar E: Smart Equipment Finder
* **Status:** New Core Capability.
* **Phase 3 Scope:**
  - **Included:**
    1. **Needs Assessment Wizard:** Interactive input capturing ISP speed tier, home square footage, construction materials (concrete vs drywall), device density, and priority use cases.
    2. **Objective Recommendation Algorithm:** Multi-criteria constraint solver matching requirements against the verified equipment database.
    3. **"No Upgrade Needed" Rule:** If user's existing hardware satisfies their measured demands and space, the engine explicitly advises keeping current equipment.
    4. **Zero Affiliate Bias:** Neutral comparisons disclosing technical pros, cons, and performance limits.

---

## 4. Phase 3 Scope Boundaries Summary

```
Phase 3 Core Deliverables:
├── 1. Loaded Latency & Bufferbloat Measurement Engine (Stage 3.1)
├── 2. Evidence-Based Troubleshooting Inference Engine (Stage 3.2)
├── 3. Equipment Inspector & Verified Static Catalog (Stage 3.3)
├── 4. Neutral Smart Equipment Finder & Advisor (Stage 3.4)
├── 5. Assisted User Network Inventory (Stage 3.5)
└── 6. Service Worker, Offline Support & 10-Locale Verification (Stage 3.6)

Explicitly Deferred to Phase 4 / Desktop Companion:
└── Native OS-Level Network Sniffing (Raw ARP, ICMP subnet sweeps, promiscuous packet capture)
```
