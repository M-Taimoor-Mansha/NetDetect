/**
 * NetDetect Phase 3 Stage 3.2 Checkpoint 2
 * Deterministic Decision Engine & Contradiction Resolver
 *
 * Evaluates extracted diagnostic evidence against profile rule definitions
 * using a deterministic criteria-satisfaction state machine:
 *
 * Precedence Pipeline:
 * 0. Cancellation Guard: User-cancelled runs cannot yield diagnoses -> UNDETERMINED.
 * 1. Hard Disqualifiers: Any active disqualifier or invalid required measurement forces UNDETERMINED.
 * 2. Hard Contradictions: Valid, reliable counter-evidence forces CONTRADICTED. (Invalid/degraded measurements cannot contradict).
 * 3. Required Evidence: All essential required criteria must be present and reliable. Missing or invalid required evidence strictly forces UNDETERMINED.
 * 4. Primary Required Satisfaction:
 *    - If all required criteria are met:
 *      * Evaluates explicitly grouped corroborating criteria (anti-double-counting).
 *      * >= 1 explicit independent group -> HIGH CONFIDENCE.
 *      * 0 explicit independent groups -> MEDIUM CONFIDENCE. (Ungrouped corroborations cannot produce High confidence).
 *    - If none met -> NOT DETECTED.
 * 5. Explicit Secondary Low Confidence Pathway:
 *    - If primary required criteria are not met or missing, evaluates secondaryLowConfidenceCriteria.
 *    - ONLY if the profile explicitly defined a secondary pathway AND all secondary criteria are met -> LOW CONFIDENCE.
 *    - Otherwise -> UNDETERMINED (missing data) or NOT DETECTED.
 */

import type {
  DiagnosticEvidenceItem,
  ExtractedEvidenceSet,
  TroubleshootingProfileId,
} from '../types/troubleshooting.ts';
import type {
  CriterionEvaluationResult,
  EvaluationCriterion,
  ProfileEvaluationResult,
  ProfileRuleDefinition,
  ProfileVerdict,
} from '../types/decision.ts';

/**
 * Master Deterministic Decision Engine
 */
