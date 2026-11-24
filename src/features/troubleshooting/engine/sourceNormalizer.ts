/**
 * NetDetect Phase 3 Stage 3.2 Checkpoint 1
 * Source Measurement Normalizer
 *
 * Converts a raw FullDiagnosticReport and optional browser timing context
 * into a NormalizedSourceTelemetry model with strict reliability metadata preservation.
 */

import type { FullDiagnosticReport } from '../../diagnostics/types/dashboard.ts';
import type { EvidenceReliability, NormalizedSourceTelemetry } from '../types/troubleshooting.ts';

/**
 * Extracts Navigation Timing DNS duration from browser performance entries if available.
 * Returns null if not running in browser or timing not recorded.
 */
export function extractNavigationDnsTiming(): { dnsLookupMs: number | null; isDnsTimingCached: boolean } {
  if (typeof window === 'undefined' || typeof performance === 'undefined') {
    return { dnsLookupMs: null, isDnsTimingCached: false };
  }

  try {
    const navEntries = performance.getEntriesByType('navigation');
    if (navEntries && navEntries.length > 0) {
      const navTiming = navEntries[0] as PerformanceNavigationTiming;
      const duration = navTiming.domainLookupEnd - navTiming.domainLookupStart;

      if (duration > 0) {
        return { dnsLookupMs: Math.round(duration * 100) / 100, isDnsTimingCached: false };
      } else if (navTiming.domainLookupEnd > 0 && duration === 0) {
        // domainLookupEnd equals domainLookupStart indicates the browser used a cached DNS entry
        return { dnsLookupMs: 0, isDnsTimingCached: true };
      }
    }
  } catch {
    // Graceful fallback on non-conforming browser implementations
  }

  return { dnsLookupMs: null, isDnsTimingCached: false };
}

/**
 * Normalizes a FullDiagnosticReport into strongly typed NormalizedSourceTelemetry.
 * Enforces strict non-silent degradation:
 * - Cancelled runs flag all incomplete metrics as unavailable.
 * - Tab backgrounding marks timing-sensitive WebRTC and bufferbloat metrics as degraded/invalid.
 * - Quota exhaustion strictly bounds download or upload reliability without spilling onto baseline metrics.
 * - TURN relay status is preserved and flags direct-path reliability as degraded.
 */
