# NetDetect — Technology Stack (`TECH_STACK.md`)

All versions below are verified directly against [package.json](file:///d:/Projects/NetDetect/package.json), `package-lock.json`, and [server/netdetect-node/go.mod](file:///d:/Projects/NetDetect/server/netdetect-node/go.mod).

---

## 1. Frontend Application

| Category | Technology | Verified Version | Purpose |
| :--- | :--- | :--- | :--- |
| **UI Framework** | React (`react`, `react-dom`) | `19.3.1` | Component rendering, `Suspense` lazy loading, `ErrorBoundary` |
| **Language** | TypeScript (`typescript`) | `~6.0.3` | Strict static typing across UI, engines, and i18n |
| **Build Tool** | Vite (`vite`, `@vitejs/plugin-react`) | `8.3.5` / `6.1.2` | ESM bundling, Web Worker bundling, manual chunk splitting |
| **Styling** | Tailwind CSS (`tailwindcss`, `@tailwindcss/vite`) | `4.3.5` | Utility-first CSS with logical RTL properties and CSS custom properties |
| **Icons** | Lucide React (`lucide-react`) | `1.70.0` | Vector UI icons |
| **Notifications** | Sonner (`sonner`) | `2.0.8` | Root toast notification system |

---

## 2. Browser APIs & Client-Side Engines

- **Web Workers:**
  - `src/features/diagnostics/engine/workers/download.worker.ts` & `upload.worker.ts` (concurrent HTTP throughput measurement).
  - `src/features/equipment/parsers/routerConfigParser.worker.ts` (sandboxed client-side router config parsing with 8,000 ms timeout).
- **WebRTC (`RTCPeerConnection`, `RTCDataChannel`):** Unordered, zero-retransmit (`ordered: false, maxRetransmits: 0`) DataChannel `"netdetect-diagnostics"` for UDP RTT, RFC 3550 delay variation, and application sequence loss.
- **Browser Telemetry APIs:** `navigator.connection` (Network Information API, Chromium), `PerformanceNavigationTiming` (ALPN `nextHopProtocol`, DNS lookup timing), `navigator.clipboard`, `Web Crypto API` (`crypto.randomUUID()`), `localStorage` (optional/opt-in persistence).

---

## 3. Go Measurement Edge Server (`server/netdetect-node`)

| Category | Technology | Verified Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Runtime** | Go (`go.mod` / local toolchain) | `go 1.24.0` (built/tested on `go1.27.4`) | Zero-DB HTTP, WebSocket, and WebRTC edge measurement daemon |
| **WebRTC Stack** | `github.com/pion/webrtc/v4` (+ Pion ICE/DTLS/SCTP/STUN/TURN) | `v4.2.26` | Server-side WebRTC PeerConnection & DataChannel echo/probe handler |
| **UUID** | `github.com/google/uuid` | `v1.6.0` | Session identifiers |
| **Crypto / Net / Rate** | `golang.org/x/crypto`, `x/net`, `x/sys`, `x/time` | `v0.48.0` / `v0.50.0` / `v0.41.0` / `v0.14.0` | Network and system primitives |
| **HTTP & Auth** | Go stdlib `net/http`, `crypto/hmac`, `crypto/sha256` | stdlib | HTTP server, RFC 6455 WebSocket upgrade, HMAC-SHA256 session tokens |

---

## 4. Testing, Quality & Deployment Tooling

| Category | Tool | Verified Version | Command |
| :--- | :--- | :--- | :--- |
| **Unit & Integration** | Node.js Test Runner (`node --test`) | Node.js built-in (`@types/node 24.19.2`) | `npm test -- --run` |
| **E2E Cross-Browser** | Playwright (`@playwright/test`) | `1.65.0` | `npx playwright test --project=chromium --project=firefox --project=webkit` |
| **Linting** | ESLint (`eslint`, `typescript-eslint`, `react-hooks`, `react-refresh`) | `10.14.0` / `8.72.0` | `npm run lint` |
| **Go Verification** | `go vet`, `go test` | Go toolchain | `go vet ./...` / `go test -count=1 ./...` |
| **Frontend Hosting** | Vercel (`vercel.json`) | Static SPA + security headers | Preview deployments from `preview-smoke-test`; `main`/`staging` auto-deploy disabled |
| **Docker** | Not implemented | N/A | No `Dockerfile` or `docker-compose.yml` exists in the repository |
