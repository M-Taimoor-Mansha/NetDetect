# NetDetect Phase 3: Security & Privacy Specification
## Privacy-First Network Intelligence, Zero-Trust Architecture & Threat Model

---

## 1. Core Security & Privacy Philosophy

NetDetect was founded on the belief that network diagnostics and equipment intelligence must respect user sovereignty:
1. **Zero Tracking:** No user tracking cookies, third-party analytics scripts, fingerprinting, or session recording tools are ever loaded.
2. **Local-First Processing:** Diagnostics, troubleshooting inferences, and equipment recommendations run entirely in the user's browser runtime.
3. **No Credential Harvesting:** NetDetect never requests, stores, or transmits router administrator passwords, Wi-Fi WPA2/WPA3 keys, or ISP account credentials.
4. **Honest Capabilities:** We never pretend to inspect devices or network topology that the browser cannot legitimately and safely observe.

---

## 2. Phase 3 Threat Model (STRIDE Framework)

| Threat Category | Potential Attack Vector | Impact Level | Phase 3 Mitigation & Architecture Control |
|---|---|---|---|
| **Spoofing (Identity)** | Malicious third-party site embedding NetDetect in an `<iframe>` to spoof diagnostics or trick users. | Medium | Enforce strict `X-Frame-Options: SAMEORIGIN` and `Content-Security-Policy: frame-ancestors 'self'` headers on frontend deployment. |
| **Tampering (Data)** | Attacker feeds malformed, recursive, or oversized configuration files to crash or exploit the client. | High | **Strict Deterministic Parsers:** Parsers enforce a 256 KB file cap, format-specific line-by-line scanning, strict schema validation, zero `eval()` / `new Function()`, and complete discarding of credentials. |
| **Repudiation** | User disputes measurement or troubleshooting claim. | Low | All raw measurement samples ($R_{\text{unloaded}}$, $R_{\text{loaded}}$, sequence counts) are retained in local JSON export with cryptographic timestamps and HMAC session references. |
| **Information Disclosure** | Leakage of private LAN details (MAC addresses, local IP schemes, router serial numbers) to remote servers. | Critical | **Zero Server Transmission:** The router parser and equipment finder never transmit parsed data over the network. Telemetry stays strictly in browser RAM and optional opt-in `localStorage`. |
| **Denial of Service (DoS)** | Malicious actor triggers endless multi-stream bufferbloat saturation to consume Go server bandwidth. | High | **Server In-Memory Quotas:** The Go server's `session.Tracker` enforces cumulative byte limits (100 MiB download, 50 MiB upload default ceilings), 8 active workers per session, and 60-second token expiration. |
| **Elevation of Privilege** | Browser sandbox escape or cross-origin network sniffing via WebRTC or WebSockets. | Critical | **Zero Network Port Scanning:** NetDetect strictly forbids automated cross-origin port-knocking or subnet probing. Only standard W3C WebRTC DataChannel signaling to the authorized measurement node is permitted. |

---

## 3. Imported-File Security & Web Worker Execution Isolation

### 3.1 Web Worker Execution Boundary Clarification
> [!IMPORTANT]
> Web Workers provide **thread execution isolation** for UI responsiveness (preventing the browser main thread from freezing during parsing). They do **not** constitute an untrusted security sandbox against malicious input logic. Security against malformed or malicious files must be enforced at the parser and schema layers.

### 3.2 File Import Security Controls
When a user voluntarily imports an OpenWrt configuration export or DHCP lease table:
1. **File Size Cap:** Maximum file size capped at **256 KB**. Any file exceeding 256 KB is rejected immediately before reading into memory.
2. **Format-Specific Parsers:** Only two explicit formats are accepted:
   - OpenWrt `uci export` format (plain text configuration blocks).
   - Standard RFC 4180 CSV / structured JSON DHCP lease tables.
   All binary files, executables, XML with external entities (XXE), and nested archives are rejected.
