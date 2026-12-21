# NetDetect — Data Models & Storage Schema (`DATABASE_SCHEMA.md`)

---

## 1. Absence of a Traditional Server-Side Database

NetDetect **does not use a SQL or NoSQL database** (no PostgreSQL, MySQL, MongoDB, Redis, or cloud user store).
- **Frontend:** All state is ephemeral in React memory, with optional, client-side `localStorage` persistence.
- **Go Measurement Node (`server/netdetect-node`):** Completely stateless across restarts; active sessions (`session.Tracker`, max `10,000` entries) and subnet rate-limit buckets (`SubnetRateLimiter`, max `10,000` entries) live strictly in process memory and expire automatically.

---

## 2. Browser `localStorage` Keys & Schemas

| Key / Prefix | Feature | Default Behavior | Schema / Contents |
| :--- | :--- | :--- | :--- |
| `netdetect_locale` | i18n (`I18nContext.tsx`) | Written on language selection | Active `LocaleCode` (`en`, `ar`, `ur`, etc.) |
| `nd_diag_history_v1` | Diagnostics History (`history/storage.ts`) | Written on completed/partial run (max 20 records) | JSON array of `HistoricalDiagnosticRecord` (sanitized endpoint origin only; tokens/secrets/IPs stripped) |
| `nd-remediation-<profileId>` | Troubleshooting Checklists | Written on checkbox toggle | JSON array of checked step IDs |
| `nd-feedback-<profileId>` | Troubleshooting Feedback | Written on user submit | `{ rating: 'helped' \| 'not-helped', comment?: string, timestamp: number }` |
| `netdetect.topology.persistence.enabled` | Topology Persistence | **`false` (disabled by default)** | `'true'` or `'false'` |
| `netdetect.topology.devices.v1` | Network Inventory | Only written when persistence is enabled | JSON array of `InventoryDevice` (schema v1, max 500 devices) |
| `netdetect.topology.links.v1` | Topology Links | Only written when persistence is enabled | JSON array of `TopologyLink` |

---

## 3. Core Data Entities

### Diagnostic Session & Report (`FullDiagnosticReport`)
- `id` (string), `timestamp` (ISO 8601), `nodeUrl` (sanitized origin), `overallStatus` (`completed` | `partially-completed` | `failed` | `cancelled`).
- `httpRtt` (`rttMs`, `endpoint`, `sampleCount`, `status`), `download` (`mbps`, `peakMbps`, `bytesReceived`, `quotaReached`, `status`), `upload` (`mbps`, `peakMbps`, `bytesAcknowledged`, `quotaReached`, `status`), `webrtc` (`supported`, `transportType`, `isDirectUdp`, `rtt`, `jitter`, `messageLoss`), `bufferbloat` (`downloadDeltaMs`, `uploadDeltaMs`, `downloadGrade`, `uploadGrade`, `reliability`).

### Equipment Catalog (`src/features/equipment/catalog/equipment.json`)
- Version `1.0.0`, `totalModels: 30` verified models (`EquipmentItem`), containing `interfaces` (WAN/LAN ports), `hardware` (SoC, RAM, Flash), `wireless` (Wi-Fi generation, bands, streams, MIMO), `software` (SQM algorithms, OpenWrt tier, WireGuard, IPv6, VLAN), and `verification` sources.

### Inventory & Topology (`TopologyStoragePayload`, `schemaVersion: 1`)
- **`InventoryDevice`:** `id` (RFC 4122 v4 UUID), `name`, `category`, `isGateway`, `evidenceState` (`user-confirmed` | `lease-recorded-active` | `lease-recorded-expired` | `inferred-gateway`), `interfaces[]`, `network` (`primaryIp`, `maskedMac`, `macVendorOUI`, `hostname`, `leaseExpiry`), `provenance` (`source`, `confidence`), `createdAt`, `updatedAt`.
- **`TopologyLink`:** `id` (UUID), `sourceDeviceId`, `targetDeviceId`, `medium` (`ethernet` | `wifi` | `fiber` | `virtual`), `relationshipType` (`physical-cable` | `wireless-uplink` | `logical-link`), `linkSpeedMbps`, `provenance`.
- **JSON Export/Import Limits:** Max `500` devices, max `256 KB` import file size, `schemaVersion === 1`, strict validation rejecting duplicate device/link IDs, unknown endpoints, self-loops, and duplicate identical links while preserving valid graph cycles.

### Go Server In-Memory Session (`SessionState` & `SessionClaims`)
- `SessionID` (UUID), `Subnet` (16-char salted SHA-256 hash of `/24` or `/64`), `CreatedAt`, `ExpiresAt` (60s), `MaxDuration` (up to `MAX_DURATION_MS`), `MaxDownBytes`, `MaxUpBytes`, `DownloadedBytes`, `UploadedBytes`, `ActiveWorkers` (max 8).
