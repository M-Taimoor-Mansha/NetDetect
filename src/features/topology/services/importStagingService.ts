/**
 * NetDetect Import Staging Service
 * Phase 3 Stage 3.5 Checkpoint 2
 *
 * Orchestrates parsing user-provided files through Stage 3.3 configParserService,
 * converting them into StagingCandidate entries, resolving duplicate suggestions,
 * and applying user-confirmed staging decisions without silent merges.
 */

import { configParserService } from '../../equipment/parsers/configParserService.ts';
import type { SupportedConfigFormat } from '../../equipment/types/parser.ts';
import type { InventoryDevice, TopologyLink } from '../types/inventory.ts';
import type { StagingCandidate, StagingImportSummary } from '../types/importStaging.ts';
import { adaptOpenWrtConfigToCandidates } from '../importers/configImportAdapter.ts';
import { adaptDhcpLeasesToCandidates } from '../importers/dhcpImportAdapter.ts';
import { resolveDuplicatesForStaging } from '../importers/duplicateResolver.ts';

export interface ProcessImportResult {
  success: boolean;
  candidates: StagingCandidate[];
  warnings: string[];
  error?: string;
}

/**
 * Parses user-provided file content via Stage 3.3 Web Worker parser and builds staging candidates.
 */
export async function processFileForStaging(
  content: string,
  fileName: string,
  existingDevices: InventoryDevice[],
  format: SupportedConfigFormat = 'auto-detect'
): Promise<ProcessImportResult> {
  try {
    const parseResult = await configParserService.parse(content, {
      format,
      fileName,
    });

    if (!parseResult.success && parseResult.warnings.length > 0) {
      return {
        success: false,
        candidates: [],
        warnings: parseResult.warnings.map((w) => w.message),
        error: parseResult.warnings[0].message,
      };
    }

    let initialCandidates: StagingCandidate[] = [];

    if (parseResult.format === 'openwrt-uci') {
      initialCandidates = adaptOpenWrtConfigToCandidates(parseResult, fileName);
    } else {
      // dhcp-csv or dhcp-json
      initialCandidates = adaptDhcpLeasesToCandidates(parseResult.dhcpLeases, parseResult.format, fileName);
    }

    // Resolve duplicate suggestions against existing inventory
    const resolvedCandidates = resolveDuplicatesForStaging(initialCandidates, existingDevices);

    return {
      success: true,
      candidates: resolvedCandidates,
      warnings: parseResult.warnings.map((w) => w.message),
    };
  } catch (err) {
    return {
      success: false,
      candidates: [],
      warnings: [],
      error: err instanceof Error ? err.message : 'Failed to parse configuration file.',
    };
  }
}

/**
 * Applies user-approved staging decisions to produce the updated inventory and links.
 * Pure functional updater: no silent side effects.
 */
export function applyStagingDecisions(
  candidates: StagingCandidate[],
  currentDevices: InventoryDevice[],
  currentLinks: TopologyLink[]
): {
  updatedDevices: InventoryDevice[];
  updatedLinks: TopologyLink[];
  summary: StagingImportSummary;
} {
  const updatedDevices = [...currentDevices];
  const updatedLinks = [...currentLinks];

  let createNewCount = 0;
  let updateExistingCount = 0;
  let skipCount = 0;
  let selectedCount = 0;

  for (const candidate of candidates) {
    if (!candidate.selected) {
      skipCount++;
      continue;
    }

    selectedCount++;

    if (candidate.stagingDecision === 'create-new') {
      updatedDevices.push(candidate.proposedDevice);
      createNewCount++;
    } else if (candidate.stagingDecision === 'update-existing' && candidate.targetDeviceId) {
      const targetIndex = updatedDevices.findIndex((d) => d.id === candidate.targetDeviceId);
      if (targetIndex !== -1) {
        const existing = updatedDevices[targetIndex];
        const proposed = candidate.proposedDevice;

        // Merge proposed non-null properties
        updatedDevices[targetIndex] = {
          ...existing,
          name: proposed.name !== 'Unnamed Device' ? proposed.name : existing.name,
          category: proposed.category !== 'other' ? proposed.category : existing.category,
          evidenceState: proposed.evidenceState,
          network: {
            ...existing.network,
            primaryIp: proposed.network.primaryIp ?? existing.network.primaryIp,
            maskedMac: proposed.network.maskedMac ?? existing.network.maskedMac,
            macVendorOUI: proposed.network.macVendorOUI ?? existing.network.macVendorOUI,
            hostname: proposed.network.hostname ?? existing.network.hostname,
            hostnameIsUncertain: proposed.network.hostnameIsUncertain,
            leaseExpiry: proposed.network.leaseExpiry ?? existing.network.leaseExpiry,
          },
          updatedAt: new Date().toISOString(),
        };
        updateExistingCount++;
      } else {
        // Fallback: target not found, create new
        updatedDevices.push(candidate.proposedDevice);
        createNewCount++;
      }
    } else {
      skipCount++;
    }
  }

  const summary: StagingImportSummary = {
    totalCandidates: candidates.length,
    selectedCount,
    createNewCount,
    updateExistingCount,
    skipCount,
    duplicateSuggestionsCount: candidates.filter((c) => c.duplicateMatch !== null).length,
  };

  return {
    updatedDevices,
    updatedLinks,
    summary,
  };
}
