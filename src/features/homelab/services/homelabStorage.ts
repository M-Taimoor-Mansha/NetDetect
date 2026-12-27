import {
  TOPOLOGY_CONSTANTS,
  type InventoryDevice,
  type TopologyLink,
} from '../../topology/types/inventory.ts';
import { validateInventoryDevice } from '../../topology/models/deviceFactory.ts';
import { validateLink } from '../../topology/models/linkModeler.ts';
import {
  isLocalStorageAvailable,
  isPersistenceEnabled,
  saveTopology,
} from '../../topology/services/inventoryStorage.ts';
import type { HomeLabImportPreview, HomeLabMapExport, MapGroup, MapGroupCategory } from '../types.ts';

export const HOMELAB_GROUPS_STORAGE_KEY = 'netdetect_homelab_groups';
export const HOMELAB_SCHEMA_VERSION = 1;
const VALID_GROUP_CATEGORIES: readonly MapGroupCategory[] = [
  'network',
  'compute',
  'containers',
  'storage',
  'smart-home',
  'custom',
];

export function validateMapGroup(group: unknown): { valid: boolean; error?: string } {
  if (!group || typeof group !== 'object') {
    return { valid: false, error: 'Group must be a non-null object.' };
  }
  const g = group as Partial<MapGroup>;
  if (typeof g.id !== 'string' || g.id.trim().length === 0) {
    return { valid: false, error: 'Group id must be a non-empty string.' };
  }
  if (typeof g.name !== 'string' || g.name.trim().length === 0) {
    return { valid: false, error: 'Group name must be a non-empty string.' };
  }
  if (!g.category || !VALID_GROUP_CATEGORIES.includes(g.category)) {
    return { valid: false, error: `Invalid group category: ${String(g.category)}` };
  }
  if (
    typeof g.x !== 'number' ||
    typeof g.y !== 'number' ||
    typeof g.width !== 'number' ||
    typeof g.height !== 'number' ||
    !Number.isFinite(g.x) ||
    !Number.isFinite(g.y) ||
    !Number.isFinite(g.width) ||
    !Number.isFinite(g.height) ||
    g.width <= 0 ||
    g.height <= 0
  ) {
    return { valid: false, error: `Group ${g.name} has invalid coordinates or dimensions.` };
  }
  return { valid: true };
}

export function saveHomeLabGroups(groups: MapGroup[]): { success: boolean; error?: string } {
  if (!isPersistenceEnabled()) {
    return { success: false, error: 'Persistence is disabled.' };
  }
  if (!isLocalStorageAvailable()) {
    return { success: false, error: 'localStorage is unavailable.' };
  }
  try {
    for (const g of groups) {
      const check = validateMapGroup(g);
      if (!check.valid) {
        return { success: false, error: check.error };
      }
    }
    const serialized = JSON.stringify({
      schemaVersion: HOMELAB_SCHEMA_VERSION,
      savedAt: new Date().toISOString(),
      groups,
    });
    window.localStorage.setItem(HOMELAB_GROUPS_STORAGE_KEY, serialized);
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to save groups.',
    };
  }
}

