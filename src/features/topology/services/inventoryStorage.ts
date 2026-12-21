/**
 * NetDetect Topology Inventory Storage Service
 * Phase 3 Stage 3.5 Checkpoint 2
 *
 * Implements privacy-first, opt-in local storage with schema versioning,
 * quota protection, corruption handling, and export sanitization.
 */

import {
  TOPOLOGY_CONSTANTS,
  type InventoryDevice,
  type TopologyLink,
} from '../types/inventory.ts';
import { validateInventoryDevice } from '../models/deviceFactory.ts';

export interface TopologyStoragePayload {
  schemaVersion: number;
  savedAt: string;
  devices: InventoryDevice[];
  links: TopologyLink[];
}

export interface StorageSettings {
  persistenceEnabled: boolean;
}

/**
 * Checks whether localStorage is available and writable in the current browsing context.
 */
export function isLocalStorageAvailable(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) {
    return false;
  }
  try {
    const testKey = '__nd_topology_storage_test__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

/**
 * Checks whether the user has explicitly opted into local persistence.
 * Defaults to false (in-memory session only).
 */
export function isPersistenceEnabled(): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    const raw = window.localStorage.getItem(TOPOLOGY_CONSTANTS.STORAGE_KEY_SETTINGS);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<StorageSettings>;
    return Boolean(parsed.persistenceEnabled);
  } catch {
    return false;
  }
}

/**
 * Updates the user's local persistence preference.
 */
export function setPersistenceEnabled(enabled: boolean): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    const settings: StorageSettings = { persistenceEnabled: enabled };
    window.localStorage.setItem(TOPOLOGY_CONSTANTS.STORAGE_KEY_SETTINGS, JSON.stringify(settings));

    // If disabled, purge previously persisted topology records from storage
    if (!enabled) {
      window.localStorage.removeItem(TOPOLOGY_CONSTANTS.STORAGE_KEY_DEVICES);
      window.localStorage.removeItem(TOPOLOGY_CONSTANTS.STORAGE_KEY_LINKS);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Saves current devices and links to localStorage IF persistence is opted into.
 * Enforces maximum device limit (500) and strips any sensitive leaks.
 */
export function saveTopology(
  devices: InventoryDevice[],
  links: TopologyLink[]
): { success: boolean; error?: string } {
  if (!isPersistenceEnabled()) {
    return { success: false, error: 'Persistence is disabled by user. Operating in session memory only.' };
  }

  if (devices.length > TOPOLOGY_CONSTANTS.MAX_INVENTORY_DEVICES) {
    return {
      success: false,
      error: `Device limit exceeded: Inventory contains ${devices.length} devices, exceeding the safe limit of ${TOPOLOGY_CONSTANTS.MAX_INVENTORY_DEVICES}.`,
    };
  }

  try {
    // Validate all devices before saving
    for (const dev of devices) {
      const val = validateInventoryDevice(dev);
      if (!val.valid) {
        return { success: false, error: `Validation failure on device ${dev.id}: ${val.errors.join(', ')}` };
      }
    }

    const payload: TopologyStoragePayload = {
      schemaVersion: TOPOLOGY_CONSTANTS.CURRENT_SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      devices,
      links,
    };

    const serialized = JSON.stringify(payload);

    // Security invariant: never persist passwords or credentials
    if (serialized.includes('password') || serialized.includes('secret') || serialized.includes('private_key')) {
      return { success: false, error: 'Security violation: Serialized topology payload contains sensitive credentials.' };
    }

    window.localStorage.setItem(TOPOLOGY_CONSTANTS.STORAGE_KEY_DEVICES, serialized);
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Storage quota exceeded or storage write failure.',
    };
  }
}

/**
 * Loads persisted topology records from localStorage with schema and invariant validation.
 */
export function loadTopology(): { devices: InventoryDevice[]; links: TopologyLink[] } | null {
  if (!isPersistenceEnabled()) return null;

  try {
    const raw = window.localStorage.getItem(TOPOLOGY_CONSTANTS.STORAGE_KEY_DEVICES);
    if (!raw) return null;

    const payload = JSON.parse(raw) as Partial<TopologyStoragePayload>;
    if (!payload || payload.schemaVersion !== TOPOLOGY_CONSTANTS.CURRENT_SCHEMA_VERSION) {
      return null; // Reject outdated or incompatible schema versions safely
    }

    if (!Array.isArray(payload.devices) || !Array.isArray(payload.links)) {
      return null;
    }

    // Validate each restored device
    const validDevices: InventoryDevice[] = [];
    for (const item of payload.devices) {
      const val = validateInventoryDevice(item);
      if (val.valid) {
        validDevices.push(item as InventoryDevice);
      }
    }

    const validDeviceIds = new Set(validDevices.map((d) => d.id));
    const validLinks = (payload.links as TopologyLink[]).filter(
      (link) =>
        link &&
        typeof link.id === 'string' &&
        validDeviceIds.has(link.sourceDeviceId) &&
        validDeviceIds.has(link.targetDeviceId) &&
        link.sourceDeviceId !== link.targetDeviceId
    );

    return {
      devices: validDevices,
      links: validLinks,
    };
  } catch {
    return null; // Return clean null on corrupted payload without throwing
  }
}

