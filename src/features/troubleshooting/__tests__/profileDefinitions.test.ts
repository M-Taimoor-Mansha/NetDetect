/**
 * NetDetect Phase 3 Stage 3.2 Checkpoint 3
 * 12 Codified Profiles & Synthetic Fixture Automated Test Suite
 */

import { describe, it } from 'node:test';
import type { TroubleshootingProfileId } from '../types/troubleshooting.ts';
import assert from 'node:assert';
import { DeterministicDecisionEngine } from '../engine/decisionEngine.ts';
import {
  ALL_TROUBLESHOOTING_PROFILES,
  getProfileRuleById,
  elevatedBaseLatencyRule,
  elevatedDatachannelJitterRule,
  datachannelMessageLossRule,
  downlinkBufferbloatRule,
  uplinkBufferbloatRule,
  potential100MbpsLinkBottleneckRule,
  asymmetricUploadConstraintRule,
  dnsInitiationDelayRule,
  intermittentTransportDropsRule,
  potentialLocalWirelessDegradationRule,
  realtimeGamingConstraintsRule,
  realtimeVideoCollaborationConstraintsRule,
} from '../rules/profileDefinitions.ts';
import {
  fixtureHealthyGigabit,
  fixtureElevatedBaseLatencyPositive,
  fixtureElevatedBaseLatencyContradicted,
  fixtureElevatedBaseLatencyTurnDisqualified,
  fixtureHighJitterPositive,
  fixtureHighJitterBackgroundTabDisqualified,
  fixtureMessageLossPositive,
  fixtureMessageLossContradicted,
  fixtureDownlinkBufferbloatPositive,
  fixtureDownlinkBufferbloatServerCongestedDisqualified,
  fixtureUplinkBufferbloatPositive,
  fixture100MbpsBottleneckPositive,
  fixture100MbpsBottleneckWifiDisqualified,
  fixtureAsymmetricUploadPositive,
  fixtureAsymmetricUploadContradictedSymmetrical,
  fixtureDnsDelayPositive,
  fixtureDnsDelayCachedDisqualified,
  fixtureTransportDropsPositive,
  fixtureWirelessDegradationPositive,
  fixtureWirelessDegradationWiredDisqualified,
  fixtureGamingConstraintsPositive,
  fixtureGamingConstraintsContradictedOptimal,
  fixtureVideoConstraintsPositive,
  buildSyntheticEvidenceSet,
} from './fixtures/syntheticFixtures.ts';

