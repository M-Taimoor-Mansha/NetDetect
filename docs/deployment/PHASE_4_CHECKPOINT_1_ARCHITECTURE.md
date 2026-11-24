# NetDetect Phase 4, Checkpoint 1
## Production Deployment Architecture & Hosting Strategy Report

**Project:** `D:\Projects\NetDetect`  
**Milestone:** Phase 4: Production Deployment & Launch  
**Checkpoint:** 1 of 5 (Read-Only Architecture Assessment & Deployment Planning)  
**Date:** November 23, 2026  
**Roles:** Principal Software Architect, Senior DevOps Engineer, Web Performance Engineer, Application Security Engineer  
**Status:** **APPROVED FOR DEPLOYMENT PLANNING (READ-ONLY)**  

---

## 1. Executive Summary & Objective

NetDetect has completed all Phase 3 milestones (Stages 3.1 through 3.5) with verified stability, full localization across 10 languages, WCAG 2.1 AA accessibility, and a 100% client-side privacy model.

The objective of Phase 4, Checkpoint 1 is to establish a rigorous, technically sound, and cost-effective production deployment blueprint for:
1. **Frontend Application:** React 19 + TypeScript 6 + Vite 8 static SPA.
2. **Measurement Server Daemon:** The standalone Go-based backend (`server/netdetect-node`).
3. **Domain & DNS Topology:** Canonical apex domain, redirects, and subdomain API routing.
4. **End-to-End Transport Encryption:** TLS (HTTPS) and Secure WebSockets/WebRTC (WSS/DTLS).
5. **Static Legal Policies:** Pre-launch requirements for `/privacy` and `/terms`.
6. **Operational Security & Monitoring:** Zero-knowledge client protections, systemd service lifecycle, and reverse proxy caching.

> [!IMPORTANT]
> **Strict Read-Only Execution:** In compliance with Checkpoint 1 instructions, no cloud resources have been provisioned, no domain purchased, no source files altered, and no Git operations executed.

---

## 2. Skills Discovery & Application Registry

In accordance with Antigravity instructions, all global and project-local skill directories were inspected and evaluated:

### 2.1 Skills Discovered
- **Global Built-in Skills (`%USERPROFILE%\.gemini\antigravity\builtin\skills`):**
  `agy-customizations`, `antigravity_guide`, `automation`, `conversations`, `generative_ui`, `mcp-app-development`, `migrate-agent-settings`, `migrate-workflows`, `native_swarm`, `permissioned-github`, `plugin`, `run-workflow`, `swarm_monitor`, `swarm_narrator`, `swarm_pane`, `ui-plugin-navigation`.
- **Global User Skills (`%USERPROFILE%\.gemini\skills`):**
  `autofix`, `code-review`.
- **Project-Local Skills (`D:\Projects\NetDetect\.agents\skills`):**
  `ask-sonner`, `banner-design`, `brand`, `design`, `design-system`, `slides`, `stageshow`, `ui-styling`, `ui-ux-pro-max`.

### 2.2 Skills Read & Applied
- **`code-review` (Global):** Applied to audit `server/netdetect-node` handlers, CORS middleware, rate limiting algorithms, and Vite bundler configuration.
- **`brand` (Local):** Applied to establish honest, non-misleading technical framing for diagnostic limitations, legal documentation outlines, and server capacity disclaimers.
- **`ui-styling` & `design-system` (Local):** Applied to verify production CSS token dependencies and ensure static hosting does not break Tailwind 4 font/asset distribution.
- **`ui-ux-pro-max` (Local):** Applied to review mobile responsiveness, touch targets, and accessible error states during measurement node network outages.

### 2.3 Skills Discovered But Not Relevant
- `slides`, `banner-design`, `stageshow`, `conversations`, `native_swarm`, `swarm_monitor`, `mcp-app-development` were not relevant to production infrastructure and deployment planning.

---

## 3. Existing Architecture & Repository Findings

A comprehensive inspection of the repository confirmed the following structural facts:

```mermaid
flowchart TD
    Client["Browser Client (React 19 SPA)"]
    CDN["Global Edge CDN (Vercel / Cloudflare Pages)"]
    DNS["Cloudflare DNS (netdetect.org)"]
    Node["Measurement Node (Go netdetect-node)"]
    ReverseProxy["Reverse Proxy (Caddy / Nginx + TLS)"]

    DNS -->|Apex: netdetect.org| CDN
    DNS -->|Subdomain: node.netdetect.org| ReverseProxy
    CDN -->|Static Assets HTML/JS/CSS/Workers| Client
    Client -->|1. HTTP Health & Session Token| ReverseProxy
    Client -->|2. High-Speed Down/Up Streams| ReverseProxy
    Client -->|3. WebRTC DataChannel (UDP RTT / Jitter)| Node
    ReverseProxy -->|Proxy HTTP/WS to :8080| Node
```

