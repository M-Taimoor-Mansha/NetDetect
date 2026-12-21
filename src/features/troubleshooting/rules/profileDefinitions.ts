/**
 * NetDetect Phase 3 Stage 3.2 Checkpoint 3
 * Codified Diagnostic Profile Rules Library
 *
 * Contains complete, deterministic rule definitions for all 12 approved diagnostic profiles:
 *  1. elevated-base-latency
 *  2. elevated-datachannel-jitter
 *  3. datachannel-message-loss
 *  4. downlink-bufferbloat
 *  5. uplink-bufferbloat
 *  6. potential-100mbps-link-bottleneck
 *  7. asymmetric-upload-constraint
 *  8. dns-initiation-delay
 *  9. intermittent-transport-drops
 * 10. potential-local-wireless-degradation
 * 11. realtime-gaming-constraints
 * 12. realtime-video-collaboration-constraints
 */

import type {
  DiagnosticEvidenceItem,
  TroubleshootingProfileId,
} from '../types/troubleshooting.ts';
import type { ProfileRuleDefinition } from '../types/decision.ts';

// Helper to check reliable numeric thresholds safely
function isReliableNumber(item: DiagnosticEvidenceItem | undefined): item is DiagnosticEvidenceItem & { rawNumericValue: number } {
  return (
    Boolean(item) &&
    item!.reliability === 'reliable' &&
    item!.rawNumericValue !== null &&
    Number.isFinite(item!.rawNumericValue)
  );
}

// Helper to create an optional user-reported symptom corroboration criterion (never treated as measured evidence)
function createSymptomCorroborationCriterion(
  id: string,
  allowedSymptoms: readonly string[],
  explanationKey: string
) {
  return {
    id,
    metricKey: 'user.reported_symptom',
    labelKey: 'troubleshooting.criteria.user_reported_symptom',
    correlationGroup: 'user_reported_symptom',
    evaluator: (item: DiagnosticEvidenceItem | undefined) => {
      if (!item || item.origin !== 'user-reported') {
        return {
          satisfied: false,
          contradicted: false,
          missing: true,
          invalid: false,
          explanationKey,
        };
      }
      return {
        satisfied: allowedSymptoms.includes(item.measuredValueFormatted),
        contradicted: false,
        missing: false,
        invalid: false,
        explanationKey,
      };
    },
  };
}

// ============================================================================
// Profile 1: Elevated Base Round-Trip Latency
// ============================================================================
export const elevatedBaseLatencyRule: ProfileRuleDefinition = {
  profileId: 'elevated-base-latency',
  titleKey: 'troubleshooting.profiles.elevated_base_latency.title',
  descriptionKey: 'troubleshooting.profiles.elevated_base_latency.description',

  hardDisqualifiers: [
    {
      id: 'base-lat-disqualifier-turn',
      metricKey: 'webrtc.transport',
      labelKey: 'troubleshooting.criteria.direct_udp_transport',
      isDisqualifier: true,
      evaluator: (item) => ({
        satisfied: item?.evaluation === 'contradictory' || item?.reliability === 'degraded',
        contradicted: false,
        missing: !item,
        invalid: false,
        explanationKey: 'troubleshooting.reasons.turn_relay_disqualifier',
      }),
    },
  ],

  hardContradictions: [
    {
      id: 'base-lat-contradiction-low-rtt',
      metricKey: 'webrtc.rtt.median',
      labelKey: 'troubleshooting.criteria.low_median_rtt',
      isContradiction: true,
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue <= 35,
        contradicted: false,
        missing: !item || item.evaluation === 'missing',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.contradicted_by_low_base_rtt',
      }),
    },
  ],

  requiredCriteria: [
    {
      id: 'base-lat-req-high-rtt',
      metricKey: 'webrtc.rtt.median',
      labelKey: 'troubleshooting.criteria.elevated_median_rtt',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue > 80,
        contradicted: false,
        missing: !item || item.evaluation === 'missing' || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.base_rtt_elevated',
      }),
    },
  ],

  secondaryLowConfidenceCriteria: [
    {
      id: 'base-lat-sec-http-rtt',
      metricKey: 'http.rtt',
      labelKey: 'troubleshooting.criteria.http_rtt_elevation',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue > 120,
        contradicted: false,
        missing: !item || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.http_rtt_secondary_elevation',
      }),
    },
  ],

  corroboratingCriteria: [
    {
      id: 'base-lat-corrob-low-jitter',
      metricKey: 'webrtc.jitter.rfc3550',
      labelKey: 'troubleshooting.criteria.low_jitter_stability',
      correlationGroup: 'stability-group',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue <= 5.0,
        contradicted: false,
        missing: !item || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.low_jitter_corroborates_stable_distance',
      }),
    },
    {
      id: 'base-lat-corrob-zero-loss',
      metricKey: 'webrtc.message_loss',
      labelKey: 'troubleshooting.criteria.zero_message_loss',
      correlationGroup: 'stability-group',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue === 0,
        contradicted: false,
        missing: !item || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.zero_loss_corroborates_stable_distance',
      }),
    },
  ],
};

