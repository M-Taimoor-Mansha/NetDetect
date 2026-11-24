/**
 * NetDetect Import Staging Types
 * Phase 3 Stage 3.5 Checkpoint 2
 *
 * Defines contracts for the Review-Before-Add staging pipeline, duplicate suggestions,
 * proposed diffs, and staging decisions.
 */

import type { InventoryDevice, DeviceEvidenceState } from './inventory.ts';

export type DuplicateConfidence =
  | 'likely-duplicate'          // Same IP + Same Hostname
  | 'ip-reassignment-warning'   // Same IP, different or missing hostname
  | 'oui-similarity-only';      // Same vendor OUI prefix only (not a duplicate)

export interface DuplicateMatchResult {
  confidence: DuplicateConfidence;
  reason: string;
  matchedDeviceId: string;
  matchedDeviceName: string;
  similarityFields: string[];
}

export type StagingDecision =
  | 'create-new'
  | 'update-existing'
  | 'skip';

export interface ProposedDeviceDiff {
  deviceId: string;
  deviceName: string;
  changes: Record<string, { current: unknown; incoming: unknown }>;
}

export interface StagingCandidate {
  candidateId: string; // Unique transient staging ID (e.g. "cand_1")
  proposedDevice: InventoryDevice;
  sourceFormat: 'openwrt-uci' | 'dhcp-csv' | 'dhcp-json';
  evidenceState: DeviceEvidenceState;
  hostnameUncertain: boolean;
  sourceDetails: string;
  duplicateMatch: DuplicateMatchResult | null;
  stagingDecision: StagingDecision;
  targetDeviceId?: string; // If decision === 'update-existing'
  proposedDiff?: ProposedDeviceDiff;
  selected: boolean;
}

export interface StagingImportSummary {
  totalCandidates: number;
  selectedCount: number;
  createNewCount: number;
  updateExistingCount: number;
  skipCount: number;
  duplicateSuggestionsCount: number;
}
