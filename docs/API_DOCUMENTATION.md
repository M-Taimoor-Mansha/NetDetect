# NetDetect — Backend API & Frontend Integration (`API_DOCUMENTATION.md`)

All endpoints below are verified against [server/netdetect-node/internal/server/server.go](file:///d:/Projects/NetDetect/server/netdetect-node/internal/server/server.go) and [src/features/diagnostics/engine/client.ts](file:///d:/Projects/NetDetect/src/features/diagnostics/engine/client.ts).

---

## 1. Frontend Node Configuration (`VITE_NETDETECT_NODE_URL`)

- **Variable:** `VITE_NETDETECT_NODE_URL` (embedded at Vite build time).
- **Validation (`src/features/diagnostics/engine/config.ts`):** Must be a valid `http:` or `https:` URL. Trailing slashes are stripped.
- **Behavior:**
  - In development (`import.meta.env.DEV`), defaults to `http://localhost:8080` when unset.
  - In production/preview builds, returns `null` when unset. The UI displays `"Measurement Node Required"` and disables live measurement launches without falling back to `localhost`.
- **Client Timeouts:** `checkNodeHealth`, `createSession`, and `exchangeOfferAnswer` enforce a `10,000 ms` `AbortController` timeout composed with caller cancellation signals.

---

## 2. HTTP & WebSocket Endpoints (`server/netdetect-node`)

| Method | Path | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` / `HEAD` | `/health` | None | Minimal node health & Origin HTTP RTT probe. Returns `200 OK` `{"status":"ok","timestamp":<unix>}` with `Cache-Control: no-store`. |
| `POST` | `/api/v1/session` | Subnet rate-limited | Negotiates a 60s HMAC-SHA256 session token. Body: `{"tier":"standard"\|"high"\|"gigabit"}`. |
| `GET` / `HEAD` | `/api/v1/down` | `X-NetDetect-Token` (or `?token=`) | Streams uncompressible 64 KB PRNG chunks up to `targetBytes`, `deadline`, and cumulative session download quota. |
| `POST` | `/api/v1/up` | `X-NetDetect-Token` (or `?token=`) | Reads request body into a 32 KB null sink, enforcing `SetReadDeadline(deadline)`, `MAX_REQUEST_BODY_BYTES`, and cumulative upload quota. Returns `{"status":"ok","bytes_received":...,"duration_ms":...}`. |
| `GET` (Upgrade) | `/api/v1/ws` | `?token=` + `Origin` check | RFC 6455 WebSocket upgrade (`101 Switching Protocols`) with 64 KB frame cap. |
| `POST` | `/api/v1/webrtc/offer` | `X-NetDetect-Token` | Exchanges SDP offer (`<= 64 KB` body, `type: "offer"`) for SDP answer; enforces `"netdetect-diagnostics"` DataChannel with `ordered: false` and `maxRetransmits: 0`. |

---

## 3. Authentication, Rate Limiting, CORS & Error Responses

- **Authentication (`internal/auth/token.go`):** HMAC-SHA256 signed token containing `sid`, `sub` (16-char salted `/24` or `/64` subnet hash), `iat`, `exp` (60s), `max_down`, `max_up`, and `max_dur`. Verified in constant time (`hmac.Equal`) with 5s clock-drift tolerance.
- **Session Quotas (`internal/session/tracker.go`):** Max `10,000` concurrent tracked sessions, max `8` parallel workers per session, and cumulative download/upload byte ceilings.
- **Rate Limiting (`internal/middleware/ratelimit.go`):** Token-bucket per masked subnet hash (`RATE_LIMIT_PER_HOUR`, `RATE_LIMIT_BURST`), bounded at `10,000` buckets. `X-Forwarded-For` is ignored unless `TRUST_PROXY=true`.
- **CORS (`internal/middleware/cors.go`):** Case-insensitive exact origin matching against `ALLOWED_ORIGINS`. Exposes `Access-Control-Expose-Headers: Retry-After`. Disallowed preflight `OPTIONS` returns `403 Forbidden`.
- **Error Statuses:**
  - `400 Bad Request` — Invalid tier, malformed JSON, or invalid WebRTC DataChannel config.
  - `401 Unauthorized` — Missing, expired, or invalid HMAC token.
  - `403 Forbidden` — Disallowed CORS/WebSocket `Origin`.
  - `413 Payload Too Large` — Exceeded `MAX_REQUEST_BODY_BYTES` or cumulative session upload quota.
  - `429 Too Many Requests` — Subnet rate limit exceeded (returns `Retry-After`).
  - `503 Service Unavailable` — `MAX_CONCURRENT_SESSIONS` or tracker capacity reached (returns `Retry-After`).