### 3.1 Frontend Artifact Characteristics
- **Bundle Anatomy:** Completely static SPA compiled via `vite build` into `dist/`.
- **Asset Size Profile:**
  - `index.html`: 5.31 kB (includes structured data & meta tags).
  - CSS: 103.27 kB (16.49 kB gzip).
  - Main JS chunk: 437.12 kB (100.85 kB gzip).
  - Locale data: 437.72 kB (141.42 kB gzip).
  - Equipment catalog: 70.80 kB (9.15 kB gzip).
  - Features (Topology & Troubleshooting): 229.47 kB total.
  - Dedicated Web Workers: 3 worker scripts (`download.worker.js`, `upload.worker.js`, `routerConfigParser.worker.js`).
- **Runtime Server Independence:** The frontend requires **no Node.js application server**. It can be served from any static object store or CDN.

### 3.2 Backend Daemon (`netdetect-node`) Characteristics
- **Language & Runtime:** Pure Go (Go 1.22+), zero CGo dependencies (`CGO_ENABLED=0`).
- **Executable Footprint:** Compiles to a single static binary (~12 MB stripped). Memory footprint is under 30 MB idle, scaling to ~250 MB under 100 concurrent streams.
- **Network Interfaces & Protocols:**
  - `GET /health`: Minimal availability check.
  - `POST /api/v1/session`: Issues short-lived HMAC-SHA256 measurement tokens.
  - `GET /api/v1/down`: High-throughput binary PRNG chunk streaming (default cap: 100 MB).
  - `POST /api/v1/up`: High-throughput byte ingestion into a null sink (`io.Discard`, default cap: 50 MB).
  - `GET /api/v1/ws`: RFC 6455 WebSocket control & ping/pong latency channel.
  - `POST /api/v1/webrtc/offer`: Pion WebRTC SDP signaling for unordered, unbuffered DataChannel probing.
- **Privacy Engine:** IP addresses are never saved to disk or database. Rate limiting is enforced in-memory via salted `/24` (IPv4) or `/64` (IPv6) subnet token buckets.

---

## 4. Frontend Hosting Platform Evaluation

Three leading static hosting platforms were evaluated against NetDetect's architectural requirements:

| Feature / Criteria | Vercel | Cloudflare Pages | Netlify |
|---|---|---|---|
| **Vite SPA Compatibility** | Native, zero-config detection | Native build runner | Native build runner |
| **Existing Configuration** | `vercel.json` already fully specified | Requires translation to `_headers` & `_redirects` | Requires `netlify.toml` |
| **Global Edge Network** | AWS/GCP Anycast edge | 330+ Anycast datacenters | Multi-cloud CDN |
| **Bandwidth Limits** | 1 TB/month (Hobby free tier) | **Unlimited bandwidth** (Free) | 100 GB/month (Free) |
| **Custom Headers & CSP** | Direct support via `vercel.json` | Supported via `_headers` | Supported via `netlify.toml` |
| **SPA Fallback Routing** | `rewrites` rule in `vercel.json` | `/* /index.html 200` | `/* /index.html 200` |
| **Automatic TLS / SSL** | Automatic Let's Encrypt / DigiCert | Automatic Cloudflare Universal SSL | Automatic Let's Encrypt |
| **Preview Deployments** | Instant PR preview URLs | Instant PR preview URLs | Instant PR preview URLs |
| **Rollback Capability** | Instant 1-click atomic rollback | Instant 1-click atomic rollback | Instant 1-click atomic rollback |

### 4.1 Primary Recommendation: Vercel
- **Rationale:** The repository already features a validated `vercel.json` incorporating SPA fallback rewrites, strict Content Security Policy, immutable asset caching (`public, max-age=31536000, immutable`), and security headers. Vercel provides zero-friction deployment with Git integration and instant atomic rollbacks.
- **Required Config:** None beyond the existing `vercel.json`.

### 4.2 Alternative Recommendation: Cloudflare Pages
- **Rationale:** If monthly frontend traffic exceeds 1 TB, Cloudflare Pages provides unlimited free static bandwidth. Transitioning requires creating a `public/_redirects` file (`/* /index.html 200`) and a `public/_headers` file mirroring the security headers.

---

## 5. Measurement Node Hosting Architecture

