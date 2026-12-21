/**
 * NetDetect Smart Equipment Advisor — Constraint Solver
 * Phase 3 Stage 3.4 Checkpoint 1
 *
 * Implements pure, deterministic 4-state constraint evaluation:
 * - 'verified-match'
 * - 'verified-mismatch'
 * - 'unknown'
 * - 'not-applicable'
 *
 * Distinguishes mandatory hard constraints from optional soft preferences.
 * Accurately tracks missing/unknown evidence without treating it as match or failure.
 */

import type {
  EquipmentItem,
  WiFiGeneration,
} from '../types/equipment.ts';
import type {
  AdvisorUserRequirements,
  AdvisorCriterionId,
  RequirementEvaluation,
  CandidateEvaluation,
  CurrentEquipmentContext,
} from './types.ts';

// Standard Wi-Fi generation ranking order for numerical comparison
const WIFI_GENERATION_RANK: Record<WiFiGeneration, number> = {
  none: 0,
  'wifi-4': 4,
  'wifi-5': 5,
  'wifi-6': 6,
  'wifi-6e': 6.5,
  'wifi-7': 7,
};

// Spatial stream ranking order
const SPATIAL_STREAM_RANK: Record<string, number> = {
  '1x1': 1,
  '2x2': 2,
  '3x3': 3,
  '4x4': 4,
  '8x8': 8,
  unknown: 0,
};

// Baseline weights for soft preference scoring (sum of applicable weights normalized to 100)
export const CRITERION_BASE_WEIGHTS: Record<AdvisorCriterionId, number> = {
  'wan-throughput': 20,
  'lan-ports-speed': 15,
  'lan-ports-count': 10,
  'wifi-generation': 20,
  'wifi-frequency-bands': 15,
  'wifi-spatial-streams': 10,
  'sqm-bufferbloat': 20,
  'sqm-throughput': 15,
  'openwrt-support': 15,
  'mesh-capability': 15,
  'wireguard-vpn': 10,
  'ipv6-support': 5,
  'vlan-support': 5,
  'equipment-category': 10,
  'target-budget': 10,
};

/**
 * Evaluates an equipment item against all defined user requirements.
 * Returns a complete CandidateEvaluation with 4-state criteria breakdowns.
 */