// ============================================================================
// Profile 2: Elevated DataChannel Delay Variation (Jitter)
// ============================================================================
export const elevatedDatachannelJitterRule: ProfileRuleDefinition = {
  profileId: 'elevated-datachannel-jitter',
  titleKey: 'troubleshooting.profiles.elevated_datachannel_jitter.title',
  descriptionKey: 'troubleshooting.profiles.elevated_datachannel_jitter.description',

  hardDisqualifiers: [
    {
      id: 'jitter-disqualifier-bg-tab',
      metricKey: 'webrtc.jitter.rfc3550',
      labelKey: 'troubleshooting.criteria.tab_foreground',
      isDisqualifier: true,
      evaluator: (item) => ({
        satisfied: Boolean(item && (item.disqualifier || item.evaluation === 'invalid')),
        contradicted: false,
        missing: !item,
        invalid: false,
        explanationKey: 'troubleshooting.reasons.tab_backgrounded_jitter_disqualifier',
      }),
    },
  ],

  hardContradictions: [
    {
      id: 'jitter-contradiction-low-jitter',
      metricKey: 'webrtc.jitter.rfc3550',
      labelKey: 'troubleshooting.criteria.minimal_jitter',
      isContradiction: true,
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue <= 3.0,
        contradicted: false,
        missing: !item || item.evaluation === 'missing',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.contradicted_by_low_jitter',
      }),
    },
  ],

  requiredCriteria: [
    {
      id: 'jitter-req-elevated',
      metricKey: 'webrtc.jitter.rfc3550',
      labelKey: 'troubleshooting.criteria.elevated_jitter',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue > 15.0,
        contradicted: false,
        missing: !item || item.evaluation === 'missing' || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable' || item?.disqualifier,
        explanationKey: 'troubleshooting.reasons.jitter_elevated',
      }),
    },
  ],

  corroboratingCriteria: [
    {
      id: 'jitter-corrob-direct-udp',
      metricKey: 'webrtc.transport',
      labelKey: 'troubleshooting.criteria.direct_udp_verified',
      correlationGroup: 'transport-group',
      evaluator: (item) => ({
        satisfied: Boolean(item && item.reliability === 'reliable' && !item.disqualifier),
        contradicted: false,
        missing: !item,
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.direct_udp_corroborates_jitter',
      }),
    },
  ],
};

// ============================================================================
// Profile 3: DataChannel Message Sequence Loss
// ============================================================================
export const datachannelMessageLossRule: ProfileRuleDefinition = {
  profileId: 'datachannel-message-loss',
  titleKey: 'troubleshooting.profiles.datachannel_message_loss.title',
  descriptionKey: 'troubleshooting.profiles.datachannel_message_loss.description',

  hardDisqualifiers: [
    {
      id: 'loss-disqualifier-bg-tab',
      metricKey: 'webrtc.message_loss',
      labelKey: 'troubleshooting.criteria.tab_foreground',
      isDisqualifier: true,
      evaluator: (item) => ({
        satisfied: Boolean(item && item.disqualifier),
        contradicted: false,
        missing: !item,
        invalid: false,
        explanationKey: 'troubleshooting.reasons.tab_backgrounded_loss_disqualifier',
      }),
    },
  ],

  hardContradictions: [
    {
      id: 'loss-contradiction-zero-loss',
      metricKey: 'webrtc.message_loss',
      labelKey: 'troubleshooting.criteria.zero_loss_contradiction',
      isContradiction: true,
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue === 0,
        contradicted: false,
        missing: !item || item.evaluation === 'missing',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.contradicted_by_zero_loss',
      }),
    },
  ],

  requiredCriteria: [
    {
      id: 'loss-req-percentage',
      metricKey: 'webrtc.message_loss',
      labelKey: 'troubleshooting.criteria.elevated_message_loss',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue >= 2.5,
        contradicted: false,
        missing: !item || item.evaluation === 'missing' || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.message_loss_elevated',
      }),
    },
  ],

  corroboratingCriteria: [
    {
      id: 'loss-corrob-direct-udp',
      metricKey: 'webrtc.transport',
      labelKey: 'troubleshooting.criteria.direct_udp_verified',
      correlationGroup: 'transport-group',
      evaluator: (item) => ({
        satisfied: Boolean(item && item.reliability === 'reliable' && !item.disqualifier),
        contradicted: false,
        missing: !item,
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.direct_udp_corroborates_loss',
      }),
    },
  ],
};

