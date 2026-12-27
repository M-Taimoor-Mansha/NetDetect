# NetDetect — Privacy Policy (`PRIVACY_POLICY.md`)

> **Draft Notice:** This document is a public-facing draft pending review by qualified legal counsel and completion of operator details before general public release. It does not constitute legal advice.

**Operator:** `[PLACEHOLDER: Legal Entity or Operator Name]`  
**Contact:** `[PLACEHOLDER: Privacy Contact Email]`  
**Effective Date:** `[PLACEHOLDER: Launch Date]`

---

## 1. Scope

This Privacy Policy explains how NetDetect processes information when you use the NetDetect web application and (when configured) a NetDetect measurement node (`netdetect-node`).

---

## 2. Information Processed & Browser-Local vs. Server-Side Processing

NetDetect requires **no user registration, account, or login**. Most features operate entirely inside your browser:

- **100% Client-Side Features:** Router configuration parsing (via local Web Worker), troubleshooting profile evaluation, Smart Equipment Advisor, Equipment Catalog browsing, and Network Topology modeling run locally in browser memory. Imported router configuration text and `.json` topology files are **never uploaded** to NetDetect servers.
- **Browser `localStorage` (Not Cookies):** NetDetect does not set tracking or advertising cookies. Your browser's `localStorage` is used locally on your device to store:
  - Selected language (`netdetect_locale`).
  - Recent diagnostic run summaries (`nd_diag_history_v1`, stripped of tokens and IP addresses).
  - Troubleshooting checklist progress (`nd-remediation-*`) and optional local feedback notes (`nd-feedback-*`).
  - Optional Network Topology & Inventory (`netdetect.topology.*`), which is **disabled by default** (`memory-only`) unless you explicitly enable local browser persistence.
- **Live Diagnostic Measurements (When a Measurement Node Is Configured):**
  - **Connection & IP Address Handling:** When your browser connects to a measurement node (`VITE_NETDETECT_NODE_URL`) or a WebRTC ICE/STUN endpoint, the measurement server and network/hosting operators necessarily receive your network connection metadata (including your IP address) to route packets.
  - **Subnet Hashing & Retention on `netdetect-node`:** In `netdetect-node` application memory, your IP address is masked to `/24` (IPv4) or `/64` (IPv6) and combined with an ephemeral process-lifetime random salt for abuse rate-limiting. Raw IP addresses are not written to disk or application logs by `netdetect-node`.
  - **Upload Test Payloads:** Bytes sent to `/api/v1/up` are discarded immediately into a null sink and are never stored.

---

## 3. Hosting, Infrastructure, Analytics & Advertising

- **Hosting & CDN Providers:** Static frontend assets are served via `[PLACEHOLDER: Hosting Provider, e.g., Vercel]`, and measurement nodes run on `[PLACEHOLDER: VPS / Edge Infrastructure Provider]`. Those infrastructure providers may process standard HTTP access logs (such as IP addresses, timestamps, and user agents) under their own privacy policies and operational security practices.
- **Google Fonts:** The frontend CSP (`vercel.json`) permits loading fonts from `fonts.googleapis.com` / `fonts.gstatic.com` if referenced by stylesheets, which may transmit your IP address to Google when fetched.
- **Analytics & Advertising:** NetDetect **does not currently integrate** third-party analytics scripts, behavioral tracking pixels, or advertising networks (such as Google AdSense). If privacy-respecting analytics or contextual advertising are added in the future, this policy will be updated prior to activation.

---

## 4. Data Sharing, Transfers, Retention & User Rights

- **Data Sharing:** NetDetect does not sell personal data. Operational connection metadata may be processed by infrastructure/hosting providers solely to deliver the service.
- **Retention:** `netdetect-node` holds masked subnet rate-limit buckets and session states in volatile memory only (sessions expire after 60s; inactive rate-limit buckets are evicted after 2 hours). Browser `localStorage` remains on your device until you clear it using NetDetect's built-in Clear/Purge controls or your browser settings.
- **International Transfers:** Because NetDetect is a global web service, connecting to static CDNs or regional measurement nodes may involve cross-border data transmission.
- **Children's Privacy:** NetDetect is a general-purpose technical utility not directed at children under 13 (or 16 where applicable under local law) and does not knowingly collect children's personal data.
- **Your Rights:** Depending on your jurisdiction (e.g., EEA/UK GDPR, California CCPA/CPRA, Pakistan), you may have rights to access, delete, or restrict processing of personal data. Because NetDetect maintains no user accounts or server-side user profiles, local data can be deleted directly in your browser, and operator inquiries may be sent to `[PLACEHOLDER: Privacy Contact Email]`.

## Voluntary Donations & External Payment Providers

- **Buy Me a Coffee (External Link):** NetDetect links to `https://buymeacoffee.com/itstaimoor` in a new browser tab (`rel="noopener noreferrer"`). NetDetect embeds no third-party payment scripts or iframes and never receives or stores payment card data. When you visit Buy Me a Coffee, your interaction is governed by Buy Me a Coffee's and Stripe's privacy policies.
- **Cryptocurrency Donations:** NetDetect displays static receiving addresses and generates QR codes locally in your browser using the `qrcode` library. No receiving addresses or donor activity are transmitted to third-party QR services or NetDetect backend servers. On-chain transfers to public blockchains (BTC, ETH, BNB Smart Chain) are publicly visible on their respective ledgers; Monero (XMR) uses privacy-preserving ledger mechanics. See [Donations Architecture](DONATIONS.md) for details.

## HomeLab Map Studio

- **100% Local Mapping:** HomeLab Map Studio operates entirely in your browser without user accounts, cloud sync, LAN scanning, or credential collection. Persistence in `localStorage` (`netdetect_topology_devices`, `netdetect_homelab_groups`) remains disabled by default unless you explicitly opt in, and `Clear Map` removes all stored map data. See [HomeLab Map Studio](HOMELAB_MAP.md).
