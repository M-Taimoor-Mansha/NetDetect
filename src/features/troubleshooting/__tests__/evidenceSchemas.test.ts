/**
 * NetDetect Phase 3 Stage 3.2 Checkpoint 1
 * Evidence Schemas, Normalizers & Extractor Unit Tests
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import type { FullDiagnosticReport } from '../../diagnostics/types/dashboard.ts';
import {
  normalizeSourceTelemetry,
} from '../engine/sourceNormalizer.ts';
import { extractDiagnosticEvidence } from '../engine/evidenceExtractor.ts';

function createMockReport(overrides?: Partial<FullDiagnosticReport>): FullDiagnosticReport {
  return {
    id: 'test-report-01',
    timestamp: '2026-11-11T12:00:00Z',
    nodeUrl: 'http://localhost:8080',
    overallStatus: 'completed',
    httpRtt: {
      rttMs: 25.4,
      endpoint: 'http://localhost:8080/health',
      sampleCount: 1,
      status: 'ok',
    },
    download: {
      mbps: 245.5,
      bytesReceived: 50000000,
      durationMs: 7000,
      peakMbps: 260.0,
      quotaReached: false,
      status: 'completed',
    },
    upload: {
      mbps: 38.2,
      bytesAcknowledged: 15000000,
      durationMs: 7000,
      peakMbps: 42.0,
      quotaReached: false,
      method: 'pipelined-chunk',
      status: 'completed',
    },
    webrtc: {
      supported: true,
      transportType: 'udp-srflx',
      isDirectUdp: true,
      statusText: 'Direct UDP (STUN srflx verified)',
      rtt: {
        min: 16.2,
        median: 18.5,
        mean: 19.1,
        max: 24.3,
        stddev: 1.8,
        samples: 30,
      },
      jitter: {
        downlinkJitterMs: 1.85,
        downlinkMaxSpikeMs: 4.2,
        uplinkJitterMs: 2.1,
        samples: 50,
      },
      packetLoss: {
        downlinkLossPercent: 0.0,
        downlinkExpected: 50,
        downlinkReceived: 50,
        downlinkLost: 0,
        uplinkLossPercent: 0.0,
        uplinkExpected: 50,
        uplinkReceived: 50,
        uplinkLost: 0,
      },
    },
    bufferbloat: {
      overallGrade: 'A',
      gradeLabel: 'Grade A',
      worstCaseDeltaMs: 8.5,
      reliability: 'reliable',
      isHeuristic: true,
      dataTransferredBytes: 65000000,
      timestamp: 1731326400000,
      summaryExplanation: 'Low latency increase under load',
      limitations: [],
      unloadedLatency: {
        minMs: 16.0,
        p25Ms: 17.5,
        medianMs: 18.5,
        p75Ms: 19.5,
        p90Ms: 21.0,
        p95Ms: 23.0,
        maxMs: 24.0,
        validSampleCount: 30,
      },
      downloadPhase: {
        loadedLatency: {
          minMs: 20.0,
          p25Ms: 24.0,
          medianMs: 26.0,
          p75Ms: 28.0,
          p90Ms: 31.0,
          p95Ms: 33.0,
          maxMs: 36.0,
          validSampleCount: 50,
        },
        deltaLatencyMedianMs: 7.5,
        rawDeltaMedianMs: 7.5,
        deltaLatencyP90Ms: 10.0,
        sustainedThroughputMbps: 245.5,
        sampleCount: 50,
        durationMs: 7000,
        bytesTransferred: 50000000,
        quotaReached: false,
        serverCongested: false,
        tabBackgrounded: false,
      },
      uploadPhase: {
        loadedLatency: {
          minMs: 21.0,
          p25Ms: 25.0,
          medianMs: 27.0,
          p75Ms: 29.0,
          p90Ms: 32.0,
          p95Ms: 34.0,
          maxMs: 38.0,
          validSampleCount: 50,
        },
        deltaLatencyMedianMs: 8.5,
        rawDeltaMedianMs: 8.5,
        deltaLatencyP90Ms: 11.0,
        sustainedThroughputMbps: 38.2,
        sampleCount: 50,
        durationMs: 7000,
        bytesTransferred: 15000000,
        quotaReached: false,
        serverCongested: false,
        tabBackgrounded: false,
      },
    },
    environment: {
      effectiveType: 'Class: 4G',
      downlinkEstimate: '~10 Mbps',
    },
    limitations: [],
    ...overrides,
  };
}

describe('Stage 3.2 Checkpoint 1: Evidence Schemas, Normalizers & Extractor', () => {
  describe('Source Normalizer', () => {
    it('normalizes a clean, fully-reliable diagnostic report correctly', () => {
      const raw = createMockReport();
      const normalized = normalizeSourceTelemetry(raw, { dnsLookupMs: 45.2, isDnsTimingCached: false });

      assert.strictEqual(normalized.reportId, 'test-report-01');
      assert.strictEqual(normalized.isRunCancelled, false);
      assert.strictEqual(normalized.httpRtt.reliability, 'reliable');
      assert.strictEqual(normalized.download.reliability, 'reliable');
      assert.strictEqual(normalized.upload.reliability, 'reliable');
      assert.strictEqual(normalized.webrtc.reliability, 'reliable');
      assert.strictEqual(normalized.webrtc.rtt.reliability, 'reliable');
      assert.strictEqual(normalized.webrtc.jitter.reliability, 'reliable');
      assert.strictEqual(normalized.webrtc.messageLoss.reliability, 'reliable');
      assert.strictEqual(normalized.bufferbloat.downloadPhase?.reliability, 'reliable');
      assert.strictEqual(normalized.bufferbloat.uploadPhase?.reliability, 'reliable');
    });

    it('marks download/upload as degraded when quota is reached, without degrading baseline metrics', () => {
      const raw = createMockReport({
        download: {
          mbps: 350.0,
          bytesReceived: 104857600, // 100 MiB saturated
          durationMs: 4200,
          peakMbps: 380.0,
          quotaReached: true,
          status: 'quota-limited',
        },
      });

      const normalized = normalizeSourceTelemetry(raw);

      assert.strictEqual(normalized.download.reliability, 'degraded');
      assert.strictEqual(normalized.download.quotaReached, true);
      assert.strictEqual(normalized.download.reliabilityReasonKey, 'troubleshooting.reliability.quota_exhausted_download');

      // Baseline metrics must remain reliable
      assert.strictEqual(normalized.httpRtt.reliability, 'reliable');
      assert.strictEqual(normalized.webrtc.rtt.reliability, 'reliable');
    });

    it('demotes WebRTC transport to degraded when TURN relay is active and flags relay metadata', () => {
      const raw = createMockReport({
        webrtc: {
          supported: true,
          transportType: 'turn-relay',
          isDirectUdp: false,
          statusText: 'Relayed Transport (TURN)',
          rtt: { min: 45, median: 52, mean: 53, max: 68, stddev: 5, samples: 20 },
          jitter: { downlinkJitterMs: 8.5, downlinkMaxSpikeMs: 14.2, uplinkJitterMs: 9.1, samples: 30 },
          packetLoss: { downlinkLossPercent: 0, downlinkExpected: 30, downlinkReceived: 30, downlinkLost: 0, uplinkLossPercent: 0, uplinkExpected: 30, uplinkReceived: 30, uplinkLost: 0 },
        },
      });

      const normalized = normalizeSourceTelemetry(raw);

      assert.strictEqual(normalized.webrtc.isDirectUdp, false);
      assert.strictEqual(normalized.webrtc.transportType, 'turn-relay');
      assert.strictEqual(normalized.webrtc.reliability, 'degraded');
      assert.strictEqual(normalized.webrtc.reliabilityReasonKey, 'troubleshooting.reliability.webrtc_turn_relayed');
    });

    it('invalidates timing-sensitive bufferbloat and marks jitter as degraded when tab was backgrounded', () => {
      const raw = createMockReport({
        bufferbloat: {
          overallGrade: null,
          gradeLabel: 'Unreliable (Background Tab)',
          worstCaseDeltaMs: 120.0,
          reliability: 'unreliable-tab-backgrounded',
          isHeuristic: true,
          dataTransferredBytes: 50000000,
          timestamp: 1731326400000,
          summaryExplanation: 'Browser tab was hidden',
          limitations: ['Tab was hidden'],
          unloadedLatency: { minMs: 15, p25Ms: 16, medianMs: 18, p75Ms: 20, p90Ms: 22, p95Ms: 25, maxMs: 30, validSampleCount: 30 },
          downloadPhase: {
            loadedLatency: { minMs: 40, p25Ms: 60, medianMs: 120, p75Ms: 150, p90Ms: 180, p95Ms: 200, maxMs: 220, validSampleCount: 30 },
            deltaLatencyMedianMs: 102.0,
            rawDeltaMedianMs: 102.0,
            deltaLatencyP90Ms: 158.0,
            sustainedThroughputMbps: 120.0,
            sampleCount: 30,
            durationMs: 7000,
            bytesTransferred: 30000000,
            quotaReached: false,
            serverCongested: false,
            tabBackgrounded: true, // Marked backgrounded
          },
          uploadPhase: null,
        },
      });

      const normalized = normalizeSourceTelemetry(raw);

      assert.strictEqual(normalized.bufferbloat.downloadPhase?.reliability, 'unavailable');
      assert.strictEqual(normalized.bufferbloat.downloadPhase?.reliabilityReasonKey, 'troubleshooting.reliability.tab_backgrounded_bufferbloat');
      assert.strictEqual(normalized.webrtc.jitter.reliability, 'degraded');
      assert.strictEqual(normalized.webrtc.jitter.isTabBackgrounded, true);
    });

    it('marks all incomplete measurements as unavailable on user-cancelled runs', () => {
      const raw = createMockReport({
        overallStatus: 'cancelled',
      });

      const normalized = normalizeSourceTelemetry(raw);

      assert.strictEqual(normalized.isRunCancelled, true);
      assert.strictEqual(normalized.httpRtt.reliability, 'unavailable');
      assert.strictEqual(normalized.download.reliability, 'unavailable');
      assert.strictEqual(normalized.upload.reliability, 'unavailable');
      assert.strictEqual(normalized.webrtc.reliability, 'unavailable');
      assert.strictEqual(normalized.bufferbloat.downloadPhase?.reliability, 'unavailable');
    });

    it('handles empty or null reports safely without throwing', () => {
      const normalized = normalizeSourceTelemetry(null);
      assert.strictEqual(normalized.reportId, 'empty');
      assert.strictEqual(normalized.httpRtt.reliability, 'unavailable');
      assert.strictEqual(normalized.webrtc.supported, false);
    });
  });

  describe('Evidence Extractor', () => {
    it('extracts all discrete evidence items with decoupled origin, evaluation, and reliability', () => {
      const raw = createMockReport();
      const normalized = normalizeSourceTelemetry(raw, { dnsLookupMs: 32.5, isDnsTimingCached: false });
      const evidenceSet = extractDiagnosticEvidence(normalized, {
        userContext: {
          connectionMode: 'wired',
          subscribedTierDownMbps: 300,
          reportedSymptom: 'none',
        },
      });

      assert.strictEqual(evidenceSet.reportId, 'test-report-01');
      assert.strictEqual(evidenceSet.isRunCancelled, false);
      assert.ok(evidenceSet.items.length >= 10);

      // Verify WebRTC RTT item
      const rttItem = evidenceSet.items.find((i) => i.metricKey === 'webrtc.rtt.median');
      assert.ok(rttItem);
      assert.strictEqual(rttItem.origin, 'measured');
      assert.strictEqual(rttItem.reliability, 'reliable');
      assert.strictEqual(rttItem.rawNumericValue, 18.5);
      assert.strictEqual(rttItem.measuredValueFormatted, '18.5 ms');

      // Verify User Context item
      const connItem = evidenceSet.items.find((i) => i.metricKey === 'user.connection_mode');
      assert.ok(connItem);
      assert.strictEqual(connItem.origin, 'user-reported');
      assert.strictEqual(connItem.measuredValueFormatted, 'wired');
    });

    it('labels DataChannel interarrival variation correctly instead of raw RTP jitter', () => {
      const raw = createMockReport();
      const normalized = normalizeSourceTelemetry(raw);
      const evidenceSet = extractDiagnosticEvidence(normalized);

      const jitterItem = evidenceSet.items.find((i) => i.metricKey === 'webrtc.jitter.rfc3550');
      assert.ok(jitterItem);
      assert.strictEqual(jitterItem.labelKey, 'troubleshooting.evidence.datachannel_jitter.label');
      assert.strictEqual(jitterItem.explanationKey, 'troubleshooting.evidence.datachannel_jitter.explanation');
    });

    it('labels message loss as sequence loss rather than raw physical IP packet loss', () => {
      const raw = createMockReport();
      const normalized = normalizeSourceTelemetry(raw);
      const evidenceSet = extractDiagnosticEvidence(normalized);

      const lossItem = evidenceSet.items.find((i) => i.metricKey === 'webrtc.message_loss');
      assert.ok(lossItem);
      assert.strictEqual(lossItem.labelKey, 'troubleshooting.evidence.message_loss.label');
      assert.strictEqual(lossItem.explanationKey, 'troubleshooting.evidence.message_loss.explanation');
    });

    it('represents missing WebRTC measurements as missing/unavailable evidence items', () => {
      const raw = createMockReport({
        webrtc: {
          supported: false,
          transportType: 'unknown',
          isDirectUdp: false,
          statusText: 'Unavailable in current network/browser',
          rtt: null,
          jitter: null,
          packetLoss: null,
        },
      });

      const normalized = normalizeSourceTelemetry(raw);
      const evidenceSet = extractDiagnosticEvidence(normalized);

      const rttMissing = evidenceSet.items.find((i) => i.metricKey === 'webrtc.rtt.median');
      assert.ok(rttMissing);
      assert.strictEqual(rttMissing.evaluation, 'missing');
      assert.strictEqual(rttMissing.reliability, 'unavailable');
      assert.ok(evidenceSet.missingMetricKeys.includes('webrtc.rtt.median'));
    });

    it('correctly flags cached DNS timing without fabricating an artificial failure', () => {
      const raw = createMockReport();
      const normalized = normalizeSourceTelemetry(raw, { dnsLookupMs: 0, isDnsTimingCached: true });
      const evidenceSet = extractDiagnosticEvidence(normalized);

      const dnsItem = evidenceSet.items.find((i) => i.metricKey === 'environment.dns_lookup');
      assert.ok(dnsItem);
      assert.strictEqual(dnsItem.evaluation, 'neutral');
      assert.strictEqual(dnsItem.reliability, 'unavailable');
      assert.strictEqual(dnsItem.measuredValueFormatted, 'Cached');
      assert.strictEqual(dnsItem.explanationKey, 'troubleshooting.evidence.dns_lookup.cached_explanation');
    });
  });
});