// ============================================================================
// Profile 4: Downlink Bufferbloat (Download Congestion)
// ============================================================================
export const downlinkBufferbloatRule: ProfileRuleDefinition = {
  profileId: 'downlink-bufferbloat',
  titleKey: 'troubleshooting.profiles.downlink_bufferbloat.title',
  descriptionKey: 'troubleshooting.profiles.downlink_bufferbloat.description',

  hardDisqualifiers: [
    {
      id: 'dl-bloat-disqualifier-invalid',
      metricKey: 'bufferbloat.download_delta',
      labelKey: 'troubleshooting.criteria.bufferbloat_reliability',
      isDisqualifier: true,
      evaluator: (item) => ({
        satisfied: Boolean(item && (item.disqualifier || item.reliability === 'unavailable')),
        contradicted: false,
        missing: !item || item.evaluation === 'missing',
        invalid: false,
        explanationKey: 'troubleshooting.reasons.bufferbloat_unreliable_or_congested',
      }),
    },
  ],

  hardContradictions: [
    {
      id: 'dl-bloat-contradiction-low-delta',
      metricKey: 'bufferbloat.download_delta',
      labelKey: 'troubleshooting.criteria.minimal_download_delta',
      isContradiction: true,
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue <= 10.0,
        contradicted: false,
        missing: !item || item.evaluation === 'missing',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.contradicted_by_low_download_delta',
      }),
    },
  ],

  requiredCriteria: [
    {
      id: 'dl-bloat-req-high-delta',
      metricKey: 'bufferbloat.download_delta',
      labelKey: 'troubleshooting.criteria.elevated_download_delta',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue > 35.0,
        contradicted: false,
        missing: !item || item.evaluation === 'missing' || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable' || item?.disqualifier,
        explanationKey: 'troubleshooting.reasons.download_bufferbloat_elevated',
      }),
    },
  ],

  corroboratingCriteria: [
    {
      id: 'dl-bloat-corrob-saturation',
      metricKey: 'download.throughput',
      labelKey: 'troubleshooting.criteria.substantial_throughput',
      correlationGroup: 'saturation-group',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue >= 15.0,
        contradicted: false,
        missing: !item || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.download_pipe_saturated',
      }),
    },
    createSymptomCorroborationCriterion(
      'dl-bloat-corrob-symptom',
      ['slow-downloads', 'general-sluggishness'],
      'troubleshooting.reasons.symptom_corroborates_bufferbloat'
    ),
  ],
};