export class DeterministicDecisionEngine {
  /**
   * Evaluates a single profile rule definition against an extracted evidence set.
   */
  public evaluateProfile(
    rule: ProfileRuleDefinition,
    evidenceSet: ExtractedEvidenceSet
  ): ProfileEvaluationResult {
    // Index evidence by metricKey for fast deterministic lookup
    const evidenceMap = new Map<string, DiagnosticEvidenceItem>();
    for (const item of evidenceSet.items) {
      evidenceMap.set(item.metricKey, item);
    }

    const satisfiedCriteria: CriterionEvaluationResult[] = [];
    const contradictedCriteria: CriterionEvaluationResult[] = [];
    const missingCriteria: CriterionEvaluationResult[] = [];
    const invalidCriteria: CriterionEvaluationResult[] = [];
    const neutralCriteria: CriterionEvaluationResult[] = [];

    // Helper to evaluate a list of criteria
    const evaluateList = (criteria: EvaluationCriterion[]) => {
      for (const criterion of criteria) {
        const evidenceItem = evidenceMap.get(criterion.metricKey);
        const evalOutcome = criterion.evaluator(evidenceItem, evidenceMap);

        const result: CriterionEvaluationResult = {
          criterionId: criterion.id,
          metricKey: criterion.metricKey,
          labelKey: criterion.labelKey,
          correlationGroup: criterion.correlationGroup,
          status: evalOutcome.invalid
            ? 'invalid'
            : evalOutcome.contradicted
            ? 'contradicted'
            : evalOutcome.missing
            ? 'missing'
            : evalOutcome.satisfied
            ? 'satisfied'
            : 'neutral',
          reliability: evidenceItem?.reliability ?? 'unavailable',
          measuredValueFormatted: evidenceItem?.measuredValueFormatted ?? '—',
          explanationKey: evalOutcome.explanationKey,
          disqualifier: Boolean(criterion.isDisqualifier),
          contradiction: Boolean(criterion.isContradiction),
        };

        if (evalOutcome.invalid) {
          invalidCriteria.push(result);
        } else if (evalOutcome.contradicted) {
          contradictedCriteria.push(result);
        } else if (evalOutcome.missing) {
          missingCriteria.push(result);
        } else if (evalOutcome.satisfied) {
          satisfiedCriteria.push(result);
        } else {
          neutralCriteria.push(result);
        }
      }
    };

    // -------------------------------------------------------------
    // Precedence Step 0: Test Run Cancellation Guard
    // -------------------------------------------------------------
    if (evidenceSet.isRunCancelled) {
      return this.buildResult(
        rule.profileId,
        'undetermined',
        'troubleshooting.verdict.undetermined_cancelled',
        'troubleshooting.verdict.reason_test_run_cancelled',
        satisfiedCriteria,
        contradictedCriteria,
        missingCriteria,
        invalidCriteria,
        neutralCriteria,
        rule.requiredCriteria.length,
        []
      );
    }

    // Evaluate all criteria categories
    evaluateList(rule.hardDisqualifiers);
    evaluateList(rule.hardContradictions);
    evaluateList(rule.requiredCriteria);
    if (rule.secondaryLowConfidenceCriteria) {
      evaluateList(rule.secondaryLowConfidenceCriteria);
    }
    evaluateList(rule.corroboratingCriteria);

    // -------------------------------------------------------------
    // Precedence Step 1: Hard Disqualifiers Check
    // If any disqualifier is triggered, verdict is strictly UNDETERMINED
    // -------------------------------------------------------------
    const activeDisqualifier =
      invalidCriteria.find((c) => c.disqualifier) ||
      satisfiedCriteria.find((c) => c.disqualifier);

    if (activeDisqualifier) {
      return this.buildResult(
        rule.profileId,
        'undetermined',
        'troubleshooting.verdict.undetermined_disqualified',
        activeDisqualifier.explanationKey || 'troubleshooting.verdict.reason_hard_disqualifier',
        satisfiedCriteria,
        contradictedCriteria,
        missingCriteria,
        invalidCriteria,
        neutralCriteria,
        rule.requiredCriteria.length,
        []
      );
    }

    // -------------------------------------------------------------
    // Precedence Step 2: Hard Contradictions Check
    // A contradiction MUST be supported by reliable evidence.
    // Degraded or invalid evidence cannot produce a valid contradiction.
    // -------------------------------------------------------------
    const activeContradiction =
      contradictedCriteria.find((c) => c.contradiction && c.reliability === 'reliable') ||
      satisfiedCriteria.find((c) => c.contradiction && c.reliability === 'reliable');

    if (activeContradiction) {
      return this.buildResult(
        rule.profileId,
        'contradicted',
        'troubleshooting.verdict.contradicted',
        activeContradiction.explanationKey || 'troubleshooting.verdict.reason_hard_contradiction',
        satisfiedCriteria,
        contradictedCriteria,
        missingCriteria,
        invalidCriteria,
        neutralCriteria,
        rule.requiredCriteria.length,
        []
      );
    }

    // -------------------------------------------------------------
    // Precedence Step 3: Required Evidence Verification
    // All primary required criteria must be present and reliable.
    // -------------------------------------------------------------
    const requiredCriteriaIds = new Set(rule.requiredCriteria.map((c) => c.id));
    const missingRequired = missingCriteria.filter((c) => requiredCriteriaIds.has(c.criterionId));
    const invalidRequired = invalidCriteria.filter((c) => requiredCriteriaIds.has(c.criterionId));

    // If required evidence is missing or invalid, check whether an explicit secondary pathway exists
    if (missingRequired.length > 0 || invalidRequired.length > 0) {
      // Evaluate secondary pathway if defined
      if (rule.secondaryLowConfidenceCriteria && rule.secondaryLowConfidenceCriteria.length > 0) {
        const secondaryIds = new Set(rule.secondaryLowConfidenceCriteria.map((c) => c.id));
        const satisfiedSecondary = satisfiedCriteria.filter((c) => secondaryIds.has(c.criterionId));
        const missingSecondary = missingCriteria.filter((c) => secondaryIds.has(c.criterionId));
        const invalidSecondary = invalidCriteria.filter((c) => secondaryIds.has(c.criterionId));

        // Only emit Low Confidence if ALL secondary criteria are reliably satisfied
        if (
          satisfiedSecondary.length === rule.secondaryLowConfidenceCriteria.length &&
          missingSecondary.length === 0 &&
          invalidSecondary.length === 0
        ) {
          return this.buildResult(
            rule.profileId,
            'low-confidence',
            'troubleshooting.verdict.low_confidence_secondary',
            satisfiedSecondary[0]?.explanationKey || 'troubleshooting.verdict.reason_secondary_pathway_satisfied',
            satisfiedCriteria,
            contradictedCriteria,
            missingCriteria,
            invalidCriteria,
            neutralCriteria,
            rule.requiredCriteria.length,
            []
          );
        }
      }

      // No valid secondary pathway: Missing or invalid required evidence MUST produce UNDETERMINED
      const reasonKey =
        invalidRequired.length > 0
          ? invalidRequired[0].explanationKey
          : missingRequired[0].explanationKey;

      return this.buildResult(
        rule.profileId,
        'undetermined',
        'troubleshooting.verdict.undetermined_missing_required',
        reasonKey || 'troubleshooting.verdict.reason_missing_required_evidence',
        satisfiedCriteria,
        contradictedCriteria,
        missingCriteria,
        invalidCriteria,
        neutralCriteria,
        rule.requiredCriteria.length,
        []
      );
    }

    // Check how many primary required criteria are satisfied
    const satisfiedRequired = satisfiedCriteria.filter((c) =>
      requiredCriteriaIds.has(c.criterionId)
    );

    // If none of the required criteria are satisfied, the profile is NOT DETECTED
    if (satisfiedRequired.length === 0) {
      return this.buildResult(
        rule.profileId,
        'not-detected',
        'troubleshooting.verdict.not_detected',
        'troubleshooting.verdict.reason_required_criteria_not_met',
        satisfiedCriteria,
        contradictedCriteria,
        missingCriteria,
        invalidCriteria,
        neutralCriteria,
        rule.requiredCriteria.length,
        []
      );
    }

    // If only some required criteria are satisfied (and no explicit secondary pathway defined):
    // Partial required criteria alone DO NOT yield low confidence unless an explicit secondary pathway is met.
    if (satisfiedRequired.length < rule.requiredCriteria.length) {
      return this.buildResult(
        rule.profileId,
        'not-detected',
        'troubleshooting.verdict.not_detected',
        'troubleshooting.verdict.reason_required_criteria_not_met',
        satisfiedCriteria,
        contradictedCriteria,
        missingCriteria,
        invalidCriteria,
        neutralCriteria,
        rule.requiredCriteria.length,
        []
      );
    }

    // -------------------------------------------------------------
    // Precedence Step 4: Anti-Double-Counting Corroboration Engine
    // All required criteria are satisfied and reliable.
    // Now evaluate independent corroborating groups.
    // RULE: Ungrouped criteria (no correlationGroup) MUST NOT produce High confidence!
    // -------------------------------------------------------------
    const secondaryIds = new Set(rule.secondaryLowConfidenceCriteria?.map((c) => c.id) ?? []);
    const satisfiedCorroborating = satisfiedCriteria.filter(
      (c) => !requiredCriteriaIds.has(c.criterionId) && !secondaryIds.has(c.criterionId)
    );

    // Only collect criteria that EXPLICITLY specify a correlationGroup
    const uniqueCorroborationGroups = new Set<string>();
    for (const c of satisfiedCorroborating) {
      if (c.correlationGroup && c.correlationGroup.trim() !== '') {
        uniqueCorroborationGroups.add(c.correlationGroup);
      }
    }

    const corroborationGroupsList = Array.from(uniqueCorroborationGroups);

    // If at least one EXPLICIT independent corroboration group is satisfied -> HIGH CONFIDENCE
    if (corroborationGroupsList.length > 0) {
      return this.buildResult(
        rule.profileId,
        'high-confidence',
        'troubleshooting.verdict.high_confidence',
        'troubleshooting.verdict.reason_high_confidence_corroborated',
        satisfiedCriteria,
        contradictedCriteria,
        missingCriteria,
        invalidCriteria,
        neutralCriteria,
        rule.requiredCriteria.length,
        corroborationGroupsList
      );
    }

    // If all required criteria are satisfied but zero explicit corroborating groups exist -> MEDIUM CONFIDENCE
    return this.buildResult(
      rule.profileId,
      'medium-confidence',
      'troubleshooting.verdict.medium_confidence',
      'troubleshooting.verdict.reason_medium_confidence_uncorroborated',
      satisfiedCriteria,
      contradictedCriteria,
      missingCriteria,
      invalidCriteria,
      neutralCriteria,
      rule.requiredCriteria.length,
      []
    );
  }

