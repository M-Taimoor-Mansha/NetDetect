/**
 * NetDetect Application Readiness Calculator Unit Tests
 * Phase 2 Stage 2.5
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import type { FullDiagnosticReport } from '../../types/dashboard.ts';
import {
  calculateGamingReadiness,
  calculateVideoConferencingReadiness,
  evaluateApplicationReadiness,
} from '../calculator.ts';

function createMockReport(overrides?: Partial<FullDiagnosticReport>): FullDiagnosticReport {
  return {
    id: 'test-report-1',
    timestamp: '11/10/2026, 1:00:00 PM',
    nodeUrl: 'http://localhost:8080',
    overallStatus: 'completed',
    httpRtt: {
      rttMs: 18,
      endpoint: 'http://localhost:8080/health',
      sampleCount: 1,
      status: 'ok',
    },
    download: {
      mbps: 120.5,
      bytesReceived: 105000000,
      durationMs: 7000,
      peakMbps: 125.0,
      quotaReached: false,
      status: 'completed',
    },
    upload: {
      mbps: 45.2,
      bytesAcknowledged: 39500000,
      durationMs: 7000,
      peakMbps: 48.0,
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
        min: 14.0,
        median: 16.5,
        mean: 17.0,
        max: 22.0,
        stddev: 1.8,
        samples: 15,
      },
      jitter: {
        downlinkJitterMs: 0.85,
        downlinkMaxSpikeMs: 2.1,
        uplinkJitterMs: 1.1,
        samples: 50,
      },
      packetLoss: {
        downlinkLossPercent: 0,
        downlinkExpected: 50,
        downlinkReceived: 50,
        downlinkLost: 0,
        uplinkLossPercent: 0,
        uplinkExpected: 50,
        uplinkReceived: 50,
        uplinkLost: 0,
      },
    },
    environment: {},
    limitations: [],
    ...overrides,
  };
}

describe('Application Readiness Calculator', () => {
  it('computes high score and 100% confidence for optimal direct UDP connection', () => {
    const report = createMockReport();
    const gaming = calculateGamingReadiness(report);
    const video = calculateVideoConferencingReadiness(report);

    assert.ok(gaming.score !== null && gaming.score >= 90);
    assert.strictEqual(gaming.tier, 'excellent');
    assert.strictEqual(gaming.confidencePercent, 100);
    assert.strictEqual(gaming.isHeuristic, true);

    assert.ok(video.score !== null && video.score >= 90);
    assert.strictEqual(video.tier, 'excellent');
    assert.strictEqual(video.confidencePercent, 100);
  });

  it('correctly handles missing WebRTC data: Gaming becomes insufficient-data, Video confidence drops to 50%', () => {
    const report = createMockReport({
      overallStatus: 'partially-completed',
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

    const gaming = calculateGamingReadiness(report);
    const video = calculateVideoConferencingReadiness(report);

    // Gaming MUST be insufficient-data with null score and 0 confidence
    assert.strictEqual(gaming.score, null);
    assert.strictEqual(gaming.tier, 'insufficient-data');
    assert.strictEqual(gaming.confidencePercent, 0);
    assert.ok(gaming.tierDescription.includes('WebRTC diagnostics were unavailable'));

    // Video conferencing still scores throughput/HTTP RTT, but confidence is capped at 50%
    assert.ok(video.score !== null && video.score > 0);
    assert.strictEqual(video.confidencePercent, 50);
    assert.ok(video.limitations.some((l) => l.includes('confidence is capped at 50%')));
  });

  it('returns insufficient-data for video conferencing if throughput failed', () => {
    const report = createMockReport({
      download: null,
    });

    const video = calculateVideoConferencingReadiness(report);
    assert.strictEqual(video.score, null);
    assert.strictEqual(video.tier, 'insufficient-data');
    assert.strictEqual(video.confidencePercent, 0);
  });

  it('reflects high packet loss and jitter accurately in degraded scores', () => {
    const report = createMockReport({
      webrtc: {
        supported: true,
        transportType: 'udp-srflx',
        isDirectUdp: true,
        statusText: 'Direct UDP',
        rtt: {
          min: 80,
          median: 110,
          mean: 115,
          max: 180,
          stddev: 25,
          samples: 15,
        },
        jitter: {
          downlinkJitterMs: 25.5,
          downlinkMaxSpikeMs: 65,
          uplinkJitterMs: 32.0,
          samples: 50,
        },
        packetLoss: {
          downlinkLossPercent: 4.0,
          downlinkExpected: 50,
          downlinkReceived: 48,
          downlinkLost: 2,
          uplinkLossPercent: 2.0,
          uplinkExpected: 50,
          uplinkReceived: 49,
          uplinkLost: 1,
        },
      },
    });

    const gaming = calculateGamingReadiness(report);
    assert.ok(gaming.score !== null);
    assert.ok(gaming.score < 50, `Expected score < 50, got ${gaming.score}`);
    assert.strictEqual(gaming.tier, 'poor');
  });

  it('discounts confidence for TURN-relayed connections and adds transparent note', () => {
    const report = createMockReport({
      webrtc: {
        ...createMockReport().webrtc,
        isDirectUdp: false,
        transportType: 'turn-relay',
      },
    });

    const gaming = calculateGamingReadiness(report);
    assert.strictEqual(gaming.confidencePercent, 75);
    assert.ok(gaming.limitations.some((l) => l.includes('TURN relay')));
  });

  it('evaluates application readiness report and explicitly states unmeasured bufferbloat', () => {
    const report = createMockReport();
    const evaluation = evaluateApplicationReadiness(report);

    assert.ok(evaluation.gaming);
    assert.ok(evaluation.videoConferencing);
    assert.ok(evaluation.unmeasuredCapabilities.some((c) => c.includes('Bufferbloat')));
  });
});

