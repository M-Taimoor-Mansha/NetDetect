# NetDetect Phase 3: Data & API Design Specification
## Comprehensive Schemas, Contracts, and Protocol Interfaces

---

## 1. Overview & Data Philosophy

NetDetect’s data architecture enforces:
1. **Stateless Core with In-Memory Session Quotas:** The Go server maintains no disk database; all quota enforcement runs in RAM via `session.Tracker`.
2. **Client-Side Verified Schemas:** All equipment catalogs, diagnostic inference rules, and recommendation constraints are typed TypeScript data structures bundled and parsed locally.
3. **Rigorous Data Quality & Unverified Handling:** Missing technical specs are explicitly typed as nullable or `'unknown'`—never invented.

---

## 2. Equipment Catalog Schemas

The static equipment database is typed via TypeScript interfaces in `src/features/equipment/types/equipment.ts`:

```typescript
export type VerificationStatus = 'verified' | 'unverified' | 'community-reported';

export type EquipmentCategory = 
  | 'router' 
  | 'mesh-system' 
  | 'modem' 
  | 'gateway' 
  | 'switch' 
  | 'access-point';

export type WiFiGeneration = 'wifi-4' | 'wifi-5' | 'wifi-6' | 'wifi-6e' | 'wifi-7' | 'none';

export interface NetworkInterfaceConfig {
  wanPorts: Array<{
    speedMbps: number; // e.g. 1000, 2500, 10000
    type: 'rj45' | 'sfp+' | 'coax' | 'dsl';
  }>;
  lanPorts: Array<{
    speedMbps: number;
    count: number;
    type: 'rj45' | 'sfp+';
  }>;
}

export interface HardwareSpecs {
  socManufacturer: string | 'unknown'; // e.g. "Broadcom", "Qualcomm", "MediaTek"
  socModel: string | 'unknown';
  cpuCores: number | null;
  cpuClockMhz: number | null;
  ramMb: number | null;
  flashMb: number | null;
}

export interface WirelessSpecs {
  generation: WiFiGeneration;
  bands: Array<'2.4GHz' | '5GHz' | '6GHz'>;
  mimoStreams: {
    band24: '1x1' | '2x2' | '3x3' | '4x4' | 'unknown';
    band50?: '2x2' | '3x3' | '4x4' | '8x8' | 'unknown';
    band60?: '2x2' | '4x4' | 'unknown';
  };
  maxTheoreticalPhyMbps: number;
  testedRealWorldThroughputMbps?: {
    closeRange1m?: number;
    midRange5m?: number;
    wallObstruction10m?: number;
  };
}

export interface SoftwareCapabilities {
  sqmSupport: {
    capable: boolean | 'unknown';
    algorithmsSupported: Array<'cake' | 'fq_codel' | 'pie'>;
    maxSqmThroughputMbps?: number | null;
  };
  openSourceFirmwareSupport: {
    openwrt: 'official' | 'community' | 'unsupported' | 'unknown';
    ddwrt: 'supported' | 'unsupported' | 'unknown';
  };
  knownVulnerabilities?: Array<{
    cveId: string;
    description: string;
    mitigation: string;
  }>;
}

export interface EquipmentItem {
  id: string; // e.g. "asus-rt-ax86u-pro"
  manufacturer: string;
  model: string;
  hardwareRevision?: string;
  category: EquipmentCategory;
  releaseYear: number;
  msrpUsd?: number | null;
  interfaces: NetworkInterfaceConfig;
  hardware: HardwareSpecs;
  wireless: WirelessSpecs;
  software: SoftwareCapabilities;
  sourceUrls: string[]; // URLs of verified datasheets or FCC filings
  verificationDate: string; // ISO 8601 YYYY-MM-DD
  verificationStatus: VerificationStatus;
}
```

---

## 3. Bufferbloat & Loaded Latency Schemas

Captures detailed latency distributions across unloaded, download-loaded, and upload-loaded states:

