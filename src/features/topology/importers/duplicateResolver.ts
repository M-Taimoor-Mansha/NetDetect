/**
 * NetDetect Duplicate Resolution Engine
 * Phase 3 Stage 3.5 Checkpoint 2
 *
 * Implements safe, explainable duplicate suggestions for the staging pipeline.
 *
 * Mandatory Invariants:
 * 1. Never uses fullMaskedMac ('XX:XX:XX:XX:XX:XX') as an identifier.
 * 2. Never treats OUI matches alone as proof of duplicate.
 * 3. Differentiates exact IP+hostname matches from DHCP IP reallocations.
 * 4. Never automatically merges devices — user retains full decision control.
 */

import type { InventoryDevice } from '../types/inventory.ts';
import type { StagingCandidate, DuplicateMatchResult, ProposedDeviceDiff } from '../types/importStaging.ts';

/**
 * Evaluates a staging candidate against existing inventory devices to find potential duplicates.
 */
export function evaluateCandidateDuplicates(
  candidate: StagingCandidate,
  existingDevices: InventoryDevice[]
): DuplicateMatchResult | null {
  const incomingIp = candidate.proposedDevice.network.primaryIp;
  const incomingHostname = candidate.proposedDevice.network.hostname?.toLowerCase().trim() || null;

  for (const existing of existingDevices) {
    const existingIp = existing.network.primaryIp;
    const existingHostname = existing.network.hostname?.toLowerCase().trim() || null;

    // Rule 1: High Similarity — Same IP AND Same non-null Hostname
    if (incomingIp && existingIp && incomingIp === existingIp && incomingHostname && existingHostname && incomingHostname === existingHostname) {
      return {
        confidence: 'likely-duplicate',
        reason: `Matches existing device '${existing.name}' with identical IP (${incomingIp}) and hostname ('${existingHostname}').`,
        matchedDeviceId: existing.id,
        matchedDeviceName: existing.name,
        similarityFields: ['primaryIp', 'hostname'],
      };
    }

    // Rule 2: IP Reassignment Warning — Same IP, but different or missing hostname
    if (incomingIp && existingIp && incomingIp === existingIp) {
      return {
        confidence: 'ip-reassignment-warning',
        reason: `Shares IP (${incomingIp}) with existing device '${existing.name}', but hostnames differ ('${incomingHostname ?? 'none'}' vs '${existingHostname ?? 'none'}'). This typically indicates DHCP IP address reassignment.`,
        matchedDeviceId: existing.id,
        matchedDeviceName: existing.name,
        similarityFields: ['primaryIp'],
      };
    }

    // Rule 3: Hostname Match Only — Matching distinct hostname (min 3 chars) on different IP
    if (
      incomingHostname &&
      existingHostname &&
      incomingHostname.length >= 3 &&
      incomingHostname === existingHostname &&
      !['device', 'unknown', 'host', 'localhost', 'client'].includes(incomingHostname)
    ) {
      return {
        confidence: 'likely-duplicate',
        reason: `Matches existing device '${existing.name}' with identical hostname ('${incomingHostname}'), but different IP address.`,
        matchedDeviceId: existing.id,
        matchedDeviceName: existing.name,
        similarityFields: ['hostname'],
      };
    }

    // Note on Rule 4: Matching OUI alone (e.g. both '00:14:22') is NEVER returned as a duplicate.
    // It is an NIC manufacturer prefix, not device identity.
  }

  return null;
}

/**
 * Calculates a field-by-field diff between an existing device and incoming proposed changes.
 */
export function computeProposedDiff(
  existingDevice: InventoryDevice,
  candidate: StagingCandidate
): ProposedDeviceDiff {
  const changes: Record<string, { current: unknown; incoming: unknown }> = {};
  const proposed = candidate.proposedDevice;

  if (existingDevice.name !== proposed.name && proposed.name !== 'Unnamed Device') {
    changes.name = { current: existingDevice.name, incoming: proposed.name };
  }

  if (existingDevice.category !== proposed.category && proposed.category !== 'other') {
    changes.category = { current: existingDevice.category, incoming: proposed.category };
  }

  if (existingDevice.network.primaryIp !== proposed.network.primaryIp && proposed.network.primaryIp) {
    changes.primaryIp = { current: existingDevice.network.primaryIp, incoming: proposed.network.primaryIp };
  }

  if (existingDevice.network.hostname !== proposed.network.hostname && proposed.network.hostname) {
    changes.hostname = { current: existingDevice.network.hostname, incoming: proposed.network.hostname };
  }

  if (existingDevice.network.maskedMac !== proposed.network.maskedMac && proposed.network.maskedMac) {
    changes.maskedMac = { current: existingDevice.network.maskedMac, incoming: proposed.network.maskedMac };
  }

  if (existingDevice.evidenceState !== proposed.evidenceState) {
    changes.evidenceState = { current: existingDevice.evidenceState, incoming: proposed.evidenceState };
  }

  return {
    deviceId: existingDevice.id,
    deviceName: existingDevice.name,
    changes,
  };
}

/**
 * Resolves duplicate suggestions across an entire array of staging candidates against existing inventory.
 * Guarantees that no candidate is automatically merged without explicit user confirmation.
 */
export function resolveDuplicatesForStaging(
  candidates: StagingCandidate[],
  existingDevices: InventoryDevice[]
): StagingCandidate[] {
  return candidates.map((candidate) => {
    const match = evaluateCandidateDuplicates(candidate, existingDevices);
    let diff: ProposedDeviceDiff | undefined;

    if (match) {
      const existing = existingDevices.find((d) => d.id === match.matchedDeviceId);
      if (existing) {
        diff = computeProposedDiff(existing, candidate);
      }
    }

    // Default decision is always 'create-new' to prevent accidental overwriting
    return {
      ...candidate,
      duplicateMatch: match,
      stagingDecision: 'create-new',
      targetDeviceId: match ? match.matchedDeviceId : undefined,
      proposedDiff: diff,
    };
  });
}
