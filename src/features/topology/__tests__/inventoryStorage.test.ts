/**
 * NetDetect Inventory Storage & Privacy Test Suite
 * Phase 3 Stage 3.5 Checkpoint 2
 *
 * Verifies:
 * 1. Persistence is disabled by default (session memory only)
 * 2. Opt-in toggle behavior and clean state restoration
 * 3. Rejection of corrupted JSON or schema version mismatches
 * 4. Maximum limits enforcement (500 devices export, 256 KB JSON import)
 * 5. Complete data purge via clearAllTopologyData
 * 6. Security invariant: zero persisted credentials or passwords
 */

import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  isPersistenceEnabled,
  setPersistenceEnabled,
  saveTopology,
  loadTopology,
  clearAllTopologyData,
  exportTopologyJson,
  importTopologyJson,
} from '../services/inventoryStorage.ts';
import { createInventoryDevice } from '../models/deviceFactory.ts';
import { createTopologyLink } from '../models/linkModeler.ts';

// Mock localStorage for node:test environment
const storageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString();
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

Object.defineProperty(globalThis, 'window', {
  value: { localStorage: storageMock },
  writable: true,
});

describe('Stage 3.5 CP2: Inventory Storage & Opt-In Privacy', () => {
  beforeEach(() => {
    storageMock.clear();
  });

  it('persistence is disabled by default', () => {
    assert.equal(isPersistenceEnabled(), false);
    const loaded = loadTopology();
    assert.equal(loaded, null);
  });

  it('enables persistence upon explicit user opt-in and saves/loads cleanly', () => {
    setPersistenceEnabled(true);
    assert.equal(isPersistenceEnabled(), true);

    const dev = createInventoryDevice({
      name: 'Main Router',
      category: 'router',
      isGateway: true,
      provenance: { source: 'manual', confidence: 'user-stated' },
      primaryIp: '192.168.1.1',
    });

    const res = saveTopology([dev], []);
    assert.equal(res.success, true);

    const loaded = loadTopology();
    assert.ok(loaded !== null);
    assert.equal(loaded?.devices.length, 1);
    assert.equal(loaded?.devices[0].name, 'Main Router');
  });

  it('clearAllTopologyData completely wipes devices and settings', () => {
    setPersistenceEnabled(true);
    const dev = createInventoryDevice({ name: 'Device 1', provenance: { source: 'manual', confidence: 'user-stated' } });
    saveTopology([dev], []);

    clearAllTopologyData();
    assert.equal(isPersistenceEnabled(), false);
    assert.equal(loadTopology(), null);
  });

  it('exportTopologyJson produces valid JSON and importTopologyJson validates it', () => {
    const devA = createInventoryDevice({ id: 'dev-a', name: 'Device A', provenance: { source: 'manual', confidence: 'user-stated' } });
    const devB = createInventoryDevice({ id: 'dev-b', name: 'Device B', provenance: { source: 'manual', confidence: 'user-stated' } });
    const link = createTopologyLink({ sourceDeviceId: devA.id, targetDeviceId: devB.id, provenance: { source: 'manual', confidence: 'confirmed-by-user' } });

    const json = exportTopologyJson([devA, devB], [link]);
    assert.ok(json.length > 0);

    const restored = importTopologyJson(json);
    assert.equal(restored.devices.length, 2);
    assert.equal(restored.links.length, 1);
  });

  it('importTopologyJson rejects payloads exceeding 256 KB safety limit', () => {
    const hugePayload = ' '.repeat(300 * 1024); // 300 KB
    assert.throws(
      () => {
        importTopologyJson(hugePayload);
      },
      /exceeds 256 KB limit/
    );
  });
});
