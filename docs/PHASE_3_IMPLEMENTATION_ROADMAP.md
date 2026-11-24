# NetDetect Phase 3: Comprehensive Implementation Roadmap
## Execution Strategy, Staged Deliverables, Dependencies & Acceptance Criteria

---

## 1. Phase 3 Strategic Objectives

Phase 3 transitions NetDetect into an integrated network intelligence, optimization, and hardware guidance platform. The core objectives are:
1. **Complete Scientific Diagnostics:** Deliver high-precision **Loaded Latency & Bufferbloat** measurements using concurrent WebRTC DataChannel probes during active download and upload saturation.
2. **Evidence-Based Troubleshooting:** Provide an explainable, deterministic inference engine that identifies the root cause of network degradation backed by explicit measured evidence.
3. **Hardware Transparency:** Launch a verified **Equipment Inspector** catalog covering 25–40 high-volume network devices with verified datasheets, real-world throughput limits, and CVE vulnerability tracking.
4. **Unbiased Hardware Advisor:** Deploy a neutral **Smart Equipment Finder** that solves for user constraints without affiliate bias, explicitly telling users when their existing hardware is sufficient.
5. **Assisted Network Inventory:** Deliver a user-guided, privacy-preserving **Assisted Topology & DHCP Lease Mapper**.
6. **Offline Resilience & Standards:** Implement a robust **Service Worker** caching strategy and expand cross-browser testing across Chromium, Firefox, and WebKit.
7. **Zero-Database Sustainability:** Maintain a zero-backend database, zero-egress risk, and zero-recurring cost architecture suitable for solo-developer stewardship.

---

## 2. Stage-by-Stage Dependency Graph

```mermaid
flowchart TD
    Phase2Accepted["Phase 2 Acceptance (PASS WITH MINOR LIMITATIONS)"]
    
    subgraph Phase3Execution ["Phase 3 Implementation Stages"]
        Stage31["Stage 3.1: Loaded Latency & Bufferbloat Engine"]
        Stage32["Stage 3.2: Evidence-Based Troubleshooting Inference Engine"]
        Stage33["Stage 3.3: Equipment Inspector & Verified Static Database"]
        Stage34["Stage 3.4: Neutral Smart Equipment Finder & 'No Upgrade Needed' Advisor"]
        Stage35["Stage 3.5: Assisted Network Inventory & Topology Mapper"]
        Stage36["Stage 3.6: Service Worker, 10-Locale Localization & Cross-Browser Audit"]
    end

    Phase2Accepted --> Stage31
    Phase2Accepted --> Stage33
    Stage31 --> Stage32
    Stage33 --> Stage34
    Stage33 --> Stage35
    Stage32 --> Stage34
    Stage34 --> Stage36
    Stage35 --> Stage36
```

---

## 3. Detailed Stage Specifications

---

### Stage 3.1: Loaded Latency & Bufferbloat Measurement Engine
* **Objective:** Enable real-time latency-under-load measurement during multi-stream download and upload saturation using concurrent WebRTC DataChannel UDP echo probes.
* **Scope:**
  - Refactor `NetDetectEngine` and `WorkerCoordinator` to coordinate concurrent WebRTC DataChannel probing during active HTTP download (100 MiB server ceiling) and upload (50 MiB server ceiling) saturation.
  - Implement statistical percentiles ($p_{50}, p_{90}, p_{95}$) and delta calculation:
    $$\Delta\text{RTT}_{\text{dl}} = R_{\text{dl}, 50} - R_{\text{unloaded}, 50}, \quad \Delta\text{RTT}_{\text{ul}} = R_{\text{ul}, 50} - R_{\text{unloaded}, 50}$$
  - Implement NetDetect-specific heuristic grading scale (A+ through F) based on worst-case delta: $\Delta\text{RTT}_{\text{max}} = \max(\Delta\text{RTT}_{\text{dl}}, \Delta\text{RTT}_{\text{ul}})$.
  - Handle background-tab throttling via `visibilitychange` listener and server turnaround congestion detection ($\Delta T_{\text{server}} > 2\text{ ms}$).
  - Create responsive `BufferbloatCard` and real-time latency waveform visualizer adhering to `#F2EBDD` design tokens.
  - Execute controlled network experiment plan using Linux `tc netem` / CAKE to empirically validate grading accuracy.
* **Expected Files & Modules:**
  - `src/features/diagnostics/engine/bufferbloat.ts`
  - `src/features/diagnostics/components/BufferbloatCard.tsx`
  - `src/features/diagnostics/components/LatencyWaveform.tsx`
  - `src/features/diagnostics/types/bufferbloat.ts`
  - `src/features/diagnostics/engine/__tests__/bufferbloat.test.ts`
