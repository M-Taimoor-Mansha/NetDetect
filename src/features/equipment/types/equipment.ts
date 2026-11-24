/**
 * NetDetect Equipment Catalog Types
 * Phase 3 Stage 3.3 Checkpoint 1
 *
 * Defines strongly-typed representations for networking hardware,
 * verified specifications, wireless/wired capabilities, software features,
 * and traceable source verification metadata.
 */

export type VerificationStatus = 'verified' | 'partially_verified' | 'unverified';

export type EquipmentCategory =
  | 'router'
  | 'mesh-system'
  | 'modem'
  | 'gateway'
  | 'switch'
  | 'access-point';

export type WiFiGeneration =
  | 'wifi-4' // 802.11n
  | 'wifi-5' // 802.11ac
  | 'wifi-6' // 802.11ax
  | 'wifi-6e' // 802.11ax 6GHz
  | 'wifi-7' // 802.11be
  | 'none';

export type PortConnectorType = 'rj45' | 'sfp+' | 'coax' | 'dsl' | 'combo';

export interface EthernetPortConfig {
  speedMbps: number; // e.g. 1000, 2500, 10000
  count: number;
  type: PortConnectorType;
  role?: 'wan' | 'lan' | 'wan-lan-auto' | 'lan-sfp+' | 'wan-sfp+';
}

export interface NetworkInterfaceConfig {
  wanPorts: Array<{
    speedMbps: number;
    type: PortConnectorType;
  }>;
  lanPorts: Array<{
    speedMbps: number;
    count: number;
    type: PortConnectorType;
  }>;
  wanLanAutoSensing?: boolean;
  linkAggregationSupported?: boolean;
}

export interface HardwareSpecs {
  socManufacturer: string | 'unknown';
  socModel: string | 'unknown';
  cpuArchitecture?: string | 'unknown';
  cpuCores: number | null;
  cpuClockMhz: number | null;
  ramMb: number | null;
  flashMb: number | null;
  usbPorts?: Array<{
    standard: 'usb-2.0' | 'usb-3.0' | 'usb-3.2' | 'usb-c';
    count: number;
  }>;
}

export interface WirelessBandConfig {
  band: '2.4GHz' | '5GHz' | '5GHz-1' | '5GHz-2' | '6GHz';
  maxPhyRateMbps: number;
  channelWidthMhz: number[];
  spatialStreams: '1x1' | '2x2' | '3x3' | '4x4' | '8x8' | 'unknown';
}

export interface WirelessSpecs {
  generation: WiFiGeneration;
  bands: Array<'2.4GHz' | '5GHz' | '6GHz'>;
  bandConfigs: WirelessBandConfig[];
  maxTheoreticalPhyMbps: number;
  testedRealWorldThroughputMbps?: {
    closeRange1m?: number;
    midRange5m?: number;
    wallObstruction10m?: number;
  } | null;
  mimo: {
    muMimo: boolean | 'unknown';
    ofdma: boolean | 'unknown';
    beamforming: boolean | 'unknown';
  };
  security: {
    wpa2: boolean;
    wpa3: boolean;
  };
  meshSupport: {
    supported: boolean;
    ecosystem?: string; // e.g. "AiMesh", "EasyMesh", "OneMesh", "Deco", "UniFi", "eero TrueMesh", "FRITZ!Mesh"
  };
  dfsSupported: boolean | 'unknown';
}

export interface SoftwareCapabilities {
  firmwareEcosystem: string; // e.g. "AsusWRT", "OpenWrt", "UniFi OS", "FRITZ!OS", "eeroOS"
  sqmSupport: {
    capable: boolean | 'unknown';
    algorithmsSupported: Array<'cake' | 'fq_codel' | 'pie'>;
    maxSqmThroughputMbps?: number | null;
  };
  openSourceFirmwareSupport: {
    openwrt: 'official' | 'community' | 'unsupported' | 'unknown';
    ddwrt: 'supported' | 'unsupported' | 'unknown';
  };
  vpnSupport: {
    wireguardServer: boolean | 'unknown';
    wireguardClient: boolean | 'unknown';
    openVpnServer: boolean | 'unknown';
    openVpnClient: boolean | 'unknown';
  };
  ipv6Supported: boolean;
  vlanSupported: boolean | 'unknown';
  guestNetworkSupported: boolean;
  knownVulnerabilities?: Array<{
    cveId: string;
    description: string;
    mitigation: string;
  }>;
}

export type SourceType =
  | 'manufacturer-specs'
  | 'manufacturer-datasheet'
  | 'fcc-filing'
  | 'openwrt-toh'
  | 'lab-test-report'
  | 'regulatory-filing';

export interface SourceReference {
  title: string;
  url: string;
  publisher: string;
  type: SourceType;
  verifiedDate: string; // ISO 8601 YYYY-MM-DD
  supportedFields: string[]; // e.g. ["hardware", "interfaces", "wireless", "sqm"]
}

export interface VerificationMetadata {
  status: VerificationStatus;
  verificationDate: string; // ISO 8601 YYYY-MM-DD
  confidence: 'high' | 'medium' | 'low';
  verifiedBy: string;
}

export interface EquipmentItem {
  id: string; // Unique slug, e.g. "asus-rt-ax86u-pro"
  manufacturer: string;
  model: string;
  hardwareRevision: string | null;
  regionVariant: string | null;
  category: EquipmentCategory;
  releaseYear: number | null;
  msrpUsd: number | null;
  description: string;
  interfaces: NetworkInterfaceConfig;
  hardware: HardwareSpecs;
  wireless: WirelessSpecs;
  software: SoftwareCapabilities;
  sources: SourceReference[];
  verification: VerificationMetadata;
  knownLimitations: string[];
  lastVerifiedDate: string; // ISO 8601 YYYY-MM-DD
}

export interface EquipmentCatalog {
  version: string;
  lastUpdated: string;
  totalModels: number;
  models: EquipmentItem[];
}

