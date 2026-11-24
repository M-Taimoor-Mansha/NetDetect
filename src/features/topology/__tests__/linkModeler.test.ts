/**
 * NetDetect Link Modeler & Cycle Detection Test Suite
 * Phase 3 Stage 3.5 Checkpoint 2
 *
 * Verifies:
 * 1. Valid link creation and endpoint specification
 * 2. Prevention of invalid self-connections
 * 3. Prevention of duplicate identical links
 * 4. Legitimate cycles support (Mesh, STP, Multi-homing) without rejection
 * 5. Informational loop detection reporting
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  createTopologyLink,
  validateLink,
  detectGraphCycles,
} from '../models/linkModeler.ts';
import { createInventoryDevice } from '../models/deviceFactory.ts';
import type { TopologyLink } from '../types/inventory.ts';

describe('Stage 3.5 CP2: Link Modeler & Cycle Invariants', () => {
  it('creates valid topology links between distinct devices', () => {
    const link = createTopologyLink({
      sourceDeviceId: 'dev-router-1',
      sourceInterfaceId: 'if-lan1',
      targetDeviceId: 'dev-switch-1',
      targetInterfaceId: 'if-port1',
      relationshipType: 'physical-cable',
      medium: 'ethernet',
      linkSpeedMbps: 1000,
      provenance: {
        source: 'manual',
        confidence: 'confirmed-by-user',
      },
    });

    assert.equal(link.sourceDeviceId, 'dev-router-1');
    assert.equal(link.targetDeviceId, 'dev-switch-1');
    assert.equal(link.relationshipType, 'physical-cable');
    assert.equal(link.medium, 'ethernet');
    assert.equal(link.linkSpeedMbps, 1000);
  });

  it('strictly rejects invalid self-connections where source === target', () => {
    assert.throws(
      () => {
        createTopologyLink({
          sourceDeviceId: 'dev-router-1',
          targetDeviceId: 'dev-router-1', // Self-loop!
          provenance: { source: 'manual', confidence: 'confirmed-by-user' },
        });
      },
      /Self-connections are invalid/
    );
  });

  it('rejects duplicate identical links between the same interface pair', () => {
    const linkA = createTopologyLink({
      sourceDeviceId: 'dev-1',
      sourceInterfaceId: 'if-1',
      targetDeviceId: 'dev-2',
      targetInterfaceId: 'if-2',
      provenance: { source: 'manual', confidence: 'confirmed-by-user' },
    });

    const linkBDuplicate = createTopologyLink({
      sourceDeviceId: 'dev-2',
      sourceInterfaceId: 'if-2',
      targetDeviceId: 'dev-1',
      targetInterfaceId: 'if-1',
      provenance: { source: 'manual', confidence: 'confirmed-by-user' },
    });

    const validation = validateLink(linkBDuplicate, [linkA]);
    assert.equal(validation.valid, false);
    assert.ok(validation.error?.includes('Duplicate link'));
  });

  it('permits legitimate network cycles (e.g. 3-node mesh/STP triangle) with informational notice', () => {
    const devA = createInventoryDevice({ name: 'Node A', provenance: { source: 'manual', confidence: 'user-stated' } });
    const devB = createInventoryDevice({ name: 'Node B', provenance: { source: 'manual', confidence: 'user-stated' } });
    const devC = createInventoryDevice({ name: 'Node C', provenance: { source: 'manual', confidence: 'user-stated' } });

    // Triangle topology: A <-> B <-> C <-> A
    const linkAB = createTopologyLink({ sourceDeviceId: devA.id, targetDeviceId: devB.id, provenance: { source: 'manual', confidence: 'confirmed-by-user' } });
    const linkBC = createTopologyLink({ sourceDeviceId: devB.id, targetDeviceId: devC.id, provenance: { source: 'manual', confidence: 'confirmed-by-user' } });
    const linkCA = createTopologyLink({ sourceDeviceId: devC.id, targetDeviceId: devA.id, provenance: { source: 'manual', confidence: 'confirmed-by-user' } });

    const links: TopologyLink[] = [linkAB, linkBC, linkCA];

    // Cycle detection should find the cycle without throwing or invalidating links
    const cycleReport = detectGraphCycles([devA, devB, devC], links);

    assert.equal(cycleReport.hasCycles, true);
    assert.ok(cycleReport.cycleCount >= 1);
    assert.ok(cycleReport.cycleEdgeIds.length >= 1);
    assert.ok(cycleReport.informationalWarning?.includes('Redundant Network Path Detected'));
    assert.ok(cycleReport.informationalWarning?.includes('Spanning Tree Protocol'));
  });
});
