/**
 * NetDetect Phase 3 Stage 3.2 Checkpoint 2
 * Deterministic Decision Engine & Contradiction Resolver Unit Tests
 * (Strengthened & Corrected)
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import type { ExtractedEvidenceSet, DiagnosticEvidenceItem } from '../types/troubleshooting.ts';
import type { ProfileRuleDefinition } from '../types/decision.ts';
import { DeterministicDecisionEngine } from '../engine/decisionEngine.ts';

function createMockEvidenceSet(
  items: DiagnosticEvidenceItem[],
  isRunCancelled = false
): ExtractedEvidenceSet {
  return {
    reportId: 'test-report-decision-01',
    timestamp: Date.now(),
    isRunCancelled,
    items,
    missingMetricKeys: items.filter((i) => i.evaluation === 'missing').map((i) => i.metricKey),
    invalidMetricKeys: items.filter((i) => i.evaluation === 'invalid').map((i) => i.metricKey),
  };
}

function createEvidenceItem(
  metricKey: string,
  rawNumericValue: number | null,
  evaluation: 'supporting' | 'contradictory' | 'neutral' | 'missing' | 'invalid' = 'supporting',
  reliability: 'reliable' | 'degraded' | 'unavailable' = 'reliable',
  disqualifier = false
): DiagnosticEvidenceItem {
  return {
    id: `ev-${metricKey}`,
    metricKey,
    labelKey: `evidence.${metricKey}.label`,
    origin: 'measured',
    evaluation,
    reliability,
    sourceEngine: 'webrtc',
    measuredValueFormatted: rawNumericValue !== null ? `${rawNumericValue}` : '—',
    rawNumericValue,
    explanationKey: `evidence.${metricKey}.explanation`,
    disqualifier,
    timestampMs: Date.now(),
  };
}

describe('Stage 3.2 Checkpoint 2 Corrections: Deterministic Decision Engine & Contradiction Resolver', () => {
  const engine = new DeterministicDecisionEngine();

  // Primary rule with explicit correlation groups and explicit secondary pathway
  const sampleRule: ProfileRuleDefinition = {
    profileId: 'elevated-base-latency',
    titleKey: 'troubleshooting.profiles.high_latency.title',
    descriptionKey: 'troubleshooting.profiles.high_latency.description',

    hardDisqualifiers: [
      {
        id: 'disqualifier-turn-relay',
        metricKey: 'webrtc.transport',
        labelKey: 'troubleshooting.criteria.turn_relay',
        isDisqualifier: true,
        evaluator: (item) => ({
          satisfied: item?.evaluation === 'contradictory' || item?.reliability === 'degraded',
          contradicted: false,
          missing: !item,
          invalid: false,
          explanationKey: 'troubleshooting.reason.turn_relay_disqualifier',
        }),
      },
    ],

    hardContradictions: [
      {
        id: 'contradiction-low-latency',
        metricKey: 'webrtc.rtt.median',
        labelKey: 'troubleshooting.criteria.low_latency',
        isContradiction: true,
        evaluator: (item) => {
          // Zero-loss or low-latency contradiction requires RELIABLE evidence
          const isReliable = item?.reliability === 'reliable';
          const isLow = Boolean(item && item.rawNumericValue !== null && item.rawNumericValue <= 35);
          return {
            satisfied: isReliable && isLow,
            contradicted: false,
            missing: !item || item.evaluation === 'missing',
            invalid: item?.reliability !== 'reliable',
            explanationKey: 'troubleshooting.reason.contradicted_by_low_rtt',
          };
        },
      },
    ],

    requiredCriteria: [
      {
        id: 'req-high-rtt',
        metricKey: 'webrtc.rtt.median',
        labelKey: 'troubleshooting.criteria.high_rtt',
        evaluator: (item) => {
          const isReliable = item?.reliability === 'reliable';
          const isHigh = Boolean(item && item.rawNumericValue !== null && item.rawNumericValue > 75);
          return {
            satisfied: isReliable && isHigh,
            contradicted: false,
            missing: !item || item.evaluation === 'missing' || item.reliability === 'unavailable',
            invalid: item?.reliability === 'degraded' || item?.reliability === 'unavailable' || item?.evaluation === 'invalid',
            explanationKey: 'troubleshooting.reason.rtt_elevation_satisfied',
          };
        },
      },
    ],

    // Explicit secondary pathway: Cautious Low Confidence when WebRTC UDP is unavailable, but HTTP RTT is very high
    secondaryLowConfidenceCriteria: [
      {
        id: 'sec-high-http-rtt',
        metricKey: 'http.rtt',
        labelKey: 'troubleshooting.criteria.high_http_rtt',
        evaluator: (item) => ({
          satisfied: Boolean(item && item.reliability === 'reliable' && item.rawNumericValue !== null && item.rawNumericValue > 130),
          contradicted: false,
          missing: !item || item.reliability === 'unavailable',
          invalid: item?.reliability !== 'reliable',
          explanationKey: 'troubleshooting.reason.http_rtt_secondary_satisfied',
        }),
      },
    ],

    corroboratingCriteria: [
      {
        id: 'corrob-low-jitter',
        metricKey: 'webrtc.jitter.rfc3550',
        labelKey: 'troubleshooting.criteria.low_jitter',
        correlationGroup: 'stability-group', // Explicit correlation group
        evaluator: (item) => ({
          satisfied: Boolean(item && item.reliability === 'reliable' && item.rawNumericValue !== null && item.rawNumericValue <= 4.0),
          contradicted: false,
          missing: !item || item.reliability === 'unavailable',
          invalid: item?.reliability !== 'reliable',
          explanationKey: 'troubleshooting.reason.low_jitter_corroborates_stable_distance',
        }),
      },
      {
        id: 'corrob-zero-loss',
        metricKey: 'webrtc.message_loss',
        labelKey: 'troubleshooting.criteria.zero_loss',
        correlationGroup: 'stability-group', // Same correlation group as low jitter
        evaluator: (item) => ({
          satisfied: Boolean(item && item.reliability === 'reliable' && item.rawNumericValue !== null && item.rawNumericValue === 0),
          contradicted: false,
          missing: !item || item.reliability === 'unavailable',
          invalid: item?.reliability !== 'reliable',
          explanationKey: 'troubleshooting.reason.zero_loss_corroborates_stable_distance',
        }),
      },
      {
        id: 'corrob-ungrouped',
        metricKey: 'browser.effective_type',
        labelKey: 'troubleshooting.criteria.effective_type',
        // NO correlationGroup declared!
        evaluator: (item) => ({
          satisfied: Boolean(item && item.evaluation === 'supporting'),
          contradicted: false,
          missing: !item,
          invalid: false,
          explanationKey: 'troubleshooting.reason.ungrouped_metric_observed',
        }),
      },
    ],
  };

  describe('1. Low Confidence & Missing/Invalid Required Evidence Corrections', () => {
    it('missing essential required evidence strictly produces UNDETERMINED (never Low confidence)', () => {
      const evidence = createMockEvidenceSet([
        createEvidenceItem('webrtc.transport', null, 'neutral', 'reliable'),
        // webrtc.rtt.median is completely missing
        // Secondary HTTP RTT is NOT satisfied
        createEvidenceItem('http.rtt', 40.0),
      ]);

      const result = engine.evaluateProfile(sampleRule, evidence);

      assert.strictEqual(result.verdict, 'undetermined');
      assert.strictEqual(result.isActionable, false);
      assert.strictEqual(result.summaryVerdictKey, 'troubleshooting.verdict.undetermined_missing_required');
    });

    it('invalid essential required evidence strictly produces UNDETERMINED (never Low confidence)', () => {
      const evidence = createMockEvidenceSet([
        createEvidenceItem('webrtc.rtt.median', 120, 'invalid', 'unavailable'), // Invalid
        createEvidenceItem('webrtc.transport', null, 'neutral', 'reliable'),
      ]);

      const result = engine.evaluateProfile(sampleRule, evidence);

      assert.strictEqual(result.verdict, 'undetermined');
      assert.strictEqual(result.isActionable, false);
      assert.strictEqual(result.summaryVerdictKey, 'troubleshooting.verdict.undetermined_missing_required');
    });

    it('degraded required evidence does NOT satisfy a criterion requiring reliable evidence', () => {
      const evidence = createMockEvidenceSet([
        createEvidenceItem('webrtc.rtt.median', 120, 'supporting', 'degraded'), // Degraded (e.g. backgrounded or relay)
        createEvidenceItem('webrtc.transport', null, 'neutral', 'reliable'),
      ]);

      const result = engine.evaluateProfile(sampleRule, evidence);

      // Must be Undetermined because degraded is invalid for a criterion requiring reliable data
      assert.strictEqual(result.verdict, 'undetermined');
      assert.strictEqual(result.isActionable, false);
    });

    it('produces LOW CONFIDENCE only when an explicitly defined secondary pathway is fully satisfied', () => {
      const evidence = createMockEvidenceSet([
        // Primary WebRTC RTT is missing (e.g. WebRTC blocked by firewall)
        createEvidenceItem('webrtc.transport', null, 'neutral', 'unavailable'),
        // Explicit secondary pathway criterion: reliable HTTP RTT > 130 ms
        createEvidenceItem('http.rtt', 145.0, 'supporting', 'reliable'),
      ]);

      const result = engine.evaluateProfile(sampleRule, evidence);

      assert.strictEqual(result.verdict, 'low-confidence');
      assert.strictEqual(result.isActionable, true);
      assert.strictEqual(result.summaryVerdictKey, 'troubleshooting.verdict.low_confidence_secondary');
    });
  });

  describe('2. Corroboration Grouping & Anti-Double-Counting Corrections', () => {
    it('ungrouped corroborating criteria do NOT produce High confidence', () => {
      const evidence = createMockEvidenceSet([
        createEvidenceItem('webrtc.rtt.median', 110.0), // Required satisfied
        createEvidenceItem('webrtc.transport', null, 'neutral', 'reliable'),
        createEvidenceItem('browser.effective_type', null, 'supporting', 'reliable'), // UNGROUPED criterion
      ]);

      const result = engine.evaluateProfile(sampleRule, evidence);

      // Must remain MEDIUM CONFIDENCE because ungrouped criteria are not allowed to elevate confidence
      assert.strictEqual(result.verdict, 'medium-confidence');
      assert.strictEqual(result.corroboratingCount, 0);
      assert.deepStrictEqual(result.satisfiedCorroboratingGroups, []);
    });

    it('collapses two criteria in the same correlation group into ONE corroborating count', () => {
      const evidence = createMockEvidenceSet([
        createEvidenceItem('webrtc.rtt.median', 110.0), // Required satisfied
        createEvidenceItem('webrtc.transport', null, 'neutral', 'reliable'),
        createEvidenceItem('webrtc.jitter.rfc3550', 2.0), // group: stability-group
        createEvidenceItem('webrtc.message_loss', 0.0),   // group: stability-group (Same group)
      ]);

      const result = engine.evaluateProfile(sampleRule, evidence);

      assert.strictEqual(result.verdict, 'high-confidence');
      assert.strictEqual(result.corroboratingCount, 1);
      assert.deepStrictEqual(result.satisfiedCorroboratingGroups, ['stability-group']);
    });

    it('assigns HIGH CONFIDENCE when at least one explicit independent correlation group is satisfied', () => {
      const evidence = createMockEvidenceSet([
        createEvidenceItem('webrtc.rtt.median', 110.0), // Required satisfied
        createEvidenceItem('webrtc.transport', null, 'neutral', 'reliable'),
        createEvidenceItem('webrtc.jitter.rfc3550', 2.0), // group: stability-group
      ]);

      const result = engine.evaluateProfile(sampleRule, evidence);

      assert.strictEqual(result.verdict, 'high-confidence');
      assert.strictEqual(result.corroboratingCount, 1);
      assert.deepStrictEqual(result.satisfiedCorroboratingGroups, ['stability-group']);
    });
  });

  describe('3. Contradiction Validation Corrections', () => {
    it('invalid or degraded measurements CANNOT produce a hard contradiction', () => {
      const evidence = createMockEvidenceSet([
        // Metric would be <= 35 ms, BUT reliability is degraded!
        createEvidenceItem('webrtc.rtt.median', 25.0, 'contradictory', 'degraded'),
        createEvidenceItem('webrtc.transport', null, 'neutral', 'reliable'),
      ]);

      const result = engine.evaluateProfile(sampleRule, evidence);

      // Must NOT be contradicted because counter-evidence is degraded/unreliable
      assert.notStrictEqual(result.verdict, 'contradicted');
      assert.strictEqual(result.verdict, 'undetermined');
    });

    it('missing evidence cannot produce a contradiction', () => {
      const evidence = createMockEvidenceSet([
        createEvidenceItem('webrtc.rtt.median', null, 'missing', 'unavailable'),
        createEvidenceItem('webrtc.transport', null, 'neutral', 'reliable'),
      ]);

      const result = engine.evaluateProfile(sampleRule, evidence);

      assert.notStrictEqual(result.verdict, 'contradicted');
      assert.strictEqual(result.verdict, 'undetermined');
    });

    it('reliably verified counter-evidence produces CONTRADICTED', () => {
      const evidence = createMockEvidenceSet([
        createEvidenceItem('webrtc.rtt.median', 20.0, 'contradictory', 'reliable'),
        createEvidenceItem('webrtc.transport', null, 'neutral', 'reliable'),
      ]);

      const result = engine.evaluateProfile(sampleRule, evidence);

      assert.strictEqual(result.verdict, 'contradicted');
      assert.strictEqual(result.isActionable, false);
      assert.strictEqual(result.summaryVerdictKey, 'troubleshooting.verdict.contradicted');
    });

    it('distinguishes NOT DETECTED from CONTRADICTED when evidence is reliable but not satisfying condition', () => {
      const evidence = createMockEvidenceSet([
        createEvidenceItem('webrtc.rtt.median', 55.0, 'neutral', 'reliable'), // Not > 75 (not satisfied), and not <= 35 (not contradicted)
        createEvidenceItem('webrtc.transport', null, 'neutral', 'reliable'),
      ]);

      const result = engine.evaluateProfile(sampleRule, evidence);

      assert.strictEqual(result.verdict, 'not-detected');
      assert.strictEqual(result.isActionable, false);
      assert.strictEqual(result.summaryVerdictKey, 'troubleshooting.verdict.not_detected');
    });
  });

  describe('4. Transport & Partial Evaluation Safeguards', () => {
    it('HTTP-only profiles remain fully evaluable when WebRTC is completely unavailable', () => {
      const httpProfile: ProfileRuleDefinition = {
        profileId: 'dns-initiation-delay',
        titleKey: 'troubleshooting.profiles.dns.title',
        descriptionKey: 'troubleshooting.profiles.dns.description',
        hardDisqualifiers: [],
        hardContradictions: [],
        requiredCriteria: [
          {
            id: 'req-http-rtt-high',
            metricKey: 'http.rtt',
            labelKey: 'troubleshooting.criteria.http_rtt',
            evaluator: (item) => ({
              satisfied: Boolean(item && item.reliability === 'reliable' && item.rawNumericValue !== null && item.rawNumericValue > 150),
              contradicted: false,
              missing: !item || item.reliability === 'unavailable',
              invalid: item?.reliability !== 'reliable',
              explanationKey: 'troubleshooting.reason.http_handshake_slow',
            }),
          },
        ],
        corroboratingCriteria: [],
      };

      const evidence = createMockEvidenceSet([
        createEvidenceItem('http.rtt', 190.0, 'supporting', 'reliable'),
        // WebRTC completely absent
      ]);

      const result = engine.evaluateProfile(httpProfile, evidence);

      assert.strictEqual(result.verdict, 'medium-confidence');
      assert.strictEqual(result.isActionable, true);
    });
  });
});
