# NetDetect Measurement Node — Production Deployment Guide

This guide covers deploying `server/netdetect-node` behind a TLS reverse proxy (HTTPS/WSS) with bounded WebRTC UDP ports.

---

## 1. Architecture Overview
- **Frontend:** Static SPA hosted on Vercel/CDN, configured at build time with `VITE_NETDETECT_NODE_URL=https://node.example.com`.
- **Reverse Proxy (Caddy/Nginx):** Terminates TLS on TCP `443`, upgrades WebSockets (`/api/v1/ws`), and proxies HTTP/1.1+ to `127.0.0.1:8080`.
- **Go Daemon (`netdetect-node`):** Listens on `127.0.0.1:8080` (TCP) and binds UDP ports `WEBRTC_UDP_MIN_PORT`–`WEBRTC_UDP_MAX_PORT` directly for WebRTC DataChannel probes. **Zero persistent database or disk storage is required.**

---

## 2. Prerequisites & Server Requirements
- **OS:** Linux (Ubuntu 24.04 LTS / Debian 12, x86_64 or ARM64).
- **Minimum Sizing:** 1–2 vCPU, 1–2 GB RAM, 1+ Gbps unmetered or high-transfer network interface (for accurate throughput ceilings).
- **DNS:** An `A`/`AAAA` record (e.g., `node.example.com`) pointing directly to the VPS IP (disable orange-cloud HTTP proxying if you want direct WebRTC/UDP reachability on the same hostname, or use a dedicated DNS-only subdomain).

---

## 3. Required Firewall & Ports

| Protocol | Port(s) | Direction | Purpose |
| :--- | :--- | :--- | :--- |
| **TCP** | `80`, `443` | Inbound | ACME TLS issuance (`80`) and HTTPS/WSS traffic (`443`) to Caddy/Nginx |
| **UDP** | `10000–10100` | Inbound & Outbound | WebRTC ICE/DTLS/SCTP DataChannel probes (must match `WEBRTC_UDP_MIN_PORT`/`MAX_PORT`) |
| **TCP** | `8080` | Loopback Only (`127.0.0.1`) | Internal proxy target; do **not** expose `8080` publicly |

---

## 4. WebRTC, NAT & TURN Reality
- `netdetect-node` uses Pion WebRTC (`github.com/pion/webrtc/v4`) to gather host and STUN server-reflexive (`srflx`) UDP candidates.
- **NAT / Docker Bridge:** On cloud VMs behind 1:1 NAT or inside Docker bridge networking, set `WEBRTC_PUBLIC_IP=<your-vps-public-ip>` so Pion advertises a reachable public IP instead of an internal `10.x` or `172.17.x` address.
- **No Built-In TURN Server:** `netdetect-node` does **not** include a TURN relay. Users behind strict symmetric NATs or UDP-blocking corporate firewalls will still complete HTTP RTT, Download, and Upload tests, while WebRTC metrics will honestly report as unavailable (`transport-unavailable`).

---

## 5. Production Environment & Secret Generation

Generate a 64-character hex HMAC secret on the server:
```bash
openssl rand -hex 32
```

Set strict production values in `/etc/netdetect-node/env` (or `.env` for Docker, `chmod 600`):
```ini
NETDETECT_ENV=production
PORT=8080
ALLOWED_ORIGINS=https://your-production-domain.example
HMAC_SECRET=<output-from-openssl-rand-hex-32>
TRUST_PROXY=true
MAX_DURATION_MS=30000
MAX_REQUEST_BODY_BYTES=104857600
WEBRTC_UDP_MIN_PORT=10000
WEBRTC_UDP_MAX_PORT=10100
WEBRTC_PUBLIC_IP=<your-vps-public-ip>
```
> **Security Rule:** Keep `TRUST_PROXY=false` unless `netdetect-node` is bound to `127.0.0.1` strictly behind Caddy/Nginx. With `NETDETECT_ENV=production`, the server refuses to start if `HMAC_SECRET` is missing/short or `ALLOWED_ORIGINS` contains `*` or `localhost`.

---

## 6. Docker & Systemd Deployment

### Option A: Docker Compose
```bash
cd server/netdetect-node
cp .env.example .env
# Edit .env with production values, then:
docker compose up -d --build
```

### Option B: Native Binary + systemd
1. Build static binary: `CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath -ldflags="-s -w" -o netdetect-node ./cmd/server`
2. Copy binary to `/usr/local/bin/netdetect-node`, env to `/etc/netdetect-node/env`, and `deployment/netdetect-node.service.example` to `/etc/systemd/system/netdetect-node.service`.
3. Enable and start: `sudo systemctl daemon-reload && sudo systemctl enable --now netdetect-node`.
4. Configure Caddy using `deployment/Caddyfile.example` and reload Caddy.

---

## 7. Health Checks, Logging, Upgrades & Frontend Connection

- **Health Check:** `curl -fsS https://node.example.com/health` → `{"status":"ok","timestamp":...}`
- **Logging:** `netdetect-node` logs startup config warnings and lifecycle events to stdout/stderr without logging raw IPs, tokens, or secrets. View with `docker compose logs -f` or `journalctl -u netdetect-node -f`.
- **Frontend Connection:** Set `VITE_NETDETECT_NODE_URL=https://node.example.com` in Vercel and trigger a fresh build (Vite embeds `VITE_*` at build time).
- **Backup & Rollback:** No database exists; keep `/etc/netdetect-node/env` backed up securely offline and retain the previous binary/image tag for instant rollback.
- **Estimated Cost Categories (Recommendations):** Entry-level 1–2 vCPU VPS with generous bandwidth (~USD \$5–\$15/month depending on provider) + domain registration (~USD \$10–\$15/year) + free TLS via Let's Encrypt/Caddy.

---

## 8. Solo-Developer Launch Checklist
- [ ] DNS `A`/`AAAA` record resolves to VPS IP.
- [ ] Firewall allows TCP `80`, `443` and UDP `10000–10100`; TCP `8080` is blocked externally.
- [ ] `NETDETECT_ENV=production`, `HMAC_SECRET` (`>= 32` chars), and exact `ALLOWED_ORIGINS` set.
- [ ] `TRUST_PROXY=true` only if behind Caddy/Nginx on loopback.
- [ ] `curl -fsS https://node.example.com/health` returns `200 OK`.
- [ ] `VITE_NETDETECT_NODE_URL` set in Vercel and rebuilt.
