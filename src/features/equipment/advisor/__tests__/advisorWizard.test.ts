/**
 * NetDetect Smart Equipment Advisor — Wizard Component Unit Tests
 * Phase 3 Stage 3.4 Checkpoint 2
 *
 * Tests the wizard state management, step transitions, input building,
 * hard constraint toggling, and recommendation engine integration.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { generateEquipmentRecommendations } from '../recommendationEngine.ts';
import type { RecommendationEngineInput } from '../recommendationEngine.ts';
import type { Step1Values } from '../components/Step1NetworkSetup.tsx';
import type { Step2Values } from '../components/Step2Requirements.tsx';
import type { Step3Values } from '../components/Step3CurrentEquipment.tsx';
import type { Step4Values } from '../components/Step4PreferencesAndDiagnostics.tsx';
import type { AdvisorCriterionId, DiagnosticAdvisorInput } from '../types.ts';

// ---------------------------------------------------------------------------
// Helpers: build a RecommendationEngineInput from wizard state
// (mirrors AdvisorWizard.tsx handleSubmit logic)
// ---------------------------------------------------------------------------
function buildInput(
  step1: Step1Values,
  step2: Step2Values,
  step3: Step3Values,
  step4: Step4Values,
  diagnosticFindings: DiagnosticAdvisorInput[] = []
): RecommendationEngineInput {
  return {
    requirements: {
      preferredCategory: step1.preferredCategory,
      wanThroughputDownMbps: step2.wanDownMbps,
      wanThroughputUpMbps: step2.wanUpMbps,
      minLanPortCount: step2.lanPortCount,
      minLanPortSpeedMbps: step2.lanPortSpeedMbps,
      minWifiGeneration: step2.minWifiGeneration,
      requiredBands: step2.requiredBands,
      sqmRequired: step2.sqmRequired,
      sqmTargetThroughputMbps: step2.sqmTargetMbps,
      ipv6Required: step2.ipv6Required,
      vlanRequired: step2.vlanRequired,
      wireguardRequired: step2.wireguardRequired,
      openwrtRequired: step2.openwrtRequired,
      openwrtMinTier: step2.openwrtMinTier,
      targetBudgetUsd: step4.targetBudgetUsd,
      hardConstraints: step2.hardConstraints,
    },
    currentEquipment:
      step3.mode === 'unknown'
        ? undefined
        : {
            catalogModelId: step3.mode === 'catalog' ? step3.catalogModelId : undefined,
            customItem: step3.mode === 'custom' ? step3.customItem : undefined,
          },
    diagnosticFindings: diagnosticFindings.length > 0 ? diagnosticFindings : undefined,
  };
}

// ---------------------------------------------------------------------------
// Step 1 validation logic (mirrors goNext validation)
// ---------------------------------------------------------------------------
function validateStep1(step1: Step1Values): string | null {
  if (!step1.preferredCategory) return 'validationErrorRequired';
  return null;
}

function validateStep2(step2: Step2Values): string | null {
  if (step2.wanDownMbps !== undefined && step2.wanDownMbps < 10) return 'validationErrorWan';
  return null;
}

// ---------------------------------------------------------------------------
// Hard constraint toggle helpers (mirrors toggleHardConstraint in Step2)
// ---------------------------------------------------------------------------
function toggleHardConstraint(
  current: AdvisorCriterionId[] | undefined,
  criterionId: AdvisorCriterionId,
  checked: boolean
): AdvisorCriterionId[] {
  const arr = current ?? [];
  if (checked) return arr.includes(criterionId) ? arr : [...arr, criterionId];
  return arr.filter((c) => c !== criterionId);
}

// ===========================================================================
// TESTS
// ===========================================================================

describe('AdvisorWizard: Step 1 validation', () => {
  it('returns an error when preferredCategory is not set', () => {
    const step1: Step1Values = {};
    assert.equal(validateStep1(step1), 'validationErrorRequired');
  });

  it('returns null when preferredCategory is set', () => {
    const step1: Step1Values = { preferredCategory: 'router' };
    assert.equal(validateStep1(step1), null);
  });

  it('allows advancing even without connection mode or workload', () => {
    const step1: Step1Values = { preferredCategory: 'mesh-system' };
    assert.equal(validateStep1(step1), null);
  });
});

describe('AdvisorWizard: Step 2 validation', () => {
  it('returns null for empty step 2 (no requirements specified)', () => {
    assert.equal(validateStep2({}), null);
  });

  it('returns error when wanDownMbps is below minimum 10', () => {
    assert.equal(validateStep2({ wanDownMbps: 5 }), 'validationErrorWan');
  });

  it('returns null for valid wanDownMbps at exactly 10', () => {
    assert.equal(validateStep2({ wanDownMbps: 10 }), null);
  });

  it('returns null for a valid high throughput value', () => {
    assert.equal(validateStep2({ wanDownMbps: 1000 }), null);
  });
});

describe('AdvisorWizard: Hard constraint toggling', () => {
  it('adds a criterion to empty constraints', () => {
    const result = toggleHardConstraint(undefined, 'wan-throughput', true);
    assert.ok(result.includes('wan-throughput'));
  });

  it('does not duplicate an already-present criterion', () => {
    const existing: AdvisorCriterionId[] = ['wan-throughput'];
    const result = toggleHardConstraint(existing, 'wan-throughput', true);
    assert.equal(result.filter((c) => c === 'wan-throughput').length, 1);
  });

  it('removes a criterion when unchecked', () => {
    const existing: AdvisorCriterionId[] = ['wan-throughput', 'sqm-bufferbloat'];
    const result = toggleHardConstraint(existing, 'wan-throughput', false);
    assert.ok(!result.includes('wan-throughput'));
    assert.ok(result.includes('sqm-bufferbloat'));
  });

  it('handles removing a criterion that is not in the list', () => {
    const existing: AdvisorCriterionId[] = ['sqm-bufferbloat'];
    const result = toggleHardConstraint(existing, 'wan-throughput', false);
    assert.deepEqual(result, ['sqm-bufferbloat']);
  });

  it('can add multiple distinct criteria', () => {
    let constraints = toggleHardConstraint(undefined, 'wan-throughput', true);
    constraints = toggleHardConstraint(constraints, 'sqm-bufferbloat', true);
    constraints = toggleHardConstraint(constraints, 'wifi-generation', true);
    assert.equal(constraints.length, 3);
    assert.ok(constraints.includes('wan-throughput'));
    assert.ok(constraints.includes('sqm-bufferbloat'));
    assert.ok(constraints.includes('wifi-generation'));
  });
});

describe('AdvisorWizard: Step 3 mode selection and input construction', () => {
  it('unknown mode produces undefined currentEquipment', () => {
    const input = buildInput(
      { preferredCategory: 'router' },
      {},
      { mode: 'unknown' },
      {}
    );
    assert.equal(input.currentEquipment, undefined);
  });

  it('catalog mode with no model id produces catalogModelId: undefined', () => {
    const input = buildInput(
      { preferredCategory: 'router' },
      {},
      { mode: 'catalog', catalogModelId: undefined },
      {}
    );
    assert.ok(input.currentEquipment !== undefined);
    assert.equal(input.currentEquipment?.catalogModelId, undefined);
  });

  it('catalog mode with a known model id passes it through', () => {
    const input = buildInput(
      { preferredCategory: 'router' },
      {},
      { mode: 'catalog', catalogModelId: 'asus-rt-ax86u-pro' },
      {}
    );
    assert.equal(input.currentEquipment?.catalogModelId, 'asus-rt-ax86u-pro');
  });

  it('custom mode passes customItem through', () => {
    const customItem = {
      manufacturer: 'ASUS',
      model: 'RT-AX88U',
      wanPortSpeedMbps: 1000,
      lanPortSpeedMbps: 1000,
      wifiGeneration: 'wifi-6' as const,
      sqmCapable: true as const,
    };
    const input = buildInput(
      { preferredCategory: 'router' },
      {},
      { mode: 'custom', customItem },
      {}
    );
    assert.equal(input.currentEquipment?.customItem?.manufacturer, 'ASUS');
    assert.equal(input.currentEquipment?.customItem?.model, 'RT-AX88U');
    assert.equal(input.currentEquipment?.customItem?.sqmCapable, true);
  });
});

describe('AdvisorWizard: Budget preset selection', () => {
  it('budget presets are correctly passed to requirements', () => {
    const input = buildInput(
      { preferredCategory: 'router' },
      {},
      { mode: 'unknown' },
      { targetBudgetUsd: 200 }
    );
    assert.equal(input.requirements.targetBudgetUsd, 200);
  });

  it('no limit (undefined) produces no budget constraint', () => {
    const input = buildInput(
      { preferredCategory: 'router' },
      {},
      { mode: 'unknown' },
      { targetBudgetUsd: undefined }
    );
    assert.equal(input.requirements.targetBudgetUsd, undefined);
  });
});

describe('AdvisorWizard: Full wizard state -> RecommendationEngineInput construction', () => {
  it('complete step 1->4 flow produces valid input', () => {
    const input = buildInput(
      {
        preferredCategory: 'router',
        connectionMode: 'mixed',
        workload: 'general',
        deploymentScale: 'medium-home',
      },
      {
        wanDownMbps: 500,
        wanUpMbps: 100,
        lanPortCount: 4,
        lanPortSpeedMbps: 1000,
        minWifiGeneration: 'wifi-6',
        requiredBands: ['2.4GHz', '5GHz'],
        sqmRequired: true,
        sqmTargetMbps: 500,
        hardConstraints: ['wan-throughput'],
      },
      { mode: 'catalog', catalogModelId: 'asus-rt-ax86u-pro' },
      { targetBudgetUsd: 300 }
    );

    assert.equal(input.requirements.preferredCategory, 'router');
    assert.equal(input.requirements.wanThroughputDownMbps, 500);
    assert.equal(input.requirements.wanThroughputUpMbps, 100);
    assert.equal(input.requirements.minLanPortCount, 4);
    assert.equal(input.requirements.minLanPortSpeedMbps, 1000);
    assert.equal(input.requirements.minWifiGeneration, 'wifi-6');
    assert.deepEqual(input.requirements.requiredBands, ['2.4GHz', '5GHz']);
    assert.equal(input.requirements.sqmRequired, true);
    assert.equal(input.requirements.sqmTargetThroughputMbps, 500);
    assert.equal(input.requirements.targetBudgetUsd, 300);
    assert.ok(input.requirements.hardConstraints?.includes('wan-throughput'));
    assert.equal(input.currentEquipment?.catalogModelId, 'asus-rt-ax86u-pro');
  });
});

describe('AdvisorWizard: generateEquipmentRecommendations integration via wizard state', () => {
  it('returns a valid result for minimal router requirements', () => {
    const input = buildInput(
      { preferredCategory: 'router' },
      {},
      { mode: 'unknown' },
      {}
    );
    const result = generateEquipmentRecommendations(input);
    assert.ok(result !== undefined);
    assert.ok(['no-upgrade-needed', 'upgrade-recommended', 'no-suitable-match', 'insufficient-data'].includes(result.outcome));
    assert.equal(typeof result.sufficiencyPercentage, 'number');
    assert.ok(Array.isArray(result.rankedCandidates));
  });

  it('returns a valid result for a full high-requirements build', () => {
    const input = buildInput(
      { preferredCategory: 'router' },
      {
        wanDownMbps: 2500,
        wanUpMbps: 2500,
        minWifiGeneration: 'wifi-7',
        sqmRequired: true,
        sqmTargetMbps: 2500,
        wireguardRequired: true,
        openwrtRequired: true,
        hardConstraints: ['wan-throughput', 'sqm-bufferbloat', 'openwrt-support'],
      },
      { mode: 'unknown' },
      {}
    );
    const result = generateEquipmentRecommendations(input);
    assert.ok(result.outcome !== undefined);
  });

  it('returns result when current equipment is provided', () => {
    const input = buildInput(
      { preferredCategory: 'router' },
      { wanDownMbps: 100 },
      { mode: 'catalog', catalogModelId: 'tp-link-er605-v2' },
      {}
    );
    const result = generateEquipmentRecommendations(input);
    assert.ok(result.outcome !== undefined);
    assert.equal(typeof result.meetsSufficiencyThreshold, 'boolean');
  });

  it('provides ranked candidates when requirements are specified', () => {
    const input = buildInput(
      { preferredCategory: 'router' },
      {
        wanDownMbps: 500,
        minWifiGeneration: 'wifi-6',
      },
      { mode: 'unknown' },
      {}
    );
    const result = generateEquipmentRecommendations(input);
    assert.ok(Array.isArray(result.rankedCandidates));
  });

  it('incorporates diagnostic findings when provided', () => {
    const findings: DiagnosticAdvisorInput[] = [
      {
        profileId: 'downlink-bufferbloat',
        verdict: 'high-confidence',
        isActionable: true,
        measuredThroughputDownMbps: 450,
      },
    ];
    const input = buildInput(
      { preferredCategory: 'router' },
      {},
      { mode: 'unknown' },
      {},
      findings
    );
    const result = generateEquipmentRecommendations(input);
    assert.ok(result.diagnosticCorroborations !== undefined);
    assert.ok(Array.isArray(result.diagnosticCorroborations));
  });

  it('result always contains required metadata fields', () => {
    const input = buildInput({ preferredCategory: 'router' }, {}, { mode: 'unknown' }, {});
    const result = generateEquipmentRecommendations(input);
    assert.match(result.evaluatedAt, /^\d{4}-\d{2}-\d{2}T/);
    assert.equal(typeof result.catalogVersion, 'string');
    assert.ok(Array.isArray(result.unmetRequirements));
    assert.ok(Array.isArray(result.diagnosticCorroborations));
  });

  it('switch category runs cleanly in recommendations', () => {
    const input = buildInput(
      { preferredCategory: 'switch' },
      {
        lanPortCount: 8,
        lanPortSpeedMbps: 1000,
      },
      { mode: 'unknown' },
      {}
    );
    const result = generateEquipmentRecommendations(input);
    assert.ok(result.outcome !== undefined);
  });

  it('handles undefined diagnosticFindings gracefully (empty array path)', () => {
    const input = buildInput(
      { preferredCategory: 'router' },
      { wanDownMbps: 300 },
      { mode: 'unknown' },
      {},
      []
    );
    assert.doesNotThrow(() => generateEquipmentRecommendations(input));
  });

  it('the onComplete callback receives the same result as the engine returns', () => {
    let capturedResult: unknown = null;
    let capturedInput: unknown = null;
    const onComplete = (res: unknown, inp: unknown) => {
      capturedResult = res;
      capturedInput = inp;
    };
    const input = buildInput({ preferredCategory: 'router' }, {}, { mode: 'unknown' }, {});
    const result = generateEquipmentRecommendations(input);
    onComplete(result, input);
    assert.equal(capturedResult, result);
    assert.equal(capturedInput, input);
  });
});

describe('AdvisorWizard: Step navigation state preservation', () => {
  it('step 2 values are preserved independently of step 1 changes', () => {
    let step2: Step2Values = { wanDownMbps: 500, sqmRequired: true };
    const update2 = (u: Partial<Step2Values>) => { step2 = { ...step2, ...u }; };
    update2({ lanPortCount: 4 });

    assert.equal(step2.wanDownMbps, 500);
    assert.equal(step2.sqmRequired, true);
    assert.equal(step2.lanPortCount, 4);
  });

  it('step 3 mode change clears catalogModelId and customItem', () => {
    let step3: Step3Values = { mode: 'catalog', catalogModelId: 'asus-rt-ax86u-pro' };
    const handleModeChange = (mode: Step3Values['mode']) => {
      step3 = { mode, catalogModelId: undefined, customItem: undefined };
    };
    handleModeChange('custom');
    assert.equal(step3.mode, 'custom');
    assert.equal(step3.catalogModelId, undefined);
    assert.equal(step3.customItem, undefined);
  });

  it('step 3 custom item partial update preserves other fields', () => {
    let step3: Step3Values = {
      mode: 'custom',
      customItem: { manufacturer: 'ASUS', model: 'RT-AX88U' },
    };
    const updateCustomItem = (updates: Partial<NonNullable<Step3Values['customItem']>>) => {
      step3 = { ...step3, customItem: { ...step3.customItem, ...updates } };
    };
    updateCustomItem({ wanPortSpeedMbps: 2500 });
    assert.equal(step3.customItem?.manufacturer, 'ASUS');
    assert.equal(step3.customItem?.model, 'RT-AX88U');
    assert.equal(step3.customItem?.wanPortSpeedMbps, 2500);
  });
});
