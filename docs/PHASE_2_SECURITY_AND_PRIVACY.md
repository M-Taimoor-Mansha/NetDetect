# NetDetect Phase 2: Security & Privacy Architecture
## Zero-Trust Design, Sandbox Boundaries, and Threat Mitigation

---

## 1. Privacy-First Security Foundations

NetDetect was founded in explicit opposition to the surveillance capitalism pervasive in consumer networking tools. The security architecture enforces privacy by design at every layer.

### 1.1 Non-Negotiable Core Privacy Invariants
1. **No Accounts, No User Identification:** No signups, email addresses, phone numbers, or social logins are ever requested or stored.
2. **No Collection of Router Credentials:** NetDetect will never request Wi-Fi passwords, WPA pre-shared keys, or router administrative credentials.
3. **No Deceptive Local Scanning:** Web browsers cannot legitimately scan private subnets (RFC 1918) without user-authorized native companions. NetDetect never executes covert WebSocket port sweeps or CSRF attacks against common default gateway IPs (`192.168.1.1`, `192.168.0.1`).
4. **No Third-Party Data Brokers:** Diagnostic data is never sold, licensed, or shared with advertisers, telecom lobbies, or commercial data brokers.

---

## 2. Threat Modeling & Defensive Controls

```mermaid
flowchart LR
    subgraph Threats ["Potential Attack Vectors"]
        T1["SSRF / Open Proxy Hotlinking"]
        T2["Bandwidth Exhaustion (DDoS)"]
        T3["Client Telemetry Injection"]
        T4["Cross-Origin Scraping"]
    end

    subgraph Defenses ["Layered Security Controls"]
        D1["Fixed Endpoint Topology & No User URLs"]
        D2["Subnet Rate Limiting & HMAC Session Tokens"]
        D3["Server-Side Sequence Verification"]
        D4["Strict CORS & Origin Lock"]
    end

    T1 --> D1
    T2 --> D2
    T3 --> D3
    T4 --> D4
```

### 2.1 Server-Side Request Forgery (SSRF) & Open Proxy Defense
* **Threat:** Attackers attempt to use measurement nodes to fetch arbitrary target URLs or relay malicious traffic.
* **Defensive Control:**
  * NetDetect measurement daemons **do not accept target URLs or IP addresses from clients**.
  * Sinks are hardcoded in the server binary: `/down` streams from a pre-allocated internal circular buffer; `/up` streams into `/dev/null`.
  * The daemon does not possess HTTP client capability—it cannot initiate outbound connections to arbitrary web hosts.

### 2.2 Distributed Denial of Service (DDoS) & Bandwidth Siphoning
* **Threat:** Botnets or third-party websites hotlink NetDetect endpoints to exhaust server bandwidth.
* **Defensive Control:**
  1. **HMAC Signed Session Tokens:**
     * Client must request a cryptographic session token before invoking protected measurement endpoints:
       $$\text{Token} = \text{Payload} \parallel \text{HMAC-SHA256}(K_{\text{secret}}, \text{Payload})$$
     * Measurement nodes verify the signature and ensure token timestamp is within its valid lifespan (default: 60 seconds).
     * Protected endpoints (`/down`, `/up`, `/ws`) reject unauthenticated or expired requests with HTTP 401/403.
  2. **Subnet-Level Rate Limiting (IPv4 /24 & IPv6 /64):**
     * **Privacy & Anonymity:** Raw IP addresses are NEVER logged to disk or stored persistently. Incoming IPs are masked to `/24` (IPv4) or `/64` (IPv6) and immediately hashed using an ephemeral daily rotating salt before being keyed in the rate-limiter table.
     * **Fairness & Shared NAT Considerations:** In environments with Carrier-Grade NAT (CGNAT), corporate egress proxies, or university dormitories, multiple benign users may share an external IPv4 `/24` block. To prevent unfair starvation of legitimate users:
       - Baseline rate limits are set generously (e.g. 60 sessions per hour per subnet) rather than restrictive single-digit caps.
       - A token-bucket algorithm with burst capacity allows multiple users on the same subnet to initiate tests concurrently.
       - When limits are exceeded, the server returns HTTP 429 with a clear `Retry-After` header.
     * **Instance-Local In-Memory Architecture Warning:**
       > [!WARNING]
       > The built-in rate limiter is **in-memory and instance-local**. It maintains state only within the single running process memory. While optimal for single-node deployments and zero-dependency operation, it is **not distributed** across multiple load-balanced instances without a shared coordination layer (such as Redis or an edge proxy). In a multi-node global deployment, edge firewalling (e.g., Cloudflare or Cilium eBPF) or distributed token coordination must supplement local node limits.
  3. **Kernel Socket Caps:**
     * `net.core.somaxconn = 4096`
     * `net.ipv4.tcp_max_syn_backlog = 8192`
     * SYN cookies enabled (`net.ipv4.tcp_syncookies = 1`).

### 2.3 Cross-Origin Resource Sharing (CORS) & Browser Sandbox
* **Strict CORS Configuration:**
  ```http
  Access-Control-Allow-Origin: https://netdetect.org
  Access-Control-Allow-Methods: GET, POST, HEAD, OPTIONS
  Access-Control-Allow-Headers: Content-Type, X-NetDetect-Token
  Access-Control-Max-Age: 86400
  ```
* Unauthorized third-party origins cannot initiate WebSocket or Fetch streams directly from external websites.

---

## 3. Client-Side Browser Security Headers

When serving the frontend application, the static origin (Cloudflare Pages) must enforce rigorous security headers:

```http
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; connect-src 'self' https://*.netdetect.org wss://*.netdetect.org; img-src 'self' data:; frame-ancestors 'none'; base-uri 'self'; form-action 'none';
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()
```

---

## 4. IP Address Anonymization & Data Minimization

To prevent diagnostic results from being linked to physical individuals:
1. **Client IP Truncation:**
   * Server logs truncate IPv4 addresses to the `/24` network mask (e.g. `198.51.100.xxx` $\rightarrow$ `198.51.100.0`).
   * IPv6 addresses are truncated to `/48` prefix blocks.
2. **Ephemeral Memory Storage:**
   * Full IP addresses are held only in server RAM for the duration of the active TCP connection and the rate-limiter bucket.
   * No persistent relational database or disk write captures user IPs.
3. **Local Result Storage:**
   * Past speed-test history is stored exclusively in the visitor's browser `localStorage` or `IndexedDB`.
   * If a user clears their browser cache, their past test history is deleted permanently. NetDetect holds no central copy.

