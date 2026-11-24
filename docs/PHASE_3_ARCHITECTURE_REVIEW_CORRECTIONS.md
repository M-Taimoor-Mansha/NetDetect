# NetDetect Phase 3: Architecture Review Corrections & Technical Verification Report

**Review Date:** November 11, 2026  
**Audited Target:** NetDetect Phase 3 Planning Suite & Phase 2 Source Code Base  
**Project Root:** `D:\Projects\NetDetect\NetDetect`  
**Status:** Technical Clarifications & Corrections Documented (**Read-Only Planning Pass**)

---

## 1. Executive Summary & Audit Purpose

Following the Phase 2 acceptance (`PASS WITH MINOR LIMITATIONS`) and the initial Phase 3 architectural proposal, a rigorous code verification pass was conducted. The goal was to eliminate discrepancies between architectural claims and the actual Go backend and TypeScript frontend code, establish scientifically defensible measurement methodologies for bufferbloat, enforce strict data quality standards for equipment intelligence, and establish realistic operational costs and timelines.

This document records the exact findings from inspecting the source code, itemizes all corrections made to the Phase 3 planning deliverables, and details the technical resolutions.

---

## 2. Actual Code Verification & Discrepancy Resolution

### 2.1 Server Quota and Byte Ceilings (100 MB / 50 MB vs. 500 MB / 200 MB)
* **Discrepancy:** The initial Phase 3 report referenced hypothetical burst figures of 500 MB download and 200 MB upload.
* **Code Findings:**
  1. [`server/netdetect-node/internal/config/config.go`](file:///D:/Projects/NetDetect/NetDetect/server/netdetect-node/internal/config/config.go#L60-L62):
     ```go
     maxDownBytes := parseEnvInt64("MAX_DOWNLOAD_BYTES", 100*1024*1024)   // 100 MB default cap
     maxUpBytes := parseEnvInt64("MAX_UPLOAD_BYTES", 50*1024*1024)        // 50 MB default cap
     maxDurationMs := parseEnvInt64("MAX_DURATION_MS", 10000)             // 10 seconds default max
     ```
  2. [`server/netdetect-node/internal/handlers/session.go`](file:///D:/Projects/NetDetect/NetDetect/server/netdetect-node/internal/handlers/session.go#L84-L112):
     The server accepts speed tiers (`standard`, `high`, `gigabit`), but explicitly clamps all requested quotas to the server ceiling:
     ```go
     if maxDown > cfg.MaxDownloadBytes {
         maxDown = cfg.MaxDownloadBytes
     }
     if maxUp > cfg.MaxUploadBytes {
         maxUp = cfg.MaxUploadBytes
     }
     ```
* **Resolution:** With default server configuration, the true ceiling is **100 MiB (104,857,600 bytes) download** and **50 MiB (52,428,800 bytes) upload**. All Phase 3 documents are corrected to reflect this exact default ceiling.

### 2.2 Quota Nature: Cumulative vs. Per-Request & Server State
* **Discrepancy:** The initial architecture labeled the server as "stateless" while claiming per-session quotas.
* **Code Findings:**
  1. [`server/netdetect-node/internal/session/tracker.go`](file:///D:/Projects/NetDetect/NetDetect/server/netdetect-node/internal/session/tracker.go#L23-L35):
     The server is **stateful in memory** for active sessions. `Tracker` maintains a map of `*SessionState` protected by a `sync.RWMutex`:
     ```go
     type SessionState struct {
         SessionID       string
         Subnet          string
         CreatedAt       time.Time
         ExpiresAt       time.Time
         MaxDuration     time.Duration
         MaxDownBytes    int64
         MaxUpBytes      int64
         DownloadedBytes int64
         UploadedBytes   int64
         ActiveWorkers   int
         MaxWorkers      int
     }
     ```
  2. Quotas are strictly **cumulative across requests and parallel workers**:
     - `AcquireDownloadChunk(sessionID, requestedBytes)` ([tracker.go#L191](file:///D:/Projects/NetDetect/NetDetect/server/netdetect-node/internal/session/tracker.go#L191)) deducts from remaining quota.
     - `RecordUpload(sessionID, bytes)` ([tracker.go#L230](file:///D:/Projects/NetDetect/NetDetect/server/netdetect-node/internal/session/tracker.go#L230)) tracks total received bytes.
     - `AcquireWorker(sessionID)` limits concurrency to 8 parallel workers per session.
* **Resolution:** The Phase 3 architecture is corrected to clarify that while the server requires no persistent database on disk, it maintains **transient in-memory state in RAM** via `session.Tracker` for cumulative quota tracking and worker concurrency limits across the 60-second token lifespan.

### 2.3 Session Lifespan
* **Code Findings:**
  - [`server/netdetect-node/internal/handlers/session.go#L115`](file:///D:/Projects/NetDetect/NetDetect/server/netdetect-node/internal/handlers/session.go#L115): `tokenLifespan := 60` (60 seconds, not 30 seconds).
  - [`server/netdetect-node/internal/session/tracker.go#L47`](file:///D:/Projects/NetDetect/NetDetect/server/netdetect-node/internal/session/tracker.go#L47): Expired sessions are evicted every 30 seconds via a background ticker.
* **Resolution:** Documented exact 60-second token lifespan and 30-second eviction loop.

### 2.4 Actual WebRTC Transport Verification
* **Code Findings:**
  [`server/netdetect-node/internal/webrtc/manager.go#L205-L215`](file:///D:/Projects/NetDetect/NetDetect/server/netdetect-node/internal/webrtc/manager.go#L205-L215):
  ```go
  pc.OnDataChannel(func(dc *pion.DataChannel) {
      if dc.Label() != "netdetect-diagnostics" {
          _ = dc.Close()
          return
      }
      maxRetransmits := dc.MaxRetransmits()
      if dc.Ordered() || maxRetransmits == nil || *maxRetransmits != 0 {
          _ = dc.Close()
          return
      }
      ...
  })
  ```
* **Resolution:** Verified that the Go server programmatically enforces unreliable SCTP semantics (`ordered: false`, `maxRetransmits: 0`) and rejects compliant reliable channels.

### 2.5 Current Diagnostics Engine Execution Order
* **Code Findings:**
  [`src/features/diagnostics/hooks/useDiagnosticsRunner.ts#L170-L315`](file:///D:/Projects/NetDetect/NetDetect/src/features/diagnostics/hooks/useDiagnosticsRunner.ts#L170-L315):
  The existing Phase 2 diagnostic runs sequentially:
  1. Environment Inspection
  2. Health & HTTP RTT Probe (`/health`)
  3. Session Token Acquisition (`/api/v1/session`)
  4. Download Throughput (Multi-worker HTTP)
  5. Upload Throughput (Pipelined HTTP)
  6. WebRTC UDP RTT, Jitter, and Packet Loss (Runs **unloaded after** upload completes)
* **Resolution:** This confirms why bufferbloat is currently unmeasured in Phase 2: WebRTC probing runs *after* traffic saturation ceases. Stage 3.1 must refactor `useDiagnosticsRunner.ts` and `coordinator.ts` to orchestrate WebRTC probing *concurrently* during active download and upload saturation.

### 2.6 Service Worker / Offline Support
* **Code Findings:**
  - Inspection of `public/` and `src/` revealed **zero Service Worker or PWA manifests**.
* **Resolution:** The claim that offline support already exists was inaccurate. An explicit stage/deliverable (Stage 3.6 / PWA & Offline Support) is introduced into the roadmap to build a standards-compliant Service Worker with stale-while-revalidate asset caching.

### 2.7 Browser Compatibility & E2E Testing
* **Code Findings:**
  [`playwright.config.ts#L16-L23`](file:///D:/Projects/NetDetect/NetDetect/playwright.config.ts#L16-L23):
  Only `chromium` (`Desktop Chrome`) is currently configured. Safari (`webkit`) and Firefox (`firefox`) are not in active E2E matrix.
* **Resolution:** Phase 3 roadmap Stage 3.6 will formally expand the cross-browser test matrix to include Firefox and WebKit for WebRTC DataChannel compatibility.

---

## 3. Summary of Document Corrections Across Phase 3 Suite

| Document | Primary Corrections Applied |
|---|---|
| [`PHASE_3_PRODUCT_SCOPE.md`](file:///D:/Projects/NetDetect/NetDetect/docs/PHASE_3_PRODUCT_SCOPE.md) | 1. Corrected transfer limits to 100 MB down / 50 MB up default.<br>2. Removed all claims of universal LAN topology mapping via WebRTC; redefined as assisted user inventory.<br>3. Clarified that troubleshooting provides inferred explanations, not infallible proof of hardware faults.<br>4. Replaced arbitrary 150-record target with verified catalog quality policy. |
| [`PHASE_3_ARCHITECTURE.md`](file:///D:/Projects/NetDetect/NetDetect/docs/PHASE_3_ARCHITECTURE.md) | 1. Corrected server architecture to reflect transient in-memory state in `session.Tracker`.<br>2. Formulated rigorous concurrent bufferbloat measurement protocol ($p_{50}, p_{90}, \Delta\text{RTT}$, background-tab handling).<br>3. Clarified Web Worker isolation limitations (responsiveness, not a security sandbox).<br>4. Added missing Service Worker & PWA cache architecture. |
| [`PHASE_3_SECURITY_AND_PRIVACY.md`](file:///D:/Projects/NetDetect/NetDetect/docs/PHASE_3_SECURITY_AND_PRIVACY.md) | 1. Clarified execution boundaries of Web Workers.<br>2. Specified exact sensitive-data removal rules: discarding credentials, masking MACs.<br>3. Enforced strict 256 KB file size ceiling and format whitelists for imports.<br>4. Detailed memory cleanup and test suites with malicious/malformed file inputs. |
| [`PHASE_3_DATA_AND_API_DESIGN.md`](file:///D:/Projects/NetDetect/NetDetect/docs/PHASE_3_DATA_AND_API_DESIGN.md) | 1. Updated `EquipmentItem` schema to include `verificationStatus`, `sourceUrls`, and `verificationDate`.<br>2. Documented exact data models for all 12 troubleshooting problem profiles with required and contradictory evidence.<br>3. Updated Bufferbloat telemetry types to include separate download/upload $p_{50}$, $p_{90}$, and confidence metrics. |
| [`PHASE_3_INFRASTRUCTURE_AND_COSTS.md`](file:///D:/Projects/NetDetect/NetDetect/docs/PHASE_3_INFRASTRUCTURE_AND_COSTS.md) | 1. Replaced preliminary estimates with realistic traffic modeling (100 MB down / 50 MB up default caps).<br>2. Documented noisy-neighbor, CPU contention, and unmetered egress risks on low-cost VPS.<br>3. Reassessed engineering timeline to a realistic 26–34 engineering days (5–7 weeks). |
| [`PHASE_3_IMPLEMENTATION_ROADMAP.md`](file:///D:/Projects/NetDetect/NetDetect/docs/PHASE_3_IMPLEMENTATION_ROADMAP.md) | 1. Added explicit Service Worker implementation and offline caching deliverables.<br>2. Added controlled network experiment plan (Linux `tc netem` / `wondershaper`).<br>3. Added multi-browser Playwright test requirements (Firefox, WebKit).<br>4. Detailed Definition of Done and failure modes for all stages. |

---

## 4. Controlled Experiment Plan for Bufferbloat Validation

To validate the Bufferbloat measurement engine prior to user deployment:
1. **Test Environment:** Dedicated Linux test node running `netdetect-node`.
2. **Traffic Control Injection (`iproute2 / tc`):**
   - *Baseline (Unloaded):* Raw Gigabit link ($\text{RTT} \approx 2\text{ ms}$, jitter $< 0.5\text{ ms}$).
   - *Simulated Bufferbloat:* Add a 200 ms FIFO bottleneck queue using `tc`:
     ```bash
     sudo tc qdisc add dev eth0 root handle 1: tbf rate 50mbit burst 32kbit latency 400ms
     ```
   - *Simulated SQM (CAKE / FQ-CoDel):* Replace FIFO queue with CAKE:
     ```bash
     sudo tc qdisc replace dev eth0 root cake bandwidth 50mbit
     ```
3. **Acceptance Criterion:** The NetDetect engine must measure $\Delta\text{RTT} \approx 200\text{ ms}$ under FIFO queuing (triggering Grade D or F) and $\Delta\text{RTT} < 10\text{ ms}$ under CAKE (triggering Grade A or A+).

---

## 5. Unresolved Technical Decisions for User Review

1. **Service Worker Caching Scope:** Whether to cache the entire equipment catalog in Cache API or keep it bundled inside the main JavaScript chunk (35 KB Brotli).
2. **Bufferbloat Test Optionality:** Whether bufferbloat testing should be enabled by default during the main diagnostics run, or selectable via a "Full In-Depth Diagnostics" toggle to preserve user data caps on metered mobile links.
3. **PWA Scope:** Whether to deliver a basic Service Worker cache or a fully installable PWA with web app manifest and offline icon badge.