describe('Stage 3.2 Checkpoint 3: Codified 12 Diagnostic Profiles & Synthetic Fixtures', () => {
  const engine = new DeterministicDecisionEngine();

  describe('1. Profile Registry & Structural Validation', () => {
    it('contains exactly 12 unique, approved profile rule definitions', () => {
      assert.strictEqual(ALL_TROUBLESHOOTING_PROFILES.length, 12);
      const uniqueIds = new Set(ALL_TROUBLESHOOTING_PROFILES.map((p) => p.profileId));
      assert.strictEqual(uniqueIds.size, 12);
    });

    it('each profile defines non-empty titleKey, descriptionKey, and requiredCriteria', () => {
      for (const profile of ALL_TROUBLESHOOTING_PROFILES) {
        assert.ok(profile.titleKey.length > 0, `${profile.profileId} missing titleKey`);
        assert.ok(profile.descriptionKey.length > 0, `${profile.profileId} missing descriptionKey`);
        assert.ok(profile.requiredCriteria.length > 0, `${profile.profileId} has empty requiredCriteria`);
      }
    });

    it('correctly retrieves individual profile rules by ID', () => {
      const p1 = getProfileRuleById('elevated-base-latency');
      assert.strictEqual(p1?.profileId, 'elevated-base-latency');

      const nonExistent = getProfileRuleById('non-existent-profile' as unknown as TroubleshootingProfileId);
      assert.strictEqual(nonExistent, undefined);
    });
  });

  describe('2. Synthetic Fixture Evaluations across All 12 Profiles', () => {
    // ------------------------------------------------------------------------
    // Baseline Healthy Gigabit Connection
    // ------------------------------------------------------------------------
    it('Healthy Gigabit Fixture produces non-actionable verdicts (NOT_DETECTED, CONTRADICTED, or UNDETERMINED for wired-only) for degraded profiles', () => {
      for (const profile of ALL_TROUBLESHOOTING_PROFILES) {
        const result = engine.evaluateProfile(profile, fixtureHealthyGigabit);
        assert.ok(
          result.verdict === 'not-detected' || result.verdict === 'contradicted' || result.verdict === 'undetermined',
          `${profile.profileId} unexpected actionable verdict on healthy line: ${result.verdict}`
        );
        assert.strictEqual(result.isActionable, false);
      }
    });

    // ------------------------------------------------------------------------
    // Profile 1: Elevated Base Round-Trip Latency
    // ------------------------------------------------------------------------
    describe('Profile 1: Elevated Base Round-Trip Latency', () => {
      it('evaluates HIGH CONFIDENCE on reliable high RTT with stable corroboration', () => {
        const result = engine.evaluateProfile(elevatedBaseLatencyRule, fixtureElevatedBaseLatencyPositive);
        assert.strictEqual(result.verdict, 'high-confidence');
        assert.strictEqual(result.isActionable, true);
        assert.deepStrictEqual(result.satisfiedCorroboratingGroups, ['stability-group']);
      });

      it('evaluates CONTRADICTED on low base RTT (<= 35 ms)', () => {
        const result = engine.evaluateProfile(elevatedBaseLatencyRule, fixtureElevatedBaseLatencyContradicted);
        assert.strictEqual(result.verdict, 'contradicted');
        assert.strictEqual(result.isActionable, false);
      });

      it('evaluates UNDETERMINED when TURN relay is active (disqualifier)', () => {
        const result = engine.evaluateProfile(elevatedBaseLatencyRule, fixtureElevatedBaseLatencyTurnDisqualified);
        assert.strictEqual(result.verdict, 'undetermined');
        assert.strictEqual(result.isActionable, false);
      });

      it('boundary: RTT = 80 ms produces NOT_DETECTED; RTT = 81 ms satisfies required threshold', () => {
        const atThreshold = buildSyntheticEvidenceSet('b80', [
          { id: '1', metricKey: 'webrtc.rtt.median', labelKey: '', origin: 'measured', evaluation: 'neutral', reliability: 'reliable', sourceEngine: 'webrtc', measuredValueFormatted: '80', rawNumericValue: 80, explanationKey: '', disqualifier: false },
          { id: '2', metricKey: 'webrtc.transport', labelKey: '', origin: 'measured', evaluation: 'neutral', reliability: 'reliable', sourceEngine: 'webrtc', measuredValueFormatted: 'Direct UDP', rawNumericValue: null, explanationKey: '', disqualifier: false },
        ]);
        const aboveThreshold = buildSyntheticEvidenceSet('b81', [
          { id: '1', metricKey: 'webrtc.rtt.median', labelKey: '', origin: 'measured', evaluation: 'supporting', reliability: 'reliable', sourceEngine: 'webrtc', measuredValueFormatted: '81', rawNumericValue: 81, explanationKey: '', disqualifier: false },
          { id: '2', metricKey: 'webrtc.transport', labelKey: '', origin: 'measured', evaluation: 'neutral', reliability: 'reliable', sourceEngine: 'webrtc', measuredValueFormatted: 'Direct UDP', rawNumericValue: null, explanationKey: '', disqualifier: false },
        ]);

        assert.strictEqual(engine.evaluateProfile(elevatedBaseLatencyRule, atThreshold).verdict, 'not-detected');
        assert.strictEqual(engine.evaluateProfile(elevatedBaseLatencyRule, aboveThreshold).verdict, 'medium-confidence');
      });
    });

    // ------------------------------------------------------------------------
    // Profile 2: Elevated DataChannel Jitter
    // ------------------------------------------------------------------------
    describe('Profile 2: Elevated DataChannel Jitter', () => {
      it('evaluates HIGH CONFIDENCE on high jitter (> 15 ms) with Direct UDP corroboration', () => {
        const result = engine.evaluateProfile(elevatedDatachannelJitterRule, fixtureHighJitterPositive);
        assert.strictEqual(result.verdict, 'high-confidence');
        assert.strictEqual(result.isActionable, true);
      });

      it('evaluates UNDETERMINED when tab was backgrounded during measurement', () => {
        const result = engine.evaluateProfile(elevatedDatachannelJitterRule, fixtureHighJitterBackgroundTabDisqualified);
        assert.strictEqual(result.verdict, 'undetermined');
        assert.strictEqual(result.isActionable, false);
      });
    });

    // ------------------------------------------------------------------------
    // Profile 3: DataChannel Message Sequence Loss
    // ------------------------------------------------------------------------
    describe('Profile 3: DataChannel Message Sequence Loss', () => {
      it('evaluates HIGH CONFIDENCE on message loss >= 2.5% with Direct UDP', () => {
        const result = engine.evaluateProfile(datachannelMessageLossRule, fixtureMessageLossPositive);
        assert.strictEqual(result.verdict, 'high-confidence');
        assert.strictEqual(result.isActionable, true);
      });

      it('evaluates CONTRADICTED on 0.0% loss', () => {
        const result = engine.evaluateProfile(datachannelMessageLossRule, fixtureMessageLossContradicted);
        assert.strictEqual(result.verdict, 'contradicted');
        assert.strictEqual(result.isActionable, false);
      });
    });

    // ------------------------------------------------------------------------
    // Profile 4: Downlink Bufferbloat
    // ------------------------------------------------------------------------
    describe('Profile 4: Downlink Bufferbloat', () => {
      it('evaluates HIGH CONFIDENCE on delta > 35 ms with pipe saturated >= 15 Mbps', () => {
        const result = engine.evaluateProfile(downlinkBufferbloatRule, fixtureDownlinkBufferbloatPositive);
        assert.strictEqual(result.verdict, 'high-confidence');
        assert.strictEqual(result.isActionable, true);
      });

      it('evaluates UNDETERMINED when server CPU turnaround was congested', () => {
        const result = engine.evaluateProfile(downlinkBufferbloatRule, fixtureDownlinkBufferbloatServerCongestedDisqualified);
        assert.strictEqual(result.verdict, 'undetermined');
        assert.strictEqual(result.isActionable, false);
      });
    });

    // ------------------------------------------------------------------------
    // Profile 5: Uplink Bufferbloat
    // ------------------------------------------------------------------------
    describe('Profile 5: Uplink Bufferbloat', () => {
      it('evaluates HIGH CONFIDENCE on upload delta > 40 ms with upload saturated', () => {
        const result = engine.evaluateProfile(uplinkBufferbloatRule, fixtureUplinkBufferbloatPositive);
        assert.strictEqual(result.verdict, 'high-confidence');
        assert.strictEqual(result.isActionable, true);
      });
    });

    // ------------------------------------------------------------------------
    // Profile 6: Potential 100 Mbps Physical Link Bottleneck
    // ------------------------------------------------------------------------
    describe('Profile 6: Potential 100 Mbps Physical Link Bottleneck', () => {
      it('evaluates HIGH CONFIDENCE on throughput 93.4 Mbps, wired mode, and plan >= 300 Mbps', () => {
        const result = engine.evaluateProfile(potential100MbpsLinkBottleneckRule, fixture100MbpsBottleneckPositive);
        assert.strictEqual(result.verdict, 'high-confidence');
        assert.strictEqual(result.isActionable, true);
      });

      it('evaluates UNDETERMINED if user connection is Wi-Fi (disqualifier)', () => {
        const result = engine.evaluateProfile(potential100MbpsLinkBottleneckRule, fixture100MbpsBottleneckWifiDisqualified);
        assert.strictEqual(result.verdict, 'undetermined');
        assert.strictEqual(result.isActionable, false);
      });
    });

    // ------------------------------------------------------------------------
    // Profile 7: Asymmetric Upload Bandwidth Constraint
    // ------------------------------------------------------------------------
    describe('Profile 7: Asymmetric Upload Bandwidth Constraint', () => {
      it('evaluates HIGH CONFIDENCE on download/upload ratio >= 20:1 and elevated upload bloat', () => {
        const result = engine.evaluateProfile(asymmetricUploadConstraintRule, fixtureAsymmetricUploadPositive);
        assert.strictEqual(result.verdict, 'high-confidence');
        assert.strictEqual(result.isActionable, true);
      });

      it('evaluates CONTRADICTED on symmetrical line (ratio <= 3:1)', () => {
        const result = engine.evaluateProfile(asymmetricUploadConstraintRule, fixtureAsymmetricUploadContradictedSymmetrical);
        assert.strictEqual(result.verdict, 'contradicted');
        assert.strictEqual(result.isActionable, false);
      });
    });

    // ------------------------------------------------------------------------
    // Profile 8: Potential DNS or Connection Initiation Delay
    // ------------------------------------------------------------------------
    describe('Profile 8: Potential DNS or Connection Initiation Delay', () => {
      it('evaluates HIGH CONFIDENCE on slow uncached DNS > 120 ms with large HTTP-to-UDP handshake gap', () => {
        const result = engine.evaluateProfile(dnsInitiationDelayRule, fixtureDnsDelayPositive);
        assert.strictEqual(result.verdict, 'high-confidence');
        assert.strictEqual(result.isActionable, true);
      });

      it('evaluates UNDETERMINED if DNS timing was cached (0 ms) without fabricating failure', () => {
        const result = engine.evaluateProfile(dnsInitiationDelayRule, fixtureDnsDelayCachedDisqualified);
        assert.strictEqual(result.verdict, 'undetermined');
        assert.strictEqual(result.isActionable, false);
      });
    });

    // ------------------------------------------------------------------------
    // Profile 9: Intermittent Transport Drops
    // ------------------------------------------------------------------------
    describe('Profile 9: Intermittent Transport Drops', () => {
      it('evaluates HIGH CONFIDENCE on high loss burst (>= 10%) with concurrent jitter spikes', () => {
        const result = engine.evaluateProfile(intermittentTransportDropsRule, fixtureTransportDropsPositive);
        assert.strictEqual(result.verdict, 'high-confidence');
        assert.strictEqual(result.isActionable, true);
      });
    });

    // ------------------------------------------------------------------------
    // Profile 10: Potential Local Wireless Link Degradation
    // ------------------------------------------------------------------------
    describe('Profile 10: Potential Local Wireless Link Degradation', () => {
      it('evaluates HIGH CONFIDENCE when user confirms Wi-Fi and elevated jitter/loss are observed', () => {
        const result = engine.evaluateProfile(potentialLocalWirelessDegradationRule, fixtureWirelessDegradationPositive);
        assert.strictEqual(result.verdict, 'high-confidence');
        assert.strictEqual(result.isActionable, true);
      });

      it('evaluates UNDETERMINED if user confirms connection is wired Ethernet (disqualifier)', () => {
        const result = engine.evaluateProfile(potentialLocalWirelessDegradationRule, fixtureWirelessDegradationWiredDisqualified);
        assert.strictEqual(result.verdict, 'undetermined');
        assert.strictEqual(result.isActionable, false);
      });
    });

    // ------------------------------------------------------------------------
    // Profile 11: Real-Time Multiplayer Gaming Constraints
    // ------------------------------------------------------------------------
    describe('Profile 11: Real-Time Multiplayer Gaming Constraints', () => {
      it('evaluates HIGH CONFIDENCE on elevated UDP RTT (> 65 ms) with corroborating jitter & loss', () => {
        const result = engine.evaluateProfile(realtimeGamingConstraintsRule, fixtureGamingConstraintsPositive);
        assert.strictEqual(result.verdict, 'high-confidence');
        assert.strictEqual(result.isActionable, true);
      });

      it('evaluates CONTRADICTED on low latency (<= 30 ms), low jitter (<= 3 ms), and 0% loss', () => {
        const result = engine.evaluateProfile(realtimeGamingConstraintsRule, fixtureGamingConstraintsContradictedOptimal);
        assert.strictEqual(result.verdict, 'contradicted');
        assert.strictEqual(result.isActionable, false);
      });
    });

    // ------------------------------------------------------------------------
    // Profile 12: Real-Time Video Calling & Collaboration Constraints
    // ------------------------------------------------------------------------
    describe('Profile 12: Real-Time Video Calling & Collaboration Constraints', () => {
      it('evaluates HIGH CONFIDENCE on upload < 3.0 Mbps with elevated message loss', () => {
        const result = engine.evaluateProfile(realtimeVideoCollaborationConstraintsRule, fixtureVideoConstraintsPositive);
        assert.strictEqual(result.verdict, 'high-confidence');
        assert.strictEqual(result.isActionable, true);
      });

      it('evaluates genuine OR logic: upload is high (30 Mbps) but message sequence loss >= 3.0% satisfies required criteria', () => {
        const highLossOnly = buildSyntheticEvidenceSet('p12-high-loss-only', [
          { id: '1', metricKey: 'upload.throughput', labelKey: '', origin: 'measured', evaluation: 'neutral', reliability: 'reliable', sourceEngine: 'http', measuredValueFormatted: '30.0 Mbps', rawNumericValue: 30.0, explanationKey: '', disqualifier: false },
          { id: '2', metricKey: 'webrtc.message_loss', labelKey: '', origin: 'measured', evaluation: 'supporting', reliability: 'reliable', sourceEngine: 'webrtc', measuredValueFormatted: '4.5%', rawNumericValue: 4.5, explanationKey: '', disqualifier: false },
        ]);
        const result = engine.evaluateProfile(realtimeVideoCollaborationConstraintsRule, highLossOnly);
        assert.strictEqual(result.verdict, 'high-confidence');
        assert.strictEqual(result.isActionable, true);
      });

      it('evaluates genuine OR logic: throughput and loss are normal, but delay variation (jitter) >= 25 ms satisfies required criteria', () => {
        const highJitterOnly = buildSyntheticEvidenceSet('p12-high-jitter-only', [
          { id: '1', metricKey: 'upload.throughput', labelKey: '', origin: 'measured', evaluation: 'neutral', reliability: 'reliable', sourceEngine: 'http', measuredValueFormatted: '25.0 Mbps', rawNumericValue: 25.0, explanationKey: '', disqualifier: false },
          { id: '2', metricKey: 'webrtc.jitter.rfc3550', labelKey: '', origin: 'measured', evaluation: 'supporting', reliability: 'reliable', sourceEngine: 'webrtc', measuredValueFormatted: '28.0 ms', rawNumericValue: 28.0, explanationKey: '', disqualifier: false },
        ]);
        const result = engine.evaluateProfile(realtimeVideoCollaborationConstraintsRule, highJitterOnly);
        assert.strictEqual(result.verdict, 'medium-confidence');
        assert.strictEqual(result.isActionable, true);
      });
    });
  });
});
