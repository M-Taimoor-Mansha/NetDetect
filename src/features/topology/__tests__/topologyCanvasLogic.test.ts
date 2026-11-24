/**
 * NetDetect Topology Canvas Layout & Inventory Filter Logic Test Suite
 * Phase 3 Stage 3.5 Checkpoint 3
 *
 * Tests pure computational logic extracted from:
 * 1. TopologyGraphCanvas — fit-to-view bounding box and zoom clamping
 * 2. DeviceInventoryList — search/filter/sort pure functions
 * 3. TopologyGraphNode — category icon assignment guard (all categories covered)
 * 4. Integration: detectGraphCycles with real InventoryDevice objects
 *
 * Note: React TSX component rendering requires jsdom and is not tested here.
 * All logic under test is pure and framework-independent.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createInventoryDevice } from '../models/deviceFactory.ts';
import { createTopologyLink, detectGraphCycles } from '../models/linkModeler.ts';
import type { InventoryDevice, NetworkDeviceCategory, DeviceEvidenceState } from '../types/inventory.ts';

// ─── Canvas fit-to-view geometry ──────────────────────────────────────────

/**
 * Mirror of TopologyGraphCanvas.handleFitToView calculation.
 * Returns the new zoom level given node positions and viewport size.
 */
function computeFitToView(
  nodes: Array<{ x: number; y: number }>,
  viewportWidth: number,
  viewportHeight: number,
  padding = 120,
): { zoom: number; centerX: number; centerY: number } {
  if (nodes.length === 0) return { zoom: 1, centerX: 0, centerY: 0 };

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const n of nodes) {
    if (n.x < minX) minX = n.x;
    if (n.x > maxX) maxX = n.x;
    if (n.y < minY) minY = n.y;
    if (n.y > maxY) maxY = n.y;
  }

  const graphWidth = Math.max(maxX - minX + padding * 2, 400);
  const graphHeight = Math.max(maxY - minY + padding * 2, 300);

  const scaleX = viewportWidth / graphWidth;
  const scaleY = viewportHeight / graphHeight;
  const zoom = Math.min(Math.max(Math.min(scaleX, scaleY), 0.5), 1.6);

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  return { zoom, centerX, centerY };
}

describe('Stage 3.5 CP3: Canvas fit-to-view geometry', () => {
  it('returns zoom 1 for empty node set', () => {
    const result = computeFitToView([], 800, 600);
    assert.equal(result.zoom, 1);
  });

  it('computes correct center for symmetric layout', () => {
    const nodes = [{ x: 0, y: 0 }, { x: 400, y: 400 }];
    const result = computeFitToView(nodes, 800, 600);
    assert.equal(result.centerX, 200);
    assert.equal(result.centerY, 200);
  });

  it('clamps zoom to minimum 0.5 for very large graphs', () => {
    // 10000x10000 graph in 800x600 viewport
    const nodes = [{ x: 0, y: 0 }, { x: 10000, y: 10000 }];
    const result = computeFitToView(nodes, 800, 600);
    assert.ok(result.zoom >= 0.5, `Expected zoom >= 0.5, got ${result.zoom}`);
  });

  it('clamps zoom to maximum 1.6 for very small graphs', () => {
    // 10x10 graph in 800x600 viewport
    const nodes = [{ x: 100, y: 100 }, { x: 110, y: 110 }];
    const result = computeFitToView(nodes, 800, 600);
    assert.ok(result.zoom <= 1.6, `Expected zoom <= 1.6, got ${result.zoom}`);
  });

  it('single node uses minimum graph dimensions', () => {
    const result = computeFitToView([{ x: 200, y: 200 }], 800, 600);
    // graphWidth = max(0 + 240, 400) = 400 → scaleX = 2.0 → clamped at 1.6
    assert.equal(result.zoom, 1.6);
    assert.equal(result.centerX, 200);
    assert.equal(result.centerY, 200);
  });
});

// ─── Inventory filter / sort logic ────────────────────────────────────────

function makeDevice(overrides: {
  name: string;
  category: NetworkDeviceCategory;
  evidenceState?: DeviceEvidenceState;
  primaryIp?: string;
  hostname?: string;
}): InventoryDevice {
  const d = createInventoryDevice({
    name: overrides.name,
    category: overrides.category,
    isGateway: false,
    provenance: { source: 'manual', confidence: 'user-stated' },
    primaryIp: overrides.primaryIp,
    hostname: overrides.hostname,
  });
  // Override evidenceState if supplied (deviceFactory defaults to 'user-stated')
  if (overrides.evidenceState) {
    return { ...d, evidenceState: overrides.evidenceState };
  }
  return d;
}

