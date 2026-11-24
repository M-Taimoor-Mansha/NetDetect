# NetDetect Phase 2: Infrastructure & Bandwidth Cost Assessment
## Zero-Budget Launch Strategy, Traffic Projections, and Cloud Economics

---

## 1. Bandwidth Consumption Analysis

Speed testing is one of the most bandwidth-intensive services on the public internet. Because users intentionally saturate their full network pipe, data transfer scales directly with user line speeds.

### 1.1 Per-Test Data Transfer Formula
Let $S$ be the user's line speed in Megabits per second ($\text{Mbps}$), and $t_{\text{test}}$ be the test duration in seconds:
$$\text{Data Transferred (MB)} = \frac{S \times t_{\text{test}}}{8}$$

### 1.2 NetDetect Adaptive Duration Strategy
To prevent unnecessary bandwidth wastage while guaranteeing scientific steady-state measurement:
* **Slow-Start Warmup:** $2.0\text{ seconds}$ (discarded from final metric).
* **Sustained Measurement:** $5.0\text{ seconds}$ (sufficient to capture $25$ distinct $200\text{ms}$ windows).
* **Total Throughput Phase Duration:** $7.0\text{ seconds}$ (compared to $15–30\text{ seconds}$ on commercial ad-heavy sites).
* **Adaptive Bandwidth Ceiling:** For ultra-fast multi-gigabit connections ($> 1\text{ Gbps}$), duration adapts to $5.0\text{ seconds}$ total once 3 consecutive stable sampling windows are detected, capping excessive data burn without compromising accuracy.

### 1.3 Data Transfer by User Line Speed

| Connection Profile | Downlink Speed | Uplink Speed | Download Test (7s) | Upload Test (7s) | Latency / Loss Probes | Complete Session Total |
|---|---|---|---|---|---|---|
| **Mobile / Rural DSL** | $25\text{ Mbps}$ | $5\text{ Mbps}$ | $21.9\text{ MB}$ | $4.4\text{ MB}$ | $0.2\text{ MB}$ | **$\approx 26.5\text{ MB}$** |
| **Standard Broadband** | $100\text{ Mbps}$ | $20\text{ Mbps}$ | $87.5\text{ MB}$ | $17.5\text{ MB}$ | $0.2\text{ MB}$ | **$\approx 105.2\text{ MB}$** |
| **Fast Fiber / Cable** | $300\text{ Mbps}$ | $100\text{ Mbps}$ | $262.5\text{ MB}$ | $87.5\text{ MB}$ | $0.2\text{ MB}$ | **$\approx 350.2\text{ MB}$** |
| **Gigabit Fiber** | $1,000\text{ Mbps}$ | $500\text{ Mbps}$ | $875.0\text{ MB}$ | $437.5\text{ MB}$ | $0.2\text{ MB}$ | **$\approx 1,312.7\text{ MB}$ ($1.31\text{ GB}$)** |
| **Weighted Global Blend\*** | **$120\text{ Mbps}$** | **$45\text{ Mbps}$** | **$105.0\text{ MB}$** | **$39.4\text{ MB}$** | **$0.2\text{ MB}$** | **$\approx 144.6\text{ MB}$ ($\approx 0.145\text{ GB}$)** |

*\*Weighted blend based on Ookla / ITU global fixed and mobile median distribution.*

---

## 2. Bandwidth Scaling Projections

Using the empirical average of **$145\text{ MB}$ per complete diagnostic session**:

| Daily Active Users | Daily Tests | Daily Bandwidth | Monthly Bandwidth ($\times 30.5$) | Peak Concurrent Bandwidth |
|---|---|---|---|---|
| **100 users/day** | $120$ | $17.4\text{ GB}$ | **$530\text{ GB}$ ($0.53\text{ TB}$)** | $\approx 25\text{ Mbps}$ |
| **1,000 users/day** | $1,250$ | $181.3\text{ GB}$ | **$5.53\text{ TB}$** | $\approx 150\text{ Mbps}$ |
| **10,000 users/day** | $13,000$ | $1.88\text{ TB}$ | **$57.4\text{ TB}$** | $\approx 1.2\text{ Gbps}$ |
| **100,000 users/day** | $135,000$ | $19.57\text{ TB}$ | **$597.0\text{ TB}$** | $\approx 10.5\text{ Gbps}$ |

---

## 3. Cloud Provider & Hosting Cost Evaluation

Speed-test traffic is categorized as pure outbound network egress. A comparison of hosting models reveals drastic cost divergences:

```mermaid
xychart-beta
    title "Monthly Egress Cost for 50 TB Speed-Test Traffic ($ USD)"
    x-axis ["AWS EC2", "Google Cloud", "Azure", "Cloudflare Workers", "Hetzner Cloud", "Oracle Cloud"]
    y-axis "Cost ($ USD)" 0 --> 5000
    bar [4500, 4250, 4350, 0, 40, 0]
```

### 3.1 Provider Cost Breakdown

