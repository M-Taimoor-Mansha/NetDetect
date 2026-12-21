import type { Translations } from '../../../i18n/types.ts';

const STATIC_LABELS: Record<string, string> = {
  // Evidence item labels
  'troubleshooting.evidence.http_rtt.label': 'Origin HTTP Round-Trip Time',
  'troubleshooting.evidence.webrtc_rtt.label': 'WebRTC DataChannel RTT',
  'troubleshooting.evidence.datachannel_jitter.label': 'DataChannel Delay Variation',
  'troubleshooting.evidence.message_loss.label': 'Application Message Sequence Loss',
  'troubleshooting.evidence.download_throughput.label': 'Sustained Download Throughput',
  'troubleshooting.evidence.upload_throughput.label': 'Sustained Upload Throughput',
  'troubleshooting.evidence.download_bufferbloat.label': 'Download Loaded Latency Delta',
  'troubleshooting.evidence.upload_bufferbloat.label': 'Upload Loaded Latency Delta',
  'troubleshooting.evidence.dns_lookup.label': 'Navigation DNS Lookup Time',
  'troubleshooting.evidence.webrtc_transport.label': 'WebRTC Transport Path',
  'troubleshooting.evidence.user_connection_mode.label': 'User-Reported Connection Mode',
  'troubleshooting.evidence.user_plan_tier.label': 'User-Reported Plan Tier',
  'troubleshooting.evidence.user_reported_symptom.label': 'User-Reported Symptom',

  // Evidence item explanations
  'troubleshooting.evidence.http_rtt.explanation': 'Application-layer HTTP round-trip latency to the measurement node.',
  'troubleshooting.evidence.http_rtt.missing_explanation': 'HTTP RTT was not measured during this run.',
  'troubleshooting.evidence.webrtc_rtt.explanation': 'Direct UDP DataChannel round-trip latency measured via WebRTC.',
  'troubleshooting.evidence.webrtc_rtt.missing_explanation': 'WebRTC DataChannel RTT was unavailable or blocked.',
  'troubleshooting.evidence.datachannel_jitter.explanation': 'Interarrival delay variation across WebRTC DataChannel probes.',
  'troubleshooting.evidence.datachannel_jitter.missing_explanation': 'DataChannel delay variation was not measured.',
  'troubleshooting.evidence.message_loss.explanation': 'Observed sequence gaps in unordered WebRTC DataChannel probe messages.',
  'troubleshooting.evidence.message_loss.missing_explanation': 'Application message sequence loss was not measured.',
  'troubleshooting.evidence.download_throughput.explanation': 'Sustained downlink HTTP transfer rate excluding warm-up.',
  'troubleshooting.evidence.download_throughput.missing_explanation': 'Download throughput was not measured.',
  'troubleshooting.evidence.upload_throughput.explanation': 'Sustained uplink HTTP transfer rate excluding warm-up.',
  'troubleshooting.evidence.upload_throughput.missing_explanation': 'Upload throughput was not measured.',
  'troubleshooting.evidence.download_bufferbloat.explanation': 'Increase in RTT above baseline while downlink is saturated.',
  'troubleshooting.evidence.download_bufferbloat.missing_explanation': 'Download bufferbloat delta was not measured.',
  'troubleshooting.evidence.upload_bufferbloat.explanation': 'Increase in RTT above baseline while uplink is saturated.',
  'troubleshooting.evidence.upload_bufferbloat.missing_explanation': 'Upload bufferbloat delta was not measured.',
  'troubleshooting.evidence.dns_lookup.explanation': 'Uncached browser navigation DNS resolution duration.',
  'troubleshooting.evidence.dns_lookup.cached_explanation': 'Browser DNS lookup was served from cache (0 ms).',
  'troubleshooting.evidence.dns_lookup.unavailable_explanation': 'Navigation Timing DNS lookup duration is unavailable.',
  'troubleshooting.evidence.webrtc_transport.direct_explanation': 'Verified direct peer-to-server UDP candidate path.',
  'troubleshooting.evidence.webrtc_transport.relayed_explanation': 'WebRTC traffic is relayed over TURN; direct UDP path unavailable.',
  'troubleshooting.evidence.user_connection_mode.wifi_explanation': 'User reported connecting over Wi-Fi.',
  'troubleshooting.evidence.user_connection_mode.ethernet_explanation': 'User reported connecting over wired Ethernet.',
  'troubleshooting.evidence.user_connection_mode.cellular_explanation': 'User reported connecting over cellular data.',
  'troubleshooting.evidence.user_connection_mode.unsure_explanation': 'User indicated connection mode is unknown.',
  'troubleshooting.evidence.user_plan_tier.explanation': 'User-reported subscribed ISP download tier.',
  'troubleshooting.evidence.user_reported_symptom.explanation': 'User-reported primary network symptom (non-measured context).',
  'troubleshooting.criteria.user_reported_symptom': 'User-Reported Symptom Context',
  'troubleshooting.reasons.symptom_corroborates_bufferbloat': 'User-reported sluggishness or slow downloads aligns with loaded latency.',
  'troubleshooting.reasons.symptom_corroborates_gaming': 'User-reported gaming lag aligns with measured real-time transport constraints.',
  'troubleshooting.reasons.symptom_corroborates_video': 'User-reported video call drops align with measured collaboration constraints.',

  // Verdict summaries & reasons
  'troubleshooting.verdict.high_confidence': 'Strong, corroborated measurement evidence supports this finding.',
  'troubleshooting.verdict.medium_confidence': 'Primary measurement criteria are met, without independent secondary corroboration.',
  'troubleshooting.verdict.low_confidence_secondary': 'Primary transport was unavailable, but secondary proxy evidence suggests this condition.',
  'troubleshooting.verdict.undetermined_cancelled': 'Diagnostic run was cancelled before evaluation could complete.',
  'troubleshooting.verdict.undetermined_disqualified': 'A measurement validity disqualifier prevented reliable evaluation.',
  'troubleshooting.verdict.undetermined_missing_required': 'Required measurements were missing or unavailable.',
  'troubleshooting.verdict.contradicted': 'Reliable measurements directly refute this condition.',
  'troubleshooting.verdict.not_detected': 'Measurements were reliable and within normal thresholds.',
  'troubleshooting.verdict.reason_test_run_cancelled': 'Test run cancelled before completion.',
  'troubleshooting.verdict.reason_hard_disqualifier': 'Measurement reliability disqualifier triggered.',
  'troubleshooting.verdict.reason_hard_contradiction': 'Observed metrics contradict this hypothesis.',
  'troubleshooting.verdict.reason_high_confidence_corroborated': 'All required criteria and independent corroboration groups passed.',
  'troubleshooting.verdict.reason_medium_confidence_uncorroborated': 'Required criteria passed; independent corroboration unavailable.',
  'troubleshooting.verdict.reason_secondary_pathway_satisfied': 'Secondary proxy criteria satisfied while primary transport was unavailable.',
  'troubleshooting.verdict.reason_missing_required_evidence': 'One or more required metrics were not measured.',
  'troubleshooting.verdict.reason_required_criteria_not_met': 'Evaluated metrics did not exceed issue thresholds.',

  // Reliability reasons
  'troubleshooting.reliability.bufferbloat_unmeasured': 'Loaded latency phase did not produce reliable samples.',
  'troubleshooting.reliability.dns_cached': 'DNS lookup was cached by the browser or OS.',
  'troubleshooting.reliability.unmeasured': 'Metric was not measured during this session.',
  'troubleshooting.reliability.webrtc_unavailable': 'WebRTC DataChannel transport was unavailable or blocked.',
};

