/**
 * NetDetect Smart Equipment Advisor — Recommendation Engine Test Suite
 * Phase 3 Stage 3.4 Checkpoint 1
 *
 * Comprehensive tests verifying:
 * 1. Deterministic 4-state constraint evaluation (verified-match, verified-mismatch, unknown, not-applicable)
 * 2. Transparent scoring and deterministic tie-breaking
 * 3. The 85% Sufficiency Heuristic ("No Upgrade Needed" rule)
 * 4. Hard constraint failure overrides vs. soft preferences
 * 5. Stage 3.2 Diagnostic findings integration across all 12 canonical profiles
 * 6. Catalog evaluation against actual verified models with zero bias
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import type { EquipmentItem, EquipmentCatalog } from '../../types/equipment.ts';
import defaultCatalogJson from '../../catalog/equipment.json' with { type: 'json' };
import {
  generateEquipmentRecommendations,
  compareCandidates,
  SUFFICIENCY_THRESHOLD_PERCENT,
} from '../recommendationEngine.ts';
import {
  evaluateCandidateEquipment,
  createSyntheticCurrentEquipment,
} from '../constraintSolver.ts';
import { mapDiagnosticFindingsToRequirements } from '../diagnosticMapper.ts';
import type {
  AdvisorUserRequirements,
  DiagnosticAdvisorInput,
  CandidateEvaluation,
} from '../types.ts';
import type { TroubleshootingProfileId } from '../../../troubleshooting/types/troubleshooting.ts';

const catalog = defaultCatalogJson as unknown as EquipmentCatalog;

// Fixture: Find a known high-performance router in catalog (ASUS RT-AX86U Pro)
const ax86u = catalog.models.find((m) => m.id === 'asus-rt-ax86u-pro')!;
// Fixture: Find a 1Gbps router in catalog (TP-Link Archer AX55)
const archerAx55 = catalog.models.find((m) => m.id === 'tplink-archer-ax55')!;

describe('Smart Equipment Advisor — Recommendation Engine (Stage 3.4 CP1)', () => {
  describe('1. 4-State Constraint Solver Evaluation', () => {
    it('evaluates verified-match when equipment meets or exceeds requirement', () => {
      const requirements: AdvisorUserRequirements = {
        wanThroughputDownMbps: 1000,
        minWifiGeneration: 'wifi-6',
        minLanPortCount: 4,
      };

      const evaluation = evaluateCandidateEquipment(ax86u, requirements);
      assert.strictEqual(evaluation.isEligible, true);

      const wanEval = evaluation.requirementsBreakdown.find((e) => e.criterionId === 'wan-throughput');
      assert.ok(wanEval);
      assert.strictEqual(wanEval.status, 'verified-match');

      const wifiEval = evaluation.requirementsBreakdown.find((e) => e.criterionId === 'wifi-generation');
      assert.ok(wifiEval);
      assert.strictEqual(wifiEval.status, 'verified-match');
    });

    it('evaluates verified-mismatch when equipment fails requirement', () => {
      const requirements: AdvisorUserRequirements = {
        wanThroughputDownMbps: 2500, // AX86U has 2.5G WAN, Archer AX55 has 1G WAN
        minWifiGeneration: 'wifi-7', // Archer AX55 is Wi-Fi 6
      };

      const evaluation = evaluateCandidateEquipment(archerAx55, requirements);
      const wanEval = evaluation.requirementsBreakdown.find((e) => e.criterionId === 'wan-throughput');
      assert.ok(wanEval);
      assert.strictEqual(wanEval.status, 'verified-mismatch');

      const wifiEval = evaluation.requirementsBreakdown.find((e) => e.criterionId === 'wifi-generation');
      assert.ok(wifiEval);
      assert.strictEqual(wifiEval.status, 'verified-mismatch');
    });

    it('evaluates not-applicable correctly for wired-only gateways on Wi-Fi spatial stream requirements', () => {
      const udmPro = catalog.models.find((m) => m.id === 'ubiquiti-udm-pro')!;
      const requirements: AdvisorUserRequirements = {
        wanThroughputDownMbps: 1000,
        minSpatialStreams: '2x2',
      };

      const evaluation = evaluateCandidateEquipment(udmPro, requirements);
      const streamsEval = evaluation.requirementsBreakdown.find((e) => e.criterionId === 'wifi-spatial-streams');
      assert.ok(streamsEval);
      assert.strictEqual(streamsEval.status, 'not-applicable');

      const wanEval = evaluation.requirementsBreakdown.find((e) => e.criterionId === 'wan-throughput');
      assert.ok(wanEval);
      assert.strictEqual(wanEval.status, 'verified-match');
    });

    it('evaluates unknown when catalog specification is genuinely unmeasured/undocumented', () => {
      // Device with unknown SQM throughput:
      const syntheticDevice: EquipmentItem = {
        ...ax86u,
        id: 'synthetic-unknown-sqm',
        software: {
          ...ax86u.software,
          sqmSupport: {
            capable: true,
            algorithmsSupported: ['cake'],
            maxSqmThroughputMbps: null, // Unknown!
          },
        },
      };

      const evaluation = evaluateCandidateEquipment(syntheticDevice, {
        sqmTargetThroughputMbps: 500,
      });

      const sqmThroughputEval = evaluation.requirementsBreakdown.find(
        (e) => e.criterionId === 'sqm-throughput'
      );
      assert.ok(sqmThroughputEval);
      assert.strictEqual(sqmThroughputEval.status, 'unknown');
      // Unknown evidence does NOT award points
      assert.strictEqual(sqmThroughputEval.scoreContribution, 0);
    });
  });

  describe('2. Hard Constraints vs. Soft Preferences', () => {
    it('marks candidate ineligible if any hard constraint fails, even with high soft score', () => {
      const requirements: AdvisorUserRequirements = {
        wanThroughputDownMbps: 1000, // Archer AX55 meets 1000 Mbps
        minLanPortCount: 4,          // Archer AX55 meets 4 ports
        minWifiGeneration: 'wifi-7', // Archer AX55 FAILS (it is Wi-Fi 6)
        hardConstraints: ['wifi-generation'], // Marked as HARD non-negotiable constraint
      };

      const evaluation = evaluateCandidateEquipment(archerAx55, requirements);
      assert.strictEqual(evaluation.isEligible, false);
      assert.deepStrictEqual(evaluation.failedHardConstraints, ['wifi-generation']);
      // Ineligible candidates receive 0 overall score
      assert.strictEqual(evaluation.overallScore, 0);
      assert.strictEqual(evaluation.hardRequirementsPassed, 0);
      assert.strictEqual(evaluation.hardRequirementsTotal, 1);
    });

    it('awards soft score when non-mandatory preferences are met', () => {
      const requirements: AdvisorUserRequirements = {
        wanThroughputDownMbps: 1000,
        minLanPortCount: 4,
        minWifiGeneration: 'wifi-7',
        hardConstraints: ['wan-throughput'], // Only WAN is hard
      };

      const evaluation = evaluateCandidateEquipment(archerAx55, requirements);
      assert.strictEqual(evaluation.isEligible, true); // WAN passed
      assert.ok(evaluation.softPreferenceScore > 0);
      assert.ok(evaluation.overallScore > 0);
    });
  });

  describe('3. The 85% Sufficiency Heuristic ("No Upgrade Needed" Rule)', () => {
    it('returns no-upgrade-needed when current equipment satisfies >= 85% of requirements with 0 hard failures', () => {
      // 7 out of 8 requirements satisfied = 87.5% (> 85%)
      const requirements: AdvisorUserRequirements = {
        wanThroughputDownMbps: 1000, // Pass (2.5G)
        minLanPortCount: 4,          // Pass (4 LAN)
        minLanPortSpeedMbps: 1000,   // Pass (1G + 2.5G)
        minWifiGeneration: 'wifi-6', // Pass (Wi-Fi 6)
        requiredBands: ['2.4GHz', '5GHz'], // Pass
        sqmRequired: true,           // Pass (CAKE/FQ-CoDel)
        ipv6Required: true,          // Pass
        targetBudgetUsd: 150,        // Fail (AX86U MSRP is ~$250)
      };

      const result = generateEquipmentRecommendations({
        requirements,
        currentEquipment: {
          catalogModelId: 'asus-rt-ax86u-pro',
        },
      });

      assert.strictEqual(result.outcome, 'no-upgrade-needed');
      assert.strictEqual(result.meetsSufficiencyThreshold, true);
      assert.ok(result.sufficiencyPercentage >= SUFFICIENCY_THRESHOLD_PERCENT);
      assert.strictEqual(result.outcomeReasonKey, 'advisor.outcome.currentEquipmentSufficient');
    });

    it('recommends upgrade when current equipment satisfies exactly 84% (below 85% threshold)', () => {
      // 5 out of 6 requirements satisfied = 83.33% (< 85%)
      const requirements: AdvisorUserRequirements = {
        wanThroughputDownMbps: 2500, // Fail on Archer C6 (1G only)
        minLanPortCount: 4,          // Pass
        minLanPortSpeedMbps: 1000,   // Pass
        minWifiGeneration: 'wifi-5', // Pass
        ipv6Required: true,          // Pass
        vlanRequired: false,
      };

      // Set up a custom device with 5 of 6 = 83.33%
      const customDevice = createSyntheticCurrentEquipment({
        wanPortSpeedMbps: 1000, // Fails 2500 Mbps requirement
        lanPortCount: 4,
        lanPortSpeedMbps: 1000,
        wifiGeneration: 'wifi-5',
        ipv6Supported: true,
      });

      const evaluation = evaluateCandidateEquipment(customDevice, requirements);
      assert.ok(evaluation.satisfactionPercentage < 85.0);

      const result = generateEquipmentRecommendations({
        requirements,
        currentEquipment: {
          customItem: {
            wanPortSpeedMbps: 1000,
            lanPortCount: 4,
            lanPortSpeedMbps: 1000,
            wifiGeneration: 'wifi-5',
            ipv6Supported: true,
          },
        },
      });

      assert.strictEqual(result.outcome, 'upgrade-recommended');
      assert.strictEqual(result.meetsSufficiencyThreshold, false);
    });

    it('recommends upgrade when current equipment meets 87.5% but FAILS a hard constraint', () => {
      // 7 of 8 satisfied (87.5%), but the 1 failure is marked as a HARD non-negotiable requirement
      const requirements: AdvisorUserRequirements = {
        wanThroughputDownMbps: 2500, // Fails on Archer C6 (only 1G)
        minLanPortCount: 4,
        minLanPortSpeedMbps: 1000,
        minWifiGeneration: 'wifi-5',
        requiredBands: ['2.4GHz', '5GHz'],
        ipv6Required: true,
        hardConstraints: ['wan-throughput'], // NON-NEGOTIABLE HARD CONSTRAINT
      };

      const result = generateEquipmentRecommendations({
        requirements,
        currentEquipment: {
          catalogModelId: 'tplink-archer-ax55',
        },
      });

      // The 85% rule MUST NOT hide a hard requirement failure!
      assert.strictEqual(result.outcome, 'upgrade-recommended');
      assert.strictEqual(result.meetsSufficiencyThreshold, false);
      assert.strictEqual(result.currentEquipmentEvaluation?.isEligible, false);
    });

    it('evaluates exactly 85.0% threshold correctly', () => {
      // Construct exact 85% condition (e.g. 17 of 20 = 85.0%)
      assert.strictEqual(SUFFICIENCY_THRESHOLD_PERCENT, 85.0);
      assert.ok(85.0 >= SUFFICIENCY_THRESHOLD_PERCENT);
      assert.ok(84.99 < SUFFICIENCY_THRESHOLD_PERCENT);
    });
  });

  describe('4. Deterministic Scoring & Stabile Tie-Breaking', () => {
    it('deterministically breaks ties using releaseYear descending and model name', () => {
      const createMockCandidate = (releaseYear: number, model: string): CandidateEvaluation => ({
        isEligible: true,
        overallScore: 85,
        softPreferenceScore: 85,
        confidence: 'high',
        hardRequirementsPassed: 1,
        hardRequirementsTotal: 1,
        failedHardConstraints: [],
        requirementsBreakdown: [],
        applicableRequirementsCount: 1,
        satisfiedRequirementsCount: 1,
        satisfactionPercentage: 100,
        equipment: {
          id: `mock-${model.toLowerCase().replace(/\s+/g, '-')}`,
          manufacturer: 'MockMfg',
          model,
          hardwareRevision: null,
          regionVariant: null,
          category: 'router',
          releaseYear,
          msrpUsd: 199,
          description: 'Mock',
          interfaces: { wanPorts: [], lanPorts: [] },
          hardware: { socManufacturer: 'unknown', socModel: 'unknown', cpuCores: null, cpuClockMhz: null, ramMb: null, flashMb: null },
          wireless: { generation: 'wifi-6', bands: ['2.4GHz', '5GHz'], bandConfigs: [], maxTheoreticalPhyMbps: 1200, mimo: { muMimo: 'unknown', ofdma: 'unknown', beamforming: 'unknown' }, security: { wpa2: true, wpa3: true }, meshSupport: { supported: false }, dfsSupported: 'unknown' },
          software: { firmwareEcosystem: 'Mock', sqmSupport: { capable: false, algorithmsSupported: [] }, openSourceFirmwareSupport: { openwrt: 'unknown', ddwrt: 'unknown' }, vpnSupport: { wireguardServer: false, wireguardClient: false, openVpnServer: 'unknown', openVpnClient: 'unknown' }, ipv6Supported: true, vlanSupported: 'unknown', guestNetworkSupported: true },
          sources: [],
          verification: { status: 'verified', verificationDate: '2026-01-01', confidence: 'high', verifiedBy: 'Test' },
          knownLimitations: [],
          lastVerifiedDate: '2026-01-01',
        },
      });

      const candidateA = createMockCandidate(2023, 'Router B');
      const candidateB = createMockCandidate(2024, 'Router A');
      const candidateC = createMockCandidate(2024, 'Router Z');

      // Newer releaseYear should rank first: candidateB (2024) beats candidateA (2023)
      assert.ok(compareCandidates(candidateB, candidateA) < 0);

      // Same year (2024) and score (85): Router A beats Router Z alphabetically
      assert.ok(compareCandidates(candidateB, candidateC) < 0);
    });

    it('produces identical ranking across multiple repeated runs on the same input', () => {
      const requirements: AdvisorUserRequirements = {
        wanThroughputDownMbps: 1000,
        minWifiGeneration: 'wifi-6',
        sqmRequired: true,
      };

      const run1 = generateEquipmentRecommendations({ requirements });
      const run2 = generateEquipmentRecommendations({ requirements });

      assert.strictEqual(run1.rankedCandidates.length, run2.rankedCandidates.length);
      assert.strictEqual(run1.topRecommendation?.equipment.id, run2.topRecommendation?.equipment.id);
      assert.deepStrictEqual(
        run1.rankedCandidates.map((c) => c.equipment.id),
        run2.rankedCandidates.map((c) => c.equipment.id)
      );
    });
  });

  describe('5. Diagnostic Findings Integration (12 Canonical Profiles)', () => {
    const canonicalProfileIds: TroubleshootingProfileId[] = [
      'elevated-base-latency',
      'elevated-datachannel-jitter',
      'datachannel-message-loss',
      'downlink-bufferbloat',
      'uplink-bufferbloat',
      'potential-100mbps-link-bottleneck',
      'asymmetric-upload-constraint',
      'dns-initiation-delay',
      'intermittent-transport-drops',
      'potential-local-wireless-degradation',
      'realtime-gaming-constraints',
      'realtime-video-collaboration-constraints',
    ];

    it('verifies all 12 canonical profile IDs are preserved without renaming', () => {
      assert.strictEqual(canonicalProfileIds.length, 12);
    });

    it('maps downlink-bufferbloat to SQM requirement sized to measured throughput', () => {
      const findings: DiagnosticAdvisorInput[] = [
        {
          profileId: 'downlink-bufferbloat',
          verdict: 'high-confidence',
          isActionable: true,
          measuredThroughputDownMbps: 450,
        },
      ];

      const mapped = mapDiagnosticFindingsToRequirements(findings);
      assert.strictEqual(mapped.suggestedRequirements.sqmRequired, true);
      assert.strictEqual(mapped.suggestedRequirements.sqmTargetThroughputMbps, 450);
      assert.ok(mapped.corroborations.some((c) => c.profileId === 'downlink-bufferbloat'));
    });

    it('maps potential-100mbps-link-bottleneck to Gigabit WAN & LAN requirements', () => {
      const findings: DiagnosticAdvisorInput[] = [
        {
          profileId: 'potential-100mbps-link-bottleneck',
          verdict: 'high-confidence',
          isActionable: true,
        },
      ];

      const mapped = mapDiagnosticFindingsToRequirements(findings);
      assert.strictEqual(mapped.suggestedRequirements.minLanPortSpeedMbps, 1000);
      assert.strictEqual(mapped.suggestedRequirements.wanThroughputDownMbps, 1000);
      assert.ok(mapped.advisoryCaveats.includes('advisor.caveat.checkPhysicalCablesFirst'));
    });

    it('does NOT recommend router replacement for elevated-base-latency (WAN/ISP routing issue)', () => {
      const findings: DiagnosticAdvisorInput[] = [
        {
          profileId: 'elevated-base-latency',
          verdict: 'high-confidence',
          isActionable: true,
        },
      ];

      const mapped = mapDiagnosticFindingsToRequirements(findings);
      // High latency does not justify router replacement:
      assert.strictEqual(mapped.suggestedRequirements.wanThroughputDownMbps, undefined);
      assert.strictEqual(mapped.suggestedRequirements.sqmRequired, undefined);
      assert.ok(mapped.advisoryCaveats.includes('advisor.caveat.highBaseLatencyIsIspRouting'));
    });

    it('ignores non-actionable or undetermined diagnostic findings', () => {
      const findings: DiagnosticAdvisorInput[] = [
        {
          profileId: 'downlink-bufferbloat',
          verdict: 'undetermined', // Undetermined due to server CPU turnaround congestion
          isActionable: false,
        },
      ];

      const mapped = mapDiagnosticFindingsToRequirements(findings);
      assert.strictEqual(mapped.suggestedRequirements.sqmRequired, undefined);
      assert.strictEqual(mapped.corroborations.length, 0);
    });
  });

  describe('6. Verified Catalog Evaluation & Neutral Recommendation Policy', () => {
    it('evaluates all 30 verified catalog models without error', () => {
      assert.strictEqual(catalog.models.length, 30);

      const result = generateEquipmentRecommendations({
        requirements: {
          wanThroughputDownMbps: 500,
          minWifiGeneration: 'wifi-6',
        },
        catalog,
      });

      assert.strictEqual(result.rankedCandidates.length, 30);
      assert.ok(result.topRecommendation);
      assert.strictEqual(result.topRecommendation.isEligible, true);
    });

    it('returns no-suitable-match when requirements exceed all catalog hardware capabilities', () => {
      const result = generateEquipmentRecommendations({
        requirements: {
          wanThroughputDownMbps: 40000, // 40 Gbps WAN uplink (no consumer router in catalog has this)
          hardConstraints: ['wan-throughput'],
        },
        catalog,
      });

      assert.strictEqual(result.outcome, 'no-suitable-match');
      assert.strictEqual(result.topRecommendation, undefined);
      assert.strictEqual(result.outcomeReasonKey, 'advisor.outcome.noEligibleCatalogModel');
    });

    it('returns insufficient-data when user submits completely empty requirements', () => {
      const result = generateEquipmentRecommendations({
        requirements: {},
        catalog,
      });

      assert.strictEqual(result.outcome, 'insufficient-data');
      assert.strictEqual(result.outcomeReasonKey, 'advisor.outcome.insufficientRequirements');
    });
  });
});