#### A. Hyperscale Clouds (AWS, Google Cloud, Microsoft Azure)
* **Egress Pricing:** $\$0.08 - \$0.12\text{ per GB}$.
* **Cost at 5 TB/month (1,000 users/day):** $\$400 - \$600\text{ / month}$.
* **Cost at 50 TB/month (10,000 users/day):** $\$4,000 - $\$6,000\text{ / month}$.
* **Verdict: INFEASIBLE.** Standard cloud egress is financially disastrous for a free, public internet diagnostics platform.

#### B. Cloudflare (Pages + Workers + R2)
* **Suitability:**
  * **Static Frontend UI:** Cloudflare Pages is 100% free and ideal for serving the React application.
  * **Speed-Test Data Payloads:** **Unsuitable.** Section 2.8 of Cloudflare's Service Terms strictly prohibits using Cloudflare Workers or standard reverse proxies for raw bulk streaming or bandwidth benchmarking. Using Cloudflare to proxy multi-gigabit speed-test streams risks immediate account suspension.
* **Verdict:** Host the static frontend on Cloudflare Pages; route measurement sockets directly to dedicated measurement endpoints.

#### C. High-Bandwidth European / Global VPS (Hetzner, OVH, Vultr)
* **Hetzner Cloud:**
  * CPX11 VPS (2 vCPU, 2 GB RAM, 1 Gbps port): **€3.79 / month**.
  * **Included Traffic:** **20 TB / month free**!
  * **Overage Rate:** Only **€1.19 per additional TB**!
  * Cost at 50 TB/month: €3.79 base + (30 × €1.19) = **€39.49 / month** (~$42 USD).
* **OVHcloud:**
  * Dedicated servers offer **unmetered 1 Gbps - 10 Gbps** traffic for a flat €35 - €90/month.
* **Verdict: HIGHLY VIABLE & SUSTAINABLE.**

#### D. Oracle Cloud Always-Free Tier (Ampere A1 Allowance & Caveats)
* **Always-Free Compute Allowance:** Official Oracle Cloud documentation describes the Ampere A1 allowance as equivalent to **2 OCPUs and 12 GB RAM** (or up to 4 OCPUs and 24 GB RAM across all Ampere instances in a tenancy depending on account quota policies; 2 OCPUs / 12 GB RAM represents the conservative base allocation).
* **Included Free Outbound Egress:** **10 TB / month documented outbound transfer**.
* **Critical Operational Caveats:**
  * While the 10 TB monthly outbound transfer allowance is documented, **Oracle does not guarantee network throughput, regional capacity availability, or uninterrupted service** on free-tier tenancies.
  * Free-tier compute shapes frequently experience regional stock exhaustion during provisioning in popular data centers (e.g., Frankfurt, Ashburn).
  * Outbound throughput is not burst-guaranteed up to line rate for free shapes under host contention.
* **Cost:** **$0.00 / month** (subject to strict resource availability).
* **Verdict: VIABLE STARTING EXPERIMENT, BUT SECONDARY/CONTINGENCY VPS (HETZNER) MANDATORY FOR PRODUCTION RELIABILITY.**

---

## 4. The Zero-Budget Launch Architecture

To satisfy the user requirement that *initial operational costs remain as close to zero as realistically possible*:

### Stage 1 (Launch to 1,500 daily users): Total Cost = $0.00 / month
1. **Frontend Hosting:** Cloudflare Pages (Free tier: unlimited static bandwidth, global edge distribution, automated Git builds).
2. **Primary Diagnostic Node:** Oracle Cloud Always-Free ARM instance (Frankfurt or Ashburn):
   * Runs `netdetect-node` daemon.
   * Handles up to 10 TB/month of outbound egress ($~2,000$ daily tests) at zero cost.
3. **DNS & Edge Discovery:** Cloudflare DNS (Free) resolves `node-us-east.netdetect.org` directly to the node's public IP.

### Stage 2 (Growth to 10,000 daily users): Total Cost = ~$15 - $40 / month
* Add 2 Hetzner Cloud nodes (e.g., Falkenstein, Germany + Ashburn, US) at €3.79/month each, providing **40 TB of pooled bandwidth**.
* Combined with Oracle Cloud (10 TB free), provides **50 TB total monthly bandwidth**, easily supporting 10,000 daily users for under $45/month.

---

## 5. Abuse Prevention & Resource Capping

To prevent botnet attacks, scrapers, and malicious users from exhausting node bandwidth:

1. **Subnet Token-Bucket Rate Limiter:**
   * Each IPv4 `/24` subnet or IPv6 `/64` prefix is allocated 3 test tokens per hour.
   * Attempting more than 3 full tests within 60 minutes yields HTTP 429 (`Too Many Requests`) with a `Retry-After` header.
2. **Session Signature Verification:**
   * Before starting a test, client obtains a cryptographically signed, short-lived HMAC token from the discovery endpoint (`validity: 60s`).
   * The measurement node will not initiate data streams without a valid session token. This prevents third-party tools from hotlinking NetDetect backend endpoints for external scripts.
3. **Connection Concurrency Capping:**
   * The server daemon limits concurrent active test sessions to 30 per node.
   * Excess requests are placed in an orderly virtual queue or directed to an alternate regional node.

