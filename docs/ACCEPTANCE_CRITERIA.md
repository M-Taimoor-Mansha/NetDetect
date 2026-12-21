# NetDetect — Acceptance Criteria (`ACCEPTANCE_CRITERIA.md`)

All criteria below are measurable and verified by the existing automated test suites unless marked as blocked on external infrastructure.

| Area | Acceptance Criterion | Verification Method |
| :--- | :--- | :--- |
| **Core Functionality** | All 12 canonical diagnostic profiles, 30 equipment models, 4-step Advisor, Config Inspector, Inventory/Topology Mapper, and 10-locale selector operate without runtime errors. | `npm test -- --run` (498 tests), Playwright E2E (210 tests across Chromium/Firefox/WebKit) |
| **Diagnostic Accuracy** | No fabricated speed/latency/packet-loss/LAN-scan data; `getNodeUrl()` returns `null` in production builds when `VITE_NETDETECT_NODE_URL` is unset; `"Measurement Node Required"` shown. | `phase410Reliability.test.ts`, `diagnostics.spec.ts` |
| **Privacy** | Config parser enforces `256 KB` / `5,000` lines / `8,000 ms` timeout client-side; MACs masked to `OUI:XX:XX:XX`; topology persistence disabled (`false`) by default; Go server masks IPs to `/24`/`/64` with ephemeral salt. | `equipment.spec.ts`, `topology.spec.ts`, `ratelimit.go`, `sanitizers.ts` |
| **Security** | Zero `dangerouslySetInnerHTML`/`innerHTML`/`eval`; URL validation rejects non-HTTP(S) `VITE_NETDETECT_NODE_URL`; `TRUST_PROXY=false` default; rate-limit & session maps capped at `10,000`; upload enforces `SetReadDeadline` & `MAX_REQUEST_BODY_BYTES`. | `go test -count=1 ./...`, `phase410Reliability.test.ts`, static scan |
| **Accessibility** | Semantic landmarks, keyboard navigation, `Escape` dismissal, modal focus trapping/restoration (`DiagnosticsDashboardModal` locks close while `testBusy`), ARIA labels on all interactive controls. | `diagnostics.spec.ts`, `equipment.spec.ts`, `topology.spec.ts` |
| **Responsive & RTL** | Zero horizontal overflow (`scrollWidth <= clientWidth`) at `1440×900`, `1280×900`, `768×1024`, and `390×844`; `dir="rtl"` and `<bdi>` technical isolation verified for `ar` and `ur`. | Playwright RTL suite (21 tests across 3 browsers), viewport checks |
| **Import / Export** | Topology JSON export uses `netdetect-topology-YYYY-MM-DD.json`; import validates `.json`, `<= 256 KB`, `schemaVersion === 1`, rejects duplicate IDs, self-loops, unknown endpoints, and duplicate links while preserving cycles; requires explicit confirmation before applying. | `phase4101Gaps.test.ts`, `phase4101.spec.ts` |
| **Backend Integration** | `go vet ./...` and `go test -count=1 ./...` pass; live remote HTTPS/WSS testing against production VPS remains pending external infrastructure provisioning. | `go test -count=1 ./...` (local); live remote **Blocked by Infrastructure** |
| **Build & Quality** | `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`, and `npm run build` exit `0` with zero errors. | CI / local verification commands |
