/**
 * NetDetect Engine Calculations & Statistics Test Suite
 */

import assert from 'node:assert';
import { describe, it } from 'node:test';
import {
  bytesToBits,
  calculateMbps,
  calculateMovingAverage,
  calculateSustainedThroughput,
  detectQuotaLimitation,
  formatMbps,
} from '../calculations.ts';
import type { ThroughputSample } from '../types.ts';

describe('Calculations & Throughput Engine', () => {
  it('correctly converts bytes to bits', () => {
    assert.strictEqual(bytesToBits(0), 0);
    assert.strictEqual(bytesToBits(1), 8);
    assert.strictEqual(bytesToBits(1024), 8192);
    assert.strictEqual(bytesToBits(125_000_000), 1_000_000_000); // 125 MB = 1 Gigabit
  });

  it('calculates decimal Mbps accurately', () => {
    // 125,000,000 bytes in 1,000ms = 1,000 Mbps (1 Gbps)
    const mbps1G = calculateMbps(125_000_000, 1000);
    assert.strictEqual(mbps1G, 1000);

    // 12,500,000 bytes in 1,000ms = 100 Mbps
    const mbps100M = calculateMbps(12_500_000, 1000);
    assert.strictEqual(mbps100M, 100);

    // 100 MB (104,857,600 bytes) transferred over 7.0s
    // (104857600 * 8) / (7 * 1,000,000) = 838.8608 / 7 = 119.837 Mbps
    const mbps7s = calculateMbps(104_857_600, 7000);
    assert.strictEqual(formatMbps(mbps7s, 2), '119.84');

    // Handles zero bytes or zero duration without NaN or Infinity
    assert.strictEqual(calculateMbps(0, 1000), 0);
    assert.strictEqual(calculateMbps(1000, 0), 0);
    assert.strictEqual(calculateMbps(0, 0), 0);
  });

  it('formats Mbps values consistently', () => {
    assert.strictEqual(formatMbps(123.456), '123.46');
    assert.strictEqual(formatMbps(0), '0.00');
    assert.strictEqual(formatMbps(NaN), '0.00');
    assert.strictEqual(formatMbps(-5), '0.00');
  });

  it('calculates moving average smoothing correctly', () => {
    const samples: ThroughputSample[] = [
      { timestamp: 100, bytesTransferred: 1000, elapsedMs: 100, instantMbps: 10, averageMbps: 10, isWarmup: true },
      { timestamp: 200, bytesTransferred: 3000, elapsedMs: 200, instantMbps: 20, averageMbps: 15, isWarmup: true },
      { timestamp: 300, bytesTransferred: 6000, elapsedMs: 300, instantMbps: 30, averageMbps: 20, isWarmup: true },
      { timestamp: 400, bytesTransferred: 10000, elapsedMs: 400, instantMbps: 40, averageMbps: 25, isWarmup: false },
    ];

    // Window size 3: average of [20, 30, 40] = 30
    const ma3 = calculateMovingAverage(samples, 3);
    assert.strictEqual(ma3, 30);
  });

  it('separates warm-up and computes sustained throughput accurately', () => {
    // Simulate a 7.0s test:
    // - First 2.0s: TCP slow-start ramping from 10 Mbps to 50 Mbps
    // - 2.0s to 7.0s (5.0s sustained): steady at 100 Mbps
    const samples: ThroughputSample[] = [];

    // Baseline initial state at t=0
    samples.push({
      timestamp: 0,
      bytesTransferred: 0,
      elapsedMs: 0,
      instantMbps: 0,
      averageMbps: 0,
      isWarmup: true,
    });

    // Warmup period: 0s to 2.0s (2000ms)
    // 10 MB transferred in warmup
    samples.push({
      timestamp: 1000,
      bytesTransferred: 5_000_000,
      elapsedMs: 1000,
      instantMbps: 40,
      averageMbps: 40,
      isWarmup: true,
    });
    samples.push({
      timestamp: 2000,
      bytesTransferred: 12_500_000, // 100 Mbps reached at end of warmup
      elapsedMs: 2000,
      instantMbps: 60,
      averageMbps: 50,
      isWarmup: true,
    });

    // Sustained period: 2.0s to 7.0s (5000ms elapsed, 12.5 MB/s = 62.5 MB added)
    // Total bytes = 12.5 MB (warmup) + 62.5 MB (sustained) = 75 MB
    samples.push({
      timestamp: 3000,
      bytesTransferred: 25_000_000,
      elapsedMs: 3000,
      instantMbps: 100,
      averageMbps: 66.6,
      isWarmup: false,
    });
    samples.push({
      timestamp: 5000,
      bytesTransferred: 50_000_000,
      elapsedMs: 5000,
      instantMbps: 100,
      averageMbps: 80,
      isWarmup: false,
    });
    samples.push({
      timestamp: 7000,
      bytesTransferred: 75_000_000,
      elapsedMs: 7000,
      instantMbps: 100,
      averageMbps: 85.71,
      isWarmup: false,
    });

    const result = calculateSustainedThroughput(samples, 2000);

    // Sustained throughput should discard the slow-start warmup:
    // Sustained bytes = 75,000,000 - 12,500,000 = 62,500,000 bytes
    // Sustained duration = 7000 - 2000 = 5000ms
    // Sustained Mbps = (62,500,000 * 8) / (5 * 1,000,000) = 100.00 Mbps
    assert.strictEqual(formatMbps(result.sustainedMbps), '100.00');

    // Peak should be 100.00 Mbps
    assert.strictEqual(formatMbps(result.peakMbps), '100.00');

    // Overall average across the whole 7s test (including warmup)
    // (75,000,000 * 8) / (7 * 1,000,000) = 600 / 7 = 85.71 Mbps
    assert.strictEqual(formatMbps(result.averageMbps), '85.71');
  });

  it('detects quota limitation when transfer runs out of bytes early', () => {
    // Case 1: 100 MB quota, 99 MB transferred in 1200ms (on Gigabit) out of planned 7000ms
    const capped = detectQuotaLimitation(99 * 1024 * 1024, 100 * 1024 * 1024, 1200, 7000);
    assert.strictEqual(capped, true);

    // Case 2: Normal completion: 20 MB transferred over full 7000ms (on 25 Mbps DSL)
    const normal = detectQuotaLimitation(20 * 1024 * 1024, 100 * 1024 * 1024, 7000, 7000);
    assert.strictEqual(normal, false);
  });
});
