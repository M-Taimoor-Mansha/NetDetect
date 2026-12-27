/**
 * NetDetect Device Factory and Validation Model
 * Phase 3 Stage 3.5 Checkpoint 2
 *
 * Implements deterministic device creation, cryptographic UUID generation,
 * property sanitization, and security invariant validation.
 */

import {
  VALID_DEVICE_CATEGORIES,
  type InventoryDevice,
  type NetworkDeviceCategory,
  type DeviceEvidenceState,
  type DeviceInterface,
  type ManualDeviceStatus,
} from '../types/inventory.ts';
import type { DataProvenance } from '../types/provenance.ts';
import {
  sanitizeHostname,
  validateIpAddress,
  maskMacAddress,
} from '../../equipment/parsers/sanitizers.ts';

/**
 * Generates an RFC 4122 v4 compliant UUID using standard Web Crypto API
 * with safe math fallback for isolated headless runtime environments.
 */
export function generateStableUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }

  // Fallback RFC 4122 v4
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export interface CreateDeviceParams {
  id?: string;
  name: string;
  category?: NetworkDeviceCategory;
  isGateway?: boolean;
  evidenceState?: DeviceEvidenceState;
  provenance: DataProvenance;
  primaryIp?: string | null;
  subnet?: string | null;
  rawMac?: string | null;
  maskedMac?: string | null;
  macVendorOUI?: string | null;
  hostname?: string | null;
  hostnameIsUncertain?: boolean;
  leaseExpiry?: string | null;
  manufacturer?: string | null;
  model?: string | null;
  catalogModelId?: string | null;
  isCatalogVerified?: boolean;
  interfaces?: DeviceInterface[];
  uiPosition?: { x: number; y: number };
  customNotes?: string;
  description?: string;
  managementUrl?: string | null;
  networkAssignment?: string | null;
  groupId?: string | null;
  manualStatus?: ManualDeviceStatus;
}

/**
 * Sanitizes an optional management URL, allowing only http: and https: protocols.
 */
export function sanitizeManagementUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || !rawUrl.trim()) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Creates a fully validated, sanitized InventoryDevice instance.
 */
export function createInventoryDevice(params: CreateDeviceParams): InventoryDevice {
  const id = params.id && params.id.trim().length > 0 ? params.id.trim() : generateStableUuid();
  const name = sanitizeHostname(params.name) ?? params.name.trim();

  // MAC normalization: compute partial mask and OUI if rawMac provided
  let maskedMac = params.maskedMac ?? null;
  let macVendorOUI = params.macVendorOUI ?? null;

  if (params.rawMac) {
    const maskResult = maskMacAddress(params.rawMac);
    maskedMac = maskResult.maskedMac;
    macVendorOUI = maskResult.oui;
  }

  const primaryIp = validateIpAddress(params.primaryIp);
  const hostname = sanitizeHostname(params.hostname);

  const now = new Date().toISOString();

  return {
    id,
    name: name.length > 0 ? name : 'Unnamed Device',
    category: params.category ?? 'other',
    isGateway: params.isGateway ?? false,
    evidenceState: params.evidenceState ?? 'user-confirmed',
    provenance: {
      ...params.provenance,
      importedAt: params.provenance.importedAt ?? now,
    },
    network: {
      primaryIp,
      subnet: params.subnet ?? null,
      maskedMac,
      macVendorOUI,
      hostname,
      hostnameIsUncertain: params.hostnameIsUncertain ?? false,
      leaseExpiry: params.leaseExpiry ?? null,
    },
    hardware: {
      manufacturer: params.manufacturer ?? null,
      model: params.model ?? null,
      catalogModelId: params.catalogModelId ?? null,
      isCatalogVerified: params.isCatalogVerified ?? false,
    },
    interfaces: params.interfaces ? [...params.interfaces] : [],
    uiPosition: params.uiPosition ?? { x: 0, y: 0 },
    customNotes: params.customNotes?.slice(0, 500),
    ...(params.description !== undefined ? { description: params.description.slice(0, 500) } : {}),
    ...(params.managementUrl !== undefined
      ? { managementUrl: sanitizeManagementUrl(params.managementUrl) }
      : {}),
    ...(params.networkAssignment !== undefined
      ? { networkAssignment: params.networkAssignment ? params.networkAssignment.trim().slice(0, 120) : null }
      : {}),
    ...(params.groupId !== undefined ? { groupId: params.groupId } : {}),
    ...(params.manualStatus !== undefined ? { manualStatus: params.manualStatus } : {}),
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Validates whether an unknown object strictly adheres to the InventoryDevice schema.
 */
export function validateInventoryDevice(device: unknown): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!device || typeof device !== 'object') {
    return { valid: false, errors: ['Device must be a non-null object.'] };
  }

  const d = device as Partial<InventoryDevice>;

  if (typeof d.id !== 'string' || d.id.trim().length === 0) {
    errors.push('Device ID must be a non-empty string.');
  }

  if (typeof d.name !== 'string' || d.name.trim().length === 0) {
    errors.push('Device name must be a non-empty string.');
  }

  if (!d.category || !VALID_DEVICE_CATEGORIES.includes(d.category)) {
    errors.push(`Invalid device category: ${String(d.category)}`);
  }

  const validEvidenceStates: DeviceEvidenceState[] = [
    'user-confirmed', 'lease-recorded-active', 'lease-recorded-expired', 'inferred-gateway',
  ];

  if (!d.evidenceState || !validEvidenceStates.includes(d.evidenceState)) {
    errors.push(`Invalid device evidenceState: ${String(d.evidenceState)}`);
  }

  if (!d.provenance || typeof d.provenance !== 'object') {
    errors.push('Device provenance object is missing or invalid.');
  }

  if (!d.network || typeof d.network !== 'object') {
    errors.push('Device network object is missing or invalid.');
  }

  if (!Array.isArray(d.interfaces)) {
    errors.push('Device interfaces must be an array.');
  }

  // Security check: ensure no raw credentials, passwords, or WPA keys leaked
  const serialized = JSON.stringify(device);
  if (
    serialized.includes('password') ||
    serialized.includes('secret') ||
    serialized.includes('psk_') ||
    serialized.includes('private_key')
  ) {
    errors.push('Device payload contains prohibited sensitive credential fields.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
