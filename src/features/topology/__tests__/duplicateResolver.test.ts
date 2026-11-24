/**
 * NetDetect Duplicate Resolution Test Suite
 * Phase 3 Stage 3.5 Checkpoint 2
 *
 * Verifies:
 * 1. Fully masked MAC addresses (XX:XX:XX:XX:XX:XX) never match or identify devices
 * 2. Vendor OUI similarity alone is never flagged as a duplicate
 * 3. Matching IP AND Hostname produces a likely-duplicate suggestion with diff
 * 4. Matching IP with differing hostname produces an IP reassignment warning
 * 5. Default decision is always 'create-new' (zero automatic merging)
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  evaluateCandidateDuplicates,
  resolveDuplicatesForStaging,
  computeProposedDiff,
} from '../importers/duplicateResolver.ts';
import { createInventoryDevice } from '../models/deviceFactory.ts';
import type { StagingCandidate } from '../types/importStaging.ts';

describe('Stage 3.5 CP2: Safe Duplicate Suggestions & Non-Merging Invariants', () => {
  const existingDevice = createInventoryDevice({
    id: 'dev_existing_1',
    name: 'Work-Laptop',
    category: 'computer',
    provenance: { source: 'manual', confidence: 'user-stated' },
    primaryIp: '192.168.1.150',
    rawMac: '00:14:22:11:22:33', // OUI: 00:14:22 (Dell)
    hostname: 'Work-Laptop',
  });

  it('fully masked MAC addresses (XX:XX:XX:XX:XX:XX) are never used as identifiers or duplicates', () => {
    // Both existing and candidate have masked MACs or fully masked strings, but distinct IPs & hostnames
    const candidateDevice = createInventoryDevice({
      name: 'Kitchen-Speaker',
      category: 'iot-smart-home',
      provenance: { source: 'imported-dhcp', confidence: 'unverified' },
      primaryIp: '192.168.1.200', // Different IP
      maskedMac: 'XX:XX:XX:XX:XX:XX', // Masked string
      hostname: 'Kitchen-Speaker',
    });

    const candidate: StagingCandidate = {
      candidateId: 'cand_1',
      proposedDevice: candidateDevice,
      sourceFormat: 'dhcp-csv',
      evidenceState: 'lease-recorded-active',
      hostnameUncertain: true,
      sourceDetails: 'Test',
      duplicateMatch: null,
      stagingDecision: 'create-new',
      selected: true,
    };

    const match = evaluateCandidateDuplicates(candidate, [existingDevice]);
    assert.equal(match, null, 'Fully masked MAC must never trigger duplicate suggestion.');
  });

  it('matching vendor OUI alone is NEVER flagged as a duplicate', () => {
    // Both devices have Dell OUI (00:14:22), but different IPs and hostnames
    const candidateDevice = createInventoryDevice({
      name: 'Dell-Server',
      category: 'server',
      provenance: { source: 'imported-dhcp', confidence: 'unverified' },
      primaryIp: '192.168.1.50',
      rawMac: '00:14:22:99:88:77', // Same OUI 00:14:22
      hostname: 'Dell-Server',
    });

    const candidate: StagingCandidate = {
      candidateId: 'cand_2',
      proposedDevice: candidateDevice,
      sourceFormat: 'dhcp-csv',
      evidenceState: 'lease-recorded-active',
      hostnameUncertain: true,
      sourceDetails: 'Test',
      duplicateMatch: null,
      stagingDecision: 'create-new',
      selected: true,
    };

    const match = evaluateCandidateDuplicates(candidate, [existingDevice]);
    assert.equal(match, null, 'OUI match alone must never produce a duplicate suggestion.');
  });

  it('same IP AND same hostname produces a likely-duplicate suggestion with diff', () => {
    const candidateDevice = createInventoryDevice({
      name: 'Work-Laptop',
      category: 'computer',
      provenance: { source: 'imported-dhcp', confidence: 'unverified' },
      primaryIp: '192.168.1.150', // Same IP
      hostname: 'Work-Laptop',    // Same Hostname
    });

    const candidate: StagingCandidate = {
      candidateId: 'cand_3',
      proposedDevice: candidateDevice,
      sourceFormat: 'dhcp-csv',
      evidenceState: 'lease-recorded-active',
      hostnameUncertain: true,
      sourceDetails: 'Test',
      duplicateMatch: null,
      stagingDecision: 'create-new',
      selected: true,
    };

    const match = evaluateCandidateDuplicates(candidate, [existingDevice]);
    assert.ok(match !== null);
    assert.equal(match?.confidence, 'likely-duplicate');
    assert.equal(match?.matchedDeviceId, existingDevice.id);

    const diff = computeProposedDiff(existingDevice, candidate);
    assert.equal(diff.deviceId, existingDevice.id);
  });

  it('same IP with a different hostname produces an IP reassignment warning', () => {
    const candidateDevice = createInventoryDevice({
      name: 'Guest-Phone',
      category: 'mobile',
      provenance: { source: 'imported-dhcp', confidence: 'unverified' },
      primaryIp: '192.168.1.150', // Same IP, but different host!
      hostname: 'Guest-Phone',
    });

    const candidate: StagingCandidate = {
      candidateId: 'cand_4',
      proposedDevice: candidateDevice,
      sourceFormat: 'dhcp-csv',
      evidenceState: 'lease-recorded-active',
      hostnameUncertain: true,
      sourceDetails: 'Test',
      duplicateMatch: null,
      stagingDecision: 'create-new',
      selected: true,
    };

    const match = evaluateCandidateDuplicates(candidate, [existingDevice]);
    assert.ok(match !== null);
    assert.equal(match?.confidence, 'ip-reassignment-warning');
    assert.ok(match?.reason.includes('reassignment'));
  });

  it('staging resolver defaults all candidates to create-new (zero automatic merging)', () => {
    const candidateDevice = createInventoryDevice({
      name: 'Work-Laptop',
      category: 'computer',
      provenance: { source: 'imported-dhcp', confidence: 'unverified' },
      primaryIp: '192.168.1.150',
      hostname: 'Work-Laptop',
    });

    const candidate: StagingCandidate = {
      candidateId: 'cand_5',
      proposedDevice: candidateDevice,
      sourceFormat: 'dhcp-csv',
      evidenceState: 'lease-recorded-active',
      hostnameUncertain: true,
      sourceDetails: 'Test',
      duplicateMatch: null,
      stagingDecision: 'create-new',
      selected: true,
    };

    const resolved = resolveDuplicatesForStaging([candidate], [existingDevice]);
    assert.equal(resolved.length, 1);
    assert.equal(resolved[0].stagingDecision, 'create-new');
    assert.ok(resolved[0].duplicateMatch !== null);
  });
});