// ============================================================================
// Profile 5: Uplink Bufferbloat (Upload Congestion)
// ============================================================================
export const uplinkBufferbloatRule: ProfileRuleDefinition = {
  profileId: 'uplink-bufferbloat',
  titleKey: 'troubleshooting.profiles.uplink_bufferbloat.title',
  descriptionKey: 'troubleshooting.profiles.uplink_bufferbloat.description',

  hardDisqualifiers: [
    {
      id: 'ul-bloat-disqualifier-invalid',
      metricKey: 'bufferbloat.upload_delta',
      labelKey: 'troubleshooting.criteria.bufferbloat_reliability',
      isDisqualifier: true,
      evaluator: (item) => ({
        satisfied: Boolean(item && (item.disqualifier || item.reliability === 'unavailable')),
        contradicted: false,
        missing: !item || item.evaluation === 'missing',
        invalid: false,
        explanationKey: 'troubleshooting.reasons.bufferbloat_unreliable_or_congested',
      }),
    },
  ],

  hardContradictions: [
    {
      id: 'ul-bloat-contradiction-low-delta',
      metricKey: 'bufferbloat.upload_delta',
      labelKey: 'troubleshooting.criteria.minimal_upload_delta',
      isContradiction: true,
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue <= 10.0,
        contradicted: false,
        missing: !item || item.evaluation === 'missing',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.contradicted_by_low_upload_delta',
      }),
    },
  ],

  requiredCriteria: [
    {
      id: 'ul-bloat-req-high-delta',
      metricKey: 'bufferbloat.upload_delta',
      labelKey: 'troubleshooting.criteria.elevated_upload_delta',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue > 40.0,
        contradicted: false,
        missing: !item || item.evaluation === 'missing' || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable' || item?.disqualifier,
        explanationKey: 'troubleshooting.reasons.upload_bufferbloat_elevated',
      }),
    },
  ],

  corroboratingCriteria: [
    {
      id: 'ul-bloat-corrob-saturation',
      metricKey: 'upload.throughput',
      labelKey: 'troubleshooting.criteria.substantial_throughput',
      correlationGroup: 'saturation-group',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue >= 5.0,
        contradicted: false,
        missing: !item || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.upload_pipe_saturated',
      }),
    },
  ],
};

// ============================================================================
// Profile 6: Potential 100 Mbps Physical Link Bottleneck
// ============================================================================
export const potential100MbpsLinkBottleneckRule: ProfileRuleDefinition = {
  profileId: 'potential-100mbps-link-bottleneck',
  titleKey: 'troubleshooting.profiles.potential_100mbps_bottleneck.title',
  descriptionKey: 'troubleshooting.profiles.potential_100mbps_bottleneck.description',

  hardDisqualifiers: [
    {
      id: 'fast-eth-disqualifier-wifi',
      metricKey: 'user.connection_mode',
      labelKey: 'troubleshooting.criteria.wired_connection',
      isDisqualifier: true,
      evaluator: (item) => ({
        satisfied: Boolean(item && item.measuredValueFormatted === 'wifi'),
        contradicted: false,
        missing: false,
        invalid: false,
        explanationKey: 'troubleshooting.reasons.wifi_disqualifies_ethernet_link_speed_claim',
      }),
    },
  ],

  hardContradictions: [
    {
      id: 'fast-eth-contradiction-over-100',
      metricKey: 'download.throughput',
      labelKey: 'troubleshooting.criteria.speed_exceeds_100',
      isContradiction: true,
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue > 105.0,
        contradicted: false,
        missing: !item || item.evaluation === 'missing',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.contradicted_by_gigabit_throughput',
      }),
    },
  ],

  requiredCriteria: [
    {
      id: 'fast-eth-req-plateau',
      metricKey: 'download.throughput',
      labelKey: 'troubleshooting.criteria.throughput_plateau_90_96',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue >= 88.0 && item.rawNumericValue <= 96.5,
        contradicted: false,
        missing: !item || item.evaluation === 'missing' || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.throughput_clamped_near_fast_ethernet',
      }),
    },
    {
      id: 'fast-eth-req-wired',
      metricKey: 'user.connection_mode',
      labelKey: 'troubleshooting.criteria.confirmed_wired',
      evaluator: (item) => ({
        satisfied: Boolean(item && item.measuredValueFormatted === 'wired'),
        contradicted: false,
        missing: !item,
        invalid: false,
        explanationKey: 'troubleshooting.reasons.wired_connection_confirmed',
      }),
    },
  ],

  corroboratingCriteria: [
    {
      id: 'fast-eth-corrob-plan-tier',
      metricKey: 'user.plan_tier',
      labelKey: 'troubleshooting.criteria.plan_exceeds_200',
      correlationGroup: 'plan-group',
      evaluator: (item) => {
        const val = item?.rawNumericValue ?? null;
        const isFasterPlan = (val !== null && val >= 200) || item?.measuredValueFormatted === '300-500' || item?.measuredValueFormatted === 'gigabit-plus';
        return {
          satisfied: Boolean(item && isFasterPlan),
          contradicted: false,
          missing: !item,
          invalid: false,
          explanationKey: 'troubleshooting.reasons.plan_substantially_exceeds_100',
        };
      },
    },
  ],
};