* **Dependencies:** Phase 2 Go measurement server, existing WebRTC DataChannel engine.
* **Estimated Complexity & Effort:** 5 – 6 engineering days.
* **Testing & Acceptance Criteria:**
  - *Unit Tests:* Verify $p_{50}$, $p_{90}$, and grading logic across synthetic, noisy, and clipped distributions.
  - *Controlled Experiments:* Verify $\Delta\text{RTT} \approx 200\text{ ms}$ under Linux `tc` FIFO queue (Grade D/F) and $\Delta\text{RTT} < 10\text{ ms}$ under CAKE (Grade A/A+).
  - *Failure Handling:* Minimum $\ge 15$ valid probe samples required per phase; runs with fewer samples are gracefully flagged `insufficient-samples`. Backgrounded tabs flagged `unreliable-tab-backgrounded`.
  - *Definition of Done:* Real-time waveform and bufferbloat metrics render during full diagnostic runs with zero stalls to HTTP throughput; WCAG 2.1 AA keyboard accessible.

---

### Stage 3.2: Evidence-Based Troubleshooting Inference Engine
* **Objective:** Build a deterministic, rule-based diagnostic engine that converts measured telemetry into clear, explainable problem diagnoses and actionable step-by-step remediation plans.
* **Scope:**
  - Implement the core `InferenceEngine` evaluating the 10-dimensional telemetry vector against the 12 codified problem profiles:
    1. *Severe Uplink Bufferbloat*
    2. *Severe Downlink Bufferbloat*
    3. *Fast Ethernet 100 Mbps Port / Cable Bottleneck*
    4. *Wi-Fi RF Interference / Co-Channel Congestion*
    5. *Asymmetric Upstream Choke (TCP ACK Starvation)*
    6. *Suboptimal Peering or Long Physical Route*
    7. *Severe Real-Time Packet Loss*
    8. *Local Device CPU Scheduling Latency*
    9. *DNS Resolver Latency Discrepancy*
    10. *Half-Duplex Link Degradation*
    11. *Intermittent Link Drop / Socket Reset*
    12. *Healthy / Optimal Connection*
  - Enforce strict separation between **Measured Evidence** and **Inferred Explanations**. Mark overlapping symptoms as **Undetermined**.
  - Build interactive `TroubleshootingView` featuring evidence cards, confidence percentages, and prioritized step-by-step remediation checklists.
* **Expected Files & Modules:**
  - `src/features/troubleshooting/engine/inferenceEngine.ts`
  - `src/features/troubleshooting/rules/ruleDefinitions.ts`
  - `src/features/troubleshooting/components/TroubleshootingView.tsx`
  - `src/features/troubleshooting/components/EvidenceBadge.tsx`
  - `src/features/troubleshooting/components/RemediationStepCard.tsx`
  - `src/features/troubleshooting/types/troubleshooting.ts`
  - `src/features/troubleshooting/__tests__/inferenceEngine.test.ts`
* **Dependencies:** Stage 3.1 (Bufferbloat telemetry is required for accurate queue diagnoses).
* **Estimated Complexity & Effort:** 5 – 6 engineering days.
* **Testing & Acceptance Criteria:**
  - *Unit Tests:* 100% test coverage across all 12 rule predicates with edge-case and boundary telemetry inputs.
  - *Honesty Assertion:* Every diagnosis displays explicit mathematical proof from the user's test. If contradictory evidence exists, diagnosis is suppressed.
  - *Definition of Done:* Full troubleshooting view accessible from diagnostics report; allows users to review zero-cost fixes before considering hardware changes.

---

### Stage 3.3: Equipment Inspector & Verified Static Database
* **Objective:** Create a verified, searchable catalog of 25–40 popular networking devices with verified hardware specifications, real-world throughput limits, and known silicon quirks.
* **Scope:**
  - Author and validate `src/features/equipment/catalog/equipment.json` against a strict JSON Schema, enforcing source URL citations, verification dates, and explicit `"unknown"` tags for unverified specs.
  - Build `EquipmentInspector` component with instant client-side search, brand/category filters, and Wi-Fi generation selectors.
  - Build `SpecDrawer` showing SoC architecture, RAM/Flash, port speeds, spatial streams, SQM capabilities, and alternative firmware support.
  - Implement client-side `RouterConfigParser` Web Worker capable of safely parsing OpenWrt `uci export` and standard CSV/JSON DHCP lease tables:
    - 256 KB file size ceiling.
    - Passwords and credential keys discarded immediately from memory.
    - MAC addresses masked upon ingestion.
