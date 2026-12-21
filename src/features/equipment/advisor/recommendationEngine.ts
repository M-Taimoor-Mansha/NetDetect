/**
 * NetDetect Smart Equipment Advisor — Deterministic Recommendation Engine
 * Phase 3 Stage 3.4 Checkpoint 1
 *
 * Core pure evaluation engine implementing:
 * 1. Multi-attribute constraint satisfaction against verified catalog items
 * 2. Neutral, evidence-based recommendation scoring (zero affiliate bias)
 * 3. The 85% Sufficiency Heuristic ("No Upgrade Needed" rule)
 * 4. Stage 3.2 Diagnostic findings integration
 * 5. Deterministic tie-breaking and transparent explanation keys
 */

import type { EquipmentItem, EquipmentCatalog } from '../types/equipment.ts';
import defaultCatalogJson from '../catalog/equipment.json' with { type: 'json' };
import type {
  AdvisorUserRequirements,
  CurrentEquipmentContext,
  DiagnosticAdvisorInput,
  AdvisorRecommendationResult,
  CandidateEvaluation,
} from './types.ts';
import {
  evaluateCandidateEquipment,
  createSyntheticCurrentEquipment,
} from './constraintSolver.ts';
import { mapDiagnosticFindingsToRequirements } from './diagnosticMapper.ts';

// Sufficiency threshold constant: 85.0%
export const SUFFICIENCY_THRESHOLD_PERCENT = 85.0;

export interface RecommendationEngineInput {
  requirements: AdvisorUserRequirements;
  currentEquipment?: CurrentEquipmentContext;
  diagnosticFindings?: DiagnosticAdvisorInput[];
  catalog?: EquipmentCatalog;
}

/**
 * Deterministic comparison function to sort candidate evaluations stably
 */
export function compareCandidates(a: CandidateEvaluation, b: CandidateEvaluation): number {
  // 1. Eligibility first: eligible candidates always rank above ineligible ones
  if (a.isEligible !== b.isEligible) {
    return a.isEligible ? -1 : 1;
  }

  // 2. Overall suitability score descending
  if (b.overallScore !== a.overallScore) {
    return b.overallScore - a.overallScore;
  }

  // 3. Verification confidence descending ('high' > 'medium' > 'low')
  const confidenceRank = { high: 3, medium: 2, low: 1 };
  const confDiff = confidenceRank[b.confidence] - confidenceRank[a.confidence];
  if (confDiff !== 0) {
    return confDiff;
  }

  // 4. Release year descending (newer hardware breaks score ties)
  const yearA = a.equipment.releaseYear ?? 0;
  const yearB = b.equipment.releaseYear ?? 0;
  if (yearB !== yearA) {
    return yearB - yearA;
  }

  // 5. Final tie breaker: alphabetical by model name ascending
  return a.equipment.model.localeCompare(b.equipment.model);
}

/**
 * Main deterministic recommendation engine function.
 * Pure function with zero side effects, no cloud calls, and no React dependencies.
 */
