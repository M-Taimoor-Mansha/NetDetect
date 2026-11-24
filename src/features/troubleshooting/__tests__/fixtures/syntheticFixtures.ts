/**
 * NetDetect Phase 3 Stage 3.2 Checkpoint 3
 * Synthetic Test Fixture Suite for Diagnostic Profiles
 *
 * DISCLAIMER:
 * These synthetic fixtures contain deterministic telemetry sets designed
 * solely to test the decision engine and profile rules across boundary
 * conditions. They do not represent real production measurements or live
 * server throughput limits under default quotas.
 */

import type { DiagnosticEvidenceItem, ExtractedEvidenceSet } from '../../types/troubleshooting.ts';

function createSyntheticItem(
  metricKey: string,
  rawNumericValue: number | null,
  evaluation: 'supporting' | 'contradictory' | 'neutral' | 'missing' | 'invalid' = 'supporting',
  reliability: 'reliable' | 'degraded' | 'unavailable' = 'reliable',
  disqualifier = false,
  measuredValueFormatted?: string
): DiagnosticEvidenceItem {
  return {
    id: `synth-ev-${metricKey}`,
    metricKey,
    labelKey: `evidence.${metricKey}.label`,
    origin: 'measured',
    evaluation,
    reliability,
    sourceEngine: 'webrtc',
    measuredValueFormatted: measuredValueFormatted ?? (rawNumericValue !== null ? `${rawNumericValue}` : '—'),
    rawNumericValue,
    explanationKey: `evidence.${metricKey}.explanation`,
    disqualifier,
    timestampMs: 1731330000000,
  };
}

export function buildSyntheticEvidenceSet(
  id: string,
  items: DiagnosticEvidenceItem[],
  isRunCancelled = false
): ExtractedEvidenceSet {
  return {
    reportId: `synth-${id}`,
    timestamp: 1731330000000,
    isRunCancelled,
    items,
    missingMetricKeys: items.filter((i) => i.evaluation === 'missing').map((i) => i.metricKey),
    invalidMetricKeys: items.filter((i) => i.evaluation === 'invalid').map((i) => i.metricKey),
  };
}

// ----------------------------------------------------------------------------
// Baseline Healthy Gigabit Connection Fixture
// (Produces NOT_DETECTED or CONTRADICTED across all degraded profiles)
// ----------------------------------------------------------------------------
export const fixtureHealthyGigabit = buildSyntheticEvidenceSet('healthy-gigabit', [
  createSyntheticItem('http.rtt', 18.0),
  createSyntheticItem('download.throughput', 940.0),
  createSyntheticItem('upload.throughput', 940.0),
  createSyntheticItem('webrtc.rtt.median', 12.0),
  createSyntheticItem('webrtc.jitter.rfc3550', 0.8),
  createSyntheticItem('webrtc.message_loss', 0.0),
  createSyntheticItem('webrtc.transport', null, 'neutral', 'reliable', false, 'Direct UDP'),
  createSyntheticItem('bufferbloat.download_delta', 3.5),
  createSyntheticItem('bufferbloat.upload_delta', 4.0),
  createSyntheticItem('environment.dns_lookup', 15.0),
  createSyntheticItem('user.connection_mode', null, 'neutral', 'reliable', false, 'wired'),
]);

// ----------------------------------------------------------------------------
// Profile 1: Elevated Base Latency Fixtures
// ----------------------------------------------------------------------------
export const fixtureElevatedBaseLatencyPositive = buildSyntheticEvidenceSet('p1-elevated-base-lat-pos', [
  createSyntheticItem('webrtc.rtt.median', 115.0),
  createSyntheticItem('webrtc.transport', null, 'neutral', 'reliable', false, 'Direct UDP'),
  createSyntheticItem('webrtc.jitter.rfc3550', 2.1), // Corroborating group: stability-group
  createSyntheticItem('webrtc.message_loss', 0.0),   // Corroborating group: stability-group
]);

export const fixtureElevatedBaseLatencyContradicted = buildSyntheticEvidenceSet('p1-elevated-base-lat-contra', [
  createSyntheticItem('webrtc.rtt.median', 18.0), // Low latency <= 35 contradicts
  createSyntheticItem('webrtc.transport', null, 'neutral', 'reliable', false, 'Direct UDP'),
]);

