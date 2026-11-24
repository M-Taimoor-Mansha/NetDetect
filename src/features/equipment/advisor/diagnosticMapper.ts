/**
 * NetDetect Smart Equipment Advisor — Diagnostic Evidence Mapper
 * Phase 3 Stage 3.4 Checkpoint 1
 *
 * Maps Stage 3.2 diagnostic findings across the 12 canonical profiles
 * to technically justified equipment requirements and advisory caveats.
 *
 * Strict Architectural Rule:
 * Never assume a network diagnostic symptom proves the physical router is defective.
 * Distinguishes external ISP/WAN issues from local hardware capabilities.
 */

import type {
  DiagnosticAdvisorInput,
  AdvisorUserRequirements,
  DiagnosticRecommendationCorroboration,
} from './types.ts';

/**
 * Result of mapping Stage 3.2 diagnostic findings to advisor requirements
 */
export interface DiagnosticMappingResult {
  suggestedRequirements: Partial<AdvisorUserRequirements>;
  corroborations: DiagnosticRecommendationCorroboration[];
  advisoryCaveats: string[];
}

/**
 * Analyzes active diagnostic findings and translates them into appropriate
 * hardware requirements while respecting technical boundaries.
 */
export function mapDiagnosticFindingsToRequirements(
  findings: DiagnosticAdvisorInput[]
): DiagnosticMappingResult {
  const suggested: Partial<AdvisorUserRequirements> = {};
  const corroborations: DiagnosticRecommendationCorroboration[] = [];
  const advisoryCaveats: string[] = [];

  for (const finding of findings) {
    // Only actionable, reliable verdicts (high or medium confidence) should influence equipment advice
    if (!finding.isActionable || (finding.verdict !== 'high-confidence' && finding.verdict !== 'medium-confidence')) {
      continue;
    }

    switch (finding.profileId) {
      // 1. Bufferbloat (Downlink or Uplink)
      case 'downlink-bufferbloat':
      case 'uplink-bufferbloat': {
        suggested.sqmRequired = true;
        if (finding.measuredThroughputDownMbps && finding.measuredThroughputDownMbps > 0) {
          // Recommend SQM throughput sized to the user's measured download rate
          suggested.sqmTargetThroughputMbps = Math.max(
            suggested.sqmTargetThroughputMbps ?? 0,
            Math.round(finding.measuredThroughputDownMbps)
          );
        }
        corroborations.push({
          profileId: finding.profileId,
          verdict: finding.verdict,
          technicalFindingKey: 'advisor.diagnostic.bufferbloatDetected',
          inferredRequirementKey: 'advisor.diagnostic.requireSqm',
        });
        break;
      }

      // 2. Potential 100 Mbps Physical Link Bottleneck
      case 'potential-100mbps-link-bottleneck': {
        // Recommend minimum Gigabit (1000 Mbps) WAN and LAN interfaces
        suggested.minLanPortSpeedMbps = 1000;
        suggested.wanThroughputDownMbps = Math.max(suggested.wanThroughputDownMbps ?? 0, 1000);
        corroborations.push({
          profileId: 'potential-100mbps-link-bottleneck',
          verdict: finding.verdict,
          technicalFindingKey: 'advisor.diagnostic.fastEthernetBottleneck',
          inferredRequirementKey: 'advisor.diagnostic.requireGigabitPorts',
        });
        advisoryCaveats.push('advisor.caveat.checkPhysicalCablesFirst');
        break;
      }

      // 3. Potential Local Wireless Degradation
      case 'potential-local-wireless-degradation': {
        suggested.minWifiGeneration = 'wifi-6';
        suggested.requiredBands = ['2.4GHz', '5GHz'];
        suggested.minSpatialStreams = '2x2';
        corroborations.push({
          profileId: 'potential-local-wireless-degradation',
          verdict: finding.verdict,
          technicalFindingKey: 'advisor.diagnostic.wifiDegradation',
          inferredRequirementKey: 'advisor.diagnostic.requireWifi6DualBand',
        });
        advisoryCaveats.push('advisor.caveat.checkChannelCongestionFirst');
        break;
      }

      // 4. Real-Time Gaming Constraints
      case 'realtime-gaming-constraints': {
        suggested.sqmRequired = true;
        corroborations.push({
          profileId: 'realtime-gaming-constraints',
          verdict: finding.verdict,
          technicalFindingKey: 'advisor.diagnostic.gamingConstraints',
          inferredRequirementKey: 'advisor.diagnostic.requireLowJitterSqm',
        });
        break;
      }

      // 5. Real-Time Video Collaboration Constraints
      case 'realtime-video-collaboration-constraints': {
        suggested.sqmRequired = true;
        suggested.minWifiGeneration = suggested.minWifiGeneration ?? 'wifi-6';
        corroborations.push({
          profileId: 'realtime-video-collaboration-constraints',
          verdict: finding.verdict,
          technicalFindingKey: 'advisor.diagnostic.videoCallConstraints',
          inferredRequirementKey: 'advisor.diagnostic.requireStableUplink',
        });
        break;
      }

      // 6. Elevated Base Latency (WAN / ISP routing constraint)
      case 'elevated-base-latency': {
        // Strict Network Physics rule: Elevated base RTT is almost always ISP/last-mile distance or routing.
        // DO NOT recommend replacing the router. Log an honest advisory caveat instead.
        corroborations.push({
          profileId: 'elevated-base-latency',
          verdict: finding.verdict,
          technicalFindingKey: 'advisor.diagnostic.baseLatencyHigh',
          inferredRequirementKey: 'advisor.diagnostic.noHardwareReplacementForRouting',
        });
        advisoryCaveats.push('advisor.caveat.highBaseLatencyIsIspRouting');
        break;
      }

      // 7. DNS Initiation Delay
      case 'dns-initiation-delay': {
        // DNS delay is resolved by changing DNS resolvers, not purchasing new routers
        advisoryCaveats.push('advisor.caveat.dnsResolvedByResolverChange');
        break;
      }

      // 8. Intermittent Transport Drops
      case 'intermittent-transport-drops': {
        advisoryCaveats.push('advisor.caveat.inspectCablesAndInterference');
        break;
      }

      // 9. Asymmetric Upload Constraint
      case 'asymmetric-upload-constraint': {
        suggested.sqmRequired = true; // Highly asymmetric lines (e.g. DOCSIS cable) benefit enormously from SQM on upload
        corroborations.push({
          profileId: 'asymmetric-upload-constraint',
          verdict: finding.verdict,
          technicalFindingKey: 'advisor.diagnostic.asymmetricCableLine',
          inferredRequirementKey: 'advisor.diagnostic.requireUploadBufferbloatControl',
        });
        break;
      }

      // 10. DataChannel Jitter & Loss
      case 'elevated-datachannel-jitter':
      case 'datachannel-message-loss': {
        suggested.sqmRequired = true;
        break;
      }

      default:
        break;
    }
  }

  return {
    suggestedRequirements: suggested,
    corroborations,
    advisoryCaveats,
  };
}
