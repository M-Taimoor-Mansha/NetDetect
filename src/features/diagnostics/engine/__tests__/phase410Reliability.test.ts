import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getNodeUrl, isNodeUnconfigured } from '../config.ts';
import { generateEquipmentRecommendations } from '../../../equipment/advisor/recommendationEngine.ts';
import { createSyntheticCurrentEquipment } from '../../../equipment/advisor/constraintSolver.ts';
import { DeterministicDecisionEngine } from '../../../troubleshooting/engine/decisionEngine.ts';
import { ALL_TROUBLESHOOTING_PROFILES } from '../../../troubleshooting/rules/profileDefinitions.ts';

describe('Phase 4.10 Reliability & Correctness Regressions', () => {
  it('validates VITE_NETDETECT_NODE_URL protocol and rejects invalid or non-HTTP URLs', () => {
    assert.equal(getNodeUrl({ VITE_NETDETECT_NODE_URL: 'https://node.example.com/' }), 'https://node.example.com');
    assert.equal(getNodeUrl({ VITE_NETDETECT_NODE_URL: 'http://127.0.0.1:8080/' }), 'http://127.0.0.1:8080');
    assert.equal(getNodeUrl({ VITE_NETDETECT_NODE_URL: 'javascript:alert(1)' }), null);
    assert.equal(getNodeUrl({ VITE_NETDETECT_NODE_URL: 'not-a-valid-url' }), null);
    assert.equal(isNodeUnconfigured({ VITE_NETDETECT_NODE_URL: 'ftp://invalid.example.com' }), true);
  });

  it('preserves diagnostic suggestedRequirements when optional user fields are undefined', () => {
    const result = generateEquipmentRecommendations({
      requirements: {
        preferredCategory: 'router',
        wanThroughputDownMbps: undefined,
        sqmRequired: undefined,
        minWifiGeneration: undefined,
      },
      diagnosticFindings: [
        {
          profileId: 'downlink-bufferbloat',
          verdict: 'high-confidence',
          isActionable: true,
        },
      ],
    });

    assert.equal(result.diagnosticCorroborations.length > 0, true);
    const top = result.rankedCandidates[0];
    assert.ok(top, 'Expected at least one recommended candidate');
    assert.equal(top.equipment.software.sqmSupport.capable, true);
  });

  it('does not treat sqmCapable="unknown" as fq_codel capable in synthetic current equipment', () => {
    const synthetic = createSyntheticCurrentEquipment({
      sqmCapable: 'unknown',
    });
    assert.equal(synthetic.software.sqmSupport.capable, 'unknown');
    assert.deepEqual(synthetic.software.sqmSupport.algorithmsSupported, []);
  });

  it('counts only required criteria in satisfiedRequiredCount (excludes corroborating criteria)', () => {
    const engine = new DeterministicDecisionEngine();
    const profile = ALL_TROUBLESHOOTING_PROFILES.find((p) => p.profileId === 'downlink-bufferbloat');
    assert.ok(profile);

    const result = engine.evaluateProfile(profile, {
      reportId: 'test-report',
      timestamp: Date.now(),
      isRunCancelled: false,
      items: [],
      missingMetricKeys: [],
      invalidMetricKeys: [],
    });

    assert.equal(result.totalRequiredCount, profile.requiredCriteria.length);
    assert.ok(result.satisfiedRequiredCount <= profile.requiredCriteria.length);
  });
});