// ============================================================================
// Profile 7: Asymmetric Upload Bandwidth Constraint
// ============================================================================
export const asymmetricUploadConstraintRule: ProfileRuleDefinition = {
  profileId: 'asymmetric-upload-constraint',
  titleKey: 'troubleshooting.profiles.asymmetric_upload_constraint.title',
  descriptionKey: 'troubleshooting.profiles.asymmetric_upload_constraint.description',

  hardDisqualifiers: [],

  hardContradictions: [
    {
      id: 'asym-contradiction-symmetrical',
      metricKey: 'upload.throughput',
      labelKey: 'troubleshooting.criteria.symmetrical_throughput',
      isContradiction: true,
      evaluator: (item, allEvidence) => {
        const dlItem = allEvidence.get('download.throughput');
        if (!isReliableNumber(item) || !isReliableNumber(dlItem) || item.rawNumericValue === 0) {
          return { satisfied: false, contradicted: false, missing: false, invalid: false, explanationKey: '' };
        }
        const ratio = dlItem.rawNumericValue / item.rawNumericValue;
        return {
          satisfied: ratio <= 3.0,
          contradicted: false,
          missing: false,
          invalid: false,
          explanationKey: 'troubleshooting.reasons.contradicted_by_symmetrical_bandwidth',
        };
      },
    },
  ],

  requiredCriteria: [
    {
      id: 'asym-req-ratio',
      metricKey: 'upload.throughput',
      labelKey: 'troubleshooting.criteria.asymmetric_ratio',
      evaluator: (item, allEvidence) => {
        const dlItem = allEvidence.get('download.throughput');
        const isUpValid = isReliableNumber(item) && item.rawNumericValue > 0;
        const isDlValid = isReliableNumber(dlItem);

        if (!isUpValid || !isDlValid) {
          return {
            satisfied: false,
            contradicted: false,
            missing: !item || !dlItem || item.evaluation === 'missing' || dlItem.evaluation === 'missing',
            invalid: item?.reliability !== 'reliable' || dlItem?.reliability !== 'reliable',
            explanationKey: 'troubleshooting.reasons.missing_throughput_for_ratio',
          };
        }

        const ratio = dlItem.rawNumericValue / item.rawNumericValue;
        return {
          satisfied: ratio >= 20.0,
          contradicted: false,
          missing: false,
          invalid: false,
          explanationKey: 'troubleshooting.reasons.asymmetric_ratio_exceeded',
        };
      },
    },
  ],

  corroboratingCriteria: [
    {
      id: 'asym-corrob-ul-bloat',
      metricKey: 'bufferbloat.upload_delta',
      labelKey: 'troubleshooting.criteria.elevated_upload_bloat',
      correlationGroup: 'upload-queue-group',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue > 60.0,
        contradicted: false,
        missing: !item || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.upload_queue_delay_corroborates_choke',
      }),
    },
  ],
};

// ============================================================================
// Profile 8: Potential DNS or Connection Initiation Delay
// ============================================================================
export const dnsInitiationDelayRule: ProfileRuleDefinition = {
  profileId: 'dns-initiation-delay',
  titleKey: 'troubleshooting.profiles.dns_initiation_delay.title',
  descriptionKey: 'troubleshooting.profiles.dns_initiation_delay.description',

  hardDisqualifiers: [
    {
      id: 'dns-disqualifier-cached',
      metricKey: 'environment.dns_lookup',
      labelKey: 'troubleshooting.criteria.uncached_dns',
      isDisqualifier: true,
      evaluator: (item) => ({
        satisfied: Boolean(item && (item.measuredValueFormatted === 'Cached' || item.reliability === 'unavailable')),
        contradicted: false,
        missing: false,
        invalid: false,
        explanationKey: 'troubleshooting.reasons.cached_dns_timing_disqualifier',
      }),
    },
  ],

  hardContradictions: [
    {
      id: 'dns-contradiction-fast-dns',
      metricKey: 'environment.dns_lookup',
      labelKey: 'troubleshooting.criteria.fast_dns_lookup',
      isContradiction: true,
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue <= 20.0,
        contradicted: false,
        missing: !item || item.evaluation === 'missing',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.contradicted_by_fast_dns',
      }),
    },
  ],

  requiredCriteria: [
    {
      id: 'dns-req-slow-lookup',
      metricKey: 'environment.dns_lookup',
      labelKey: 'troubleshooting.criteria.slow_dns_lookup',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue > 120.0,
        contradicted: false,
        missing: !item || item.evaluation === 'missing' || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.dns_lookup_delayed',
      }),
    },
  ],

  corroboratingCriteria: [
    {
      id: 'dns-corrob-http-handshake-gap',
      metricKey: 'http.rtt',
      labelKey: 'troubleshooting.criteria.http_handshake_gap',
      correlationGroup: 'handshake-gap-group',
      evaluator: (item, allEvidence) => {
        const udpItem = allEvidence.get('webrtc.rtt.median');
        // Require direct UDP transport verification to ensure comparison is scientifically meaningful
        const transport = allEvidence.get('webrtc.transport');
        const isDirect = Boolean(transport && transport.reliability === 'reliable' && !transport.disqualifier);

        if (!isDirect || !isReliableNumber(item) || !isReliableNumber(udpItem) || udpItem.rawNumericValue === 0) {
          return { satisfied: false, contradicted: false, missing: false, invalid: false, explanationKey: '' };
        }
        const ratio = item.rawNumericValue / udpItem.rawNumericValue;
        return {
          satisfied: ratio >= 2.5,
          contradicted: false,
          missing: false,
          invalid: false,
          explanationKey: 'troubleshooting.reasons.http_handshake_substantially_higher_than_udp',
        };
      },
    },
  ],
};

