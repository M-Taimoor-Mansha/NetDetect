/**
 * NetDetect WebRTC Statistics & Calculations Unit Tests
 * Phase 2 Stage 2.3
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  calculateRTTStats,
  RFC3550JitterEstimator,
  SequenceLossTracker,
} from '../statistics.ts';

describe('WebRTC Statistics & Formulas', () => {
  describe('RFC 3550 Interarrival Jitter Estimator', () => {
    it('returns 0 jitter for initial and uniformly spaced packets', () => {
      const estimator = new RFC3550JitterEstimator();

      // Packet 1: Sent at 0, Received at 20 (delay = 20)
      const j1 = estimator.update(0, 20);
      assert.strictEqual(j1, 0);

      // Packet 2: Sent at 20, Received at 40 (delay = 20, difference = 0)
      const j2 = estimator.update(20, 40);
      assert.strictEqual(j2, 0);

      // Packet 3: Sent at 40, Received at 60 (delay = 20, difference = 0)
      const j3 = estimator.update(40, 60);
      assert.strictEqual(j3, 0);

      const stats = estimator.getStatistics();
      assert.strictEqual(stats.rfc3550JitterMs, 0);
      assert.strictEqual(stats.maxSpikeMs, 0);
      assert.strictEqual(stats.samples, 3);
    });

    it('computes exact RFC 3550 filter smoothing on delay variation', () => {
      const estimator = new RFC3550JitterEstimator();

      // P1: S=0, R=20 (delay = 20)
      estimator.update(0, 20);

      // P2: S=20, R=40 (delay = 20, D=0) -> J=0
      estimator.update(20, 40);

      // P3: S=40, R=76 (delay = 36, D = |36 - 20| = 16)
      // RFC 3550: J = 0 + (16 - 0) / 16 = 1.00
      const j3 = estimator.update(40, 76);
      assert.strictEqual(j3, 1.0);

      // P4: S=60, R=80 (delay = 20, D = |20 - 36| = 16)
      // J = 1.0 + (16 - 1.0) / 16 = 1.0 + 15 / 16 = 1.9375
      const j4 = estimator.update(60, 80);
      assert.strictEqual(j4, 1.9375);

      const stats = estimator.getStatistics();
      assert.strictEqual(stats.rfc3550JitterMs, 1.94);
      assert.strictEqual(stats.maxSpikeMs, 16.0);
    });
  });

  describe('Sequence-based Packet Loss Accounting', () => {
    it('accurately computes 0% loss when all packets arrive in order', () => {
      const tracker = new SequenceLossTracker();
      for (let i = 1; i <= 20; i++) {
        tracker.record(i);
      }

      const stats = tracker.getStatistics(20);
      assert.strictEqual(stats.expected, 20);
      assert.strictEqual(stats.received, 20);
      assert.strictEqual(stats.lost, 0);
      assert.strictEqual(stats.lossPercent, 0);
      assert.strictEqual(stats.outOfOrder, 0);
      assert.strictEqual(stats.duplicates, 0);
    });

    it('detects dropped packets and calculates exact loss percentage', () => {
      const tracker = new SequenceLossTracker();
      // Drop packets 5 and 8 out of 10
      const sequence = [1, 2, 3, 4, 6, 7, 9, 10];
      for (const seq of sequence) {
        tracker.record(seq);
      }

      const stats = tracker.getStatistics(10);
      assert.strictEqual(stats.expected, 10);
      assert.strictEqual(stats.received, 8);
      assert.strictEqual(stats.lost, 2);
      assert.strictEqual(stats.lossPercent, 20.0);
    });

    it('handles out-of-order packets and late arrivals without false loss', () => {
      const tracker = new SequenceLossTracker();
      // Packets arrive reordered: 1, 3, 2, 4
      tracker.record(1);
      tracker.record(3);
      tracker.record(2); // Out-of-order
      tracker.record(4);

      const stats = tracker.getStatistics(4);
      assert.strictEqual(stats.received, 4);
      assert.strictEqual(stats.lost, 0);
      assert.strictEqual(stats.lossPercent, 0);
      assert.strictEqual(stats.outOfOrder, 1);
    });

    it('tracks duplicates without double-counting received packets', () => {
      const tracker = new SequenceLossTracker();
      tracker.record(1);
      tracker.record(2);
      tracker.record(2); // duplicate
      tracker.record(3);

      const stats = tracker.getStatistics(3);
      assert.strictEqual(stats.received, 3);
      assert.strictEqual(stats.duplicates, 1);
    });
  });

  describe('RTT Latency Calculations', () => {
    it('computes min, max, mean, median, and stddev correctly', () => {
      const samples = [10, 20, 30, 40, 50];
      const stats = calculateRTTStats(samples);

      assert.strictEqual(stats.min, 10);
      assert.strictEqual(stats.max, 50);
      assert.strictEqual(stats.mean, 30);
      assert.strictEqual(stats.median, 30);
      assert.strictEqual(stats.samples, 5);
      // Stddev of [10, 20, 30, 40, 50]: variance = (400 + 100 + 0 + 100 + 400) / 5 = 200, stddev = sqrt(200) ≈ 14.14
      assert.strictEqual(stats.stddev, 14.14);
    });

    it('handles empty sample set safely without NaN', () => {
      const stats = calculateRTTStats([]);
      assert.strictEqual(stats.min, 0);
      assert.strictEqual(stats.max, 0);
      assert.strictEqual(stats.mean, 0);
      assert.strictEqual(stats.median, 0);
      assert.strictEqual(stats.stddev, 0);
      assert.strictEqual(stats.samples, 0);
    });
  });
});