export const fixtureElevatedBaseLatencyTurnDisqualified = buildSyntheticEvidenceSet('p1-elevated-base-lat-turn', [
  createSyntheticItem('webrtc.rtt.median', 120.0),
  createSyntheticItem('webrtc.transport', null, 'contradictory', 'degraded', true, 'Relayed Transport (TURN)'),
]);

// ----------------------------------------------------------------------------
// Profile 2: High Delay Variation (Jitter) Fixtures
// ----------------------------------------------------------------------------
export const fixtureHighJitterPositive = buildSyntheticEvidenceSet('p2-high-jitter-pos', [
  createSyntheticItem('webrtc.jitter.rfc3550', 26.5),
  createSyntheticItem('webrtc.transport', null, 'neutral', 'reliable', false, 'Direct UDP'),
]);

export const fixtureHighJitterBackgroundTabDisqualified = buildSyntheticEvidenceSet('p2-high-jitter-bg-tab', [
  createSyntheticItem('webrtc.jitter.rfc3550', 35.0, 'invalid', 'degraded', true), // Background tab
  createSyntheticItem('webrtc.transport', null, 'neutral', 'reliable', false, 'Direct UDP'),
]);

// ----------------------------------------------------------------------------
// Profile 3: DataChannel Message Sequence Loss Fixtures
// ----------------------------------------------------------------------------
export const fixtureMessageLossPositive = buildSyntheticEvidenceSet('p3-message-loss-pos', [
  createSyntheticItem('webrtc.message_loss', 6.5),
  createSyntheticItem('webrtc.transport', null, 'neutral', 'reliable', false, 'Direct UDP'),
]);

export const fixtureMessageLossContradicted = buildSyntheticEvidenceSet('p3-message-loss-contra', [
  createSyntheticItem('webrtc.message_loss', 0.0),
  createSyntheticItem('webrtc.transport', null, 'neutral', 'reliable', false, 'Direct UDP'),
]);

// ----------------------------------------------------------------------------
// Profile 4: Downlink Bufferbloat Fixtures
// ----------------------------------------------------------------------------
export const fixtureDownlinkBufferbloatPositive = buildSyntheticEvidenceSet('p4-dl-bloat-pos', [
  createSyntheticItem('bufferbloat.download_delta', 68.0),
  createSyntheticItem('download.throughput', 120.0),
]);

export const fixtureDownlinkBufferbloatServerCongestedDisqualified = buildSyntheticEvidenceSet('p4-dl-bloat-srv-cong', [
  createSyntheticItem('bufferbloat.download_delta', 75.0, 'invalid', 'unavailable', true),
  createSyntheticItem('download.throughput', 120.0),
]);

// ----------------------------------------------------------------------------
// Profile 5: Uplink Bufferbloat Fixtures
// ----------------------------------------------------------------------------
export const fixtureUplinkBufferbloatPositive = buildSyntheticEvidenceSet('p5-ul-bloat-pos', [
  createSyntheticItem('bufferbloat.upload_delta', 85.0),
  createSyntheticItem('upload.throughput', 25.0),
]);

// ----------------------------------------------------------------------------
// Profile 6: Potential 100 Mbps Physical Link Bottleneck Fixtures
// ----------------------------------------------------------------------------
export const fixture100MbpsBottleneckPositive = buildSyntheticEvidenceSet('p6-100mbps-bottleneck-pos', [
  createSyntheticItem('download.throughput', 93.4),
  createSyntheticItem('user.connection_mode', null, 'neutral', 'reliable', false, 'wired'),
  createSyntheticItem('user.plan_tier', 300, 'neutral', 'reliable', false, '300-500'),
]);

export const fixture100MbpsBottleneckWifiDisqualified = buildSyntheticEvidenceSet('p6-100mbps-bottleneck-wifi', [
  createSyntheticItem('download.throughput', 93.4),
  createSyntheticItem('user.connection_mode', null, 'neutral', 'reliable', true, 'wifi'), // Wi-Fi disqualifies link speed claim
]);