// ============================================================================
// Profile 9: Intermittent Transport Drops
// ============================================================================
export const intermittentTransportDropsRule: ProfileRuleDefinition = {
  profileId: 'intermittent-transport-drops',
  titleKey: 'troubleshooting.profiles.intermittent_transport_drops.title',
  descriptionKey: 'troubleshooting.profiles.intermittent_transport_drops.description',

  hardDisqualifiers: [],

  hardContradictions: [
    {
      id: 'drops-contradiction-zero-loss',
      metricKey: 'webrtc.message_loss',
      labelKey: 'troubleshooting.criteria.continuous_stable_loss',
      isContradiction: true,
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue === 0 && (item.timestampMs ? true : true),
        contradicted: false,
        missing: !item || item.evaluation === 'missing',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.contradicted_by_flawless_transport',
      }),
    },
  ],

  requiredCriteria: [
    {
      id: 'drops-req-high-loss-burst',
      metricKey: 'webrtc.message_loss',
      labelKey: 'troubleshooting.criteria.substantial_message_sequence_loss',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue >= 10.0,
        contradicted: false,
        missing: !item || item.evaluation === 'missing' || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.message_sequence_loss_burst_detected',
      }),
    },
  ],

  corroboratingCriteria: [
    {
      id: 'drops-corrob-jitter-spike',
      metricKey: 'webrtc.jitter.rfc3550',
      labelKey: 'troubleshooting.criteria.extreme_jitter_spike',
      correlationGroup: 'instability-group',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue > 30.0,
        contradicted: false,
        missing: !item || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.jitter_spike_corroborates_instability',
      }),
    },
  ],
};

// ============================================================================
// Profile 10: Potential Local Wireless Link Degradation
// ============================================================================
export const potentialLocalWirelessDegradationRule: ProfileRuleDefinition = {
  profileId: 'potential-local-wireless-degradation',
  titleKey: 'troubleshooting.profiles.wireless_degradation.title',
  descriptionKey: 'troubleshooting.profiles.wireless_degradation.description',

  hardDisqualifiers: [
    {
      id: 'wireless-disqualifier-wired',
      metricKey: 'user.connection_mode',
      labelKey: 'troubleshooting.criteria.wired_exclusion',
      isDisqualifier: true,
      evaluator: (item) => ({
        satisfied: Boolean(item && item.measuredValueFormatted === 'wired'),
        contradicted: false,
        missing: false,
        invalid: false,
        explanationKey: 'troubleshooting.reasons.wired_connection_disqualifies_wireless_issue',
      }),
    },
  ],

  hardContradictions: [
    {
      id: 'wireless-contradiction-perfect-rf',
      metricKey: 'webrtc.jitter.rfc3550',
      labelKey: 'troubleshooting.criteria.minimal_jitter_contradiction',
      isContradiction: true,
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue <= 2.0,
        contradicted: false,
        missing: !item || item.evaluation === 'missing',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.contradicted_by_near_zero_jitter',
      }),
    },
  ],

  requiredCriteria: [
    {
      id: 'wireless-req-mode-wifi',
      metricKey: 'user.connection_mode',
      labelKey: 'troubleshooting.criteria.confirmed_wifi',
      evaluator: (item) => ({
        satisfied: Boolean(item && item.measuredValueFormatted === 'wifi'),
        contradicted: false,
        missing: !item,
        invalid: false,
        explanationKey: 'troubleshooting.reasons.wifi_mode_confirmed',
      }),
    },
    {
      id: 'wireless-req-jitter-loss',
      metricKey: 'webrtc.jitter.rfc3550',
      labelKey: 'troubleshooting.criteria.elevated_wireless_jitter',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue > 15.0,
        contradicted: false,
        missing: !item || item.evaluation === 'missing' || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.wireless_jitter_elevated',
      }),
    },
  ],

  corroboratingCriteria: [
    {
      id: 'wireless-corrob-loss',
      metricKey: 'webrtc.message_loss',
      labelKey: 'troubleshooting.criteria.concurrent_message_loss',
      correlationGroup: 'rf-instability-group',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue >= 2.0,
        contradicted: false,
        missing: !item || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.message_loss_corroborates_rf_issue',
      }),
    },
  ],
};

