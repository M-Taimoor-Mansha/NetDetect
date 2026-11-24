/**
 * NetDetect Phase 3 Stage 3.1
 * Bufferbloat Math & Evaluation Engine Unit Tests
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  calculatePercentile,
  calculateLatencyDistribution,
  calculateRttDelta,
  analyzeServerCongestion,
  evaluateBufferbloatGrade,
  buildBufferbloatReport,
} from '../bufferbloatCalculator.ts';

describe('Bufferbloat Calculator & Evaluation Engine', () => {
  describe('Percentile Calculations', () => {
    it('calculates exact percentiles on ordered synthetic distributions', () => {
      // 101 values from 0 to 100
      const samples = Array.from({ length: 101 }, (_, i) => i);

      assert.strictEqual(calculatePercentile(samples, 0), 0);
      assert.strictEqual(calculatePercentile(samples, 50), 50);
      assert.strictEqual(calculatePercentile(samples, 90), 90);
      assert.strictEqual(calculatePercentile(samples, 95), 95);
      assert.strictEqual(calculatePercentile(samples, 100), 100);
    });

    it('interpolates linearly between adjacent ranks for small sample sets', () => {
      // 4 samples: 10, 20, 30, 40
      const samples = [10, 20, 30, 40];
      const p50 = calculatePercentile(samples, 50);
      assert.strictEqual(p50, 25); // midpoint of 20 and 30
    });

    it('handles single sample arrays safely', () => {
      assert.strictEqual(calculatePercentile([42.5], 50), 42.5);
      assert.strictEqual(calculatePercentile([42.5], 90), 42.5);
    });

    it('handles empty and invalid input without throwing or returning NaN', () => {
      assert.strictEqual(calculatePercentile([], 50), 0);
      assert.strictEqual(calculatePercentile([NaN, -5, Infinity], 50), 0);
    });

    it('filters out negative and non-finite values from dirty sample sets', () => {
      const dirty = [10, -50, 20, NaN, 30, Infinity, 40];
      const p50 = calculatePercentile(dirty, 50);
      assert.strictEqual(p50, 25);
    });
  });

  describe('Latency Distribution Extraction', () => {
    it('computes complete distribution (min, p25, median, p75, p90, p95, max)', () => {
      const samples = [12, 14, 15, 18, 20, 22, 25, 28, 30, 35, 40, 50];
      const dist = calculateLatencyDistribution(samples);

      assert.strictEqual(dist.validSampleCount, 12);
      assert.strictEqual(dist.minMs, 12);
      assert.strictEqual(dist.maxMs, 50);
      assert.ok(dist.medianMs >= 20 && dist.medianMs <= 25);
      assert.ok(dist.p90Ms >= 35 && dist.p90Ms <= 50);
    });

    it('returns clean zeroed distribution for empty sample array', () => {
      const dist = calculateLatencyDistribution([]);
      assert.strictEqual(dist.validSampleCount, 0);
      assert.strictEqual(dist.medianMs, 0);
      assert.strictEqual(dist.p90Ms, 0);
    });
  });

  describe('RTT Delta & Directional Calculations', () => {
    it('computes positive delta correctly when loaded latency increases', () => {
      const { rawDeltaMs, displayDeltaMs } = calculateRttDelta(45.5, 18.0);
      assert.strictEqual(rawDeltaMs, 27.5);
      assert.strictEqual(displayDeltaMs, 27.5);
    });

    it('handles negative deltas gracefully: preserves raw value and clamps display to 0', () => {
      // e.g. baseline had a spike (25ms), but loaded was 20ms
      const { rawDeltaMs, displayDeltaMs } = calculateRttDelta(20.0, 25.0);
      assert.strictEqual(rawDeltaMs, -5.0);
      assert.strictEqual(displayDeltaMs, 0);
    });

    it('handles missing or zero baseline safely', () => {
      const { rawDeltaMs, displayDeltaMs } = calculateRttDelta(30, 0);
      assert.strictEqual(rawDeltaMs, 0);
      assert.strictEqual(displayDeltaMs, 0);
    });
  });

  describe('NetDetect-Specific Heuristic Grade Thresholds', () => {
    it('assigns Grade A+ for deltas <= 5 ms', () => {
      const r0 = evaluateBufferbloatGrade(0, 'reliable');
      assert.strictEqual(r0.grade, 'A+');

      const r5 = evaluateBufferbloatGrade(5.0, 'reliable');
      assert.strictEqual(r5.grade, 'A+');
    });

    it('assigns Grade A for deltas > 5 ms and <= 15 ms', () => {
      const r5_1 = evaluateBufferbloatGrade(5.1, 'reliable');
      assert.strictEqual(r5_1.grade, 'A');

      const r15 = evaluateBufferbloatGrade(15.0, 'reliable');
      assert.strictEqual(r15.grade, 'A');
    });

    it('assigns Grade B for deltas > 15 ms and <= 40 ms', () => {
      const r15_1 = evaluateBufferbloatGrade(15.1, 'reliable');
      assert.strictEqual(r15_1.grade, 'B');

      const r40 = evaluateBufferbloatGrade(40.0, 'reliable');
      assert.strictEqual(r40.grade, 'B');
    });

    it('assigns Grade C for deltas > 40 ms and <= 100 ms', () => {
      const r40_1 = evaluateBufferbloatGrade(40.1, 'reliable');
      assert.strictEqual(r40_1.grade, 'C');

      const r100 = evaluateBufferbloatGrade(100.0, 'reliable');
      assert.strictEqual(r100.grade, 'C');
    });

    it('assigns Grade D for deltas > 100 ms and <= 250 ms', () => {
      const r100_1 = evaluateBufferbloatGrade(100.1, 'reliable');
      assert.strictEqual(r100_1.grade, 'D');

      const r250 = evaluateBufferbloatGrade(250.0, 'reliable');
      assert.strictEqual(r250.grade, 'D');
    });

    it('assigns Grade F for deltas > 250 ms', () => {
      const r250_1 = evaluateBufferbloatGrade(250.1, 'reliable');
      assert.strictEqual(r250_1.grade, 'F');

      const r800 = evaluateBufferbloatGrade(800.0, 'reliable');
      assert.strictEqual(r800.grade, 'F');
    });

    it('returns null grade and informative label for all non-reliable reliability states', () => {
      const states = [
        'insufficient-samples',
        'unreliable-tab-backgrounded',
        'server-congested',
        'transport-unavailable',
        'quota-exhausted',
        'incomplete-load',
        'cancelled',
        'failed',
      ] as const;

      for (const st of states) {
        const evalResult = evaluateBufferbloatGrade(10.0, st);
        assert.strictEqual(evalResult.grade, null, `Expected null grade for state ${st}`);
        assert.ok(evalResult.gradeLabel.length > 0);
        assert.ok(evalResult.explanation.length > 0);
      }
    });
  });

  describe('Server Congestion Analysis', () => {
    it('detects server congestion when turnaround > 2.0 ms exceeds 20% of samples', () => {
      // 10 samples: 3 are 3000us (3ms) > 2.0ms (30% > 20%)
      const turnaroundUs = [500, 600, 700, 800, 900, 1000, 1100, 3000, 3200, 3500];
      const result = analyzeServerCongestion(turnaroundUs);

      assert.strictEqual(result.serverCongested, true);
      assert.strictEqual(result.congestedSamplePercent, 30);
      assert.strictEqual(result.maxTurnaroundMs, 3.5);
    });

    it('reports server healthy when turnaround delays are within normal limits', () => {
      // 10 samples: all under 1000us (1ms)
      const turnaroundUs = [250, 300, 400, 350, 450, 500, 320, 280, 410, 390];
      const result = analyzeServerCongestion(turnaroundUs);

      assert.strictEqual(result.serverCongested, false);
      assert.strictEqual(result.congestedSamplePercent, 0);
      assert.strictEqual(result.maxTurnaroundMs, 0.5);
    });
  });

  describe('Full Bufferbloat Report Compilation', () => {
    it('compiles Grade A report when both download and upload deltas are low', () => {
      const baselineSamples = Array.from({ length: 30 }, () => 18 + Math.random() * 2);
      const downloadSamples = Array.from({ length: 50 }, () => 24 + Math.random() * 4); // ~26ms (+8ms delta)
      const uploadSamples = Array.from({ length: 50 }, () => 22 + Math.random() * 3);   // ~23.5ms (+5.5ms delta)
      const normalTurnaround = Array.from({ length: 50 }, () => 350);

      const report = buildBufferbloatReport({
        unloadedSamples: baselineSamples,
        downloadSamples,
        uploadSamples,
        downloadThroughputMbps: 250,
        uploadThroughputMbps: 45,
        downloadBytes: 60 * 1024 * 1024,
        uploadBytes: 25 * 1024 * 1024,
        downloadQuotaReached: false,
        uploadQuotaReached: false,
        downloadTurnaroundUs: normalTurnaround,
        uploadTurnaroundUs: normalTurnaround,
        baselineTurnaroundUs: normalTurnaround.slice(0, 30),
        tabBackgrounded: false,
        userCancelled: false,
        transportBlocked: false,
      });

      assert.strictEqual(report.reliability, 'reliable');
      assert.strictEqual(report.overallGrade, 'A');
      assert.ok(report.worstCaseDeltaMs !== null && report.worstCaseDeltaMs <= 15);
      assert.ok(report.downloadPhase !== null);
      assert.ok(report.uploadPhase !== null);
      assert.strictEqual(report.isHeuristic, true);
    });

    it('flags insufficient-samples if any phase has fewer than 15 valid samples', () => {
      const report = buildBufferbloatReport({
        unloadedSamples: [20, 21, 22], // only 3 samples (< 15)
        downloadSamples: Array.from({ length: 40 }, () => 50),
        uploadSamples: Array.from({ length: 40 }, () => 50),
        downloadThroughputMbps: 100,
        uploadThroughputMbps: 20,
        downloadBytes: 1000000,
        uploadBytes: 500000,
        downloadQuotaReached: false,
        uploadQuotaReached: false,
        downloadTurnaroundUs: [400],
        uploadTurnaroundUs: [400],
        baselineTurnaroundUs: [400],
        tabBackgrounded: false,
        userCancelled: false,
        transportBlocked: false,
      });

      assert.strictEqual(report.reliability, 'insufficient-samples');
      assert.strictEqual(report.overallGrade, null);
    });

    it('flags unreliable-tab-backgrounded if tab became hidden during measurement', () => {
      const samples = Array.from({ length: 25 }, () => 20);
      const report = buildBufferbloatReport({
        unloadedSamples: samples,
        downloadSamples: samples,
        uploadSamples: samples,
        downloadThroughputMbps: 100,
        uploadThroughputMbps: 20,
        downloadBytes: 1000000,
        uploadBytes: 500000,
        downloadQuotaReached: false,
        uploadQuotaReached: false,
        downloadTurnaroundUs: [400],
        uploadTurnaroundUs: [400],
        baselineTurnaroundUs: [400],
        tabBackgrounded: true, // Tab hidden
        userCancelled: false,
        transportBlocked: false,
      });

      assert.strictEqual(report.reliability, 'unreliable-tab-backgrounded');
      assert.strictEqual(report.overallGrade, null);
    });

    it('flags server-congested when Go server turnaround times exceed 2ms', () => {
      const samples = Array.from({ length: 25 }, () => 20);
      // Turnaround is 5000 us (5 ms) for all samples
      const badTurnaround = Array.from({ length: 25 }, () => 5000);

      const report = buildBufferbloatReport({
        unloadedSamples: samples,
        downloadSamples: samples,
        uploadSamples: samples,
        downloadThroughputMbps: 100,
        uploadThroughputMbps: 20,
        downloadBytes: 1000000,
        uploadBytes: 500000,
        downloadQuotaReached: false,
        uploadQuotaReached: false,
        downloadTurnaroundUs: badTurnaround,
        uploadTurnaroundUs: badTurnaround,
        baselineTurnaroundUs: badTurnaround,
        tabBackgrounded: false,
        userCancelled: false,
        transportBlocked: false,
      });

      assert.strictEqual(report.reliability, 'server-congested');
      assert.strictEqual(report.overallGrade, null);
    });
  });
});