// ----------------------------------------------------------------------------
// Profile 7: Asymmetric Upload Bandwidth Constraint Fixtures
// ----------------------------------------------------------------------------
export const fixtureAsymmetricUploadPositive = buildSyntheticEvidenceSet('p7-asymmetric-upload-pos', [
  createSyntheticItem('download.throughput', 300.0),
  createSyntheticItem('upload.throughput', 10.0), // 30:1 ratio
  createSyntheticItem('bufferbloat.upload_delta', 75.0),
]);

export const fixtureAsymmetricUploadContradictedSymmetrical = buildSyntheticEvidenceSet('p7-asymmetric-upload-contra', [
  createSyntheticItem('download.throughput', 200.0),
  createSyntheticItem('upload.throughput', 150.0), // ~1.3:1 ratio
]);

// ----------------------------------------------------------------------------
// Profile 8: Potential DNS Initiation Delay Fixtures
// ----------------------------------------------------------------------------
export const fixtureDnsDelayPositive = buildSyntheticEvidenceSet('p8-dns-delay-pos', [
  createSyntheticItem('environment.dns_lookup', 185.0),
  createSyntheticItem('http.rtt', 190.0),
  createSyntheticItem('webrtc.rtt.median', 25.0),
  createSyntheticItem('webrtc.transport', null, 'neutral', 'reliable', false, 'Direct UDP'),
]);

export const fixtureDnsDelayCachedDisqualified = buildSyntheticEvidenceSet('p8-dns-delay-cached', [
  createSyntheticItem('environment.dns_lookup', null, 'neutral', 'unavailable', true, 'Cached'),
]);

// ----------------------------------------------------------------------------
// Profile 9: Intermittent Transport Drops Fixtures
// ----------------------------------------------------------------------------
export const fixtureTransportDropsPositive = buildSyntheticEvidenceSet('p9-transport-drops-pos', [
  createSyntheticItem('webrtc.message_loss', 18.0),
  createSyntheticItem('webrtc.jitter.rfc3550', 45.0),
]);

// ----------------------------------------------------------------------------
// Profile 10: Potential Local Wireless Link Degradation Fixtures
// ----------------------------------------------------------------------------
export const fixtureWirelessDegradationPositive = buildSyntheticEvidenceSet('p10-wireless-degradation-pos', [
  createSyntheticItem('user.connection_mode', null, 'neutral', 'reliable', false, 'wifi'),
  createSyntheticItem('webrtc.jitter.rfc3550', 24.0),
  createSyntheticItem('webrtc.message_loss', 3.5),
]);

export const fixtureWirelessDegradationWiredDisqualified = buildSyntheticEvidenceSet('p10-wireless-degradation-wired', [
  createSyntheticItem('user.connection_mode', null, 'neutral', 'reliable', true, 'wired'), // Wired disqualifies wireless issue
  createSyntheticItem('webrtc.jitter.rfc3550', 24.0),
]);

// ----------------------------------------------------------------------------
// Profile 11: Real-Time Multiplayer Gaming Constraints Fixtures
// ----------------------------------------------------------------------------
export const fixtureGamingConstraintsPositive = buildSyntheticEvidenceSet('p11-gaming-constraints-pos', [
  createSyntheticItem('webrtc.rtt.median', 85.0),
  createSyntheticItem('webrtc.jitter.rfc3550', 14.0),
  createSyntheticItem('webrtc.message_loss', 2.0),
]);

export const fixtureGamingConstraintsContradictedOptimal = buildSyntheticEvidenceSet('p11-gaming-constraints-contra', [
  createSyntheticItem('webrtc.rtt.median', 18.0),
  createSyntheticItem('webrtc.jitter.rfc3550', 1.2),
  createSyntheticItem('webrtc.message_loss', 0.0),
]);

// ----------------------------------------------------------------------------
// Profile 12: Real-Time Video Calling Constraints Fixtures
// ----------------------------------------------------------------------------
export const fixtureVideoConstraintsPositive = buildSyntheticEvidenceSet('p12-video-constraints-pos', [
  createSyntheticItem('upload.throughput', 1.8), // < 3.0 Mbps
  createSyntheticItem('webrtc.message_loss', 4.5),
]);