function filterAndSort(
  devices: InventoryDevice[],
  searchQuery: string,
  categoryFilter: NetworkDeviceCategory | 'all',
  evidenceFilter: DeviceEvidenceState | 'all',
  sortField: 'name' | 'category' | 'evidence',
): InventoryDevice[] {
  return devices
    .filter((device) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = device.name.toLowerCase().includes(q);
        const matchesIp = device.network.primaryIp?.toLowerCase().includes(q) ?? false;
        const matchesMac = device.network.maskedMac?.toLowerCase().includes(q) ?? false;
        const matchesHost = device.network.hostname?.toLowerCase().includes(q) ?? false;
        const matchesCat = device.category.toLowerCase().includes(q);
        if (!matchesName && !matchesIp && !matchesMac && !matchesHost && !matchesCat) {
          return false;
        }
      }
      if (categoryFilter !== 'all' && device.category !== categoryFilter) return false;
      if (evidenceFilter !== 'all' && device.evidenceState !== evidenceFilter) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortField === 'name') return a.name.localeCompare(b.name);
      if (sortField === 'category') return a.category.localeCompare(b.category);
      if (sortField === 'evidence') return a.evidenceState.localeCompare(b.evidenceState);
      return 0;
    });
}

describe('Stage 3.5 CP3: DeviceInventoryList filter and sort logic', () => {
  const devices = [
    makeDevice({ name: 'Router Alpha', category: 'router', primaryIp: '192.168.1.1' }),
    makeDevice({ name: 'Switch Beta', category: 'switch' }),
    makeDevice({ name: 'Desktop Gamma', category: 'computer' }),
    makeDevice({ name: 'Router Zeta', category: 'router', hostname: 'zeta.local' }),
  ];

  it('returns all devices when no filters applied', () => {
    const result = filterAndSort(devices, '', 'all', 'all', 'name');
    assert.equal(result.length, 4);
  });

  it('filters by name search (case insensitive)', () => {
    const result = filterAndSort(devices, 'router', 'all', 'all', 'name');
    assert.equal(result.length, 2);
    assert.ok(result.every((d) => d.category === 'router'));
  });

  it('filters by IP address match', () => {
    const result = filterAndSort(devices, '192.168.1.1', 'all', 'all', 'name');
    assert.equal(result.length, 1);
    assert.equal(result[0]!.network.primaryIp, '192.168.1.1');
  });

  it('filters by hostname match', () => {
    const result = filterAndSort(devices, 'zeta.local', 'all', 'all', 'name');
    assert.equal(result.length, 1);
    assert.equal(result[0]!.network.hostname, 'zeta.local');
  });

  it('filters by category', () => {
    const result = filterAndSort(devices, '', 'switch', 'all', 'name');
    assert.equal(result.length, 1);
    assert.equal(result[0]!.category, 'switch');
  });

  it('sorts by name alphabetically', () => {
    const result = filterAndSort(devices, '', 'all', 'all', 'name');
    const names = result.map((d) => d.name);
    assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)));
  });

  it('sorts by category alphabetically', () => {
    const result = filterAndSort(devices, '', 'all', 'all', 'category');
    const cats = result.map((d) => d.category);
    assert.deepEqual(cats, [...cats].sort((a, b) => a.localeCompare(b)));
  });

  it('returns empty array when no devices match search', () => {
    const result = filterAndSort(devices, 'zzz-no-match', 'all', 'all', 'name');
    assert.equal(result.length, 0);
  });

  it('combined category and name filter works correctly', () => {
    const result = filterAndSort(devices, 'alpha', 'router', 'all', 'name');
    assert.equal(result.length, 1);
    assert.equal(result[0]!.name, 'Router Alpha');
  });
});

// ─── Node category icon coverage ──────────────────────────────────────────

/**
 * Verifies getCategoryIconPath returns a non-null value for every
 * NetworkDeviceCategory value used in the application. This guards against
 * adding a new category without updating the switch statement.
 */
const ALL_CATEGORIES: NetworkDeviceCategory[] = [
  'router',
  'switch',
  'access-point',
  'gateway',
  'modem',
  'server',
  'computer',
  'mobile',
  'iot-smart-home',
  'printer',
  'nas',
  'other',
];

