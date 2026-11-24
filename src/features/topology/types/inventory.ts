/**
 * NetDetect Topology & Inventory Data Models
 * Phase 3 Stage 3.5 Checkpoint 2
 *
 * Defines strongly typed schemas for devices, interfaces, links, evidence states,
 * and serialization limits.
 */

import type { DataProvenance } from './provenance.ts';

export type NetworkDeviceCategory =
  | 'router'
  | 'switch'
  | 'access-point'
  | 'gateway'
  | 'modem'
  | 'server'
  | 'computer'
  | 'mobile'
  | 'iot-smart-home'
  | 'printer'
  | 'nas'
  | 'other';

export type InterfaceMediumType =
  | 'ethernet'
  | 'wifi-2.4g'
  | 'wifi-5g'
  | 'wifi-6g'
  | 'sfp'
  | 'virtual'
  | 'unknown';

export interface DeviceInterface {
  id: string; // e.g. "if-lan1", "if-wlan0"
  name: string; // e.g. "LAN 1", "5GHz Radio"
  type: InterfaceMediumType;
  macAddress?: string | null; // Masked per privacy settings (e.g. "00:14:22:XX:XX:XX")
  ipAddress?: string | null;
  speedMbps?: number | null;
  vlanId?: number | null;
  connectedToDeviceId?: string | null;
  connectedToInterfaceId?: string | null;
}

/**
 * Explicit evidence state for a device entry in inventory.
 * Strictly separates confirmed devices from passive lease logs.
 */
export type DeviceEvidenceState =
  | 'user-confirmed'
  | 'lease-recorded-active'
  | 'lease-recorded-expired'
  | 'inferred-gateway';

export interface InventoryDevice {
  id: string; // Cryptographically random UUID v4
  name: string; // User-assigned name or sanitized hostname
  category: NetworkDeviceCategory;
  isGateway: boolean; // Flag indicating if device acts as default gateway/router
  evidenceState: DeviceEvidenceState;
  provenance: DataProvenance;
  network: {
    primaryIp: string | null;
    subnet: string | null; // e.g. "192.168.1.0/24"
    maskedMac: string | null; // Masked (e.g. "00:14:22:XX:XX:XX") or fully masked
    macVendorOUI: string | null;
    hostname: string | null;
    hostnameIsUncertain: boolean; // Always true for DHCP/mDNS hostnames
    leaseExpiry?: string | null; // ISO 8601 string if imported from DHCP
  };
  hardware: {
    manufacturer: string | null;
    model: string | null;
    catalogModelId: string | null; // Linked to Stage 3.3 catalog if matched
    isCatalogVerified: boolean;
  };
  interfaces: DeviceInterface[];
  uiPosition: {
    x: number;
    y: number;
  };
  customNotes?: string;
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
}

export type LinkRelationshipType =
  | 'physical-cable'
  | 'wireless-association'
  | 'logical-subnet'
  | 'inferred-gateway';

export type LinkMedium =
  | 'ethernet'
  | 'wifi'
  | 'fiber'
  | 'virtual'
  | 'unknown';

export interface TopologyLink {
  id: string; // UUID v4
  sourceDeviceId: string;
  sourceInterfaceId?: string | null;
  targetDeviceId: string;
  targetInterfaceId?: string | null;
  relationshipType: LinkRelationshipType;
  medium: LinkMedium;
  linkSpeedMbps?: number | null;
  isRedundantCycle?: boolean; // Set true when link participates in a graph cycle/loop
  provenance: {
    source: 'manual' | 'imported-config' | 'inferred';
    confidence: 'confirmed-by-user' | 'imported-config' | 'inferred';
  };
  notes?: string;
}

export const TOPOLOGY_CONSTANTS = {
  CURRENT_SCHEMA_VERSION: 1,
  MAX_INVENTORY_DEVICES: 500,
  MAX_FILE_IMPORT_SIZE_BYTES: 256 * 1024, // 256 KB hard cap
  STORAGE_KEY_DEVICES: 'netdetect_topology_devices',
  STORAGE_KEY_LINKS: 'netdetect_topology_links',
  STORAGE_KEY_SETTINGS: 'netdetect_topology_settings',
} as const;