A diagnostic measurement server has unique infrastructure requirements distinct from standard web APIs:
1. **Bandwidth Saturation Risk:** When a user with a 1 Gbps fiber connection runs a test, the server's NIC must handle full line rate without artificial choking.
2. **Geographical Latency Physics:** A measurement server located in Frankfurt will report a minimum base RTT of 80–100 ms to a user in New York due to transatlantic fiber propagation delay.
3. **Server Congestion Impact:** If the measurement server CPU is saturated by concurrent sessions, server-side turnaround times will spike, corrupting bufferbloat delta calculations.

### 5.1 Provider Comparison

| Provider & Tier | Network Bandwidth | Included Monthly Egress | Public IPv4/IPv6 | Typical Pricing | Verdict |
|---|---|---|---|---|---|
| **Hetzner Cloud** (CCX13 / CX32) | 1 Gbps - 10 Gbps unthrottled | **20 TB / month** included | Yes (/64 IPv6 + Dedicated IPv4) | €5 – €15 / mo | **Strongly Recommended** |
| **DigitalOcean** (Basic Droplet) | 1 Gbps shared | 1 TB – 3 TB / month | Yes (IPv4 + IPv6) | $12 – $24 / mo | Viable Alternative |
| **AWS EC2** (t4g.medium) | Burstable up to 5 Gbps | Only 100 GB free, then **$0.09/GB** | Elastic IP ($3.65/mo) | High variable cost | Not Recommended for Bootstrapping |

### 5.2 Recommended Initial Production Setup: Hetzner Cloud
- **Location:** Ashburn, Virginia (US-East) or Falkenstein (EU-Central) based on target user concentration.
- **Instance Size:** CX32 (4 vCPU, 8 GB RAM, 80 GB NVMe, 20 TB traffic) at approximately €8/month.
- **OS:** Ubuntu 24.04 LTS (x86_64) or Debian 12.
- **Reverse Proxy:** **Caddy 2** (preferred for automatic ACME TLS issuance) or **Nginx** with Let's Encrypt `certbot`.
- **Process Supervisor:** `systemd` service managing the `netdetect-node` binary.

---

## 6. Domain, DNS & TLS Architecture

```mermaid
flowchart LR
    subgraph Public DNS Zones
        Apex["netdetect.org (Apex)"]
        WWW["www.netdetect.org"]
        NodeSub["node.netdetect.org"]
    end

    subgraph Infrastructure Targets
        VercelCDN["Vercel Edge Network (76.76.21.21)"]
        VercelRedirect["301 Redirect to Apex"]
        HetznerVPS["Measurement Server (IPv4 / IPv6)"]
    end

    Apex -->|A / ALIAS Record| VercelCDN
    WWW -->|CNAME Record| VercelRedirect
    NodeSub -->|A & AAAA Records| HetznerVPS
```

### 6.1 DNS Record Specifications
Assuming the proposed domain `netdetect.org`:

| Host / Subdomain | Record Type | Target Value | Purpose |
|---|:---:|---|---|
| `@` (Apex) | `A` / `ALIAS` | `76.76.21.21` (or provider CNAME) | Points canonical domain to Frontend CDN |
| `www` | `CNAME` | `cname.vercel-dns.com` | Permanent 301 redirect to canonical apex |
| `node` | `A` | `<Measurement_VPS_IPv4>` | Measurement REST, WebSocket, and Signaling |
| `node` | `AAAA` | `<Measurement_VPS_IPv6>` | Dual-stack IPv6 measurement path |

### 6.2 Reverse Proxy Configuration (Caddyfile Example)
```caddy
node.netdetect.org {
    # Automatic Let's Encrypt TLS termination
    encode gzip zstd

    # Security & CORS Headers
    header {
        Strict-Transport-Security "max-age=63072000; includeSubDomains; preload"
        X-Content-Type-Options "nosniff"
        Access-Control-Allow-Origin "https://netdetect.org"
        Access-Control-Allow-Methods "GET, POST, OPTIONS"
        Access-Control-Allow-Headers "Content-Type, X-NetDetect-Token"
    }

    # Proxy all traffic to the local Go daemon
    reverse_proxy localhost:8080 {
        # Preserve client real IP for subnet rate limiting
        header_up X-Real-IP {remote_host}
        header_up X-Forwarded-For {remote_host}
        header_up X-Forwarded-Proto {scheme}

        # WebSocket support
        transport http {
            keepalive 60s
        }
    }
}
```

---

## 7. Security & Privacy Architecture Review

### 7.1 Content Security Policy (CSP) Audit
The CSP defined in `vercel.json` was audited against diagnostic requirements:
- **Directives:**
  ```http
  Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: svg: https:; connect-src 'self' ws: wss: http: https:; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; form-action 'self';
  ```