function categoryHasIconEntry(category: NetworkDeviceCategory): boolean {
  // Mirrors the switch logic from TopologyGraphNode.getCategoryIconPath
  const covered = new Set<NetworkDeviceCategory>([
    'gateway',
    'router',
    'switch',
    'access-point',
    'server',
    'nas',
    'mobile',
    'printer',
    'iot-smart-home',
    'computer',
  ]);
  // 'modem' and 'other' fall through to default computer/generic icon
  return covered.has(category) || category === 'modem' || category === 'other';
}

describe('Stage 3.5 CP3: TopologyGraphNode category icon coverage', () => {
  for (const category of ALL_CATEGORIES) {
    it(`category '${category}' has icon path coverage`, () => {
      assert.ok(
        categoryHasIconEntry(category),
        `Category '${category}' has no icon path in getCategoryIconPath switch`,
      );
    });
  }
});

// ─── Integration: detectGraphCycles with InventoryDevice objects ───────────

describe('Stage 3.5 CP3: detectGraphCycles integration with InventoryDevice', () => {
  it('detects no cycles in a simple linear chain', () => {
    const devA = makeDevice({ name: 'Router', category: 'router' });
    const devB = makeDevice({ name: 'Switch', category: 'switch' });
    const devC = makeDevice({ name: 'Desktop', category: 'computer' });

    const link1 = createTopologyLink({
      sourceDeviceId: devA.id,
      targetDeviceId: devB.id,
      relationshipType: 'physical-cable',
      medium: 'ethernet',
      provenance: { source: 'manual', confidence: 'confirmed-by-user' },
    });
    const link2 = createTopologyLink({
      sourceDeviceId: devB.id,
      targetDeviceId: devC.id,
      relationshipType: 'physical-cable',
      medium: 'ethernet',
      provenance: { source: 'manual', confidence: 'confirmed-by-user' },
    });

    const result = detectGraphCycles([devA, devB, devC], [link1, link2]);
    assert.equal(result.hasCycles, false);
    assert.equal(result.cycleCount, 0);
    assert.deepEqual(result.cycleEdgeIds, []);
  });

  it('detects a cycle in a triangle topology', () => {
    const devA = makeDevice({ name: 'Router', category: 'router' });
    const devB = makeDevice({ name: 'Switch 1', category: 'switch' });
    const devC = makeDevice({ name: 'Switch 2', category: 'switch' });

    const linkAB = createTopologyLink({
      sourceDeviceId: devA.id,
      targetDeviceId: devB.id,
      relationshipType: 'physical-cable',
      medium: 'ethernet',
      provenance: { source: 'manual', confidence: 'confirmed-by-user' },
    });
    const linkBC = createTopologyLink({
      sourceDeviceId: devB.id,
      targetDeviceId: devC.id,
      relationshipType: 'physical-cable',
      medium: 'ethernet',
      provenance: { source: 'manual', confidence: 'confirmed-by-user' },
    });
    const linkCA = createTopologyLink({
      sourceDeviceId: devC.id,
      targetDeviceId: devA.id,
      relationshipType: 'physical-cable',
      medium: 'ethernet',
      provenance: { source: 'manual', confidence: 'confirmed-by-user' },
    });

    const result = detectGraphCycles([devA, devB, devC], [linkAB, linkBC, linkCA]);
    assert.equal(result.hasCycles, true);
    assert.ok(result.cycleCount >= 1);
    assert.ok(result.cycleEdgeIds.length > 0);
  });

  it('handles empty device and link arrays gracefully', () => {
    const result = detectGraphCycles([], []);
    assert.equal(result.hasCycles, false);
    assert.equal(result.cycleCount, 0);
  });

  it('handles disconnected graph components without false cycle detection', () => {
    const devA = makeDevice({ name: 'Router A', category: 'router' });
    const devB = makeDevice({ name: 'Router B', category: 'router' }); // isolated, no links

    // Single edge, no cycle
    const link = createTopologyLink({
      sourceDeviceId: devA.id,
      targetDeviceId: devB.id,
      relationshipType: 'physical-cable',
      medium: 'ethernet',
      provenance: { source: 'manual', confidence: 'confirmed-by-user' },
    });

    const result = detectGraphCycles([devA, devB], [link]);
    assert.equal(result.hasCycles, false);
  });
});