export function evaluateCandidateEquipment(
  equipment: EquipmentItem,
  requirements: AdvisorUserRequirements
): CandidateEvaluation {
  const hardConstraints = new Set<AdvisorCriterionId>(requirements.hardConstraints ?? []);
  const evaluations: RequirementEvaluation[] = [];

  // Helper to record requirement evaluation
  const addEval = (
    criterionId: AdvisorCriterionId,
    titleKey: string,
    status: RequirementEvaluation['status'],
    requiredValueFormatted: string,
    actualValueFormatted: string,
    explanationKey: string
  ) => {
    const isHard = hardConstraints.has(criterionId);
    const weight = CRITERION_BASE_WEIGHTS[criterionId] ?? 10;
    
    // Scoring contribution: Only verified-match receives points. Unknown/mismatch/not-applicable receive 0.
    const scoreContribution = status === 'verified-match' ? weight : 0;

    evaluations.push({
      criterionId,
      titleKey,
      status,
      isHardConstraint: isHard,
      weight,
      scoreContribution,
      requiredValueFormatted,
      actualValueFormatted,
      explanationKey,
    });
  };

  // 1. WAN Throughput
  if (requirements.wanThroughputDownMbps !== undefined || requirements.wanThroughputUpMbps !== undefined) {
    const targetDown = requirements.wanThroughputDownMbps ?? requirements.wanThroughputUpMbps ?? 0;
    const maxWanPortSpeed = equipment.interfaces.wanPorts.reduce(
      (max, p) => Math.max(max, p.speedMbps),
      0
    );

    if (equipment.category === 'switch' || (equipment.category === 'access-point' && maxWanPortSpeed === 0)) {
      addEval(
        'wan-throughput',
        'advisor.criteria.wanThroughput',
        'not-applicable',
        `${targetDown} Mbps WAN`,
        'No WAN uplink port (Switch / AP)',
        'advisor.explanation.wanNotApplicable'
      );
    } else if (maxWanPortSpeed >= targetDown) {
      addEval(
        'wan-throughput',
        'advisor.criteria.wanThroughput',
        'verified-match',
        `${targetDown} Mbps WAN`,
        `${maxWanPortSpeed} Mbps WAN port`,
        'advisor.explanation.wanSupported'
      );
    } else {
      addEval(
        'wan-throughput',
        'advisor.criteria.wanThroughput',
        'verified-mismatch',
        `${targetDown} Mbps WAN`,
        `${maxWanPortSpeed} Mbps WAN port`,
        'advisor.explanation.wanBottleneck'
      );
    }
  }

  // 2. LAN Port Count
  if (requirements.minLanPortCount !== undefined) {
    const totalLanPorts = equipment.interfaces.lanPorts.reduce(
      (sum, p) => sum + p.count,
      0
    );

    if (totalLanPorts >= requirements.minLanPortCount) {
      addEval(
        'lan-ports-count',
        'advisor.criteria.lanPortsCount',
        'verified-match',
        `≥ ${requirements.minLanPortCount} LAN ports`,
        `${totalLanPorts} LAN ports`,
        'advisor.explanation.lanCountSufficient'
      );
    } else {
      addEval(
        'lan-ports-count',
        'advisor.criteria.lanPortsCount',
        'verified-mismatch',
        `≥ ${requirements.minLanPortCount} LAN ports`,
        `${totalLanPorts} LAN ports`,
        'advisor.explanation.lanCountInsufficient'
      );
    }
  }

  // 3. LAN Port Speed
  if (requirements.minLanPortSpeedMbps !== undefined) {
    const maxLanSpeed = equipment.interfaces.lanPorts.reduce(
      (max, p) => Math.max(max, p.speedMbps),
      0
    );

    if (maxLanSpeed >= requirements.minLanPortSpeedMbps) {
      addEval(
        'lan-ports-speed',
        'advisor.criteria.lanPortsSpeed',
        'verified-match',
        `≥ ${requirements.minLanPortSpeedMbps} Mbps LAN`,
        `${maxLanSpeed} Mbps LAN`,
        'advisor.explanation.lanSpeedSufficient'
      );
    } else {
      addEval(
        'lan-ports-speed',
        'advisor.criteria.lanPortsSpeed',
        'verified-mismatch',
        `≥ ${requirements.minLanPortSpeedMbps} Mbps LAN`,
        `${maxLanSpeed} Mbps LAN`,
        'advisor.explanation.lanSpeedInsufficient'
      );
    }
  }

  // 4. Wi-Fi Generation
  if (requirements.minWifiGeneration !== undefined) {
    const targetRank = WIFI_GENERATION_RANK[requirements.minWifiGeneration] ?? 0;
    const actualRank = WIFI_GENERATION_RANK[equipment.wireless.generation] ?? 0;

    if (equipment.wireless.generation === 'none') {
      addEval(
        'wifi-generation',
        'advisor.criteria.wifiGen',
        equipment.category === 'switch' ? 'not-applicable' : 'verified-mismatch',
        requirements.minWifiGeneration.toUpperCase(),
        'Wired Only (No Wi-Fi)',
        'advisor.explanation.wifiNone'
      );
    } else if (actualRank >= targetRank) {
      addEval(
        'wifi-generation',
        'advisor.criteria.wifiGen',
        'verified-match',
        requirements.minWifiGeneration.toUpperCase(),
        equipment.wireless.generation.toUpperCase(),
        'advisor.explanation.wifiGenSufficient'
      );
    } else {
      addEval(
        'wifi-generation',
        'advisor.criteria.wifiGen',
        'verified-mismatch',
        requirements.minWifiGeneration.toUpperCase(),
        equipment.wireless.generation.toUpperCase(),
        'advisor.explanation.wifiGenInsufficient'
      );
    }
  }

  // 5. Wi-Fi Frequency Bands
  if (requirements.requiredBands && requirements.requiredBands.length > 0) {
    if (equipment.wireless.generation === 'none') {
      addEval(
        'wifi-frequency-bands',
        'advisor.criteria.wifiBands',
        'verified-mismatch',
        requirements.requiredBands.join(', '),
        'No Radio Bands',
        'advisor.explanation.noRadioBands'
      );
    } else {
      const supportedBands = new Set(equipment.wireless.bands);
      const missingBands = requirements.requiredBands.filter((b) => !supportedBands.has(b));

      if (missingBands.length === 0) {
        addEval(
          'wifi-frequency-bands',
          'advisor.criteria.wifiBands',
          'verified-match',
          requirements.requiredBands.join(', '),
          equipment.wireless.bands.join(', '),
          'advisor.explanation.allBandsSupported'
        );
      } else {
        addEval(
          'wifi-frequency-bands',
          'advisor.criteria.wifiBands',
          'verified-mismatch',
          requirements.requiredBands.join(', '),
          `Missing: ${missingBands.join(', ')}`,
          'advisor.explanation.missingRequiredBands'
        );
      }
    }
  }

  // 6. Wi-Fi Spatial Streams
  if (requirements.minSpatialStreams !== undefined) {
    if (equipment.wireless.generation === 'none') {
      addEval(
        'wifi-spatial-streams',
        'advisor.criteria.spatialStreams',
        'not-applicable',
        requirements.minSpatialStreams,
        'Wired Only',
        'advisor.explanation.streamsNotApplicable'
      );
    } else {
      const targetRank = SPATIAL_STREAM_RANK[requirements.minSpatialStreams] ?? 1;
      let maxStreamRank = 0;
      let hasUnknown = false;

      for (const b of equipment.wireless.bandConfigs) {
        if (b.spatialStreams === 'unknown') {
          hasUnknown = true;
        } else {
          const rank = SPATIAL_STREAM_RANK[b.spatialStreams] ?? 0;
          if (rank > maxStreamRank) maxStreamRank = rank;
        }
      }

      if (maxStreamRank >= targetRank) {
        addEval(
          'wifi-spatial-streams',
          'advisor.criteria.spatialStreams',
          'verified-match',
          requirements.minSpatialStreams,
          `Up to ${maxStreamRank}x${maxStreamRank}`,
          'advisor.explanation.streamsSufficient'
        );
      } else if (hasUnknown && maxStreamRank === 0) {
        addEval(
          'wifi-spatial-streams',
          'advisor.criteria.spatialStreams',
          'unknown',
          requirements.minSpatialStreams,
          'Undocumented in catalog',
          'advisor.explanation.streamsUnknown'
        );
      } else {
        addEval(
          'wifi-spatial-streams',
          'advisor.criteria.spatialStreams',
          'verified-mismatch',
          requirements.minSpatialStreams,
          `${maxStreamRank}x${maxStreamRank}`,
          'advisor.explanation.streamsInsufficient'
        );
      }
    }
  }

  // 7. SQM Bufferbloat Mitigation
  if (requirements.sqmRequired) {
    const sqm = equipment.software.sqmSupport;
    if (sqm.capable === true) {
      const algos = sqm.algorithmsSupported.join(', ').toUpperCase();
      addEval(
        'sqm-bufferbloat',
        'advisor.criteria.sqmSupport',
        'verified-match',
        'SQM Capable (CAKE / FQ-CoDel)',
        `Supported (${algos})`,
        'advisor.explanation.sqmSupported'
      );
    } else if (sqm.capable === 'unknown') {
      addEval(
        'sqm-bufferbloat',
        'advisor.criteria.sqmSupport',
        'unknown',
        'SQM Capable',
        'Undocumented SQM support',
        'advisor.explanation.sqmUnknown'
      );
    } else {
      addEval(
        'sqm-bufferbloat',
        'advisor.criteria.sqmSupport',
        'verified-mismatch',
        'SQM Capable',
        'Unsupported stock firmware',
        'advisor.explanation.sqmUnsupported'
      );
    }
  }

  // 8. SQM Target Throughput
  if (requirements.sqmTargetThroughputMbps !== undefined) {
    const sqm = equipment.software.sqmSupport;
    if (sqm.capable !== true) {
      addEval(
        'sqm-throughput',
        'advisor.criteria.sqmThroughput',
        'verified-mismatch',
        `≥ ${requirements.sqmTargetThroughputMbps} Mbps under SQM`,
        'SQM unsupported',
        'advisor.explanation.sqmThroughputUnsupported'
      );
    } else if (sqm.maxSqmThroughputMbps === null || sqm.maxSqmThroughputMbps === undefined) {
      addEval(
        'sqm-throughput',
        'advisor.criteria.sqmThroughput',
        'unknown',
        `≥ ${requirements.sqmTargetThroughputMbps} Mbps under SQM`,
        'Throughput unmeasured in lab',
        'advisor.explanation.sqmThroughputUnmeasured'
      );
    } else if (sqm.maxSqmThroughputMbps >= requirements.sqmTargetThroughputMbps) {
      addEval(
        'sqm-throughput',
        'advisor.criteria.sqmThroughput',
        'verified-match',
        `≥ ${requirements.sqmTargetThroughputMbps} Mbps under SQM`,
        `Tested ~${sqm.maxSqmThroughputMbps} Mbps`,
        'advisor.explanation.sqmThroughputSufficient'
      );
    } else {
      addEval(
        'sqm-throughput',
        'advisor.criteria.sqmThroughput',
        'verified-mismatch',
        `≥ ${requirements.sqmTargetThroughputMbps} Mbps under SQM`,
        `Tested max ${sqm.maxSqmThroughputMbps} Mbps`,
        'advisor.explanation.sqmThroughputInsufficient'
      );
    }
  }

  // 9. OpenWrt Support
  if (requirements.openwrtRequired) {
    const ow = equipment.software.openSourceFirmwareSupport.openwrt;
    const minTier = requirements.openwrtMinTier ?? 'community';

    if (ow === 'official') {
      addEval(
        'openwrt-support',
        'advisor.criteria.openwrt',
        'verified-match',
        `OpenWrt (${minTier}+)`,
        'Official Stable OpenWrt',
        'advisor.explanation.openwrtOfficial'
      );
    } else if (ow === 'community') {
      if (minTier === 'official') {
        addEval(
          'openwrt-support',
          'advisor.criteria.openwrt',
          'verified-mismatch',
          'Official Stable OpenWrt',
          'Community Port Only',
          'advisor.explanation.openwrtCommunityMismatch'
        );
      } else {
        addEval(
          'openwrt-support',
          'advisor.criteria.openwrt',
          'verified-match',
          'Community OpenWrt',
          'Community Port Available',
          'advisor.explanation.openwrtCommunity'
        );
      }
    } else if (ow === 'unknown') {
      addEval(
        'openwrt-support',
        'advisor.criteria.openwrt',
        'unknown',
        'OpenWrt Support',
        'Unknown support status',
        'advisor.explanation.openwrtUnknown'
      );
    } else {
      addEval(
        'openwrt-support',
        'advisor.criteria.openwrt',
        'verified-mismatch',
        'OpenWrt Support',
        'Unsupported architecture',
        'advisor.explanation.openwrtUnsupported'
      );
    }
  }

  // 10. Mesh Capability
  if (requirements.meshRequired) {
    const mesh = equipment.wireless.meshSupport;
    if (mesh.supported) {
      addEval(
        'mesh-capability',
        'advisor.criteria.mesh',
        'verified-match',
        'Mesh Support',
        `Supported (${mesh.ecosystem ?? 'Standard'})`,
        'advisor.explanation.meshSupported'
      );
    } else {
      addEval(
        'mesh-capability',
        'advisor.criteria.mesh',
        'verified-mismatch',
        'Mesh Support',
        'Standalone Only',
        'advisor.explanation.meshUnsupported'
      );
    }
  }

  // 11. WireGuard VPN
  if (requirements.wireguardRequired) {
    const wg = equipment.software.vpnSupport;
    if (wg.wireguardServer === true || wg.wireguardClient === true) {
      const mode = wg.wireguardServer ? 'Server + Client' : 'Client Only';
      addEval(
        'wireguard-vpn',
        'advisor.criteria.wireguard',
        'verified-match',
        'WireGuard VPN',
        mode,
        'advisor.explanation.wireguardSupported'
      );
    } else if (wg.wireguardServer === 'unknown') {
      addEval(
        'wireguard-vpn',
        'advisor.criteria.wireguard',
        'unknown',
        'WireGuard VPN',
        'Undocumented',
        'advisor.explanation.wireguardUnknown'
      );
    } else {
      addEval(
        'wireguard-vpn',
        'advisor.criteria.wireguard',
        'verified-mismatch',
        'WireGuard VPN',
        'Unsupported in stock firmware',
        'advisor.explanation.wireguardUnsupported'
      );
    }
  }

  // 12. IPv6 Support
  if (requirements.ipv6Required) {
    if (equipment.software.ipv6Supported) {
      addEval(
        'ipv6-support',
        'advisor.criteria.ipv6',
        'verified-match',
        'Native IPv6',
        'Supported',
        'advisor.explanation.ipv6Supported'
      );
    } else {
      addEval(
        'ipv6-support',
        'advisor.criteria.ipv6',
        'verified-mismatch',
        'Native IPv6',
        'IPv4 Only',
        'advisor.explanation.ipv6Unsupported'
      );
    }
  }

  // 13. VLAN Support
  if (requirements.vlanRequired) {
    const vlan = equipment.software.vlanSupported;
    if (vlan === true) {
      addEval(
        'vlan-support',
        'advisor.criteria.vlan',
        'verified-match',
        '802.1Q VLAN',
        'Supported',
        'advisor.explanation.vlanSupported'
      );
    } else if (vlan === 'unknown') {
      addEval(
        'vlan-support',
        'advisor.criteria.vlan',
        'unknown',
        '802.1Q VLAN',
        'Undocumented',
        'advisor.explanation.vlanUnknown'
      );
    } else {
      addEval(
        'vlan-support',
        'advisor.criteria.vlan',
        'verified-mismatch',
        '802.1Q VLAN',
        'No VLAN tagging',
        'advisor.explanation.vlanUnsupported'
      );
    }
  }

  // 14. Preferred Category
  if (requirements.preferredCategory) {
    if (equipment.category === requirements.preferredCategory) {
      addEval(
        'equipment-category',
        'advisor.criteria.category',
        'verified-match',
        requirements.preferredCategory,
        equipment.category,
        'advisor.explanation.categoryMatch'
      );
    } else {
      addEval(
        'equipment-category',
        'advisor.criteria.category',
        'verified-mismatch',
        requirements.preferredCategory,
        equipment.category,
        'advisor.explanation.categoryMismatch'
      );
    }
  }

  // 15. Target Budget (USD)
  if (requirements.targetBudgetUsd !== undefined) {
    if (equipment.msrpUsd === null) {
      addEval(
        'target-budget',
        'advisor.criteria.budget',
        'unknown',
        `≤ $${requirements.targetBudgetUsd}`,
        'MSRP Undisclosed',
        'advisor.explanation.budgetUndisclosed'
      );
    } else if (equipment.msrpUsd <= requirements.targetBudgetUsd) {
      addEval(
        'target-budget',
        'advisor.criteria.budget',
        'verified-match',
        `≤ $${requirements.targetBudgetUsd}`,
        `$${equipment.msrpUsd}`,
        'advisor.explanation.budgetMet'
      );
    } else {
      addEval(
        'target-budget',
        'advisor.criteria.budget',
        'verified-mismatch',
        `≤ $${requirements.targetBudgetUsd}`,
        `$${equipment.msrpUsd} (Exceeds budget)`,
        'advisor.explanation.budgetExceeded'
      );
    }
  }

  // Aggregate Evaluation & Scoring
  const applicableEvals = evaluations.filter((e) => e.status !== 'not-applicable');
  const hardEvals = applicableEvals.filter((e) => e.isHardConstraint);
  const failedHardConstraints = hardEvals
    .filter((e) => e.status !== 'verified-match')
    .map((e) => e.criterionId);

  const hardRequirementsTotal = hardEvals.length;
  const hardRequirementsPassed = hardEvals.filter((e) => e.status === 'verified-match').length;
  const isEligible = failedHardConstraints.length === 0;

  // Sufficiency percentage calculation (applicable requirements)
  const applicableRequirementsCount = applicableEvals.length;
  const satisfiedRequirementsCount = applicableEvals.filter((e) => e.status === 'verified-match').length;
  const satisfactionPercentage =
    applicableRequirementsCount > 0
      ? (satisfiedRequirementsCount / applicableRequirementsCount) * 100
      : 100;

  // Soft preference scoring (normalized to 100 across applicable items)
  const totalPossibleWeight = applicableEvals.reduce((sum, e) => sum + e.weight, 0);
  const earnedWeight = applicableEvals.reduce((sum, e) => sum + e.scoreContribution, 0);
  const softPreferenceScore =
    totalPossibleWeight > 0 ? Math.round((earnedWeight / totalPossibleWeight) * 100) : 100;

  // Overall score: Ineligible candidates receive 0 overall score to prevent misleading rankings
  const overallScore = isEligible ? softPreferenceScore : 0;

  // Confidence calculation based on presence of unknown attributes
  const unknownCount = applicableEvals.filter((e) => e.status === 'unknown').length;
  let confidence: 'high' | 'medium' | 'low' = 'high';
  if (unknownCount > 2 || equipment.verification.confidence === 'low') {
    confidence = 'low';
  } else if (unknownCount > 0 || equipment.verification.confidence === 'medium') {
    confidence = 'medium';
  }

  return {
    equipment,
    isEligible,
    hardRequirementsPassed,
    hardRequirementsTotal,
    failedHardConstraints,
    softPreferenceScore,
    overallScore,
    confidence,
    requirementsBreakdown: evaluations,
    applicableRequirementsCount,
    satisfiedRequirementsCount,
    satisfactionPercentage,
  };
}