- **Analysis:**
  - `connect-src 'self' ws: wss: http: https:;`: Permissive enough to allow REST signaling to `https://node.netdetect.org` and WebSockets to `wss://node.netdetect.org`.
  - `worker-src 'self' blob:;`: Mandatory for Vite's inline worker module instantiation.
  - `style-src 'unsafe-inline'`: Required for dynamically computed progress bars and SVG topology layouts.
  - **Hardening Recommendation for Phase 4:** Before production traffic, replace `http:` and `ws:` in `connect-src` with the explicit production endpoint (`https://node.netdetect.org wss://node.netdetect.org`) to block any rogue mixed-content connections.

### 7.2 Zero-Knowledge Privacy Invariants
The production deployment preserves all architectural privacy guarantees:
1. **No External Router Config Transmission:** OpenWrt, DD-WRT, and AsusWRT parsing occurs strictly inside `routerConfigParser.worker.js`.
2. **MAC Address Masking:** Lower 3 octets are masked (`XX:XX:XX`) before UI display.
3. **No Database on Measurement Node:** The Go node maintains only an in-memory token-bucket tracker; no access logs with full IP addresses are written to persistent storage.
4. **RFC 8828 mDNS Privacy:** Host candidates are masked by browser-enforced `.local` UUIDs.

---

## 8. Legal Documents Preparation Plan

NetDetect requires two public-facing legal documents accessible in the application footer:

### 8.1 Standalone Privacy Policy (`/privacy`) Outline
1. **Core Philosophy:** Clear explanation of client-side execution and zero-knowledge telemetry.
2. **Data Processed Locally in Browser:**
   - Router configuration text files.
   - Network equipment inventory and physical/logical topology graphs.
   - Troubleshooting remediation checklist states.
3. **Data Transmitted During Diagnostics:**
   - Ephemeral socket connection to `node.netdetect.org`.
   - Temporary cryptographic measurement token.
   - Generated binary payload bytes (discarded on the fly).
4. **Server Logging & Retention Policy:**
   - Zero storage of client IP addresses.
   - Salted `/24` or `/64` subnet hashing for DDoS mitigation, purged on process restart.
5. **Browser Storage Disclosure:**
   - Explanation of `localStorage` usage (`netdetect_locale`, `netdetect_inventory_v1`).
   - Instructions on using the "Purge All Data" button.
6. **Third-Party Disclosures:**
   - Google Public STUN servers (`stun.l.google.com:19302`) used exclusively for NAT discovery.
   - Google Fonts CDN for typography.
7. **Contact Information:** Explicit placeholder for project owner's privacy contact email.

### 8.2 Standalone Terms of Use (`/terms`) Outline
1. **Purpose:** Educational, diagnostic, and network monitoring utility provided free of charge.
2. **Accuracy & Measurement Disclaimer:** Diagnostic estimates depend on local Wi-Fi conditions, browser API precision, and internet routing; no warranty of ISP fault proof.
3. **Acceptable Use Policy:** Strict prohibition of automated script flooding, denial-of-service attempts, or bypassing session token quotas on `node.netdetect.org`.
4. **Hardware Recommendations:** Equipment advisor scores are unbiased algorithmic matches; NetDetect does not endorse specific manufacturers or guarantee retail availability.
5. **Limitation of Liability:** Standard disclaimer for network configuration changes performed by users.

---

## 9. Production Environment Variable Requirements

### 9.1 Frontend Environment Variables (`.env.production`)
- **Variable:** `VITE_NETDETECT_NODE_URL`
- **Required Production Value:** `https://node.netdetect.org`
- **Evaluation Timing:** Injected at **build time** by Vite.
- **Rebuild Requirement:** **YES.** Changing this variable requires triggering a new build/deployment on Vercel.
- **Security Scope:** **PUBLIC.** Inlined into client JavaScript; never place secrets in `VITE_` variables.

### 9.2 Backend Daemon Environment Variables (`server/netdetect-node/.env`)
- **`PORT`:** `8080` (Internal port bound to `127.0.0.1`).
- **`ALLOWED_ORIGINS`:** `https://netdetect.org` (Restricts CORS to production domain).
- **`HMAC_SECRET`:** 64-character random hex string (`openssl rand -hex 32`). **CRITICAL PRIVATE SECRET.** Never exposed to git or client.
- **`MAX_DOWNLOAD_BYTES`:** `104857600` (100 MB).
- **`MAX_UPLOAD_BYTES`:** `52428800` (50 MB).
- **`MAX_DURATION_MS`:** `10000` (10 seconds).
- **`RATE_LIMIT_PER_HOUR`:** `60`.
- **`RATE_LIMIT_BURST`:** `10`.
- **`MAX_CONCURRENT_SESSIONS`:** `100`.

