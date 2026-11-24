/**
 * NetDetect Phase 3 Stage 3.2 Checkpoint 2
 * Decision Engine Types & Criteria Interfaces
 *
 * Defines the contract for profile rules, criteria evaluations,
 * and deterministic outcome classifications without pseudo-percentages.
 */

import type {
  DiagnosticEvidenceItem,
  EvidenceReliability,
  TroubleshootingProfileId,
} from './troubleshooting.ts';

/**
 * Deterministic outcome classification for a diagnostic profile evaluation
 */
export type ProfileVerdict =
  | 'high-confidence'   // All primary required criteria met, >= 1 independent corroboration group, zero contradictions, verified direct transport
  | 'medium-confidence' // All primary required criteria met, zero contradictions, but independent corroborating groups missing or unmeasured
  | 'low-confidence'    // Primary pathway unviable or unmeasured, but an explicitly defined weaker secondary evidence pathway is fully satisfied
  | 'undetermined'      // Essential required evidence missing or invalid; or triggered by hard disqualifier
  | 'contradicted'      // Reliable evidence directly and validly refutes the profile hypothesis
  | 'not-detected';     // Required criteria evaluated as reliable, but condition threshold not met

/**
 * Single evaluation criterion against a normalized metric or evidence item
 */
export interface EvaluationCriterion {
  id: string;
  metricKey: string;
  labelKey: string;
  correlationGroup?: string; // Explicit independent corroboration group (required for contributing to High confidence)
  isDisqualifier?: boolean;  // If true and fails or is invalid, forces UNDETERMINED
  isContradiction?: boolean; // If true and triggered, forces CONTRADICTED
  evaluator: (
    item: DiagnosticEvidenceItem | undefined,
    allEvidence: Map<string, DiagnosticEvidenceItem>
  ) => {
    satisfied: boolean;
    contradicted: boolean;
    missing: boolean;
    invalid: boolean;
    explanationKey: string;
  };
}

/**
 * Profile-specific rule definition contract
 */
export interface ProfileRuleDefinition {
  profileId: TroubleshootingProfileId;
  titleKey: string;
  descriptionKey: string;

  // Criteria Partitioning
  hardDisqualifiers: EvaluationCriterion[];
  hardContradictions: EvaluationCriterion[];
  requiredCriteria: EvaluationCriterion[];

  // Explicit secondary pathway for cautious Low Confidence (e.g., HTTP RTT variance proxy when WebRTC is blocked)
  secondaryLowConfidenceCriteria?: EvaluationCriterion[];

  // Corroborating criteria that MUST carry an explicit correlationGroup to contribute to High Confidence
  corroboratingCriteria: EvaluationCriterion[];
}

/**
 * Evaluated criterion outcome record
 */
export interface CriterionEvaluationResult {
  criterionId: string;
  metricKey: string;
  labelKey: string;
  correlationGroup?: string;
  status: 'satisfied' | 'contradicted' | 'missing' | 'invalid' | 'neutral';
  reliability: EvidenceReliability;
  measuredValueFormatted: string;
  explanationKey: string;
  disqualifier: boolean;
  contradiction: boolean;
}

/**
 * Comprehensive deterministic outcome for a single profile evaluation
 */
export interface ProfileEvaluationResult {
  profileId: TroubleshootingProfileId;
  verdict: ProfileVerdict;
  isActionable: boolean; // True only for high-confidence, medium-confidence, and low-confidence

  // Transparent criteria breakdown
  satisfiedRequiredCount: number;
  totalRequiredCount: number;
  satisfiedCorroboratingGroups: string[]; // Explicit independent correlation groups satisfied
  corroboratingCount: number;

  // Granular explanation lists for UI rendering
  satisfiedCriteria: CriterionEvaluationResult[];
  contradictedCriteria: CriterionEvaluationResult[];
  missingCriteria: CriterionEvaluationResult[];
  invalidCriteria: CriterionEvaluationResult[];
  neutralCriteria: CriterionEvaluationResult[];

  // Primary reasoning key
  summaryVerdictKey: string;
  verdictReasonKey: string;
}