```typescript
export type BufferbloatGrade = 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';

export type BufferbloatReliability = 
  | 'reliable' 
  | 'unreliable-tab-backgrounded' 
  | 'insufficient-samples' 
  | 'server-congested';

export interface LatencyDistribution {
  minMs: number;
  p25Ms: number;
  medianMs: number;
  p75Ms: number;
  p90Ms: number;
  p95Ms: number;
  maxMs: number;
  validSampleCount: number;
}

export interface BufferbloatDirectionResult {
  loadedLatency: LatencyDistribution;
  deltaLatencyMedianMs: number; // loaded.median - baseline.median
  deltaLatencyP90Ms: number;    // loaded.p90 - baseline.median
  jitterMs: number;
  packetLossPercent: number;
  sustainedThroughputMbps: number;
  sampleCount: number;
}

export interface BufferbloatResult {
  overallGrade: BufferbloatGrade; // NetDetect heuristic grade based on worst-case delta
  baselineLatency: LatencyDistribution;
  downloadPhase: BufferbloatDirectionResult;
  uploadPhase: BufferbloatDirectionResult;
  worstCaseDeltaMs: number; // max(download.deltaLatencyMedianMs, upload.deltaLatencyMedianMs)
  reliability: BufferbloatReliability;
  timestamp: string;
  sqmRecommended: boolean;
  explanationKey: string;
}
```

---

## 4. Troubleshooting Inference Engine Schemas

Maps diagnostic telemetry to 12 deterministic network problem profiles:

```typescript
export type ProblemProfileId = 
  | 'severe-uplink-bufferbloat'
  | 'severe-downlink-bufferbloat'
  | 'fast-ethernet-100mbps-bottleneck'
  | 'wifi-rf-interference'
  | 'upstream-choke-ack-starvation'
  | 'suboptimal-peering-distance'
  | 'severe-packet-loss'
  | 'local-device-cpu-throttling'
  | 'dns-resolver-latency'
  | 'half-duplex-link-degradation'
  | 'intermittent-link-drop'
  | 'healthy-connection';

export type DiagnosisStatus = 'confirmed' | 'suspected' | 'undetermined';

export interface DiagnosticEvidenceItem {
  metricName: string;
  measuredValue: string;
  thresholdExpected: string;
  isAnomaly: boolean;
}

export interface RemediationStep {
  stepNumber: number;
  titleKey: string;
  descriptionKey: string;
  actionType: 'router-setting' | 'physical-cable' | 'wifi-repositioning' | 'dns-change' | 'isp-inquiry';
  estimatedEffortMinutes: number;
  isZeroCost: boolean;
}

export interface ProblemDiagnosis {
  id: ProblemProfileId;
  status: DiagnosisStatus;
  confidencePercent: number; // 0 to 100
  titleKey: string;
  measuredEvidence: DiagnosticEvidenceItem[];
  inferredExplanationKey: string;
  possibleCauses: string[];
  remediationSteps: RemediationStep[];
  hardwareUpgradeRelevant: boolean;
}
```

---

## 5. Assisted User Network Inventory Schemas

```typescript
export interface LanDeviceNode {
  id: string;
  maskedMac: string; // e.g. "E4:5F:01:XX:XX:XX"
  assignedIp: string; // e.g. "192.168.1.105"
  hostname: string;
  deviceType: 'pc' | 'phone' | 'smart-tv' | 'iot' | 'access-point' | 'switch' | 'gateway' | 'unknown';
  source: 'manual' | 'dhcp-import' | 'openwrt-import';
}

export interface WebRtcCandidateDiagnostic {
  candidateType: 'host' | 'srflx' | 'relay';
  protocol: 'udp' | 'tcp';
  networkTypeHint: 'rfc1918-private' | 'public-ip' | 'mdns-obfuscated';
  diagnosticNote: string; // e.g. "Direct UDP connection established without NAT relay"
}

export interface NetworkInventoryState {
  gatewayModel?: string;
  nodes: LanDeviceNode[];
  candidateDiagnostics: WebRtcCandidateDiagnostic[];
  lastImportedTimestamp?: string;
}
```

---

## 6. Go Measurement Server API Specifications

### 6.1 Handshake & Session Registration
* **Endpoint:** `POST /api/v1/session`
* **Request:**
```json
{
  "tier": "standard"
}
```
* **Response (200 OK):**
```json
{
  "token": "eyJhbGciOi...[HMAC-SHA256]",
  "expires_in": 60,
  "max_download_bytes": 104857600,
  "max_upload_bytes": 52428800,
  "max_duration_ms": 10000
}
```

### 6.2 Concurrent WebRTC Offer
* **Endpoint:** `POST /api/v1/webrtc/offer`
* **Headers:** `X-NetDetect-Token: <HMAC_TOKEN>`
* **Constraints:** DataChannel must have `ordered: false` and `maxRetransmits: 0`. Request body capped at 64 KB.