* **Expected Files & Modules:**
  - `src/features/equipment/catalog/equipment.json`
  - `src/features/equipment/catalog/equipmentSchema.json`
  - `src/features/equipment/components/EquipmentInspector.tsx`
  - `src/features/equipment/components/SpecDrawer.tsx`
  - `src/features/equipment/parsers/routerConfigParser.ts`
  - `src/features/equipment/types/equipment.ts`
  - `src/features/equipment/__tests__/equipmentCatalog.test.ts`
  - `src/features/equipment/__tests__/routerConfigParser.test.ts`
* **Dependencies:** None (Can proceed independently).
* **Estimated Complexity & Effort:** 4 – 5 engineering days.
* **Testing & Acceptance Criteria:**
  - *Schema Validation:* Automated CI schema test ensures 100% of catalog records have valid source citations and verification dates.
  - *Security Test Suite:* Automated tests verify parser rejects oversized files ($> 256\text{ KB}$), binary files, infinite line lengths, and XSS payloads, while completely discarding password tokens.
  - *Definition of Done:* Search/filter executes in $< 10\text{ ms}$; spec drawer opens with full keyboard support (`Esc` to dismiss).

---

### Stage 3.4: Neutral Smart Equipment Finder & "No Upgrade Needed" Advisor
* **Objective:** Implement an objective, multi-attribute constraint satisfaction wizard that matches user living space, speed tier, and device count to optimal hardware while strictly enforcing the "No Upgrade Needed" rule.
* **Scope:**
  - Build the 4-step `AdvisorWizard`:
    1. *Internet Speed & Technology* (Fiber, Cable, DSL, 5G, Satellite)
    2. *Dwelling Layout* (Apartment, House, Multi-story, Wall materials)
    3. *Device Count & Priorities* (Gaming, 4K streaming, remote work, smart home)
    4. *Current Equipment Selection* (Optional existing router check)
  - Implement `RecommenderEngine` multi-factor scoring algorithm.
  - Enforce the "No Upgrade Needed" heuristic when current hardware satisfies $\ge 85\%$ of requirements.
  - Present side-by-side neutral comparisons with transparent pros and cons.
* **Expected Files & Modules:**
  - `src/features/equipment/advisor/recommenderEngine.ts`
  - `src/features/equipment/components/AdvisorWizard.tsx`
  - `src/features/equipment/components/RecommendationCard.tsx`
  - `src/features/equipment/components/SufficiencyNotice.tsx`
  - `src/features/equipment/__tests__/recommenderEngine.test.ts`
* **Dependencies:** Stage 3.2 (Troubleshooting bottleneck indicators) and Stage 3.3 (Equipment database).
* **Estimated Complexity & Effort:** 4 – 5 engineering days.
* **Testing & Acceptance Criteria:**
  - *Sufficiency Rule:* Automated tests verify "No Upgrade Needed" triggers reliably when current equipment matches requirements.
  - *Neutrality Verification:* Zero affiliate links or sponsored scoring bias verified by automated code assertions.
  - *Definition of Done:* Complete wizard accessible on mobile and desktop with WCAG 2.1 AA keyboard navigation.

---

### Stage 3.5: Assisted Network Inventory & Topology Mapper
* **Objective:** Deliver a user-guided, privacy-preserving LAN topology inventory tool that helps users document and understand their home network structure.
* **Scope:**
  - Replace Phase 1 preview with an interactive `TopologyMapper` allowing users to manually construct their local network graph (Internet $\to$ Gateway $\to$ Switches $\to$ Access Points $\to$ Client Devices).
  - Populate nodes automatically if the user uploads a parsed router DHCP lease table.
  - Inspect WebRTC local ICE gathering candidates to display connection diagnostics (e.g. direct UDP vs. relay), explicitly labeled as connection diagnostics rather than universal LAN discovery.
  - Provide local export/import of topology diagrams in sanitized JSON format.
* **Expected Files & Modules:**
  - `src/features/network-monitor/components/TopologyMapper.tsx`
  - `src/features/network-monitor/components/LanNodeCard.tsx`
  - `src/features/network-monitor/engine/candidateInspector.ts`
  - `src/features/network-monitor/types/topology.ts`
  - `src/features/network-monitor/__tests__/topologyMapper.test.ts`
* **Dependencies:** Stage 3.3 (Router config parser).
* **Estimated Complexity & Effort:** 4 – 5 engineering days.
* **Testing & Acceptance Criteria:**
  - *Privacy Assertion:* Verifies zero cross-origin port scanning or background network sniffing occurs.
  - *Data Handling:* MAC addresses are masked; private data remains local.
  - *Definition of Done:* Interactive graph renders cleanly on touch and desktop screens; persists safely in `localStorage`.

---

