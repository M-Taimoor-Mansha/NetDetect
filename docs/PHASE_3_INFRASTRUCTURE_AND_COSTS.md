# NetDetect Phase 3: Infrastructure, Scaling & Cost Analysis
## Solo-Developer Economic Sustainability, Egress Modeling & Deployment Architecture

---

## 1. Executive Summary & Infrastructure Philosophy

NetDetect is engineered for **Solo-Developer Sustainability & Zero Egress Risk**:
1. **Zero Recurring Database Costs:** The web application, equipment catalog, diagnostic inference engine, and recommendation wizard run client-side. Zero managed database or serverless backend subscription fees are required.
2. **Decoupled Architecture:** Static web assets are distributed globally via free-tier edge CDNs (Cloudflare Pages). High-bandwidth measurement sockets run on unmetered or high-included-bandwidth VPS instances (Hetzner, OVHcloud).
3. **Strict In-Memory Quota Enforcement:** Server-side sessions strictly enforce default ceilings of 100 MiB download and 50 MiB upload within a 60-second token lifespan, preventing bandwidth abuse.

---

## 2. Bandwidth Consumption & User Modeling Assumptions

All traffic and cost projections are governed by the following verified parameters:
- **Default Server Quota:** 100 MiB download cap, 50 MiB upload cap ([`config.go#L60-L61`](file:///D:/Projects/NetDetect/NetDetect/server/netdetect-node/internal/config/config.go#L60-L61)).
- **Transfer Volume per Full Run:**
  - Fast connection (saturated): 100 MiB down + 50 MiB up = **150 MiB max**.
  - Typical consumer connection (moderate throughput): $\approx 75\text{ MiB}$ down + $30\text{ MiB}$ up = **$\approx 105\text{ MiB}$ median**.
  - WebRTC DataChannel probes: 15 baseline + 70 download-loaded + 70 upload-loaded = 155 probe packets $\times 64$ bytes = **$< 10\text{ KB}$**.
- **Sessions per User:** Average of 1.4 diagnostic runs per active user session.
- **Concurrent User Concurrency:** Sized for 10 to 40 simultaneous saturation tests per node.

### Monthly Bandwidth & Traffic Projections
| Monthly Active Users | Completed Diagnostic Runs | Total Monthly Egress (Median 105 MiB) | AWS / GCP Egress Cost ($\$0.09/\text{GB}$) | NetDetect Architecture Cost (Hetzner / OVH) |
|---|---|---|---|---|
| **1,000 MAU** | 1,400 runs | $147\text{ GB}$ | $\$13.23$ | **$\$0.00$ (Free Tier / Dev credit)** |
| **5,000 MAU** | 7,000 runs | $735\text{ GB}$ | $\$66.15$ | **$\approx \$5.50$ (1 Hetzner VPS, 20 TB included)** |
| **20,000 MAU** | 28,000 runs | $2.94\text{ TB}$ | $\$264.60$ | **$\approx \$11.00$ (2 Regional Hetzner nodes)** |
| **100,000 MAU** | 140,000 runs | $14.7\text{ TB}$ | $\$1,323.00$ | **$\approx \$22.00$ (4 Regional Hetzner nodes)** |

> [!CAUTION]
> **Egress Risk on Metered Cloud:** Running high-throughput network diagnostics on AWS EC2 or Google Cloud without unmetered bandwidth caps creates severe financial liability. At 100k users, AWS egress fees alone exceed \$1,300/month. NetDetect must strictly utilize providers with unmetered or high included bandwidth (such as Hetzner's 20 TB/month per node at €1.00/TB overage).

---

## 3. Deployment Architecture & Node Configuration

```mermaid
flowchart TD
    subgraph Users ["Global Users (Web Browsers)"]
        BrowserClient["React 19 Web App"]
    end

    subgraph StaticEdge ["Edge Tier (Zero Recurring Cost)"]
        CFPages["Cloudflare Pages (Global CDN)"]
        CacheStorage["Service Worker Cache (equipment.json)"]
    end

    subgraph RegionalFleet ["Regional Measurement Tier (Fixed Low Cost)"]
        USEast["US East Node (Hetzner Ashburn: 1 Gbps, 20 TB)"]
        EUCentral["EU Central Node (Hetzner Falkenstein: 1 Gbps, 20 TB)"]
    end

    BrowserClient -->|1. Fetch Static Assets (Cached)| CFPages
    BrowserClient <-->|2. Diagnostic Sockets (:443, :3478)| USEast
    BrowserClient <-->|2. Diagnostic Sockets (:443, :3478)| EUCentral
```

### Preliminary Infrastructure Pricing & Sizing
*Prices are preliminary estimates based on current standard rates and subject to provider changes:*

1. **Static Frontend CDN (Cloudflare Pages):**
   - Unlimited bandwidth, global edge distribution, automated SSL/TLS $\rightarrow$ **$0.00 / month**.
2. **Node 1: US East (Hetzner Cloud CX22 - Ashburn, VA):**
   - 2 vCPU, 4 GB RAM, 20 TB traffic, 1 Gbps port $\rightarrow$ **$\approx \$5.50 / month$ (€4.90)**.
3. **Node 2: EU Central (Hetzner Cloud CX22 - Falkenstein, Germany):**
   - 2 vCPU, 4 GB RAM, 20 TB traffic, 1 Gbps port $\rightarrow$ **$\approx \$5.50 / month$ (€4.90)**.
4. **Monitoring & Health Checks:**
   - Grafana Cloud Free Tier (10k metrics, 50 GB logs) + Uptime Kuma $\rightarrow$ **$0.00 / month**.
5. **Total Monthly Operating Cost (Early Production):** **$\approx \$11.00 / month$**.

---

## 4. Limitations of Low-Cost and Free-Tier Hosting

While low-cost VPS hosting ensures economic survival for a solo developer, the architecture must account for known hosting limitations:
1. **Shared CPU Contention ("Noisy Neighbors"):** On low-cost shared vCPU instances, adjacent tenants may cause temporary CPU scheduling spikes.  
   *Mitigation:* NetDetect inspects server turnaround latency ($\Delta T_{\text{server}}$) on every WebRTC probe. If the server turnaround exceeds $2\text{ ms}$, the test is flagged as `server-congested` rather than penalizing the user's connection grade.
2. **BGP Route Peering Quality:** Budget providers may have less direct peering with certain tier-3 residential ISPs compared to premium hyperscalers.  
   *Mitigation:* Baseline unloaded RTT is explicitly recorded before bufferbloat measurement so delta calculations ($\Delta\text{RTT} = R_{\text{loaded}} - R_{\text{baseline}}$) isolate bufferbloat independently of line distance.
3. **Free Tier Fragility:** Free-tier offerings (such as Oracle Cloud Free Tier) are subject to sudden capacity reclamation or unpredictable account terminations. Production infrastructure should rely on low-cost paid VPS with guaranteed availability.

---

## 5. Reassessed Engineering Timeline & Effort Breakdown

The initial estimate of 18–22 days was overly optimistic for solo execution. A realistic engineering plan requires **26 to 34 engineering days (5 to 7 calendar weeks)**:

| Workstream | Scope & Activity | Estimated Effort |
|---|---|---|
| **1. Bufferbloat & Loaded Latency** | WebRTC concurrent probing refactoring, percentile math, controlled `tc netem` validation experiments. | **5 – 6 days** |
| **2. Troubleshooting Inference Engine** | Codifying 12 problem profiles, evidence validation, unit tests, and interactive remediation UI. | **5 – 6 days** |
| **3. Equipment Research & Data Quality** | Curating, verifying, and documenting 25–40 router records with datasheet citations and CVE audits. | **4 – 5 days** |
| **4. Equipment Inspector & Safe Parsers** | Searchable catalog UI, spec drawer, 256 KB parser, malicious file security test suite. | **4 – 5 days** |
| **5. Smart Equipment Finder & Inventory** | Recommender engine, "No Upgrade Needed" rule, user-assisted topology mapper. | **4 – 5 days** |
| **6. Service Worker & Offline Caching** | Implementing `sw.js`, cache strategies, versioning, and offline fallback behavior. | **2 – 3 days** |
| **7. Localization & E2E Verification** | 10-locale string completeness, RTL layout audits, cross-browser Playwright tests (Firefox/WebKit). | **3 – 4 days** |
| **Total** | **Comprehensive Phase 3 Delivery** | **26 – 34 Engineering Days** |