// ============================================================================
// Profile 11: Real-Time Multiplayer Gaming Constraints
// ============================================================================
export const realtimeGamingConstraintsRule: ProfileRuleDefinition = {
  profileId: 'realtime-gaming-constraints',
  titleKey: 'troubleshooting.profiles.gaming_constraints.title',
  descriptionKey: 'troubleshooting.profiles.gaming_constraints.description',

  hardDisqualifiers: [
    {
      id: 'gaming-disqualifier-turn',
      metricKey: 'webrtc.transport',
      labelKey: 'troubleshooting.criteria.direct_udp_required',
      isDisqualifier: true,
      evaluator: (item) => ({
        satisfied: item?.evaluation === 'contradictory' || item?.reliability === 'degraded',
        contradicted: false,
        missing: !item,
        invalid: false,
        explanationKey: 'troubleshooting.reasons.turn_relay_disqualifier',
      }),
    },
  ],

  hardContradictions: [
    {
      id: 'gaming-contradiction-optimal',
      metricKey: 'webrtc.rtt.median',
      labelKey: 'troubleshooting.criteria.optimal_gaming_conditions',
      isContradiction: true,
      evaluator: (item, allEvidence) => {
        const jitter = allEvidence.get('webrtc.jitter.rfc3550');
        const loss = allEvidence.get('webrtc.message_loss');
        const isOptimal =
          isReliableNumber(item) &&
          item.rawNumericValue <= 30.0 &&
          isReliableNumber(jitter) &&
          jitter.rawNumericValue <= 3.0 &&
          isReliableNumber(loss) &&
          loss.rawNumericValue === 0;

        return {
          satisfied: isOptimal,
          contradicted: false,
          missing: false,
          invalid: false,
          explanationKey: 'troubleshooting.reasons.contradicted_by_optimal_gaming_network',
        };
      },
    },
  ],

  requiredCriteria: [
    {
      id: 'gaming-req-elevated-latency',
      metricKey: 'webrtc.rtt.median',
      labelKey: 'troubleshooting.criteria.high_latency_for_gaming',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue > 65.0,
        contradicted: false,
        missing: !item || item.evaluation === 'missing' || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.rtt_exceeds_gaming_recommendations',
      }),
    },
  ],

  corroboratingCriteria: [
    {
      id: 'gaming-corrob-jitter',
      metricKey: 'webrtc.jitter.rfc3550',
      labelKey: 'troubleshooting.criteria.jitter_exceeds_gaming_threshold',
      correlationGroup: 'gaming-jitter-group',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue > 10.0,
        contradicted: false,
        missing: !item || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.jitter_impairs_gaming',
      }),
    },
    {
      id: 'gaming-corrob-loss',
      metricKey: 'webrtc.message_loss',
      labelKey: 'troubleshooting.criteria.loss_exceeds_gaming_threshold',
      correlationGroup: 'gaming-loss-group',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue >= 1.0,
        contradicted: false,
        missing: !item || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.packet_loss_impairs_gaming',
      }),
    },
    createSymptomCorroborationCriterion(
      'gaming-corrob-symptom',
      ['gaming-lag', 'general-sluggishness'],
      'troubleshooting.reasons.symptom_corroborates_gaming'
    ),
  ],
};

