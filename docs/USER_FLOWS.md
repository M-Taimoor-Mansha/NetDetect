# NetDetect — User Flows (`USER_FLOWS.md`)

---

## 1. Live Diagnostics & Troubleshooting Flow

```mermaid
flowchart TD
  Start["Homepage / Diagnostics Section"] --> CheckNode{"VITE_NETDETECT_NODE_URL configured?"}
  CheckNode -- "No (Production)" --> Unconfigured["Show 'Measurement Node Required' & disable Start"]
  CheckNode -- "Yes" --> RunTest["Start Diagnostic Run (HTTP RTT -> Session -> DL -> UL -> WebRTC)"]
  RunTest -- "User Cancels" --> Cancelled["Abort Workers & WebRTC, close streams"]
  RunTest -- "429 / 503 / Unreachable" --> ErrorState["Show truthful error + Retry-After"]
  RunTest -- "Completed / Partial" --> Results["Display Metrics, Readiness Score, Bufferbloat Grade & Local History"]
  Results --> Troubleshoot["Evaluate 12 Profiles in TroubleshootingView"]
  Results --> Advisor["Pass Actionable Findings to Smart Equipment Advisor"]
```

1. **Homepage & Navigation:** Users inspect passive browser telemetry (`ConnectionInfoBar`) and navigate via desktop navbar, mobile drawer, or footer links (`#diagnostics`, `#equipment`, `#network-monitor`, `#troubleshooting`, `#privacy`, `#faq`).
2. **Diagnostics Modal (`DiagnosticsDashboardModal`):** While a test is active (`testBusy === true`), backdrop clicks, `Escape`, and the close button are locked to prevent accidental interruption; focus returns to the trigger on close.
3. **Troubleshooting (`TroubleshootingView`):** Evaluates the report across 12 canonical profiles, optionally incorporating `userContext` (`connectionMode`, `subscribedTierDownMbps`, `reportedSymptom` as non-measured `user-reported` context). Users can inspect criteria (`EvidenceInspector`), check off remediation steps (`RemediationChecklist`), and save local-only feedback (`FeedbackWidget`).

---

## 2. Equipment Catalog, Config Inspector & Smart Advisor

1. **Equipment Catalog (`EquipmentCatalogGrid`):** Search, filter (category, manufacturer, Wi-Fi gen, SQM), sort, inspect specs (`SpecDrawer`), and compare up to 3 models side-by-side (`EquipmentCompareModal`).
2. **Private Config Inspector (`ConfigInspectionView`):** Paste or upload OpenWrt UCI / DHCP / generic config (`<= 256 KB`, `<= 5,000` lines). Parsed locally in a Web Worker (`8,000 ms` timeout) with MAC masking (`OUI:XX:XX:XX`) and credential scrubbing.
3. **Smart Equipment Advisor (`AdvisorWizard`):** 4-step wizard combining user requirements, current hardware specs (catalog or custom), preferences, and verified diagnostic findings (cleared automatically when a new diagnostic run starts).

---

## 3. Network Monitor Preview, Inventory & Topology Mapper

1. **Network Monitor Preview (`NetworkMonitorPreview`):** Explicitly labeled simulated UI prototype (`SIMULATED NODE`) allowing search/filtering of sample devices and drawer inspection (`Escape` or close button; clipboard copy with error handling).
2. **Inventory & Topology (`TopologySection`):**
   - Persistence is **disabled by default** (`Memory-Only`). Users can opt in via Storage Settings (`InventoryPersistenceControl`), purge all local data, or export/import validated `.json` topology backups (with pre-apply confirmation).
   - Users add/edit/delete UUID devices, stage router config imports (`ImportStagingModal`), drag nodes on the SVG canvas, pan/zoom/fit-to-view, and create/edit/delete links (physical cables require explicit confirmation; self-loops and duplicates are rejected; valid cycles are preserved).

---

## 4. Language Switching & RTL Flow

- Selecting `العربية` (`ar`) or `اردو` (`ur`) updates `<html lang="..." dir="rtl">`, mirrors logical layout (`ms-*`/`me-*`), preserves `<bdi>` LTR isolation for technical values, and persists preference in `localStorage` (`netdetect_locale`). Browser back/forward navigation preserves SPA state.

## 5. HomeLab Map Studio Flow

- Users switch to **HomeLab Map Studio** inside the Topology & Inventory tab (or open `?view=homelab` / `#homelab-studio`), start from a blank canvas or sample template, add/edit/duplicate/group nodes and physical/logical connections, inspect/edit details, and optionally export or import `schemaVersion: 1` JSON maps with preview confirmation.

## 6. Theme Switching Flow

- Users can switch between `Light`, `Dark`, and `System` from the `ThemeSwitcher` menu in the navigation bar without reloading or losing active form, HomeLab map, or donation state; `System` reacts automatically to OS `prefers-color-scheme` changes.
