# NetDetect Security Policy (`SECURITY.md`)

---

## 1. Supported Versions

NetDetect is currently in pre-production stabilization on the `preview-smoke-test` branch. Security fixes are applied to the active development branch prior to general production release.

---

## 2. Reporting a Vulnerability

If you discover a security or privacy vulnerability in NetDetect, please report it responsibly before public disclosure:

- **Security Contact:** `[PLACEHOLDER: Verified security reporting email or GitHub Private Vulnerability Reporting URL to be configured by repository owner before launch]`
- **Do Not:** Exploit vulnerabilities against other users, attempt denial-of-service against shared infrastructure, or access/exfiltrate data that is not yours.
- **Response Expectations:** `[PLACEHOLDER: Target acknowledgment and remediation timelines to be defined by the maintainer prior to production launch.]`

See [Vulnerability Disclosure Policy](docs/VULNERABILITY_DISCLOSURE.md) for full scope and rules.

---

## 3. Implemented Security & Privacy Controls

### Frontend SPA
- **CSP & Security Headers (`vercel.json`):** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security`, `Permissions-Policy`, and `Content-Security-Policy` (`script-src 'self'`, `object-src 'none'`, `worker-src 'self' blob:`).
- **XSS Prevention:** Zero `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, or `eval` usage in `src/`.
- **URL Validation (`src/features/diagnostics/engine/config.ts`):** `VITE_NETDETECT_NODE_URL` is validated to permit only `http:` and `https:` origins; unset production builds disable live measurement instead of falling back to `localhost`.
- **Import & Storage Controls:** Router config parsing runs in a sandboxed Web Worker (`256 KB`, `5,000` lines, `8,000 ms` timeout) with MAC masking (`OUI:XX:XX:XX`) and credential scrubbing. Topology JSON import validates `.json` extension, `<= 256 KB`, `schemaVersion === 1`, and rejects self-loops, duplicate IDs, and duplicate links. Topology `localStorage` persistence is disabled (`false`) by default.

### Go Measurement Node (`server/netdetect-node`)
- **Authentication:** 60s HMAC-SHA256 tokens (`hmac.Equal` constant-time verification, 5s clock-drift tolerance) bound to masked `/24` or `/64` subnet hashes.
- **Secret Management:** `HMAC_SECRET` requires `>= 32` characters. If unset in local development, an ephemeral 32-byte random secret is generated and a startup warning is logged. Never store secrets in `VITE_*` frontend variables.
- **Proxy & Rate Limiting:** `TRUST_PROXY` defaults to `false` so spoofed `X-Forwarded-For` headers are ignored unless explicitly behind a trusted reverse proxy. Rate-limit buckets and session tracking maps are bounded at `10,000` entries.
- **Upload & Resource Limits:** `UploadHandler` enforces `SetReadDeadline(deadline)`, `MAX_REQUEST_BODY_BYTES`, and cumulative session upload quotas, discarding bytes into a null sink without disk/memory retention.
- **CORS:** Strict origin matching against `ALLOWED_ORIGINS`, exposing `Retry-After` for 429/503 responses.
- **HomeLab Map Studio Client Controls:** Management URLs are restricted to `http:`/`https:` via `sanitizeManagementUrl()`; JSON imports enforce the 256 KB file cap, 500-device cap, strict schema validation, and credential-field rejection; no LAN scanning or automatic URL fetching is performed.
