# NetDetect — Project Tasks & Launch Checklist (`TASKS.md`)

---

## 1. Completed Milestones

| Milestone | Status | Summary |
| :--- | :--- | :--- |
| **Phase 1–2: Core UI & Diagnostics Engine** | Completed | Hero telemetry, Go measurement daemon (`server/netdetect-node`), Web Worker HTTP throughput, WebRTC DataChannel probes, diagnostic history. |
| **Phase 3.1–3.2: Bufferbloat & Troubleshooting** | Completed | Loaded latency grading, 12 canonical diagnostic profiles, `DeterministicDecisionEngine`, remediation checklists, local feedback. |
| **Phase 3.3–3.4: Equipment Catalog, Parsers & Advisor** | Completed | 30 verified hardware models, Web Worker config parsers (UCI/DHCP/generic), 4-step Smart Equipment Advisor. |
| **Phase 3.5: Inventory & Topology Mapper** | Completed | RFC 4122 v4 UUID devices, SVG topology canvas, cycle detection, staged import, opt-in `localStorage`. |
| **Phase 4.9.7–4.9.12: Urdu & Arabic Runtime Localization** | Completed | Full `ur` and `ar` RTL runtime localization, cross-browser Playwright RTL verification, Preview deployment. |
| **Phase 4.10–4.10.3: Reliability, Security & Gap Closure** | Completed | Go server hardening (`TRUST_PROXY`, bucket cap, `EnsureRegistered`, upload deadlines, `Retry-After` CORS), `ErrorBoundary`, request timeouts, troubleshooting key resolution, `reportedSymptom` integration, Advisor diagnostic wiring, Topology JSON import/export UI. |
| **Phase 4.12: Product, Technical, Security & Legal Docs** | In Progress | Authoring comprehensive 19+ document pack aligned to actual implementation. |

---

## 2. Blocked & Remaining Production-Readiness Tasks

| Task | Status | Owner / Dependency |
| :--- | :--- | :--- |
| **Provision Production Measurement Node VPS** | Blocked | Requires external Linux VPS with public IPv4/IPv6, TCP 443, and UDP ephemeral ports for WebRTC ICE. |
| **Configure TLS Reverse Proxy (HTTPS/WSS)** | Blocked | Terminate TLS (Caddy/Nginx) in front of `netdetect-node:8080`, set `TRUST_PROXY=true` only behind trusted proxy, forward `X-Forwarded-For` and WebSocket `Upgrade`. |
| **Configure Production `VITE_NETDETECT_NODE_URL`** | Blocked | Set `VITE_NETDETECT_NODE_URL` in Vercel Production environment and trigger a fresh build. |
| **Legal Entity, Jurisdiction & Contact Review** | Planned | Owner to fill `[PLACEHOLDER: ...]` fields in `PRIVACY_POLICY.md`, `TERMS_OF_SERVICE.md`, `SECURITY.md`, and `VULNERABILITY_DISCLOSURE.md`, then have qualified counsel review. |
| **Remove Committed Windows Binaries in `server/netdetect-node`** | Planned | Clean up `server.exe`, `bin/server.exe`, `bin/server_rebuilt.exe` or add to `.gitignore` before production release. |
| **Post-Launch Localization Expansion** | Planned | Professional linguistic review of `ar`/`ur`, localization of static `equipment.json` descriptions, 3 image `alt`s, 10 input placeholders, and completion of remaining 7 locales (`es`, `zh-Hans`, `fr`, `hi`, `bn`, `pt-BR`, `id`). |

---

## 3. Production Launch Checklist

- [x] `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`, `npm run build` pass with 0 errors.
- [x] `npm test -- --run` passes (`498 / 498` tests across `124` suites).
- [x] `go vet ./...` and `go test -count=1 ./...` pass.
- [x] Playwright E2E suite passes across Chromium, Firefox, and WebKit (`210 / 210`).
- [x] Phase 3 Donation System (Option A) and Phase 3.1 HomeLab Map Studio implemented locally.
- [x] Phase 3.2 Light, Dark & System Theme System (`docs/THEMING.md`) implemented and verified locally.
- [ ] Remote `netdetect-node` deployed with `>= 32`-char `HMAC_SECRET`, strict `ALLOWED_ORIGINS`, and `GET /health` verified over HTTPS.
- [ ] `VITE_NETDETECT_NODE_URL` configured in Vercel and verified in live browser session.
- [ ] Legal placeholders resolved and reviewed by qualified counsel.
