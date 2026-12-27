# NetDetect — System Architecture (`ARCHITECTURE.md`)

---

## 1. System Overview

NetDetect is a decoupled two-tier architecture:
1. **Static Client-Side SPA (React 19 + Vite):** Executes all UI rendering, passive browser telemetry, router configuration parsing, network topology modeling, troubleshooting evaluation, and equipment matching locally in the user's browser.
2. **Stateless Measurement Edge Node (`server/netdetect-node` in Go):** Handles genuine transport-layer HTTP throughput, WebSocket control/probes, and WebRTC DataChannel UDP diagnostics when `VITE_NETDETECT_NODE_URL` is configured.

```mermaid
flowchart LR
  subgraph Browser["User Browser (Client-Side Sandbox)"]
    UI["React 19 SPA + ErrorBoundary"]
    Workers["Web Workers (DL/UL + Config Parser)"]
    Engine["Diagnostics & Troubleshooting Engines"]
    Storage["Optional localStorage (Opt-In Topology, History, Checklists)"]
    UI --> Engine
    UI --> Workers
    UI --> Storage
  end

  subgraph Edge["External Infrastructure (Optional / Required for Live Tests)"]
    Proxy["TLS Reverse Proxy (HTTPS / WSS)"]
    GoNode["netdetect-node (Go 1.24+ / Pion WebRTC v4)"]
    Proxy --> GoNode
  end

  Engine -- "HTTPS: /health, /api/v1/session, /down, /up, /webrtc/offer" --> Proxy
  Engine <-- "UDP/DTLS/SCTP: netdetect-diagnostics DataChannel" --> GoNode
```

---

## 2. Frontend Architecture

- **Entry & Root Shell (`src/main.tsx`, `src/App.tsx`):** Wraps `<NetDetectApp />` in `<ErrorBoundary>` and `<I18nProvider>`, mounts a single `<Toaster />`, and lazy-loads `EquipmentSection`, `TroubleshootingSection`, and `DiagnosticsDashboardModal` via `React.lazy` + `<Suspense>` + `<ErrorBoundary>`.
- **Diagnostics Engine (`src/features/diagnostics/engine/`):**
  - `config.ts`: Validates `VITE_NETDETECT_NODE_URL` (`http:`/`https:` only). Returns `null` in production builds when unset (no `localhost:8080` fallback in production).
  - `client.ts` & `webrtc/signaling.ts`: Enforce 10s `AbortController` timeouts composed with caller abort signals.
  - `coordinator.ts`: Orchestrates up to 8 Web Workers (`download.worker.ts`, `upload.worker.ts`) with 2s warm-up + 5s sustained measurement windows and terminates workers immediately on abort.
  - `webrtc/WebRtcProbeSession.ts`: Manages `RTCPeerConnection` and `"netdetect-diagnostics"` DataChannel, cleans up ICE/abort listeners, visibility listeners, and timers on `close()`.
  - `bufferbloatCalculator.ts` & `readiness/calculator.ts`: Computes loaded latency deltas/grades and deterministic readiness scores (returning `insufficient-data` when required metrics are missing).
- **Troubleshooting Engine (`src/features/troubleshooting/`):**
  - `sourceNormalizer.ts` → `evidenceExtractor.ts` → `DeterministicDecisionEngine` across 12 canonical profiles (`profileDefinitions.ts`).
  - `troubleshootingLabels.ts` resolves internal `troubleshooting.*` keys into human-readable labels for `ProblemCard` and `EvidenceInspector`.
- **Equipment, Parsers & Advisor (`src/features/equipment/`):**
  - `equipment.json`: 30 verified hardware models.
  - `configParserService.ts`: Runs `routerConfigParser.worker.ts` with 256 KB / 5,000-line / 8,000 ms limits, rejecting dangling Promises on `cancel()` and cancelling on unmount.
  - `EquipmentSection.tsx` → `AdvisorWizard.tsx`: Evaluates `activeReport` via `DeterministicDecisionEngine`, passes verified actionable findings into `generateEquipmentRecommendations()`, and clears stale findings when a new diagnostic run starts (`onRunStart`).
- **Network Inventory & Topology (`src/features/topology/`):**
  - Pure client-side state (persistence disabled by default in `inventoryStorage.ts`), SVG graph canvas (`TopologyGraphCanvas.tsx`), staged config import (`importStagingService.ts`), and validated JSON backup/restore (`InventoryPersistenceControl.tsx`).

---

## 3. Go Measurement Node Architecture (`server/netdetect-node`)

- **Server (`internal/server/server.go`):** Configures `http.Server` (`ReadHeaderTimeout: 5s`, `IdleTimeout: 60s`), `SubnetRateLimiter`, `session.Tracker` (capacity `10,000`), and `webrtc.Manager` (timeout `max(45s, MaxDuration + 15s)`). `Shutdown()` drains HTTP connections before closing trackers.
- **Auth & Quotas (`internal/auth/token.go`, `internal/session/tracker.go`):** Issues 60s HMAC-SHA256 tokens bound to `/24` or `/64` masked subnet hashes; enforces cumulative download/upload byte quotas and max 8 workers per session.
- **Rate Limiting & CORS (`internal/middleware/`):** Token-bucket rate limiter bounded at 10,000 buckets; `TRUST_PROXY` defaults to `false` (ignores spoofed `X-Forwarded-For` unless explicitly enabled behind a trusted proxy); CORS exposes `Retry-After` for 429/503 responses.

---

## 4. Trust Boundaries

1. **Browser Sandbox Boundary:** Unprivileged client JS cannot scan RFC 1918 LANs or read router credentials unless explicitly pasted/uploaded by the user into the local Web Worker parser.
2. **Client-to-Node Network Boundary:** All requests to `netdetect-node` cross the public internet; tokens are short-lived (60s) and subnet-bound, and upload payloads are discarded into a null sink without disk/memory retention.
3. **Storage Boundary:** Browser `localStorage` is unencrypted and local to the device; topology persistence is opt-in (`false` by default).
4. **HomeLab Map Studio (`src/features/homelab/`):** Lazy-loaded inside `TopologySection` and built directly on `InventoryDevice`, `TopologyLink`, `deviceFactory`, `linkModeler`, and `inventoryStorage` so UUID identity, cycle detection, and 256 KB import/export invariants are shared without a duplicate graph engine.
5. **Centralized Theme Architecture (`src/theme/`):** `ThemeProvider` + `themeStorage.ts` manage `light` / `dark` / `system` preferences (`netdetect_theme_preference`, `schemaVersion: 1`) and synchronize `:root[data-theme]` CSS custom properties without page reload.
