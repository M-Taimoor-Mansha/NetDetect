/**
 * NetDetect Import Staging Service Test Suite
 * Phase 3 Stage 3.5 Checkpoint 2
 *
 * Verifies:
 * 1. Staging workflow parses files and builds staging candidates
 * 2. applyStagingDecisions respects Create, Update, and Skip decisions
 * 3. Unselected candidates are skipped
 * 4. Zero silent merges occur
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  processFileForStaging,
  applyStagingDecisions,
} from '../services/importStagingService.ts';
import { createInventoryDevice } from '../models/deviceFactory.ts';
import type { StagingCandidate } from '../types/importStaging.ts';

const SAMPLE_CSV = `timestamp,mac,ip,hostname,client_id
1731500000,00:14:22:01:23:45,192.168.1.101,LivingRoom-TV,*
1731500060,AA:BB:CC:DD:EE:FF,192.168.1.102,Work-MacBook,01:aa:bb:cc:dd:ee:ff
`;

describe('Stage 3.5 CP2: Import Staging Service & Decision Execution', () => {
  it('processes DHCP CSV file and builds staging candidates with duplicate checks', async () => {
    const existing = createInventoryDevice({
      id: 'existing_tv',
      name: 'Old TV',
      category: 'iot-smart-home',
      primaryIp: '192.168.1.101', // Matching IP with different hostname
      hostname: 'Old TV',
      provenance: { source: 'manual', confidence: 'user-stated' },
    });

    const res = await processFileForStaging(SAMPLE_CSV, 'dhcp.leases', [existing], 'dhcp-csv');

    assert.equal(res.success, true);
    assert.equal(res.candidates.length, 2);

    // First candidate shares IP 192.168.1.101 but has hostname LivingRoom-TV
    const c1 = res.candidates[0];
    assert.ok(c1.duplicateMatch !== null);
    assert.equal(c1.duplicateMatch?.confidence, 'ip-reassignment-warning');
    assert.equal(c1.stagingDecision, 'create-new'); // Default is safe create-new

    // Second candidate is completely new
    const c2 = res.candidates[1];
    assert.equal(c2.duplicateMatch, null);
    assert.equal(c2.stagingDecision, 'create-new');
  });

  it('applyStagingDecisions executes explicit user choices without silent merges', () => {
    const existingTv = createInventoryDevice({
      id: 'dev_tv',
      name: 'Old TV Name',
      category: 'other',
      primaryIp: '192.168.1.101',
      provenance: { source: 'manual', confidence: 'user-stated' },
    });

    const candCreate: StagingCandidate = {
      candidateId: 'c_new',
      proposedDevice: createInventoryDevice({
        name: 'New Computer',
        category: 'computer',
        primaryIp: '192.168.1.150',
        provenance: { source: 'imported-dhcp', confidence: 'unverified' },
      }),
      sourceFormat: 'dhcp-csv',
      evidenceState: 'lease-recorded-active',
      hostnameUncertain: true,
      sourceDetails: 'Test',
      duplicateMatch: null,
      stagingDecision: 'create-new',
      selected: true,
    };

    const candUpdate: StagingCandidate = {
      candidateId: 'c_update',
      proposedDevice: createInventoryDevice({
        name: 'LivingRoom-TV',
        category: 'iot-smart-home',
        primaryIp: '192.168.1.101',
        hostname: 'LivingRoom-TV',
        provenance: { source: 'imported-dhcp', confidence: 'unverified' },
      }),
      sourceFormat: 'dhcp-csv',
      evidenceState: 'lease-recorded-active',
      hostnameUncertain: true,
      sourceDetails: 'Test',
      duplicateMatch: {
        confidence: 'likely-duplicate',
        reason: 'Matches existing TV',
        matchedDeviceId: 'dev_tv',
        matchedDeviceName: 'Old TV Name',
        similarityFields: ['primaryIp'],
      },
      stagingDecision: 'update-existing',
      targetDeviceId: 'dev_tv',
      selected: true,
    };

    const candSkip: StagingCandidate = {
      ...candCreate,
      candidateId: 'c_skip',
      selected: false, // Deselected
    };

    const result = applyStagingDecisions(
      [candCreate, candUpdate, candSkip],
      [existingTv],
      []
    );

    assert.equal(result.summary.createNewCount, 1);
    assert.equal(result.summary.updateExistingCount, 1);
    assert.equal(result.summary.skipCount, 1);

    // Existing TV should be updated with new name and category
    const updatedTv = result.updatedDevices.find((d) => d.id === 'dev_tv');
    assert.equal(updatedTv?.name, 'LivingRoom-TV');
    assert.equal(updatedTv?.category, 'iot-smart-home');

    // New computer should be appended
    const newComp = result.updatedDevices.find((d) => d.name === 'New Computer');
    assert.ok(newComp !== undefined);
  });
});