function humanizeSlug(slug: string): string {
  return slug
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bRtt\b/g, 'RTT')
    .replace(/\bDns\b/g, 'DNS')
    .replace(/\bUdp\b/g, 'UDP')
    .replace(/\bHttp\b/g, 'HTTP')
    .replace(/\bRf\b/g, 'RF')
    .replace(/\bTurn\b/g, 'TURN');
}

/**
 * Resolves internal `troubleshooting.*` translation keys into human-readable labels.
 * Falls back gracefully to humanized text so raw key identifiers never leak into the UI.
 */
export function resolveTroubleshootingKey(key: string, t: Translations): string {
  if (!key) return '';

  if (key === 'troubleshooting.verdict.high_confidence') return `${t.troubleshooting.verdictHigh}: ${STATIC_LABELS[key]}`;
  if (key === 'troubleshooting.verdict.medium_confidence') return `${t.troubleshooting.verdictMedium}: ${STATIC_LABELS[key]}`;
  if (key === 'troubleshooting.verdict.low_confidence_secondary') return `${t.troubleshooting.verdictLow}: ${STATIC_LABELS[key]}`;
  if (key === 'troubleshooting.verdict.contradicted') return `${t.troubleshooting.verdictContradicted}: ${STATIC_LABELS[key]}`;
  if (key === 'troubleshooting.verdict.not_detected') return `${t.troubleshooting.verdictNotDetected}: ${STATIC_LABELS[key]}`;

  if (STATIC_LABELS[key]) {
    return STATIC_LABELS[key];
  }

  if (key.startsWith('troubleshooting.')) {
    const parts = key.split('.');
    const tail = parts[parts.length - 1];
    return humanizeSlug(tail);
  }

  return key;
}