export function normalizeSourceTelemetry(
  report: FullDiagnosticReport | null | undefined,
  overrideDnsTiming?: { dnsLookupMs: number | null; isDnsTimingCached: boolean }
): NormalizedSourceTelemetry {
  const dnsTiming = overrideDnsTiming ?? extractNavigationDnsTiming();

  if (!report) {
    return createEmptyNormalizedTelemetry(dnsTiming);
  }

  const isCancelled = report.overallStatus === 'cancelled';

  // 1. HTTP RTT Normalization
  let httpRttReliability: EvidenceReliability = 'reliable';
  let httpRttReason: string | undefined;

  if (isCancelled || report.httpRtt.status === 'unreachable') {
    httpRttReliability = 'unavailable';
    httpRttReason = isCancelled
      ? 'troubleshooting.reliability.run_cancelled'
      : 'troubleshooting.reliability.http_unreachable';
  } else if (report.httpRtt.status === 'degraded') {
    httpRttReliability = 'degraded';
    httpRttReason = 'troubleshooting.reliability.http_degraded';
  }

  // 2. Download Throughput Normalization
  let dlReliability: EvidenceReliability = 'reliable';
  let dlReason: string | undefined;

  if (isCancelled || !report.download || report.download.status === 'failed' || report.download.status === 'skipped') {
    dlReliability = 'unavailable';
    dlReason = isCancelled
      ? 'troubleshooting.reliability.run_cancelled'
      : 'troubleshooting.reliability.download_unmeasured';
  } else if (report.download.quotaReached || report.download.status === 'quota-limited') {
    dlReliability = 'degraded';
    dlReason = 'troubleshooting.reliability.quota_exhausted_download';
  }

  // 3. Upload Throughput Normalization
  let ulReliability: EvidenceReliability = 'reliable';
  let ulReason: string | undefined;

  if (isCancelled || !report.upload || report.upload.status === 'failed' || report.upload.status === 'skipped') {
    ulReliability = 'unavailable';
    ulReason = isCancelled
      ? 'troubleshooting.reliability.run_cancelled'
      : 'troubleshooting.reliability.upload_unmeasured';
  } else if (report.upload.quotaReached || report.upload.status === 'quota-limited') {
    ulReliability = 'degraded';
    ulReason = 'troubleshooting.reliability.quota_exhausted_upload';
  }

  // 4. WebRTC Diagnostics Normalization
  const webrtcSupported = Boolean(report.webrtc && report.webrtc.supported);
  const isDirectUdp = Boolean(report.webrtc && report.webrtc.isDirectUdp);
  const isRelay = report.webrtc?.transportType === 'turn-relay';

  let webrtcTransportReliability: EvidenceReliability = 'reliable';
  let webrtcTransportReason: string | undefined;

  if (isCancelled || !webrtcSupported) {
    webrtcTransportReliability = 'unavailable';
    webrtcTransportReason = isCancelled
      ? 'troubleshooting.reliability.run_cancelled'
      : 'troubleshooting.reliability.webrtc_unavailable';
  } else if (isRelay) {
    webrtcTransportReliability = 'degraded';
    webrtcTransportReason = 'troubleshooting.reliability.webrtc_turn_relayed';
  }

  // WebRTC RTT
  let rttReliability: EvidenceReliability = webrtcTransportReliability;
  let rttReason: string | undefined = webrtcTransportReason;

  if (webrtcSupported && (!report.webrtc.rtt || report.webrtc.rtt.samples === 0)) {
    rttReliability = 'unavailable';
    rttReason = 'troubleshooting.reliability.webrtc_rtt_empty';
  }

  // WebRTC Jitter (RFC 3550 Filtered DataChannel Delay Variation)
  let jitterReliability: EvidenceReliability = webrtcTransportReliability;
  let jitterReason: string | undefined = webrtcTransportReason;

  if (webrtcSupported && (!report.webrtc.jitter || report.webrtc.jitter.samples === 0)) {
    jitterReliability = 'unavailable';
    jitterReason = 'troubleshooting.reliability.jitter_empty';
  }

  // WebRTC Packet Loss (Application Message Sequence Loss)
  let lossReliability: EvidenceReliability = webrtcTransportReliability;
  let lossReason: string | undefined = webrtcTransportReason;

  if (webrtcSupported && !report.webrtc.packetLoss) {
    lossReliability = 'unavailable';
    lossReason = 'troubleshooting.reliability.packet_loss_empty';
  }

  // 5. Stage 3.1 Bufferbloat Normalization
  const bReport = report.bufferbloat;
  const bufferbloatMeasured = Boolean(bReport && bReport.overallGrade !== null);
  const bbReliability = bReport ? bReport.reliability : 'failed';

  // Check background tab flags
  const dlTabBg = Boolean(bReport?.downloadPhase?.tabBackgrounded);
  const ulTabBg = Boolean(bReport?.uploadPhase?.tabBackgrounded);
  const anyTabBg = dlTabBg || ulTabBg || bbReliability === 'unreliable-tab-backgrounded';

  // If tab was backgrounded during measurements, timing-sensitive jitter and bufferbloat are degraded/unavailable
  if (anyTabBg && jitterReliability === 'reliable') {
    jitterReliability = 'degraded';
    jitterReason = 'troubleshooting.reliability.tab_backgrounded_timing_jitter';
  }
  if (anyTabBg && lossReliability === 'reliable') {
    lossReliability = 'degraded';
    lossReason = 'troubleshooting.reliability.tab_backgrounded_loss';
  }

  // Bufferbloat Download Phase Reliability
  let bbDlReliability: EvidenceReliability = 'reliable';
  let bbDlReason: string | undefined;

  if (isCancelled || !bReport || !bReport.downloadPhase) {
    bbDlReliability = 'unavailable';
    bbDlReason = isCancelled
      ? 'troubleshooting.reliability.run_cancelled'
      : 'troubleshooting.reliability.bufferbloat_unmeasured';
  } else if (bReport.downloadPhase.tabBackgrounded || bbReliability === 'unreliable-tab-backgrounded') {
    bbDlReliability = 'unavailable';
    bbDlReason = 'troubleshooting.reliability.tab_backgrounded_bufferbloat';
  } else if (bReport.downloadPhase.serverCongested || bbReliability === 'server-congested') {
    bbDlReliability = 'unavailable';
    bbDlReason = 'troubleshooting.reliability.server_congested';
  } else if (bReport.downloadPhase.quotaReached || bbReliability === 'quota-exhausted') {
    bbDlReliability = 'degraded';
    bbDlReason = 'troubleshooting.reliability.quota_exhausted_bufferbloat';
  } else if (bReport.downloadPhase.sampleCount < 15 || bbReliability === 'insufficient-samples') {
    bbDlReliability = 'unavailable';
    bbDlReason = 'troubleshooting.reliability.insufficient_samples_bufferbloat';
  }

  // Bufferbloat Upload Phase Reliability
  let bbUlReliability: EvidenceReliability = 'reliable';
  let bbUlReason: string | undefined;

  if (isCancelled || !bReport || !bReport.uploadPhase) {
    bbUlReliability = 'unavailable';
    bbUlReason = isCancelled
      ? 'troubleshooting.reliability.run_cancelled'
      : 'troubleshooting.reliability.bufferbloat_unmeasured';
  } else if (bReport.uploadPhase.tabBackgrounded || bbReliability === 'unreliable-tab-backgrounded') {
    bbUlReliability = 'unavailable';
    bbUlReason = 'troubleshooting.reliability.tab_backgrounded_bufferbloat';
  } else if (bReport.uploadPhase.serverCongested || bbReliability === 'server-congested') {
    bbUlReliability = 'unavailable';
    bbUlReason = 'troubleshooting.reliability.server_congested';
  } else if (bReport.uploadPhase.quotaReached || bbReliability === 'quota-exhausted') {
    bbUlReliability = 'degraded';
    bbUlReason = 'troubleshooting.reliability.quota_exhausted_bufferbloat';
  } else if (bReport.uploadPhase.sampleCount < 15 || bbReliability === 'insufficient-samples') {
    bbUlReliability = 'unavailable';
    bbUlReason = 'troubleshooting.reliability.insufficient_samples_bufferbloat';
  }

  return {
    reportId: report.id,
    evaluatedAt: report.timestamp,
    overallStatus: report.overallStatus,
    isRunCancelled: isCancelled,

    httpRtt: {
      rttMs: report.httpRtt?.rttMs ?? null,
      status: report.httpRtt?.status ?? 'unmeasured',
      reliability: httpRttReliability,
      reliabilityReasonKey: httpRttReason,
    },

    download: {
      sustainedMbps: report.download?.mbps ?? null,
      peakMbps: report.download?.peakMbps ?? null,
      bytesReceived: report.download?.bytesReceived ?? 0,
      quotaReached: Boolean(report.download?.quotaReached),
      status: report.download?.status ?? 'unmeasured',
      reliability: dlReliability,
      reliabilityReasonKey: dlReason,
    },

    upload: {
      sustainedMbps: report.upload?.mbps ?? null,
      peakMbps: report.upload?.peakMbps ?? null,
      bytesAcknowledged: report.upload?.bytesAcknowledged ?? 0,
      quotaReached: Boolean(report.upload?.quotaReached),
      status: report.upload?.status ?? 'unmeasured',
      reliability: ulReliability,
      reliabilityReasonKey: ulReason,
    },

    webrtc: {
      supported: webrtcSupported,
      transportType: report.webrtc?.transportType ?? 'unknown',
      isDirectUdp,
      statusText: report.webrtc?.statusText ?? 'Unavailable',
      reliability: webrtcTransportReliability,
      reliabilityReasonKey: webrtcTransportReason,

      rtt: {
        medianMs: report.webrtc?.rtt?.median ?? null,
        stddevMs: report.webrtc?.rtt?.stddev ?? null,
        sampleCount: report.webrtc?.rtt?.samples ?? 0,
        reliability: rttReliability,
        reliabilityReasonKey: rttReason,
      },

      jitter: {
        rfc3550FilteredJitterMs: report.webrtc?.jitter?.downlinkJitterMs ?? null,
        maxSpikeMs: report.webrtc?.jitter?.downlinkMaxSpikeMs ?? null,
        sampleCount: report.webrtc?.jitter?.samples ?? 0,
        isTabBackgrounded: anyTabBg,
        reliability: jitterReliability,
        reliabilityReasonKey: jitterReason,
      },

      messageLoss: {
        lossPercent: report.webrtc?.packetLoss?.downlinkLossPercent ?? null,
        expectedCount: report.webrtc?.packetLoss?.downlinkExpected ?? 0,
        receivedCount: report.webrtc?.packetLoss?.downlinkReceived ?? 0,
        lostCount: report.webrtc?.packetLoss?.downlinkLost ?? 0,
        isTabBackgrounded: anyTabBg,
        reliability: lossReliability,
        reliabilityReasonKey: lossReason,
      },
    },

    bufferbloat: {
      measured: bufferbloatMeasured,
      reliability: bbReliability,
      reliabilityReasonKey: bReport?.limitations?.[0],
      overallGrade: bReport?.overallGrade ?? null,
      worstCaseDeltaMs: bReport?.worstCaseDeltaMs ?? null,

      downloadPhase: bReport?.downloadPhase
        ? {
            measured: true,
            deltaMedianMs: bReport.downloadPhase.deltaLatencyMedianMs,
            deltaP90Ms: bReport.downloadPhase.deltaLatencyP90Ms,
            quotaReached: bReport.downloadPhase.quotaReached,
            serverCongested: bReport.downloadPhase.serverCongested,
            tabBackgrounded: bReport.downloadPhase.tabBackgrounded,
            sampleCount: bReport.downloadPhase.sampleCount,
            reliability: bbDlReliability,
            reliabilityReasonKey: bbDlReason,
          }
        : null,

      uploadPhase: bReport?.uploadPhase
        ? {
            measured: true,
            deltaMedianMs: bReport.uploadPhase.deltaLatencyMedianMs,
            deltaP90Ms: bReport.uploadPhase.deltaLatencyP90Ms,
            quotaReached: bReport.uploadPhase.quotaReached,
            serverCongested: bReport.uploadPhase.serverCongested,
            tabBackgrounded: bReport.uploadPhase.tabBackgrounded,
            sampleCount: bReport.uploadPhase.sampleCount,
            reliability: bbUlReliability,
            reliabilityReasonKey: bbUlReason,
          }
        : null,
    },

    environment: {
      dnsLookupMs: dnsTiming.dnsLookupMs,
      isDnsTimingCached: dnsTiming.isDnsTimingCached,
      effectiveType: report.environment?.effectiveType,
      downlinkEstimate: report.environment?.downlinkEstimate,
    },
  };
}