---

## 10. Step-by-Step Deployment Roadmap (Checkpoints 1 through 5)

```mermaid
sequenceDiagram
    participant Architect as Phase 4 Planning
    participant CP2 as Checkpoint 2 (Frontend)
    participant CP3 as Checkpoint 3 (Backend)
    participant CP4 as Checkpoint 4 (DNS & TLS)
    participant CP5 as Checkpoint 5 (Launch)

    Architect->>CP2: Blueprint approved
    Note over CP2: Configure Vercel Project<br/>Inject VITE_NETDETECT_NODE_URL<br/>Deploy static build & verify SPA
    CP2->>CP3: Frontend live on preview URL
    Note over CP3: Provision Hetzner VPS<br/>Compile static Go binary<br/>Configure systemd & Caddy proxy
    CP3->>CP4: Backend live on node IP
    Note over CP4: Configure Cloudflare DNS<br/>Point apex, www, and node subdomains<br/>Validate SSL/TLS certificates
    CP4->>CP5: DNS propagated
    Note over CP5: End-to-end integration test<br/>Execute Playwright against production<br/>Sign-off & public launch
```

1. **Checkpoint 1 (Current):** Deployment Architecture & Hosting Strategy Blueprint (**Read-Only**).
2. **Checkpoint 2:** Static Frontend Hosting Provisioning, Build Automation & Verification.
3. **Checkpoint 3:** Measurement Node Linux Server Setup, Systemd Daemon & TLS Reverse Proxy.
4. **Checkpoint 4:** Domain Configuration, DNS Propagation, SSL/TLS & End-to-End Connectivity Audit.
5. **Checkpoint 5:** Production Verification, Security Health Check & Final Launch Sign-off.

---

## 11. External Accounts & Owner Decisions Required

Before proceeding to Checkpoints 2 and 3, the project owner must provide or authorize:
1. **Domain Name Registration:** Register `netdetect.org` (or chosen domain) on Namecheap, Cloudflare Registrar, or Porkbun.
2. **DNS Hosting Account:** Cloudflare DNS account (Free tier) to manage DNS records.
3. **Frontend Hosting Account:** Vercel account linked to repository.
4. **VPS Cloud Account:** Hetzner Cloud (or DigitalOcean) account with billing active.
5. **Legal Contact Information:** Legal entity name, jurisdiction, and privacy contact email for `/privacy` and `/terms`.

---

## 12. Risks, Limitations & Known Questions

| Risk / Question | Impact | Mitigation Strategy |
|---|---|---|
| **Measurement Server Egress Costs** | High user volume could exceed bandwidth caps. | Hetzner includes 20 TB/mo; rate limiter caps single subnet tests at 60/hr. |
| **Geographic Latency Discrepancy** | Single US server reports higher base RTT to European/Asian users. | UI explicitly identifies server location; multi-region node expansion planned for Phase 5. |
| **STUN Candidate Gathering in Strict Firewalls** | Corporate UDP blocks cause WebRTC fallback. | NetDetect automatically detects blocked UDP and completes diagnostics via HTTP fallback. |
| **Mixed Content Blocking** | Frontend on HTTPS calling backend on HTTP is blocked by browsers. | Strict requirement that `node.netdetect.org` has valid TLS before frontend connects. |

---

## 13. Required Final Recommendation & Action Plan

```
================================================================================
PHASE 4 ARCHITECTURE DECISION SUMMARY
================================================================================
1. Frontend Platform:     Vercel (Primary, utilizing existing vercel.json)
2. Backend Platform:      Hetzner Cloud VPS (CX32, Ubuntu 24.04 LTS)
3. Reverse Proxy:         Caddy 2 (Automatic Let's Encrypt TLS + WebSocket proxy)
4. Domain Architecture:   https://netdetect.org (Canonical Apex)
                          https://www.netdetect.org (301 Redirect to Apex)
                          https://node.netdetect.org (Backend Node Endpoint)
5. Security Strategy:     Strict CSP, HSTS, zero IP disk logging, salted rate limiting
6. Status:                READY FOR OWNER APPROVAL
================================================================================
```

### Next Steps for Checkpoint 2:
Upon receiving explicit owner approval:
1. Prepare production build pipeline and environment configurations for Vercel.
2. Draft the standalone static `/privacy` and `/terms` view components.
3. Verify production bundle artifacts ready for static edge distribution.