export function generateEquipmentRecommendations(
  input: RecommendationEngineInput
): AdvisorRecommendationResult {
  const catalog = input.catalog ?? (defaultCatalogJson as unknown as EquipmentCatalog);
  const now = new Date().toISOString();

  // 1. Process and merge diagnostic findings if provided
  let effectiveRequirements: AdvisorUserRequirements = { ...input.requirements };
  const diagnosticCorroborations = [];

  if (input.diagnosticFindings && input.diagnosticFindings.length > 0) {
    const diagnosticMapping = mapDiagnosticFindingsToRequirements(input.diagnosticFindings);
    diagnosticCorroborations.push(...diagnosticMapping.corroborations);

    // Merge diagnostically suggested requirements without overriding explicit defined user preferences
    const definedUserRequirements = Object.fromEntries(
      Object.entries(effectiveRequirements).filter(([, value]) => value !== undefined)
    ) as Partial<AdvisorUserRequirements>;

    effectiveRequirements = {
      ...diagnosticMapping.suggestedRequirements,
      ...definedUserRequirements, // Explicit defined user input maintains precedence
    };
  }

  // 2. Evaluate all verified catalog models
  const allEvaluations: CandidateEvaluation[] = catalog.models.map((model) =>
    evaluateCandidateEquipment(model, effectiveRequirements)
  );

  // Sort candidates deterministically
  allEvaluations.sort(compareCandidates);

  // Filter to eligible candidates
  const eligibleCandidates = allEvaluations.filter((c) => c.isEligible);

  // 3. Evaluate Current Equipment (if specified)
  let currentEquipmentEvaluation: CandidateEvaluation | undefined;
  let meetsSufficiencyThreshold = false;
  let sufficiencyPercentage = 0;
  const unmetRequirements: AdvisorRecommendationResult['unmetRequirements'] = [];

  if (input.currentEquipment) {
    let currentItem: EquipmentItem | undefined;

    if (input.currentEquipment.catalogModelId) {
      currentItem = catalog.models.find(
        (m) => m.id === input.currentEquipment?.catalogModelId
      );
    }

    if (!currentItem && input.currentEquipment.customItem) {
      currentItem = createSyntheticCurrentEquipment(input.currentEquipment.customItem);
    }

    if (currentItem) {
      currentEquipmentEvaluation = evaluateCandidateEquipment(currentItem, effectiveRequirements);
      sufficiencyPercentage = currentEquipmentEvaluation.satisfactionPercentage;

      // Extract unmet requirements
      for (const evalItem of currentEquipmentEvaluation.requirementsBreakdown) {
        if (evalItem.status === 'verified-mismatch') {
          unmetRequirements.push({
            criterionId: evalItem.criterionId,
            titleKey: evalItem.titleKey,
            status: evalItem.status,
            explanationKey: evalItem.explanationKey,
          });
        }
      }

      // Check the 85% Sufficiency Heuristic:
      // Current equipment must satisfy >= 85.0% of applicable requirements AND have ZERO hard constraint failures!
      if (
        sufficiencyPercentage >= SUFFICIENCY_THRESHOLD_PERCENT &&
        currentEquipmentEvaluation.isEligible
      ) {
        meetsSufficiencyThreshold = true;
      }
    }
  }

  // 4. Determine Advisor Outcome
  let outcome: AdvisorRecommendationResult['outcome'];
  let outcomeReasonKey: string;

  // Rule: Insufficient requirements provided
  const hasSubstantiveRequirements =
    effectiveRequirements.wanThroughputDownMbps !== undefined ||
    effectiveRequirements.minLanPortCount !== undefined ||
    effectiveRequirements.minLanPortSpeedMbps !== undefined ||
    effectiveRequirements.minWifiGeneration !== undefined ||
    effectiveRequirements.requiredBands !== undefined ||
    effectiveRequirements.sqmRequired === true ||
    effectiveRequirements.openwrtRequired === true ||
    effectiveRequirements.meshRequired === true ||
    effectiveRequirements.wireguardRequired === true;

  if (!hasSubstantiveRequirements) {
    outcome = 'insufficient-data';
    outcomeReasonKey = 'advisor.outcome.insufficientRequirements';
  } else if (meetsSufficiencyThreshold) {
    // Sufficiency Rule: Current hardware is already sufficient
    outcome = 'no-upgrade-needed';
    outcomeReasonKey = 'advisor.outcome.currentEquipmentSufficient';
  } else if (eligibleCandidates.length === 0) {
    // No catalog device satisfies all mandatory hard constraints
    outcome = 'no-suitable-match';
    outcomeReasonKey = 'advisor.outcome.noEligibleCatalogModel';
  } else {
    // Standard upgrade recommendation
    outcome = 'upgrade-recommended';
    outcomeReasonKey = 'advisor.outcome.upgradeRecommendedReason';
  }

  return {
    outcome,
    outcomeReasonKey,
    currentEquipmentEvaluation,
    meetsSufficiencyThreshold,
    sufficiencyPercentage,
    rankedCandidates: allEvaluations,
    topRecommendation: eligibleCandidates[0],
    unmetRequirements,
    diagnosticCorroborations,
    evaluatedAt: now,
    catalogVersion: catalog.version ?? '1.0.0',
  };
}