export function loadHomeLabGroups(): MapGroup[] {
  if (!isPersistenceEnabled() || !isLocalStorageAvailable()) return [];
  try {
    const raw = window.localStorage.getItem(HOMELAB_GROUPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { schemaVersion?: number; groups?: unknown[] };
    if (parsed.schemaVersion !== HOMELAB_SCHEMA_VERSION || !Array.isArray(parsed.groups)) {
      return [];
    }
    return parsed.groups.filter((g): g is MapGroup => validateMapGroup(g).valid);
  } catch {
    return [];
  }
}

export function saveFullHomeLabMap(
  devices: InventoryDevice[],
  links: TopologyLink[],
  groups: MapGroup[]
): { success: boolean; error?: string } {
  const topoRes = saveTopology(devices, links);
  if (!topoRes.success) return topoRes;
  return saveHomeLabGroups(groups);
}

export function clearAllHomeLabStorage(): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    window.localStorage.removeItem(TOPOLOGY_CONSTANTS.STORAGE_KEY_DEVICES);
    window.localStorage.removeItem(TOPOLOGY_CONSTANTS.STORAGE_KEY_LINKS);
    window.localStorage.removeItem(HOMELAB_GROUPS_STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

export function exportHomeLabMapJson(
  devices: InventoryDevice[],
  links: TopologyLink[],
  groups: MapGroup[]
): string {
  const payload: HomeLabMapExport = {
    schemaVersion: HOMELAB_SCHEMA_VERSION,
    mapType: 'netdetect-homelab-map',
    exportedAt: new Date().toISOString(),
    devices,
    links,
    groups,
  };
  return JSON.stringify(payload, null, 2);
}

export function validateAndParseHomeLabImport(rawText: string): HomeLabImportPreview {
  const emptyFail = (errors: string[]): HomeLabImportPreview => ({
    valid: false,
    errors,
    devices: [],
    links: [],
    groups: [],
  });

  if (typeof rawText !== 'string' || rawText.trim().length === 0) {
    return emptyFail(['Import file is empty.']);
  }

  const byteLength = new TextEncoder().encode(rawText).byteLength;
  if (byteLength > TOPOLOGY_CONSTANTS.MAX_FILE_IMPORT_SIZE_BYTES) {
    return emptyFail([
      `Import exceeds the maximum allowed size of ${TOPOLOGY_CONSTANTS.MAX_FILE_IMPORT_SIZE_BYTES / 1024} KB.`,
    ]);
  }

  const lower = rawText.toLowerCase();
  if (
    lower.includes('"password"') ||
    lower.includes('"psk_"') ||
    lower.includes('"private_key"') ||
    lower.includes('"secret"')
  ) {
    return emptyFail(['Import rejected: contains prohibited credential or secret fields.']);
  }

  let parsed: Partial<HomeLabMapExport>;
  try {
    parsed = JSON.parse(rawText) as Partial<HomeLabMapExport>;
  } catch {
    return emptyFail(['Invalid JSON syntax.']);
  }

  if (!parsed || typeof parsed !== 'object') {
    return emptyFail(['Import root must be a JSON object.']);
  }

  if (parsed.schemaVersion !== HOMELAB_SCHEMA_VERSION) {
    return emptyFail([`Unsupported schemaVersion: ${String(parsed.schemaVersion)}`]);
  }

  if (!Array.isArray(parsed.devices) || !Array.isArray(parsed.links)) {
    return emptyFail(['Import must contain devices and links arrays.']);
  }

  if (parsed.devices.length > TOPOLOGY_CONSTANTS.MAX_INVENTORY_DEVICES) {
    return emptyFail([
      `Import exceeds maximum limit of ${TOPOLOGY_CONSTANTS.MAX_INVENTORY_DEVICES} devices.`,
    ]);
  }

  const errors: string[] = [];
  const seenDeviceIds = new Set<string>();
  const validDevices: InventoryDevice[] = [];

  for (const dev of parsed.devices) {
    const check = validateInventoryDevice(dev);
    if (!check.valid) {
      errors.push(...check.errors);
      continue;
    }
    const typed = dev as InventoryDevice;
    if (seenDeviceIds.has(typed.id)) {
      errors.push(`Duplicate device ID in import: ${typed.id}`);
      continue;
    }
    seenDeviceIds.add(typed.id);
    validDevices.push(typed);
  }

  const validGroups: MapGroup[] = [];
  const rawGroups = Array.isArray(parsed.groups) ? parsed.groups : [];
  for (const grp of rawGroups) {
    const check = validateMapGroup(grp);
    if (!check.valid) {
      errors.push(check.error ?? 'Invalid group entry.');
      continue;
    }
    validGroups.push(grp as MapGroup);
  }

  const validLinks: TopologyLink[] = [];
  for (const lnk of parsed.links) {
    if (!lnk || typeof lnk !== 'object') {
      errors.push('Link entry must be an object.');
      continue;
    }
    const typedLink = lnk as TopologyLink;
    if (!seenDeviceIds.has(typedLink.sourceDeviceId) || !seenDeviceIds.has(typedLink.targetDeviceId)) {
      errors.push(`Link ${typedLink.id ?? 'unknown'} references a missing device ID.`);
      continue;
    }
    const linkCheck = validateLink(typedLink, validLinks);
    if (!linkCheck.valid) {
      errors.push(linkCheck.error ?? 'Invalid link.');
      continue;
    }
    validLinks.push(typedLink);
  }

  if (errors.length > 0) {
    return emptyFail(errors.slice(0, 8));
  }

  return {
    valid: true,
    errors: [],
    devices: validDevices,
    links: validLinks,
    groups: validGroups,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : undefined,
  };
}