  /**
   * Helper to construct a typed, immutable ProfileEvaluationResult
   */
  private buildResult(
    profileId: TroubleshootingProfileId,
    verdict: ProfileVerdict,
    summaryVerdictKey: string,
    verdictReasonKey: string,
    satisfied: CriterionEvaluationResult[],
    contradicted: CriterionEvaluationResult[],
    missing: CriterionEvaluationResult[],
    invalid: CriterionEvaluationResult[],
    neutral: CriterionEvaluationResult[],
    totalRequiredCount: number,
    satisfiedCorroboratingGroups: string[]
  ): ProfileEvaluationResult {
    const isActionable =
      verdict === 'high-confidence' ||
      verdict === 'medium-confidence' ||
      verdict === 'low-confidence';

    return {
      profileId,
      verdict,
      isActionable,
      satisfiedRequiredCount: satisfied.filter((s) => !s.correlationGroup || !s.disqualifier).length,
      totalRequiredCount,
      satisfiedCorroboratingGroups,
      corroboratingCount: satisfiedCorroboratingGroups.length,
      satisfiedCriteria: [...satisfied],
      contradictedCriteria: [...contradicted],
      missingCriteria: [...missing],
      invalidCriteria: [...invalid],
      neutralCriteria: [...neutral],
      summaryVerdictKey,
      verdictReasonKey,
    };
  }
}