3. **Deterministic Parsing (No Dynamic Execution):**
   - Zero use of `eval()`, `new Function()`, or dynamic script insertion.
   - Parsing uses deterministic regex and line-by-line string tokenization.
4. **Sensitive-Data Removal: Complete Discarding vs. Masking:**
   - **Completely Discarded from Memory:** All sensitive keys matching:
     - `password`, `key`, `secret`, `passphrase`, `token`, `pin`
     - `wan_ip`, `external_ip`, `ipv6_prefix`, `pppoe_username`
     These tokens are **discarded immediately during stream parsing**. They are never allocated in long-lived state, never stored in `localStorage`, and never rendered in the UI.
   - **Masked Data:** MAC addresses are masked upon ingestion before any UI display or local persistence (e.g., `00:1A:2B:XX:XX:XX`).
5. **Memory Cleanup:**
   - The raw imported file string is dereferenced immediately after parsing to allow immediate garbage collection.
   - Sanitized results exist only in ephemeral React state unless the user explicitly clicks "Save to Local Topology".
6. **Malicious File Automated Test Suite:**
   Stage 3.3 must include automated unit tests verifying that parsers safely reject:
   - Oversized files ($> 256\text{ KB}$).
   - Binary files masquerading as `.conf` or `.csv`.
   - Files containing infinite line lengths ($> 4096$ characters per line).
   - Payloads containing HTML/XSS injection tags (`<script>`, `onerror=`).
   - Configs containing embedded passwords (verifying passwords are not present in output objects).

---

## 4. Assisted Network Inventory & Discovery Boundaries

### 4.1 Strict Prohibition on Port Scanning
NetDetect strictly rejects deceptive techniques such as:
- Iterative cross-origin `fetch()` or `<img>` requests to LAN subnet IPs (`192.168.1.0/24`, `10.0.0.0/24`).
- Measuring TCP connect timeout vs. connection refused heuristics to identify live hosts.
- Attempting UPnP or SSDP multicast sweeps from the browser.

### 4.2 WebRTC Candidate Information as Connection Diagnostics
WebRTC local ICE candidate gathering generates candidate strings (host, srflx, relay).
- **Scope:** In modern browsers, host candidates typically expose obfuscated mDNS names (e.g., `xxxx-xxxx.local`) or local adapter IPs.
- **Usage:** NetDetect displays this strictly as **Connection Diagnostics** (e.g., verifying whether WebRTC uses direct UDP vs. TURN relay).
- **Transparency:** NetDetect **never** claims that WebRTC candidates can universally map LAN devices or reconstruct physical network topology.

---

## 5. Measurement Quotas & Denial of Service Protection

The Go measurement server (`server/netdetect-node`) enforces layered defenses against bandwidth exhaustion:
1. **Subnet Rate Limiting:** Token-bucket rate limiter per `/24` IPv4 subnet or `/48` IPv6 prefix (default 60 sessions/hour, burst 10).
2. **In-Memory Cumulative Quotas:**
   - Default ceiling of 100 MiB download and 50 MiB upload per session.
   - Enforced by `session.Tracker` across all concurrent worker threads.
   - Over-quota chunks are rejected with HTTP 429 / error headers.
3. **Session Lifespan:** Hard expiration of 60 seconds. Background eviction cleans stale records every 30 seconds.
4. **Server Turnaround Latency Monitoring:** Server detects internal CPU exhaustion and marks tests as `server-congested` rather than returning skewed results.

---

## 6. Content Security Policy (CSP) Directives

```http
Content-Security-Policy:
    default-src 'self';
    script-src 'self';
    style-src 'self' 'unsafe-inline';
    connect-src 'self' https://measurement.netdetect.org wss://measurement.netdetect.org http://localhost:8080 ws://localhost:8080;
    img-src 'self' data:;
    font-src 'self';
    object-src 'none';
    frame-ancestors 'self';
    base-uri 'self';
    form-action 'self';
```