function createEmptyNormalizedTelemetry(dnsTiming: {
  dnsLookupMs: number | null;
  isDnsTimingCached: boolean;
}): NormalizedSourceTelemetry {
  return {
    reportId: 'empty',
    evaluatedAt: new Date().toISOString(),
    overallStatus: 'failed',
    isRunCancelled: false,

    httpRtt: {
      rttMs: null,
      status: 'unmeasured',
      reliability: 'unavailable',
      reliabilityReasonKey: 'troubleshooting.reliability.unmeasured',
    },

    download: {
      sustainedMbps: null,
      peakMbps: null,
      bytesReceived: 0,
      quotaReached: false,
      status: 'unmeasured',
      reliability: 'unavailable',
      reliabilityReasonKey: 'troubleshooting.reliability.unmeasured',
    },

    upload: {
      sustainedMbps: null,
      peakMbps: null,
      bytesAcknowledged: 0,
      quotaReached: false,
      status: 'unmeasured',
      reliability: 'unavailable',
      reliabilityReasonKey: 'troubleshooting.reliability.unmeasured',
    },

    webrtc: {
      supported: false,
      transportType: 'unknown',
      isDirectUdp: false,
      statusText: 'Unmeasured',
      reliability: 'unavailable',
      reliabilityReasonKey: 'troubleshooting.reliability.unmeasured',

      rtt: {
        medianMs: null,
        stddevMs: null,
        sampleCount: 0,
        reliability: 'unavailable',
        reliabilityReasonKey: 'troubleshooting.reliability.unmeasured',
      },

      jitter: {
        rfc3550FilteredJitterMs: null,
        maxSpikeMs: null,
        sampleCount: 0,
        isTabBackgrounded: false,
        reliability: 'unavailable',
        reliabilityReasonKey: 'troubleshooting.reliability.unmeasured',
      },

      messageLoss: {
        lossPercent: null,
        expectedCount: 0,
        receivedCount: 0,
        lostCount: 0,
        isTabBackgrounded: false,
        reliability: 'unavailable',
        reliabilityReasonKey: 'troubleshooting.reliability.unmeasured',
      },
    },

    bufferbloat: {
      measured: false,
      reliability: 'failed',
      overallGrade: null,
      worstCaseDeltaMs: null,
      downloadPhase: null,
      uploadPhase: null,
    },

    environment: {
      dnsLookupMs: dnsTiming.dnsLookupMs,
      isDnsTimingCached: dnsTiming.isDnsTimingCached,
    },
  };
}

