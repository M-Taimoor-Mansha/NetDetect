# NetDetect — Product Requirements Document (PRD)

**Status:** Active Implementation (Pre-Production Infrastructure Deployment)  
**Target Branch:** `preview-smoke-test`  

---

## 1. Product Vision & Mission

NetDetect is a global, privacy-first, client-side internet diagnostics and network intelligence platform. Its mission is to help everyday users and network enthusiasts understand their connection quality, diagnose real bottlenecks (latency, bufferbloat, transport drops), inspect router configurations privately, model local network topologies, and evaluate hardware upgrades without account registration, tracking cookies, or affiliate-driven bias.

---

## 2. Problem Statement

Conventional consumer speed tests often:
- Report only peak throughput while hiding loaded latency (bufferbloat) and transport instability.
- Blur distinct technical metrics (calling HTTP latency "ping" or WebRTC DataChannel delay variation "RTP jitter").
- Track IP addresses, monetize behavioral profiles, or push affiliate-sponsored router recommendations.
- Claim to "scan" local networks from a web browser despite browser sandbox restrictions.

---

## 3. Target Users

1. **Home & Remote-Work Users:** Diagnosing video call drops, sluggish browsing, or ISP vs. Wi-Fi bottlenecks without technical jargon.
2. **Gamers & Real-Time Collaborators:** Measuring loaded latency delta (bufferbloat), UDP DataChannel RTT, and application message sequence loss.
3. **Prosumers & Network Hobbyists:** Privately parsing OpenWrt UCI / DHCP / generic router configurations, mapping local network topology, and comparing 30 verified router/mesh/AP models.
4. **Self-Hosters & Operators:** Running the standalone Go measurement edge daemon (`server/netdetect-node`) behind a TLS reverse proxy.

---

## 4. Product Goals & Non-Goals

### Goals
- **Zero-Registration Access:** All client-side tools and diagnostics run without user accounts or sign-in.
- **Measurement Honesty:** Never fabricate speed, latency, packet loss, or LAN discovery results when a measurement node or browser API is unavailable.
- **Client-Side Privacy:** Router configuration parsing, topology modeling, troubleshooting evaluation, and equipment matching execute 100% locally in the browser.
- **Opt-In Persistence:** Topology/inventory persistence in `localStorage` is disabled by default (`memory-only`).

### Non-Goals
- **No Automatic LAN Scanning:** Browsers cannot bypass Same-Origin Policy / RFC 1918 sandbox isolation; NetDetect will never claim automatic LAN device discovery.
- **No User Accounts or Cloud Sync:** No server-side user database or cross-device cloud profile storage is implemented.
- **No Speculative Hardware Upselling:** The Smart Equipment Advisor recommends `"No Upgrade Needed"` when current equipment meets the 85% sufficiency threshold.

---

## 5. Core Functionality & Implementation Status

| Capability | Status | Details |
| :--- | :--- | :--- |
| **Passive Browser Telemetry (`HeroSection`, `ConnectionInfoBar`)** | Implemented | Reads `navigator.connection` and `PerformanceNavigationTiming.nextHopProtocol` when supported; displays `"Unavailable"` otherwise. |
| **Live Diagnostics Engine (`DiagnosticsDashboard`)** | Implemented (Blocked on Remote Infra) | Multi-phase HTTP RTT (`/health`), session negotiation (`/api/v1/session`), Web Worker HTTP downlink/uplink (`/api/v1/down`, `/api/v1/up`), WebRTC DataChannel RTT/jitter/loss (`/api/v1/webrtc/offer`), and Bufferbloat grading. Shows `"Measurement Node Required"` when `VITE_NETDETECT_NODE_URL` is unset in production builds. |
| **12 Canonical Troubleshooting Profiles (`TroubleshootingView`)** | Implemented | Deterministic decision engine (`DeterministicDecisionEngine`) with supporting/contradicting/missing/invalid evidence, 12 remediation checklists, and local-only feedback (`localStorage`). |
| **Equipment Catalog (`EquipmentCatalogGrid`)** | Implemented | 30 verified models (`equipment.json`) with search, category/manufacturer/Wi-Fi/SQM filters, sorting, spec drawer, and up-to-3 side-by-side comparison. |
| **Private Config Inspector (`ConfigInspectionView`)** | Implemented | Web Worker parser (`256 KB`, `5,000` lines, `8,000 ms` timeout) for OpenWrt UCI, DHCP leases, and generic text with MAC masking and credential scrubbing. |
| **Smart Equipment Advisor (`AdvisorWizard`)** | Implemented | 4-step wizard integrating actionable Stage 3.2 diagnostic findings, 4-state constraint solver, and 85% sufficiency heuristic. |
| **Network Inventory & Topology Mapper (`TopologySection`)** | Implemented | RFC 4122 v4 UUID devices, SVG graph canvas (drag, pan/zoom, fit-to-view, cycle detection, explicit link confirmation), staged config import, opt-in `localStorage`, and validated JSON export/import. |
| **Network Monitor Preview (`NetworkMonitorPreview`)** | Implemented (Simulated UI Prototype) | Explicitly labeled simulated prototype (`SIMULATED NODE` / `disclaimerBadge`) demonstrating device inspection UI without fake live LAN probing. |
| **Remote Production Go Measurement Node** | Blocked by Infrastructure | Go server (`server/netdetect-node`) is implemented and locally tested, but no production VPS with HTTPS/WSS is provisioned yet. |