### Stage 3.6: Service Worker, 10-Locale Localization & Cross-Browser Audit
* **Objective:** Implement standards-compliant Service Worker caching, complete full 10-locale translation coverage, expand Playwright E2E browser matrix, and execute final acceptance audit.
* **Scope:**
  - Implement `public/sw.js` with Stale-While-Revalidate caching for static assets, Cache-First for `equipment.json`, and Network-Only for `/api/v1/*`.
  - Add full translation string coverage across all 10 locales (`en`, `es`, `fr`, `pt-BR`, `id`, `zh-Hans`, `ar`, `ur`, `hi`, `bn`).
  - Conduct technical terminology review and verify RTL bidirectional layout for Arabic and Urdu.
  - Expand `playwright.config.ts` to include Firefox and WebKit projects for WebRTC DataChannel compatibility.
  - Author and execute automated Playwright E2E integration tests simulating complete end-to-end user journeys.
  - Compile the definitive `docs/PHASE_3_FINAL_ACCEPTANCE_AUDIT.md`.
* **Expected Files & Modules:**
  - `public/sw.js`
  - `src/i18n/locales/*.ts` (All 10 locale files updated)
  - `playwright.config.ts` (Expanded browser projects)
  - `tests/e2e/phase3-complete-journey.spec.ts`
  - `docs/PHASE_3_FINAL_ACCEPTANCE_AUDIT.md`
* **Dependencies:** Stages 3.1 through 3.5.
* **Estimated Complexity & Effort:** 5 – 7 engineering days (distinguishing implementation, technical terminology review, and multi-browser testing).
* **Testing & Acceptance Criteria:**
  - *Offline Testing:* Disconnecting network allows full access to Equipment Inspector and cached results; shows clear offline warning on diagnostics button.
  - *E2E Test Matrix:* Playwright tests pass 100% across Chromium, Firefox, and WebKit.
  - *Localization:* Zero missing translation keys across all 10 languages; RTL verified in Arabic and Urdu.
  - *Definition of Done:* Complete acceptance audit signed off with verified empirical evidence.

---

## 4. Phase 3 Timeline & Effort Estimation

| Stage | Focus Area | Estimated Engineering Effort |
|---|---|---|
| **Stage 3.1** | Loaded Latency & Bufferbloat Engine | 5 – 6 days |
| **Stage 3.2** | Evidence-Based Troubleshooting Inference | 5 – 6 days |
| **Stage 3.3** | Equipment Inspector & Verified Database | 4 – 5 days |
| **Stage 3.4** | Smart Equipment Finder & Neutral Advisor | 4 – 5 days |
| **Stage 3.5** | Assisted Network Inventory & Topology Mapper | 4 – 5 days |
| **Stage 3.6** | Service Worker, Localization & Cross-Browser Audit | 5 – 7 days |
| **Total** | **Comprehensive Phase 3 Delivery** | **26 – 34 Engineering Days (5 – 7 Weeks)** |

---

## 5. Risk Assessment & Mitigation Strategies

| Risk Description | Probability | Impact | Mitigation Strategy |
|---|---|---|---|
| **Browser CPU Stalling During Saturated Probing** | Medium | High | Decouple WebRTC probe handling into dedicated microtasks. Cap probe frequency at 10–20 Hz to ensure $< 2\%$ CPU overhead. |
| **Cross-Browser WebRTC Differences (Firefox / Safari)** | Medium | High | Expand Playwright E2E matrix to test Chromium, Firefox, and WebKit on every CI run; test Pion answer compatibility across all browsers. |
| **Equipment Catalog Data Inaccuracies** | Low | Medium | Require dual-sourced manufacturer specification citations and FCC filing links for all catalog entries. |
| **User Confusion Over Router Configuration Uploads** | Medium | Medium | Provide clear visual file upload dropzone with explicit privacy badges confirming: *"Processed 100% in your browser. Zero bytes uploaded."* |
| **Localization Incomplete on Complex Technical Terms** | Medium | Low | Maintain glossary of standardized networking terms across all 10 locales, preserving industry-standard acronyms (e.g., SQM, CAKE, Wi-Fi 7, GbE, RTT). |

---

## 6. Required Decisions & Final Approvals

Before executing Stage 3.1, the following architectural choices require user sign-off:
1. **Approval of Stage 3.1 Scope:** Confirming that Loaded Latency (Bufferbloat) is the immediate next implementation milestone.
2. **Bufferbloat Test Optionality:** Confirming whether bufferbloat measurement is enabled by default or selectable via an in-depth toggle.
3. **Data Quality Policy Approval:** Concurrence that prioritizing 25–40 verified records is superior to 150 unverified records.
4. **Desktop Companion Deferral:** Explicit agreement that native OS-level network discovery (raw ARP sweeps) remains deferred to Phase 4.
