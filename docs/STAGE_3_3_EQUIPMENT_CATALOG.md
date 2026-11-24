# NetDetect Stage 3.3 Equipment Catalog Documentation
## Verified Hardware Catalog, Data Schema, and Research Standards

**Version:** 1.0.0  
**Phase/Stage:** Phase 3, Stage 3.3, Checkpoint 1  
**Status:** Approved Technical Foundation  

---

## 1. Equipment Catalog Purpose
The NetDetect Equipment Catalog establishes an independently verified, factual repository of consumer and prosumer residential networking hardware. The catalog enables users to:
- Compare technical specifications (CPU, RAM, Ethernet speeds, spatial streams) grounded in manufacturer datasheets and regulatory filings.
- Understand the real-world capabilities and hardware limits of their equipment (such as Smart Queue Management / SQM ceilings or Wi-Fi generation limits).
- Bridge the gap between diagnostic telemetry (e.g., bufferbloat, link speed caps) and their physical hardware without reliance on marketing claims or sponsored affiliate rankings.

---

## 2. Data Model & Field Definitions

The complete data model is defined in `src/features/equipment/types/equipment.ts`:

- **EquipmentItem:**
  - `id`: Stable, lowercase kebab-case slug identifier (e.g., `asus-rt-ax86u-pro`).
  - `manufacturer`: One of `ASUS`, `GL.iNet`, `TP-Link`, `Ubiquiti`, `NETGEAR`, `AVM`, `eero`.
  - `model`: Exact marketing model name.
  - `hardwareRevision`: String specifying hardware revision (e.g., `V2`, `Rev A1`), or `null` if unrevised.
  - `regionVariant`: Market designation (e.g., `Global`, `US`, `EU`), or `null`.
  - `category`: `router`, `mesh-system`, `modem`, `gateway`, `switch`, or `access-point`.
  - `releaseYear`: Calendar year of commercial release.
  - `msrpUsd`: Manufacturer Suggested Retail Price in USD, or `null`.
  - `description`: Concise, factual product summary.
  - `interfaces`: WAN and LAN port configurations (speeds in Mbps, counts, connector types `rj45`, `sfp+`, `coax`, `dsl`).
  - `hardware`: Processor/SoC manufacturer, SoC model, CPU architecture, core count, clock frequency (MHz), RAM (MB), Flash (MB), and USB ports.
  - `wireless`: Wi-Fi generation, supported frequency bands, individual band configurations, maximum theoretical PHY rate, tested real-world throughput, MIMO capabilities, security standards (WPA2/WPA3), mesh support, and DFS certification.
  - `software`: Native firmware ecosystem, SQM support details, open-source firmware status, VPN protocol capabilities, IPv6, VLANs, and guest network support.
  - `sources`: Array of at least two authoritative source citations.
  - `verification`: Status (`verified`, `partially_verified`, `unverified`), verification date, confidence level, and verifying body.
  - `knownLimitations`: Known silicon quirks, thermal behaviors, architectural bottlenecks, and feature constraints.
  - `lastVerifiedDate`: ISO 8601 date (`YYYY-MM-DD`).

---

## 3. JSON Schema Location & Validation Process

- **Schema Location:** `src/features/equipment/catalog/equipmentSchema.json`
- **Catalog Location:** `src/features/equipment/catalog/equipment.json`
- **Validation Engine:** `src/features/equipment/validation/validateCatalog.ts`

### Running Automated Validation
The catalog is automatically validated on every test run:
```bash
# Run the dedicated catalog test suite
node --test src/features/equipment/__tests__/equipmentCatalog.test.ts

# Or run the full NetDetect test suite
npm test
```

Validation guarantees:
- Complete structural conformance against JSON Schema Draft-07 rules.
- Strict slug format and absence of duplicate IDs.
- Minimum of 2 authoritative sources for every entry.
- Prohibition of unknown values converted into zero.
- Rejection of real-world throughput claims that exceed theoretical PHY link rates.

---

## 4. Catalog Source Standards & Quality Policy

Every model included in the catalog must cite at least **two model-specific authoritative sources**:

### Accepted Source Types:
1. `manufacturer-specs`: Official product specification portal published by the device vendor.
2. `manufacturer-datasheet`: Official PDF datasheet, hardware whitepaper, or user manual.
3. `fcc-filing`: Official FCC ID equipment authorization filings, including internal/external teardown photographs and radio frequency test reports.
4. `openwrt-toh`: OpenWrt Table of Hardware (TOH) wiki pages detailing confirmed board configurations, memory sizes, and GPIO assignments.
5. `regulatory-filing`: Official governmental telecommunications filings (e.g., CE/RED in Europe, ISED in Canada).
6. `lab-test-report`: Independent, reproducible third-party lab throughput benchmarks (SmallNetBuilder, Wi-Fi Alliance test events).