// ============================================================================
// Profile 12: Real-Time Video Calling & Collaboration Constraints
// ============================================================================
export const realtimeVideoCollaborationConstraintsRule: ProfileRuleDefinition = {
  profileId: 'realtime-video-collaboration-constraints',
  titleKey: 'troubleshooting.profiles.video_constraints.title',
  descriptionKey: 'troubleshooting.profiles.video_constraints.description',

  hardDisqualifiers: [],

  hardContradictions: [
    {
      id: 'video-contradiction-high-bandwidth-low-jitter',
      metricKey: 'upload.throughput',
      labelKey: 'troubleshooting.criteria.optimal_video_bandwidth',
      isContradiction: true,
      evaluator: (item, allEvidence) => {
        const jitter = allEvidence.get('webrtc.jitter.rfc3550');
        const isOptimal =
          isReliableNumber(item) &&
          item.rawNumericValue >= 20.0 &&
          isReliableNumber(jitter) &&
          jitter.rawNumericValue <= 4.0;

        return {
          satisfied: isOptimal,
          contradicted: false,
          missing: false,
          invalid: false,
          explanationKey: 'troubleshooting.reasons.contradicted_by_high_bandwidth_low_jitter',
        };
      },
    },
  ],

  requiredCriteria: [
    {
      id: 'video-req-bandwidth-or-loss',
      metricKey: 'upload.throughput',
      labelKey: 'troubleshooting.criteria.bandwidth_or_stability_constraint',
      evaluator: (item, allEvidence) => {
        const loss = allEvidence.get('webrtc.message_loss');
        const jitter = allEvidence.get('webrtc.jitter.rfc3550');

        // Genuine OR logic across distinct failure modes:
        // 1. Throughput constraint (upload < 3.0 Mbps)
        // 2. Transport instability (message sequence loss >= 3.0%)
        // 3. Excessive interarrival delay variation (jitter >= 25.0 ms)
        const isUpLow = isReliableNumber(item) && item.rawNumericValue < 3.0;
        const isLossHigh = isReliableNumber(loss) && loss.rawNumericValue >= 3.0;
        const isJitterHigh = isReliableNumber(jitter) && jitter.rawNumericValue >= 25.0;

        const satisfied = isUpLow || isLossHigh || isJitterHigh;

        // If at least one branch is satisfied with reliable evidence, missing other branches does NOT invalidate the outcome
        if (satisfied) {
          return {
            satisfied: true,
            contradicted: false,
            missing: false,
            invalid: false,
            explanationKey: 'troubleshooting.reasons.video_constraints_exceeded',
          };
        }

        // None satisfied: check if all branches were missing/invalid
        const allMissing = !item && !loss && !jitter;
        const anyInvalid = item?.reliability === 'unavailable' && loss?.reliability === 'unavailable' && jitter?.reliability === 'unavailable';

        return {
          satisfied: false,
          contradicted: false,
          missing: allMissing,
          invalid: anyInvalid,
          explanationKey: 'troubleshooting.reasons.video_requirements_met',
        };
      },
    },
  ],

  corroboratingCriteria: [
    {
      id: 'video-corrob-loss',
      metricKey: 'webrtc.message_loss',
      labelKey: 'troubleshooting.criteria.video_loss_corroboration',
      correlationGroup: 'video-stability-group',
      evaluator: (item) => ({
        satisfied: isReliableNumber(item) && item.rawNumericValue >= 2.5,
        contradicted: false,
        missing: !item || item.reliability === 'unavailable',
        invalid: item?.reliability !== 'reliable',
        explanationKey: 'troubleshooting.reasons.video_loss_corroboration',
      }),
    },
    createSymptomCorroborationCriterion(
      'video-corrob-symptom',
      ['video-call-drops', 'general-sluggishness'],
      'troubleshooting.reasons.symptom_corroborates_video'
    ),
  ],
};

// ============================================================================
// Registry of All 12 Profiles
// ============================================================================
export const ALL_TROUBLESHOOTING_PROFILES: ProfileRuleDefinition[] = [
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
];

export function getProfileRuleById(id: TroubleshootingProfileId): ProfileRuleDefinition | undefined {
  return ALL_TROUBLESHOOTING_PROFILES.find((p) => p.profileId === id);
}

