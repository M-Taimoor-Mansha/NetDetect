import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  createInventoryDevice,
  sanitizeManagementUrl,
  validateInventoryDevice,
} from '../../topology/models/deviceFactory.ts';
import {
  createTopologyLink,
  detectGraphCycles,
  validateLink,
} from '../../topology/models/linkModeler.ts';
import { TOPOLOGY_CONSTANTS } from '../../topology/types/inventory.ts';
import { setPersistenceEnabled } from '../../topology/services/inventoryStorage.ts';
import {
  clearAllHomeLabStorage,
  exportHomeLabMapJson,
  loadHomeLabGroups,
  saveFullHomeLabMap,
  validateAndParseHomeLabImport,
  validateMapGroup,
} from '../services/homelabStorage.ts';
import { buildHomeLabTemplate, HOMELAB_TEMPLATES } from '../services/homelabTemplates.ts';
import { HOMELAB_CATEGORY_CATALOG, HOMELAB_CONNECTION_STYLES } from '../services/homelabCatalog.ts';

// Minimal localStorage mock for Node.js environment
function installMockStorage() {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
  (globalThis as Record<string, unknown>).window = { localStorage: mockLocalStorage };
  return store;
}

describe('HomeLab Map Studio Core & Storage', () => {
  beforeEach(() => {
    installMockStorage();
  });

  it('supports all HomeLab node categories and custom node metadata with UUID identity', () => {
    assert.ok(HOMELAB_CATEGORY_CATALOG.length >= 35);

    const customNode = createInventoryDevice({
      name: 'Proxmox Node 01',
      category: 'hypervisor',
      manualStatus: 'operational',
      primaryIp: '10.10.20.10',
      hostname: 'pve01.lan',
      managementUrl: 'https://10.10.20.10:8006',
      networkAssignment: 'VLAN 20',
      description: 'Primary virtualization host',
      provenance: { source: 'manual', confidence: 'user-stated', importedAt: new Date().toISOString() },
    });

    assert.match(
      customNode.id,
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    );
    assert.equal(customNode.category, 'hypervisor');
    assert.equal(customNode.manualStatus, 'operational');
    assert.equal(customNode.managementUrl, 'https://10.10.20.10:8006/');
    assert.equal(validateInventoryDevice(customNode).valid, true);

    assert.equal(sanitizeManagementUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeManagementUrl('http://192.168.1.1'), 'http://192.168.1.1/');
  });

  it('validates all 10 connection types, rejects self-loops/duplicates, and allows cycles', () => {
    assert.equal(HOMELAB_CONNECTION_STYLES.length, 10);

    const a = createInventoryDevice({
      name: 'Switch A',
      category: 'switch',
      provenance: { source: 'manual', confidence: 'user-stated', importedAt: '' },
    });
    const b = createInventoryDevice({
      name: 'Switch B',
      category: 'switch',
      provenance: { source: 'manual', confidence: 'user-stated', importedAt: '' },
    });
    const c = createInventoryDevice({
      name: 'Server C',
      category: 'server',
      provenance: { source: 'manual', confidence: 'user-stated', importedAt: '' },
    });

    assert.throws(() =>
      createTopologyLink({
        sourceDeviceId: a.id,
        targetDeviceId: a.id,
        provenance: { source: 'manual', confidence: 'confirmed-by-user' },
      })
    );

    const l1 = createTopologyLink({
      sourceDeviceId: a.id,
      targetDeviceId: b.id,
      relationshipType: 'physical-cable',
      medium: 'fiber',
      provenance: { source: 'manual', confidence: 'confirmed-by-user' },
    });
    const dup = createTopologyLink({
      sourceDeviceId: b.id,
      targetDeviceId: a.id,
      relationshipType: 'physical-cable',
      medium: 'fiber',
      provenance: { source: 'manual', confidence: 'confirmed-by-user' },
    });
    assert.equal(validateLink(dup, [l1]).valid, false);

    // Distinct relationship type between same endpoints is allowed
    const logical = createTopologyLink({
      sourceDeviceId: a.id,
      targetDeviceId: b.id,
      relationshipType: 'vlan-membership',
      medium: 'logical',
      vlanId: 'VLAN 10',
      provenance: { source: 'manual', confidence: 'confirmed-by-user' },
    });
    assert.equal(validateLink(logical, [l1]).valid, true);

    // Legitimate graph cycle (triangle A-B-C-A)
    const l2 = createTopologyLink({
      sourceDeviceId: b.id,
      targetDeviceId: c.id,
      provenance: { source: 'manual', confidence: 'confirmed-by-user' },
    });
    const l3 = createTopologyLink({
      sourceDeviceId: c.id,
      targetDeviceId: a.id,
      provenance: { source: 'manual', confidence: 'confirmed-by-user' },
    });
    const cycles = detectGraphCycles([a, b, c], [l1, l2, l3]);
    assert.equal(cycles.hasCycles, true);
    assert.ok(cycles.cycleCount >= 1);
  });

  it('builds all 6 sample starter templates and blank map cleanly', () => {
    assert.equal(HOMELAB_TEMPLATES.length, 7);
    const blank = buildHomeLabTemplate('blank');
    assert.equal(blank.devices.length, 0);
    assert.equal(blank.links.length, 0);

    for (const tpl of HOMELAB_TEMPLATES.filter((t) => t.id !== 'blank')) {
      const built = tpl.build();
      assert.ok(built.devices.length > 0, `Template ${tpl.id} should have devices`);
      assert.ok(built.links.length > 0, `Template ${tpl.id} should have links`);
      assert.ok(built.groups.length > 0, `Template ${tpl.id} should have groups`);
      for (const grp of built.groups) {
        assert.equal(validateMapGroup(grp).valid, true);
      }
    }
  });

  it('exports and validates JSON imports, rejecting oversized or malformed payloads', () => {
    const built = buildHomeLabTemplate('advanced-homelab');
    const json = exportHomeLabMapJson(built.devices, built.links, built.groups);
    const parsed = validateAndParseHomeLabImport(json);
    assert.equal(parsed.valid, true);
    assert.equal(parsed.devices.length, built.devices.length);
    assert.equal(parsed.links.length, built.links.length);
    assert.equal(parsed.groups.length, built.groups.length);

    // Oversized (> 256 KB)
    const oversized = 'x'.repeat(TOPOLOGY_CONSTANTS.MAX_FILE_IMPORT_SIZE_BYTES + 10);
    assert.equal(validateAndParseHomeLabImport(oversized).valid, false);

    // Malformed JSON
    assert.equal(validateAndParseHomeLabImport('{bad-json').valid, false);

    // Credential rejection
    assert.equal(
      validateAndParseHomeLabImport(
        JSON.stringify({ schemaVersion: 1, devices: [], links: [], password: '123' })
      ).valid,
      false
    );
  });

  it('enforces opt-in persistence and clear-all behavior', () => {
    const built = buildHomeLabTemplate('basic-home');

    // Disabled by default
    const denied = saveFullHomeLabMap(built.devices, built.links, built.groups);
    assert.equal(denied.success, false);
    assert.equal(loadHomeLabGroups().length, 0);

    // Opt in
    assert.equal(setPersistenceEnabled(true), true);
    const ok = saveFullHomeLabMap(built.devices, built.links, built.groups);
    assert.equal(ok.success, true);
    assert.equal(loadHomeLabGroups().length, built.groups.length);

    // Clear all
    assert.equal(clearAllHomeLabStorage(), true);
    assert.equal(loadHomeLabGroups().length, 0);
  });
});
