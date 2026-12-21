/**
 * NetDetect Phase 3 Stage 3.2 Checkpoint 1
 * Evidence Extractor
 *
 * Transforms normalized telemetry and optional user-reported context
 * into discrete, strongly-typed DiagnosticEvidenceItem records.
 *
 * Rules:
 * - Origin, Evaluation, and Reliability remain strictly decoupled.
 * - Missing capabilities/metrics are represented as missing or unavailable evidence items.
 * - Zero hardcoded English strings: all titles and explanations use translation keys.
 * - Anti-double-counting: clear separation of primary vs. corroborating measurements.
 */

import type {
  DiagnosticEvidenceItem,
  ExtractedEvidenceSet,
  NormalizedSourceTelemetry,
  UserReportedContext,
} from '../types/troubleshooting.ts';

export interface EvidenceExtractionOptions {
  userContext?: UserReportedContext;
  profileIdFilter?: string;
}

/**
 * Extracts all diagnostic evidence items from normalized telemetry and user context.
 */
export function extractDiagnosticEvidence(
  telemetry: NormalizedSourceTelemetry,
  options?: EvidenceExtractionOptions
): ExtractedEvidenceSet {
  const items: DiagnosticEvidenceItem[] = [];
  const missingKeys: string[] = [];
  const invalidKeys: string[] = [];
  const userCtx = options?.userContext;

  const timestampMs = Date.now();

  // Helper to register an evidence item
  const recordItem = (item: DiagnosticEvidenceItem) => {
    items.push(item);
    if (item.evaluation === 'missing' || item.reliability === 'unavailable') {
      missingKeys.push(item.metricKey);
    }
    if (item.evaluation === 'invalid') {
      invalidKeys.push(item.metricKey);
    }
  };

  // ---------------------------------------------------------
  // 1. HTTP Latency Evidence
  // ---------------------------------------------------------
  if (telemetry.httpRtt.rttMs !== null && telemetry.httpRtt.reliability !== 'unavailable') {
    recordItem({
      id: `ev-http-rtt-${telemetry.reportId}`,
      metricKey: 'http.rtt',
      labelKey: 'troubleshooting.evidence.http_rtt.label',
      origin: 'measured',
      evaluation: telemetry.httpRtt.rttMs > 100 ? 'supporting' : 'neutral',
      reliability: telemetry.httpRtt.reliability,
      sourceEngine: 'http',
      measuredValueFormatted: `${telemetry.httpRtt.rttMs.toFixed(1)} ms`,
      rawNumericValue: telemetry.httpRtt.rttMs,
      unit: 'ms',
      explanationKey: 'troubleshooting.evidence.http_rtt.explanation',
      reliabilityReasonKey: telemetry.httpRtt.reliabilityReasonKey,
      disqualifier: false,
      timestampMs,
    });
  } else {
    recordItem({
      id: `ev-http-rtt-missing-${telemetry.reportId}`,
      metricKey: 'http.rtt',
      labelKey: 'troubleshooting.evidence.http_rtt.label',
      origin: 'measured',
      evaluation: 'missing',
      reliability: 'unavailable',
      sourceEngine: 'http',
      measuredValueFormatted: '—',
      rawNumericValue: null,
      explanationKey: 'troubleshooting.evidence.http_rtt.missing_explanation',
      reliabilityReasonKey: telemetry.httpRtt.reliabilityReasonKey ?? 'troubleshooting.reliability.unmeasured',
      disqualifier: false,
      timestampMs,
    });
  }

  // ---------------------------------------------------------
  // 2. Download Throughput Evidence
  // ---------------------------------------------------------
  if (telemetry.download.sustainedMbps !== null && telemetry.download.reliability !== 'unavailable') {
    recordItem({
      id: `ev-download-throughput-${telemetry.reportId}`,
      metricKey: 'download.throughput',
      labelKey: 'troubleshooting.evidence.download_throughput.label',
      origin: 'measured',
      evaluation: 'neutral',
      reliability: telemetry.download.reliability,
      sourceEngine: 'http',
      measuredValueFormatted: `${telemetry.download.sustainedMbps.toFixed(1)} Mbps`,
      rawNumericValue: telemetry.download.sustainedMbps,
      unit: 'Mbps',
      explanationKey: 'troubleshooting.evidence.download_throughput.explanation',
      reliabilityReasonKey: telemetry.download.reliabilityReasonKey,
      disqualifier: false,
      timestampMs,
    });
  } else {
    recordItem({
      id: `ev-download-throughput-missing-${telemetry.reportId}`,
      metricKey: 'download.throughput',
      labelKey: 'troubleshooting.evidence.download_throughput.label',
      origin: 'measured',
      evaluation: 'missing',
      reliability: 'unavailable',
      sourceEngine: 'http',
      measuredValueFormatted: '—',
      rawNumericValue: null,
      explanationKey: 'troubleshooting.evidence.download_throughput.missing_explanation',
      reliabilityReasonKey: telemetry.download.reliabilityReasonKey ?? 'troubleshooting.reliability.unmeasured',
      disqualifier: false,
      timestampMs,
    });
  }

  // ---------------------------------------------------------
  // 3. Upload Throughput Evidence
  // ---------------------------------------------------------
  if (telemetry.upload.sustainedMbps !== null && telemetry.upload.reliability !== 'unavailable') {
    recordItem({
      id: `ev-upload-throughput-${telemetry.reportId}`,
      metricKey: 'upload.throughput',
      labelKey: 'troubleshooting.evidence.upload_throughput.label',
      origin: 'measured',
      evaluation: 'neutral',
      reliability: telemetry.upload.reliability,
      sourceEngine: 'http',
      measuredValueFormatted: `${telemetry.upload.sustainedMbps.toFixed(1)} Mbps`,
      rawNumericValue: telemetry.upload.sustainedMbps,
      unit: 'Mbps',
      explanationKey: 'troubleshooting.evidence.upload_throughput.explanation',
      reliabilityReasonKey: telemetry.upload.reliabilityReasonKey,
      disqualifier: false,
      timestampMs,
    });
  } else {
    recordItem({
      id: `ev-upload-throughput-missing-${telemetry.reportId}`,
      metricKey: 'upload.throughput',
      labelKey: 'troubleshooting.evidence.upload_throughput.label',
      origin: 'measured',
      evaluation: 'missing',
      reliability: 'unavailable',
      sourceEngine: 'http',
      measuredValueFormatted: '—',
      rawNumericValue: null,
      explanationKey: 'troubleshooting.evidence.upload_throughput.missing_explanation',
      reliabilityReasonKey: telemetry.upload.reliabilityReasonKey ?? 'troubleshooting.reliability.unmeasured',
      disqualifier: false,
      timestampMs,
    });
  }

  // ---------------------------------------------------------
  // 4. WebRTC UDP RTT Evidence
  // ---------------------------------------------------------
  if (telemetry.webrtc.supported && telemetry.webrtc.rtt.medianMs !== null && telemetry.webrtc.rtt.reliability !== 'unavailable') {
    recordItem({
      id: `ev-webrtc-rtt-${telemetry.reportId}`,
      metricKey: 'webrtc.rtt.median',
      labelKey: 'troubleshooting.evidence.webrtc_rtt.label',
      origin: 'measured',
      evaluation: telemetry.webrtc.rtt.medianMs > 75 ? 'supporting' : 'neutral',
      reliability: telemetry.webrtc.rtt.reliability,
      sourceEngine: 'webrtc',
      measuredValueFormatted: `${telemetry.webrtc.rtt.medianMs.toFixed(1)} ms`,
      rawNumericValue: telemetry.webrtc.rtt.medianMs,
      unit: 'ms',
      explanationKey: 'troubleshooting.evidence.webrtc_rtt.explanation',
      reliabilityReasonKey: telemetry.webrtc.rtt.reliabilityReasonKey,
      disqualifier: false,
      timestampMs,
    });
  } else {
    recordItem({
      id: `ev-webrtc-rtt-missing-${telemetry.reportId}`,
      metricKey: 'webrtc.rtt.median',
      labelKey: 'troubleshooting.evidence.webrtc_rtt.label',
      origin: 'measured',
      evaluation: 'missing',
      reliability: 'unavailable',
      sourceEngine: 'webrtc',
      measuredValueFormatted: '—',
      rawNumericValue: null,
      explanationKey: 'troubleshooting.evidence.webrtc_rtt.missing_explanation',
      reliabilityReasonKey: telemetry.webrtc.rtt.reliabilityReasonKey ?? 'troubleshooting.reliability.webrtc_unavailable',
      disqualifier: false,
      timestampMs,
    });
  }

  // ---------------------------------------------------------
  // 5. DataChannel Interarrival Delay Variation (Jitter)
  // ---------------------------------------------------------
  if (
    telemetry.webrtc.supported &&
    telemetry.webrtc.jitter.rfc3550FilteredJitterMs !== null &&
    telemetry.webrtc.jitter.reliability !== 'unavailable'
  ) {
    const isDegradedByTab = telemetry.webrtc.jitter.isTabBackgrounded;
    recordItem({
      id: `ev-webrtc-jitter-${telemetry.reportId}`,
      metricKey: 'webrtc.jitter.rfc3550',
      labelKey: 'troubleshooting.evidence.datachannel_jitter.label',
      origin: 'measured',
      evaluation: isDegradedByTab ? 'invalid' : telemetry.webrtc.jitter.rfc3550FilteredJitterMs > 15 ? 'supporting' : 'neutral',
      reliability: telemetry.webrtc.jitter.reliability,
      sourceEngine: 'webrtc',
      measuredValueFormatted: `${telemetry.webrtc.jitter.rfc3550FilteredJitterMs.toFixed(2)} ms`,
      rawNumericValue: telemetry.webrtc.jitter.rfc3550FilteredJitterMs,
      unit: 'ms',
      explanationKey: 'troubleshooting.evidence.datachannel_jitter.explanation',
      reliabilityReasonKey: telemetry.webrtc.jitter.reliabilityReasonKey,
      disqualifier: isDegradedByTab,
      timestampMs,
    });
  } else {
    recordItem({
      id: `ev-webrtc-jitter-missing-${telemetry.reportId}`,
      metricKey: 'webrtc.jitter.rfc3550',
      labelKey: 'troubleshooting.evidence.datachannel_jitter.label',
      origin: 'measured',
      evaluation: 'missing',
      reliability: 'unavailable',
      sourceEngine: 'webrtc',
      measuredValueFormatted: '—',
      rawNumericValue: null,
      explanationKey: 'troubleshooting.evidence.datachannel_jitter.missing_explanation',
      reliabilityReasonKey: telemetry.webrtc.jitter.reliabilityReasonKey ?? 'troubleshooting.reliability.webrtc_unavailable',
      disqualifier: false,
      timestampMs,
    });
  }

  // ---------------------------------------------------------
  // 6. Application Message Sequence Loss
  // ---------------------------------------------------------
  if (
    telemetry.webrtc.supported &&
    telemetry.webrtc.messageLoss.lossPercent !== null &&
    telemetry.webrtc.messageLoss.reliability !== 'unavailable'
  ) {
    recordItem({
      id: `ev-webrtc-loss-${telemetry.reportId}`,
      metricKey: 'webrtc.message_loss',
      labelKey: 'troubleshooting.evidence.message_loss.label',
      origin: 'measured',
      evaluation: telemetry.webrtc.messageLoss.lossPercent > 2.0 ? 'supporting' : 'neutral',
      reliability: telemetry.webrtc.messageLoss.reliability,
      sourceEngine: 'webrtc',
      measuredValueFormatted: `${telemetry.webrtc.messageLoss.lossPercent.toFixed(1)}%`,
      rawNumericValue: telemetry.webrtc.messageLoss.lossPercent,
      unit: '%',
      explanationKey: 'troubleshooting.evidence.message_loss.explanation',
      reliabilityReasonKey: telemetry.webrtc.messageLoss.reliabilityReasonKey,
      disqualifier: false,
      timestampMs,
    });
  } else {
    recordItem({
      id: `ev-webrtc-loss-missing-${telemetry.reportId}`,
      metricKey: 'webrtc.message_loss',
      labelKey: 'troubleshooting.evidence.message_loss.label',
      origin: 'measured',
      evaluation: 'missing',
      reliability: 'unavailable',
      sourceEngine: 'webrtc',
      measuredValueFormatted: '—',
      rawNumericValue: null,
      explanationKey: 'troubleshooting.evidence.message_loss.missing_explanation',
      reliabilityReasonKey: telemetry.webrtc.messageLoss.reliabilityReasonKey ?? 'troubleshooting.reliability.webrtc_unavailable',
      disqualifier: false,
      timestampMs,
    });
  }

  // ---------------------------------------------------------
  // 7. WebRTC Transport Type (Direct UDP vs Relay)
  // ---------------------------------------------------------
  recordItem({
    id: `ev-webrtc-transport-${telemetry.reportId}`,
    metricKey: 'webrtc.transport',
    labelKey: 'troubleshooting.evidence.webrtc_transport.label',
    origin: 'measured',
    evaluation: telemetry.webrtc.isDirectUdp ? 'neutral' : 'contradictory',
    reliability: telemetry.webrtc.reliability,
    sourceEngine: 'webrtc',
    measuredValueFormatted: telemetry.webrtc.statusText,
    rawNumericValue: null,
    explanationKey: telemetry.webrtc.isDirectUdp
      ? 'troubleshooting.evidence.webrtc_transport.direct_explanation'
      : 'troubleshooting.evidence.webrtc_transport.relayed_explanation',
    reliabilityReasonKey: telemetry.webrtc.reliabilityReasonKey,
    disqualifier: !telemetry.webrtc.isDirectUdp && telemetry.webrtc.supported,
    timestampMs,
  });

  // ---------------------------------------------------------
  // 8. Stage 3.1 Bufferbloat Download Loaded Latency
  // ---------------------------------------------------------
  const bbDl = telemetry.bufferbloat.downloadPhase;
  if (bbDl && bbDl.measured && bbDl.reliability !== 'unavailable' && bbDl.deltaMedianMs !== null) {
    recordItem({
      id: `ev-bufferbloat-dl-${telemetry.reportId}`,
      metricKey: 'bufferbloat.download_delta',
      labelKey: 'troubleshooting.evidence.download_bufferbloat.label',
      origin: 'derived',
      evaluation: bbDl.deltaMedianMs > 35 ? 'supporting' : 'neutral',
      reliability: bbDl.reliability,
      sourceEngine: 'bufferbloat',
      measuredValueFormatted: `+${bbDl.deltaMedianMs.toFixed(1)} ms`,
      rawNumericValue: bbDl.deltaMedianMs,
      unit: 'ms',
      explanationKey: 'troubleshooting.evidence.download_bufferbloat.explanation',
      reliabilityReasonKey: bbDl.reliabilityReasonKey,
      disqualifier: bbDl.tabBackgrounded || bbDl.serverCongested,
      timestampMs,
    });
  } else {
    recordItem({
      id: `ev-bufferbloat-dl-missing-${telemetry.reportId}`,
      metricKey: 'bufferbloat.download_delta',
      labelKey: 'troubleshooting.evidence.download_bufferbloat.label',
      origin: 'derived',
      evaluation: 'missing',
      reliability: 'unavailable',
      sourceEngine: 'bufferbloat',
      measuredValueFormatted: '—',
      rawNumericValue: null,
      explanationKey: 'troubleshooting.evidence.download_bufferbloat.missing_explanation',
      reliabilityReasonKey: bbDl?.reliabilityReasonKey ?? 'troubleshooting.reliability.bufferbloat_unmeasured',
      disqualifier: false,
      timestampMs,
    });
  }

  // ---------------------------------------------------------
  // 9. Stage 3.1 Bufferbloat Upload Loaded Latency
  // ---------------------------------------------------------
  const bbUl = telemetry.bufferbloat.uploadPhase;
  if (bbUl && bbUl.measured && bbUl.reliability !== 'unavailable' && bbUl.deltaMedianMs !== null) {
    recordItem({
      id: `ev-bufferbloat-ul-${telemetry.reportId}`,
      metricKey: 'bufferbloat.upload_delta',
      labelKey: 'troubleshooting.evidence.upload_bufferbloat.label',
      origin: 'derived',
      evaluation: bbUl.deltaMedianMs > 40 ? 'supporting' : 'neutral',
      reliability: bbUl.reliability,
      sourceEngine: 'bufferbloat',
      measuredValueFormatted: `+${bbUl.deltaMedianMs.toFixed(1)} ms`,
      rawNumericValue: bbUl.deltaMedianMs,
      unit: 'ms',
      explanationKey: 'troubleshooting.evidence.upload_bufferbloat.explanation',
      reliabilityReasonKey: bbUl.reliabilityReasonKey,
      disqualifier: bbUl.tabBackgrounded || bbUl.serverCongested,
      timestampMs,
    });
  } else {
    recordItem({
      id: `ev-bufferbloat-ul-missing-${telemetry.reportId}`,
      metricKey: 'bufferbloat.upload_delta',
      labelKey: 'troubleshooting.evidence.upload_bufferbloat.label',
      origin: 'derived',
      evaluation: 'missing',
      reliability: 'unavailable',
      sourceEngine: 'bufferbloat',
      measuredValueFormatted: '—',
      rawNumericValue: null,
      explanationKey: 'troubleshooting.evidence.upload_bufferbloat.missing_explanation',
      reliabilityReasonKey: bbUl?.reliabilityReasonKey ?? 'troubleshooting.reliability.bufferbloat_unmeasured',
      disqualifier: false,
      timestampMs,
    });
  }

  // ---------------------------------------------------------
  // 10. Navigation Timing DNS Duration
  // ---------------------------------------------------------
  if (telemetry.environment.dnsLookupMs !== null && !telemetry.environment.isDnsTimingCached) {
    recordItem({
      id: `ev-dns-duration-${telemetry.reportId}`,
      metricKey: 'environment.dns_lookup',
      labelKey: 'troubleshooting.evidence.dns_lookup.label',
      origin: 'measured',
      evaluation: telemetry.environment.dnsLookupMs > 100 ? 'supporting' : 'neutral',
      reliability: 'reliable',
      sourceEngine: 'browser-env',
      measuredValueFormatted: `${telemetry.environment.dnsLookupMs.toFixed(1)} ms`,
      rawNumericValue: telemetry.environment.dnsLookupMs,
      unit: 'ms',
      explanationKey: 'troubleshooting.evidence.dns_lookup.explanation',
      disqualifier: false,
      timestampMs,
    });
  } else {
    recordItem({
      id: `ev-dns-duration-cached-${telemetry.reportId}`,
      metricKey: 'environment.dns_lookup',
      labelKey: 'troubleshooting.evidence.dns_lookup.label',
      origin: 'measured',
      evaluation: 'neutral',
      reliability: 'unavailable',
      sourceEngine: 'browser-env',
      measuredValueFormatted: telemetry.environment.isDnsTimingCached ? 'Cached' : '—',
      rawNumericValue: null,
      explanationKey: telemetry.environment.isDnsTimingCached
        ? 'troubleshooting.evidence.dns_lookup.cached_explanation'
        : 'troubleshooting.evidence.dns_lookup.unavailable_explanation',
      reliabilityReasonKey: telemetry.environment.isDnsTimingCached
        ? 'troubleshooting.reliability.dns_cached'
        : 'troubleshooting.reliability.unmeasured',
      disqualifier: false,
      timestampMs,
    });
  }

  // ---------------------------------------------------------
  // 11. User-Reported Context (if provided)
  // ---------------------------------------------------------
  if (userCtx?.connectionMode) {
    recordItem({
      id: `ev-user-conn-mode-${telemetry.reportId}`,
      metricKey: 'user.connection_mode',
      labelKey: 'troubleshooting.evidence.user_connection_mode.label',
      origin: 'user-reported',
      evaluation: 'neutral',
      reliability: 'reliable',
      sourceEngine: 'user-context',
      measuredValueFormatted: userCtx.connectionMode,
      rawNumericValue: null,
      explanationKey: `troubleshooting.evidence.user_connection_mode.${userCtx.connectionMode}_explanation`,
      disqualifier: false,
      timestampMs,
    });
  }

  if (userCtx?.subscribedTierDownMbps) {
    recordItem({
      id: `ev-user-plan-tier-${telemetry.reportId}`,
      metricKey: 'user.plan_tier',
      labelKey: 'troubleshooting.evidence.user_plan_tier.label',
      origin: 'user-reported',
      evaluation: 'neutral',
      reliability: 'reliable',
      sourceEngine: 'user-context',
      measuredValueFormatted: String(userCtx.subscribedTierDownMbps),
      rawNumericValue: typeof userCtx.subscribedTierDownMbps === 'number' ? userCtx.subscribedTierDownMbps : null,
      explanationKey: 'troubleshooting.evidence.user_plan_tier.explanation',
      disqualifier: false,
      timestampMs,
    });
  }

  const SUPPORTED_SYMPTOMS = new Set([
    'gaming-lag',
    'video-call-drops',
    'slow-downloads',
    'general-sluggishness',
    'none',
  ]);
  if (userCtx?.reportedSymptom && SUPPORTED_SYMPTOMS.has(userCtx.reportedSymptom)) {
    recordItem({
      id: `ev-user-symptom-${telemetry.reportId}`,
      metricKey: 'user.reported_symptom',
      labelKey: 'troubleshooting.evidence.user_reported_symptom.label',
      origin: 'user-reported',
      evaluation: 'neutral',
      reliability: 'reliable',
      sourceEngine: 'user-context',
      measuredValueFormatted: userCtx.reportedSymptom,
      rawNumericValue: null,
      explanationKey: 'troubleshooting.evidence.user_reported_symptom.explanation',
      disqualifier: false,
      timestampMs,
    });
  }

  return {
    reportId: telemetry.reportId,
    timestamp: timestampMs,
    isRunCancelled: telemetry.isRunCancelled,
    items,
    missingMetricKeys: Array.from(new Set(missingKeys)),
    invalidMetricKeys: Array.from(new Set(invalidKeys)),
  };
}

