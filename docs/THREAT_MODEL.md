# NetDetect — Threat Model (`THREAT_MODEL.md`)

This threat model reflects the actual implemented architecture of the NetDetect React SPA and Go `netdetect-node` measurement server.

---

## 1. Assets & Trust Boundaries

- **Assets:** Measurement server bandwidth/CPU/memory, HMAC signing secret (`HMAC_SECRET`), user router configuration text (when pasted/uploaded locally), local topology/diagnostic history in `localStorage`, and client browser integrity.
- **Trust Boundaries:**
  1. **Browser Sandbox <-> User Input:** Untrusted files (`.json` topology exports, router configs) and URL parameters (`?lang=`).
  2. **Browser <-> Go Measurement Node:** Public internet boundary over HTTPS/WSS and WebRTC UDP/DTLS/SCTP.
  3. **Reverse Proxy <-> `netdetect-node`:** `X-Forwarded-For` trust boundary governed by `TRUST_PROXY`.

---

## 2. STRIDE & Attack Surface Analysis

| Threat / Attack Surface | Likelihood | Impact | Current Mitigations | Residual Risk |
| :--- | :--- | :--- | :--- | :--- |
| **Bandwidth / Quota Abuse (Replay or Early Eviction)** | Medium | High | 60s HMAC-SHA256 tokens bound to `/24`/`/64` subnet; `tracker.go` retains session state for `MaxDuration + 60s`, preserves `IssuedAt`, and caps map at `10,000` entries. | Separate `/24` or `/64` subnets (e.g., distributed botnets) can obtain independent quotas. |
| **`X-Forwarded-For` Rate-Limit Bypass & Map Exhaustion** | High (if exposed) | High | `TRUST_PROXY` defaults to `false`; `rl.buckets` bounded at `10,000` entries. | If an operator sets `TRUST_PROXY=true` without stripping client `X-Forwarded-For` at the edge proxy, spoofing remains possible. |
| **Slow-Loris / Stalled Upload Slot Exhaustion** | Medium | High | `ReadHeaderTimeout: 5s`, `UploadHandler` sets `SetReadDeadline(deadline)` and enforces `MAX_REQUEST_BODY_BYTES`. | Large numbers of concurrent short-lived connections up to `MAX_CONCURRENT_SESSIONS` can still saturate the cap (`503`). |
| **Malicious Router Config / Topology JSON Import (DoS / Prototype Pollution)** | Medium | Medium | Client-side only; `256 KB` pre-read size cap, `5,000`-line limit, `8,000 ms` Web Worker timeout, strict schema validation in `importTopologyJson`. | Browser memory spikes up to 256 KB parsing; mitigated by Worker isolation. |
| **XSS via Imported Data or URL Parameters** | Low | High | React escaping, zero `dangerouslySetInnerHTML`/`eval`, strict `Content-Security-Policy` (`script-src 'self'`), `getNodeUrl()` restricts `VITE_NETDETECT_NODE_URL` to `http:`/`https:`. | Any future addition of unsafe HTML rendering would reintroduce risk. |
| **WebRTC PeerConnection Exhaustion** | Medium | Medium | `webrtc.Manager` caps `MaxSessions: 50`, validates `"netdetect-diagnostics"` DataChannel (`unordered`, `maxRetransmits: 0`), enforces `SessionTimeout`. | UDP port exhaustion if deployed without firewall/ephemeral port limits. |
| **Local Storage Exposure on Shared Devices** | Low | Low | Topology persistence is disabled (`false`) by default; diagnostic history strips tokens/IPs; `Clear All` purges keys. | Enabled `localStorage` data is unencrypted on shared browser profiles. |
| **Third-Party Dependency Supply Chain** | Low | High | Minimal runtime deps (`react`, `react-dom`, `lucide-react`, `sonner`; Go `pion/webrtc/v4`); lockfiles (`package-lock.json`, `go.sum`) committed. | Upstream package compromise requires dependency auditing and updates. |
| **Malicious HomeLab JSON Import / URL Injection** | Low | Medium | 256 KB size cap, 500-device cap, strict schema/UUID/link validation, credential-field rejection, `sanitizeManagementUrl()` (`http:`/`https:` only), preview confirmation before replacing map. | Users should still only import map JSON files from trusted sources. |
