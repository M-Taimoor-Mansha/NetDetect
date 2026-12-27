# NetDetect — Global Privacy-First Internet Diagnostics & Network Intelligence

NetDetect is a privacy-first, client-side internet diagnostics and network intelligence platform. It helps users measure connection quality (when paired with a measurement node), diagnose network bottlenecks across 12 canonical profiles, privately inspect router configurations, model local network topologies, and evaluate hardware upgrades—without user accounts, tracking cookies, or affiliate bias.

---

## Key Features

- **Browser Telemetry & Live Diagnostics (`HeroSection`, `DiagnosticsDashboard`):** Passive `navigator.connection` and `PerformanceNavigationTiming` inspection; multi-phase HTTP RTT, Web Worker HTTP download/upload, WebRTC DataChannel RTT/jitter/message-loss, and Bufferbloat grading when `VITE_NETDETECT_NODE_URL` is configured.
- **Evidence-Based Troubleshooting (`TroubleshootingView`):** Deterministic evaluation across 12 canonical profiles (`DeterministicDecisionEngine`), human-readable evidence breakdowns, reversible remediation checklists, and local-only feedback.
- **Smart Equipment Advisor & Catalog (`EquipmentSection`):** 30 verified router/mesh/AP models (`equipment.json`), search/filter/sort/comparison, and a 4-step Advisor that integrates verified diagnostic findings.
- **Private Router Config Inspector (`ConfigInspectionView`):** Sandboxed Web Worker parser (`256 KB`, `5,000` lines, `8,000 ms` timeout) for OpenWrt UCI, DHCP leases, and generic configs with MAC masking and credential scrubbing.
- **Network Inventory & Topology Mapper (`TopologySection`):** RFC 4122 v4 UUID devices, SVG graph canvas (drag, pan/zoom, cycle detection, explicit link confirmation), opt-in `localStorage` persistence (disabled by default), and validated JSON export/import.
- **Network Monitor Preview (`NetworkMonitorPreview`):** Explicitly labeled simulated UI prototype demonstrating device inspection without unauthorized LAN scanning.
- **Global Localization:** 10-locale selector (`en`, `es`, `zh-Hans`, `ar`, `fr`, `hi`, `bn`, `pt-BR`, `id`, `ur`), with full runtime RTL support for Arabic (`ar`) and Urdu (`ur`).

---

## Technology Stack

- **Frontend:** React `19.3.1`, TypeScript `~6.0.3`, Vite `8.3.5`, Tailwind CSS `4.3.5`, `lucide-react` `1.70.0`, `sonner` `2.0.8`
- **Backend (`server/netdetect-node`):** Go (`go 1.24.0` in `go.mod`), `github.com/pion/webrtc/v4` `v4.2.26`, HMAC-SHA256 stateless auth
- **Testing:** Node.js built-in test runner (`node --test`), Playwright `1.65.0` (Chromium, Firefox, WebKit), ESLint `10.14.0`, `go vet` / `go test`

---

## Local Development

### Prerequisites
- Node.js (v20+ / v24+ recommended) and `npm`
- Go `1.24+` (only required to run or test `server/netdetect-node`)

### 1. Frontend Setup
```bash
npm install
cp .env.example .env.local
npm run dev
```

### 2. Go Measurement Node Setup (Optional — Required for Live Speed/WebRTC Tests)
```bash
cd server/netdetect-node
cp .env.example .env
go run ./cmd/server
```
> **Note:** When `VITE_NETDETECT_NODE_URL` is unset in production/preview builds, NetDetect intentionally disables live diagnostic runs and displays `"Measurement Node Required"` instead of falling back to `localhost:8080` or fabricating results.

### 3. Validation Commands
```bash
npm run lint
npx tsc -p tsconfig.app.json --noEmit
npm test -- --run
npm run build
npx playwright test --project=chromium --project=firefox --project=webkit

# Go backend
cd server/netdetect-node
go vet ./...
go test -count=1 ./...
```

---

## Documentation Pack

| Category | Document |
| :--- | :--- |
| **Product & Design** | [PRD](docs/PRD.md) · [Design System](docs/DESIGN.md) · [Theming](docs/THEMING.md) · [User Flows](docs/USER_FLOWS.md) · [Acceptance Criteria](docs/ACCEPTANCE_CRITERIA.md) · [Donations](docs/DONATIONS.md) · [HomeLab Map Studio](docs/HOMELAB_MAP.md) |
| **Engineering & Ops** | [Architecture](docs/ARCHITECTURE.md) · [Tech Stack](docs/TECH_STACK.md) · [Data & Storage Schema](docs/DATABASE_SCHEMA.md) · [API Documentation](docs/API_DOCUMENTATION.md) · [Tasks & Launch Checklist](docs/TASKS.md) |
| **Security** | [Security Policy](SECURITY.md) · [Threat Model](docs/THREAT_MODEL.md) · [Vulnerability Disclosure](docs/VULNERABILITY_DISCLOSURE.md) |
| **Legal & Compliance** | [Privacy Policy (Draft)](docs/PRIVACY_POLICY.md) · [Terms of Service (Draft)](docs/TERMS_OF_SERVICE.md) · [Risk Disclosure](docs/RISK_DISCLOSURE.md) · [Compliance Register](docs/LEGAL_COMPLIANCE_REGISTER.md) · [Third-Party Notices](docs/THIRD_PARTY_NOTICES.md) |

---

## Current Limitations & License

- **Live Measurement Infrastructure:** No production VPS/TLS measurement node is provisioned yet; live remote diagnostics remain blocked until `server/netdetect-node` is deployed over HTTPS/WSS and `VITE_NETDETECT_NODE_URL` is configured.
- **Localization:** `en`, `ar`, and `ur` have full runtime localization (with static `equipment.json` descriptions still in English); the other 7 locales retain English fallbacks for newer namespaces until post-launch translation.
- **License:** `[PLACEHOLDER: No root LICENSE file has been selected or committed by the repository owner yet.]`
