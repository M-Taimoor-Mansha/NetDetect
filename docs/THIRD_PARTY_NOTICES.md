# NetDetect — Third-Party Notices (`THIRD_PARTY_NOTICES.md`)

All direct dependencies and licenses below are verified against [package.json](file:///d:/Projects/NetDetect/package.json), `package-lock.json`, and [server/netdetect-node/go.mod](file:///d:/Projects/NetDetect/server/netdetect-node/go.mod).

---

## 1. Frontend Runtime Dependencies (`package.json` / `package-lock.json`)

| Package | Version | License | Purpose |
| :--- | :--- | :--- | :--- |
| `react` | `19.3.1` | MIT | UI component runtime |
| `react-dom` | `19.3.1` | MIT | DOM renderer |
| `lucide-react` | `1.70.0` | ISC | Vector icon library |
| `sonner` | `2.0.8` | MIT | Toast notification component |

## 2. Frontend Development & Testing Dependencies

| Package | Version | License | Purpose |
| :--- | :--- | :--- | :--- |
| `@playwright/test` | `1.65.0` | Apache-2.0 | Cross-browser E2E testing |
| `@tailwindcss/vite` / `tailwindcss` | `4.3.5` | MIT | Utility CSS framework |
| `@vitejs/plugin-react` / `vite` | `6.2.1` / `8.3.5` | MIT | Build tool & bundler |
| `typescript` | `6.0.3` | Apache-2.0 | Static type checker |
| `eslint` / `@eslint/js` / `typescript-eslint` | `10.14.0` / `10.0.1` / `8.72.1` | MIT | Linting |
| `globals` / `@types/node` / `@types/react` / `@types/react-dom` | `17.14.0` / `24.19.2` / `19.3.0` | MIT | Type definitions |

## 3. Go Backend Dependencies (`server/netdetect-node/go.mod`)

| Module | Version | License (Standard Upstream) |
| :--- | :--- | :--- |
| `github.com/pion/webrtc/v4` (and `pion/*` submodules) | `v4.2.26` | MIT |
| `github.com/google/uuid` | `v1.6.0` | BSD-3-Clause |
| `github.com/wlynxg/anet` | `v0.0.5` | MIT |
| `golang.org/x/crypto`, `x/net`, `x/sys`, `x/time` | `v0.48.0`, `v0.50.0`, `v0.41.0`, `v0.14.0` | BSD-3-Clause |

## 4. Assets & Fonts

- **Fonts:** System sans/mono fallbacks (`Inter`, `JetBrains Mono` stacks defined in `src/styles/tokens.css`).
- **Static Images:** Local assets under `public/images/` and `public/favicon.svg`.
- **Attribution Note:** Full MIT, ISC, BSD-3-Clause, and Apache-2.0 license texts are retained in `node_modules` and Go module caches as distributed by their respective authors.