/**
 * Converts custom user-supplied specifications into a synthetic EquipmentItem
 * for uniform evaluation by the constraint solver.
 */
export function createSyntheticCurrentEquipment(
  ctx: CurrentEquipmentContext['customItem']
): EquipmentItem {
  return {
    id: 'current-equipment-custom',
    manufacturer: ctx?.manufacturer ?? 'Current',
    model: ctx?.model ?? 'Device',
    hardwareRevision: null,
    regionVariant: null,
    category: ctx?.category ?? 'router',
    releaseYear: null,
    msrpUsd: null,
    description: 'User-reported current hardware specifications',
    interfaces: {
      wanPorts:
        ctx?.wanPortSpeedMbps !== undefined
          ? [{ speedMbps: ctx.wanPortSpeedMbps, type: 'rj45' }]
          : [{ speedMbps: 1000, type: 'rj45' }],
      lanPorts:
        ctx?.lanPortCount !== undefined
          ? [{ speedMbps: ctx.lanPortSpeedMbps ?? 1000, count: ctx.lanPortCount, type: 'rj45' }]
          : [{ speedMbps: 1000, count: 4, type: 'rj45' }],
    },
    hardware: {
      socManufacturer: 'unknown',
      socModel: 'unknown',
      cpuCores: null,
      cpuClockMhz: null,
      ramMb: null,
      flashMb: null,
    },
    wireless: {
      generation: ctx?.wifiGeneration ?? 'wifi-5',
      bands: ctx?.bands ?? ['2.4GHz', '5GHz'],
      bandConfigs: [
        {
          band: '2.4GHz',
          maxPhyRateMbps: 300,
          channelWidthMhz: [20, 40],
          spatialStreams: ctx?.spatialStreams ?? '2x2',
        },
        {
          band: '5GHz',
          maxPhyRateMbps: 867,
          channelWidthMhz: [20, 40, 80],
          spatialStreams: ctx?.spatialStreams ?? '2x2',
        },
      ],
      maxTheoreticalPhyMbps: 1167,
      mimo: { muMimo: 'unknown', ofdma: 'unknown', beamforming: 'unknown' },
      security: { wpa2: true, wpa3: false },
      meshSupport: { supported: ctx?.meshSupported ?? false },
      dfsSupported: 'unknown',
    },
    software: {
      firmwareEcosystem: 'Stock Vendor',
      sqmSupport: {
        capable: ctx?.sqmCapable ?? false,
        algorithmsSupported: ctx?.sqmCapable === true ? ['fq_codel'] : [],
        maxSqmThroughputMbps: null,
      },
      openSourceFirmwareSupport: {
        openwrt: ctx?.openwrtSupport ?? 'unknown',
        ddwrt: 'unknown',
      },
      vpnSupport: {
        wireguardServer: ctx?.wireguardSupported ?? false,
        wireguardClient: ctx?.wireguardSupported ?? false,
        openVpnServer: 'unknown',
        openVpnClient: 'unknown',
      },
      ipv6Supported: ctx?.ipv6Supported ?? true,
      vlanSupported: 'unknown',
      guestNetworkSupported: true,
    },
    sources: [],
    verification: {
      status: 'partially_verified',
      verificationDate: new Date().toISOString().split('T')[0],
      confidence: 'medium',
      verifiedBy: 'User Input',
    },
    knownLimitations: [],
    lastVerifiedDate: new Date().toISOString().split('T')[0],
  };
}