/**
 * Completely purges all local topology data and settings from localStorage.
 */
export function clearAllTopologyData(): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    window.localStorage.removeItem(TOPOLOGY_CONSTANTS.STORAGE_KEY_DEVICES);
    window.localStorage.removeItem(TOPOLOGY_CONSTANTS.STORAGE_KEY_LINKS);
    window.localStorage.removeItem(TOPOLOGY_CONSTANTS.STORAGE_KEY_SETTINGS);
    return true;
  } catch {
    return false;
  }
}

/**
 * Prepares a sanitized JSON export string of the current topology.
 * Enforces 500-device limit and security redactions.
 */
export function exportTopologyJson(
  devices: InventoryDevice[],
  links: TopologyLink[]
): string {
  if (devices.length > TOPOLOGY_CONSTANTS.MAX_INVENTORY_DEVICES) {
    throw new Error(`Export exceeds maximum safe device cap of ${TOPOLOGY_CONSTANTS.MAX_INVENTORY_DEVICES}.`);
  }

  const payload: TopologyStoragePayload = {
    schemaVersion: TOPOLOGY_CONSTANTS.CURRENT_SCHEMA_VERSION,
    savedAt: new Date().toISOString(),
    devices,
    links,
  };

  const serialized = JSON.stringify(payload, null, 2);

  if (serialized.includes('password') || serialized.includes('secret')) {
    throw new Error('Export blocked: Detected sensitive credentials in serialized payload.');
  }

  return serialized;
}

/**
 * Imports and validates an external topology JSON export file.
 * Enforces strict 256 KB file size cap and schema validation.
 */
export function importTopologyJson(
  rawJson: string
): { devices: InventoryDevice[]; links: TopologyLink[] } {
  const byteLength = new TextEncoder().encode(rawJson).length;
  if (byteLength > TOPOLOGY_CONSTANTS.MAX_FILE_IMPORT_SIZE_BYTES) {
    throw new Error(`Import file size (${(byteLength / 1024).toFixed(1)} KB) exceeds 256 KB limit.`);
  }

  const parsed = JSON.parse(rawJson) as Partial<TopologyStoragePayload>;
  if (!parsed || parsed.schemaVersion !== TOPOLOGY_CONSTANTS.CURRENT_SCHEMA_VERSION) {
    throw new Error('Unsupported or incompatible topology schema version.');
  }

  if (!Array.isArray(parsed.devices) || !Array.isArray(parsed.links)) {
    throw new Error('Malformed topology JSON: devices and links arrays are required.');
  }

  const validDevices: InventoryDevice[] = [];
  const seenDeviceIds = new Set<string>();
  for (const item of parsed.devices) {
    const val = validateInventoryDevice(item);
    if (!val.valid) {
      throw new Error(`Device validation failed: ${val.errors.join(', ')}`);
    }
    const dev = item as InventoryDevice;
    if (seenDeviceIds.has(dev.id)) {
      throw new Error(`Duplicate device ID detected in import: ${dev.id}`);
    }
    seenDeviceIds.add(dev.id);
    validDevices.push(dev);
  }

  const validLinks: TopologyLink[] = [];
  const seenLinkIds = new Set<string>();
  const seenLinkPairs = new Set<string>();
  for (const rawLink of parsed.links) {
    if (!rawLink || typeof rawLink !== 'object') {
      throw new Error('Malformed link entry in topology JSON.');
    }
    const link = rawLink as TopologyLink;
    if (!link.id || typeof link.id !== 'string' || !link.sourceDeviceId || !link.targetDeviceId) {
      throw new Error('Link validation failed: id, sourceDeviceId, and targetDeviceId are required.');
    }
    if (link.sourceDeviceId === link.targetDeviceId) {
      throw new Error(`Invalid self-loop link rejected for device ${link.sourceDeviceId}.`);
    }
    if (!seenDeviceIds.has(link.sourceDeviceId) || !seenDeviceIds.has(link.targetDeviceId)) {
      throw new Error(`Link ${link.id} references unknown device ID.`);
    }
    if (seenLinkIds.has(link.id)) {
      throw new Error(`Duplicate link ID detected in import: ${link.id}`);
    }
    const pairKey = [link.sourceDeviceId, link.targetDeviceId].sort().join('::') + `::${link.medium ?? 'ethernet'}`;
    if (seenLinkPairs.has(pairKey)) {
      throw new Error(`Duplicate identical link detected between ${link.sourceDeviceId} and ${link.targetDeviceId}.`);
    }
    seenLinkIds.add(link.id);
    seenLinkPairs.add(pairKey);
    validLinks.push(link);
  }

  return {
    devices: validDevices,
    links: validLinks,
  };
}
