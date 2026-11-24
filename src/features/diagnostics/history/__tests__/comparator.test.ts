/**
 * NetDetect Historical Diagnostic Comparator Unit Tests
 * Phase 2 Stage 2.5
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import type { HistoricalDiagnosticRecord } from '../types.ts';
import { compareDiagnosticRecords } from '../comparator.ts';

function createMockHistoricalRecord(
  id: string,
  timestampIso: string,
  overrides?: Partial<HistoricalDiagnosticRecord['metrics']>
): HistoricalDiagnosticRecord {
  return {
    id,
    schemaVersion: 1,
    timestamp: timestampIso,
    displayDate: '11/10/2026',
    nodeEndpoint: 'http://localhost:8080',
    overallStatus: 'completed',
    metrics: {
      downloadMbps: 100,
      downloadBytes: 87500000,
      uploadMbps: 50,
      uploadBytes: 43750000,
      uploadMethod: 'pipelined-chunk',
      httpRttMs: 25,
      webrtcRttMs: 20,
      downlinkJitterMs: 1.5,
      uplinkJitterMs: 1.8,
      downlinkLossPercent: 0,
      uplinkLossPercent: 0,
      transportType: 'udp-srflx',
      isDirectUdp: true,
      ...overrides,
    },
    readiness: {
      gamingScore: 88,
      gamingTier: 'good',
      videoScore: 90,
      videoTier: 'excellent',
      confidencePercent: 100,
    },
    limitations: [],
  };
}

describe('Historical Diagnostic Comparator', () => {
  it('identifies improvements in throughput and degradation in latency', () => {
    const baseline = createMockHistoricalRecord('rec-1', '2026-11-10T10:00:00Z', {
      downloadMbps: 80,
      uploadMbps: 40,
      webrtcRttMs: 15,
    });

    const current = createMockHistoricalRecord('rec-2', '2026-11-10T12:00:00Z', {
      downloadMbps: 120, // +40 Mbps (Improved)
      uploadMbps: 38,   // -2 Mbps (Degraded)
      webrtcRttMs: 35,  // +20 ms latency (Degraded)
    });

    const comparison = compareDiagnosticRecords(baseline, current);

    assert.strictEqual(comparison.elapsedBetween, '2 hours');

    const dlDiff = comparison.metrics.find((m) => m.key === 'downloadMbps');
    assert.ok(dlDiff);
    assert.strictEqual(dlDiff.direction, 'improved');
    assert.strictEqual(dlDiff.isDesirable, true);
    assert.strictEqual(dlDiff.numericDelta, 40);

    const rttDiff = comparison.metrics.find((m) => m.key === 'webrtcRttMs');
    assert.ok(rttDiff);
    assert.strictEqual(rttDiff.direction, 'degraded');
    assert.strictEqual(rttDiff.isDesirable, false);
    assert.strictEqual(rttDiff.numericDelta, 20);
  });

  it('marks minor fluctuations below noise threshold as unchanged', () => {
    const baseline = createMockHistoricalRecord('rec-1', '2026-11-10T10:00:00Z', {
      downloadMbps: 100.0,
      webrtcRttMs: 20.0,
    });

    const current = createMockHistoricalRecord('rec-2', '2026-11-10T10:05:00Z', {
      downloadMbps: 100.4, // delta < 1.0 Mbps
      webrtcRttMs: 20.8,   // delta < 2.0 ms
    });

    const comparison = compareDiagnosticRecords(baseline, current);

    const dl = comparison.metrics.find((m) => m.key === 'downloadMbps')!;
    const rtt = comparison.metrics.find((m) => m.key === 'webrtcRttMs')!;

    assert.strictEqual(dl.direction, 'unchanged');
    assert.strictEqual(rtt.direction, 'unchanged');
  });

  it('flags missing metrics as incomparable without inventing values', () => {
    const baseline = createMockHistoricalRecord('rec-1', '2026-11-10T10:00:00Z', {
      downlinkJitterMs: 1.2,
      downlinkLossPercent: 0,
    });

    // Current run was partial (e.g. WebRTC blocked)
    const current = createMockHistoricalRecord('rec-2', '2026-11-10T11:00:00Z', {
      downlinkJitterMs: null,
      downlinkLossPercent: null,
    });

    const comparison = compareDiagnosticRecords(baseline, current);

    const jitter = comparison.metrics.find((m) => m.key === 'downlinkJitterMs')!;
    const loss = comparison.metrics.find((m) => m.key === 'downlinkLossPercent')!;

    assert.strictEqual(jitter.direction, 'incomparable');
    assert.strictEqual(jitter.numericDelta, null);
    assert.ok(jitter.explanation.includes('lacked measurement'));

    assert.strictEqual(loss.direction, 'incomparable');
    assert.strictEqual(loss.numericDelta, null);
  });
});