---

## 6. Functional & Non-Functional Requirements

- **Diagnostic Accuracy:** Maintain strict separation between Origin HTTP RTT, WebRTC DataChannel RTT, RFC 3550 DataChannel interarrival delay variation, and application message sequence loss. Never label browser measurements as ICMP ping or raw IP packet loss.
- **Privacy-First:** Ephemeral `/24` (IPv4) and `/64` (IPv6) subnet hashing on the Go node; zero raw IP logging; zero payload retention on `/api/v1/up`; client-side Web Worker config parsing with MAC masking (`OUI:XX:XX:XX`) and credential scrubbing.
- **Supported Platforms & Browsers:** Modern desktop and mobile browsers supporting ES2022, Web Workers, and WebRTC (tested across Chromium, Firefox, and WebKit via Playwright).
- **Accessibility:** Semantic HTML, keyboard navigation, focus trapping/restoration in modals (`DiagnosticsDashboardModal`), ARIA labels, and `>= 4.5:1` primary text contrast.
- **Localization:** 10-locale architecture (`en`, `es`, `zh-Hans`, `ar`, `fr`, `hi`, `bn`, `pt-BR`, `id`, `ur`). `en`, `ar` (RTL), and `ur` (RTL) have full runtime localization; the remaining 7 locales retain `...en` fallbacks for newer namespaces until post-launch professional translation.

---

## 7. Monetization Strategy & Boundaries (Planned)

- **Planned Boundaries:** Core diagnostic tools, config inspection, troubleshooting, and topology mapping are 100% free with no paywalls. Future sustainability options (such as non-intrusive, privacy-respecting contextual advertising or clearly disclosed sponsorship) are **not currently integrated**—zero ad scripts, analytics trackers, or affiliate links exist in the current codebase.
- **Advisor Integrity:** Equipment recommendations are strictly deterministic based on verified technical specs (`equipment.json`) and cannot be influenced by commercial commissions.

---

## 8. Limitations & Future Roadmap

- **Current Limitations:** Live diagnostics require an external `netdetect-node` deployment over HTTPS/WSS; static `equipment.json` descriptions remain in English; 7 non-target locales fall back to English for Phase 4.9.8 keys.
- **HomeLab Map Studio (Phase 3.1):** Integrated into the Network Inventory & Topology Mapper (`docs/HOMELAB_MAP.md`), supporting 40+ node categories, 10 physical/logical connection types, visual grouping, 6 sample templates + blank canvas, undo/redo, and 256 KB-capped JSON import/export with opt-in local persistence.
- **Application-Wide Light, Dark & System Theming (Phase 3.2):** Supports *Warm Atelier & Precision Brass* (Light), *Midnight Atelier & Precision Brass* (Dark), and OS `system` preference via CSS variables (`docs/THEMING.md`).
- **Future Roadmap:** Provision production Go measurement edge node(s), complete professional linguistic review for `ar`/`ur` and remaining 7 locales, and localize static catalog descriptions.