### Prohibited Sources:
- Affiliate shopping reviews and commercial blog posts.
- Search engine snippets or AI-generated summaries.
- Unverified user forum claims or speculative threads.
- Copying specifications from a different hardware revision or similar model number.

---

## 5. Verification Methodology

1. **Model Identification:** Establish exact model number, hardware revision, and regional SKU.
2. **Dual-Source Retrieval:** Identify and record at least two independent primary citations.
3. **Field Extraction & Cross-Verification:**
   - Extract interface, processor, memory, and wireless capabilities.
   - If sources conflict, prefer the hardware FCC filing or manufacturer datasheet over marketing copy.
   - If the conflict remains unresolvable, mark the specific field as `unknown` or `null`.
4. **Validation Suite Execution:** Execute `equipmentCatalog.test.ts` to confirm complete automated compliance before merging.

---

## 6. Unknown vs. Unsupported Value Semantics

NetDetect strictly enforces **technical honesty**:
- **Known Supported:** Represented by `true`, a concrete numeric value, or an active configuration object.
- **Known Unsupported:** Represented by `false` or an empty array (e.g., `sqmSupport: { capable: false }`).
- **Unknown or Undocumented:** Represented strictly as `null` (for numbers) or `'unknown'` (for strings/enums). **Never represented as `0` or an empty string.**
- **Not Applicable:** Represented as `null` or empty where a subsystem is absent (e.g., wireless parameters on a headless gateway).

### Theoretical PHY Rates vs. Real-World Throughput
- `maxTheoreticalPhyMbps` stores the theoretical IEEE standard PHY ceiling.
- `testedRealWorldThroughputMbps` stores measured TCP throughput derived from lab benchmarks.
- Theoretical rates and real-world numbers are stored in distinct fields and never compared as if they were equivalent metrics.

---

## 7. Hardware Revision & Regional Variant Handling

- Minor board revisions that do not alter core user-facing capabilities remain on the base model record with an updated `hardwareRevision` note.
- Substantial architectural revisions (e.g., changing from Qualcomm to Broadcom silicon, or doubling RAM) must be codified as a distinct model entry with the revision indicated in the model name (e.g., `asus-rt-ax58u-v2`).
- Regional variants (US vs EU spectrum and power limits) are preserved via the `regionVariant` attribute.

---

## 8. The Six Mandatory Safeguards

1. **Credential & Sensitive Configuration Protection:** Catalog entries and future parsers strictly exclude fields for storing passwords, Wi-Fi pre-shared keys, API tokens, or administrator credentials.
2. **MAC Address Privacy:** Complete hardware MAC addresses are never collected, logged, or queried against external live lookup services.
3. **No Unsupported Device Identity Inference:** NetDetect does not infer router models or hardware identity from arbitrary DHCP hostnames or MAC prefixes.
4. **Model-Specific Technical Evidence:** Specifications must be grounded in device-level documentation; capabilities are never inferred from generic chipset datasheets alone.
5. **Future Parser Isolation & Resource Limits:** Future configuration parsers (Checkpoint 2) will execute strictly in isolated Web Workers capped at 256 KB with zero network access and zero dynamic code execution (`eval`).
6. **Unknown Specifications Remain Unknown:** Missing data remains explicitly missing; gaps are never filled with synthetic defaults or assumptions.

---

## 9. Future Parser Boundaries (Checkpoint 2 Preview)

The configuration file parser is planned for Stage 3.3 Checkpoint 2 and is subject to the following non-negotiable boundaries:
- **Maximum File Size:** 256 KB ($262,144\text{ bytes}$).
- **Thread Isolation:** Dedicated Web Worker execution.
- **Memory Safety:** Sensitive tokens and passwords are scrubbed in the worker before message dispatch.
- **Local-Only Guarantee:** Zero network requests during or after parsing.

---

## 10. Exclusions from Checkpoint 1

Checkpoint 1 is strictly restricted to data modeling, schema, static catalog, and automated verification tests. The following components are intentionally excluded and will be implemented in subsequent checkpoints:
- No file upload dropzones or UI forms.
- No Web Workers or file parsers.
- No catalog search or filtering UI.
- No SpecDrawer or comparison tray UI.
- No new localization translation keys.

---

## 11. Contributor Guide: Adding a Verified Model

1. Open `src/features/equipment/catalog/equipment.json`.
2. Author a new object adhering strictly to the `EquipmentItem` interface.
3. Verify that the `id` slug is unique.
4. Cite at least two valid HTTP/HTTPS source URLs.
5. Record explicit `null` for any unknown specifications.
6. Increment `totalModels` by 1.
7. Run tests to confirm schema validity:
   ```bash
   node --test src/features/equipment/__tests__/equipmentCatalog.test.ts
   ```

