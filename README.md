# NetDetect — Global Internet Diagnostics & Network Intelligence

NetDetect is a privacy-first, client-side internet diagnostics and network intelligence platform designed to deliver transparent, reproducible performance metrics without advertising bias, third-party tracking, or synthetic inflation.

---

## 1. Architecture Overview

NetDetect consists of two components:

1. **Frontend Static Single-Page Application (SPA):**
   - Built with React 19, TypeScript, and Vite.
   - Hosted on CDN edge static storage (e.g., Vercel, Netlify, Cloudflare Pages).
   - Features dynamic route/feature lazy-loading for minimal initial payload (~144 kB initial JS gzipped transfer).
   - 100% client-side fallback: offline equipment inspection, router configuration analysis, network topology modeling, and technical advice.

2. **Measurement Edge Node (`netdetect-node`):**
   - Built with Go (`server/netdetect-node`).
   - Handles transport-layer throughput measurement (`/api/v1/down`, `/api/v1/up`), WebSocket jitter/latency probes (`/api/v1/ws`), and WebSockets/WebRTC signaling.
   - Requires zero persistent database; uses in-memory token bucket rate limiting and HMAC-SHA256 authenticated sessions.

---

## 2. Environment Variables & Build Configuration

All frontend environment variables evaluated at runtime must be prefixed with `VITE_`.

> [!IMPORTANT]
> **Vite Embeds Environment Variables at Build Time**  
> `import.meta.env.VITE_*` variables are inlined into the client JavaScript bundle during `npm run build`. Changing an environment variable in a hosting dashboard (e.g. Vercel) **will NOT take effect dynamically at runtime**. A new build must be triggered for changes to be reflected.
> 
> **Never store secrets in `VITE_` variables.** Any value assigned to `VITE_*` is directly readable in client-side production bundles.

### Frontend Variables

| Variable | Description | Default (Local Dev) | Production Example |
| :--- | :--- | :--- | :--- |
| `VITE_NETDETECT_NODE_URL` | Base URL of the active Go measurement server | `http://localhost:8080` | `https://node1.netdetect.org` |

*(Note: Earlier draft documentation erroneously cited `VITE_NODE_URL`. The correct canonical variable is `VITE_NETDETECT_NODE_URL` as defined in `src/features/diagnostics/engine/config.ts`.)*

### Setup Local Environment

```bash
# Copy example configuration
cp .env.example .env
```

`.env`:
```ini
# Measurement node API base URL
VITE_NETDETECT_NODE_URL=http://localhost:8080
```

---

## 3. Local Development & Testing

### Install Dependencies
```bash
npm install
```

### Run Frontend Dev Server
```bash
npm run dev
```

### Run Go Measurement Node (Backend)
```bash
cd server/netdetect-node
go run cmd/server/main.go
```

### Run Test Suites
```bash
# Unit & integration tests
npm test -- --run

# Type check
npx tsc -b

# Lint check
npm run lint

# End-to-end tests (Chromium)
npx playwright test --project=chromium

# Production build
npm run build
```

---

## 4. Internationalization & Authoritative URLs

NetDetect supports 10 global locales with bidirectional text layout (LTR & RTL):
- English (`en`) — Default
- Spanish (`es`)
- Simplified Chinese (`zh-Hans`)
- Arabic (`ar`) — RTL
- French (`fr`)
- Hindi (`hi`)
- Bengali (`bn`)
- Portuguese (`pt-BR`)
- Indonesian (`id`)
- Urdu (`ur`) — RTL

Locale selection is authoritative from:
1. URL Path: `https://netdetect.org/es/` or `https://netdetect.org/ar/`
2. URL Query Parameter: `https://netdetect.org/?lang=es`
3. LocalStorage persistence (`netdetect_locale`)
