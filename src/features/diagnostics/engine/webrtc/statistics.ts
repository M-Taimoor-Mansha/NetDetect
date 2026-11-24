/**
 * NetDetect WebRTC Statistics & Mathematical Formulas
 * Phase 2 Stage 2.3
 */

import type { JitterStatistics, PacketLossStatistics, RTTStatistics } from './types.ts';

/**
 * RFC 3550 Interarrival Jitter Estimator
 * Section 6.4.1:
 * D(i-1, i) = (R_i - R_{i-1}) - (S_i - S_{i-1})
 * J_i = J_{i-1} + (|D(i-1, i)| - J_{i-1}) / 16
 *
 * S_i = Sender transmit timestamp of packet i
 * R_i = Receiver arrival timestamp of packet i
 * Constant sender-receiver clock offsets cancel out in the difference.
 */
export class RFC3550JitterEstimator {
  private hasFirst: boolean = false;
  private lastSendTime: number = 0;
  private lastRecvTime: number = 0;
  private jitter: number = 0;
  private maxSpike: number = 0;
  private sampleCount: number = 0;

  public update(sendTimeMs: number, recvTimeMs: number): number {
    if (!this.hasFirst) {
      this.hasFirst = true;
      this.lastSendTime = sendTimeMs;
      this.lastRecvTime = recvTimeMs;
      this.sampleCount = 1;
      return 0;
    }

    const transitDelta = (recvTimeMs - this.lastRecvTime) - (sendTimeMs - this.lastSendTime);
    const d = Math.abs(transitDelta);

    if (d > this.maxSpike) {
      this.maxSpike = d;
    }

    this.jitter = this.jitter + (d - this.jitter) / 16;
    this.lastSendTime = sendTimeMs;
    this.lastRecvTime = recvTimeMs;
    this.sampleCount++;

    return this.jitter;
  }

  public getStatistics(): JitterStatistics {
    return {
      rfc3550JitterMs: Math.round(this.jitter * 100) / 100,
      maxSpikeMs: Math.round(this.maxSpike * 100) / 100,
      samples: this.sampleCount,
    };
  }
}

/**
 * Sequence-based Packet Loss Accounting Tracker
 */
export class SequenceLossTracker {
  private readonly received: Set<number> = new Set();
  private minSeq: number = Infinity;
  private maxSeq: number = -Infinity;
  private lastSeqSeen: number = -1;
  private duplicates: number = 0;
  private outOfOrder: number = 0;

  public record(seq: number): void {
    if (this.received.has(seq)) {
      this.duplicates++;
      return;
    }

    this.received.add(seq);

    if (seq < this.minSeq) this.minSeq = seq;
    if (seq > this.maxSeq) this.maxSeq = seq;

    if (this.lastSeqSeen !== -1 && seq < this.lastSeqSeen) {
      this.outOfOrder++;
    }
    this.lastSeqSeen = seq;
  }

  public getStatistics(expectedCount: number): PacketLossStatistics {
    const receivedCount = this.received.size;
    let expected = expectedCount;

    if (expected <= 0 && this.minSeq !== Infinity && this.maxSeq !== -Infinity) {
      expected = this.maxSeq - this.minSeq + 1;
    }

    const lost = Math.max(0, expected - receivedCount);
    let lossPercent = 0;
    if (expected > 0) {
      lossPercent = Math.round((lost / expected) * 10000) / 100;
    }

    return {
      expected,
      received: receivedCount,
      lost,
      lossPercent,
      duplicates: this.duplicates,
      outOfOrder: this.outOfOrder,
    };
  }
}

/**
 * Computes statistical metrics from RTT latency samples.
 */
export function calculateRTTStats(samples: number[]): RTTStatistics {
  if (samples.length === 0) {
    return {
      min: 0,
      max: 0,
      mean: 0,
      median: 0,
      stddev: 0,
      samples: 0,
    };
  }

  const sorted = [...samples].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[sorted.length - 1];

  const sum = sorted.reduce((acc, val) => acc + val, 0);
  const mean = sum / sorted.length;

  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 0
      ? (sorted[mid - 1] + sorted[mid]) / 2
      : sorted[mid];

  // Standard deviation
  const variance =
    sorted.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / sorted.length;
  const stddev = Math.sqrt(variance);

  return {
    min: Math.round(min * 100) / 100,
    max: Math.round(max * 100) / 100,
    mean: Math.round(mean * 100) / 100,
    median: Math.round(median * 100) / 100,
    stddev: Math.round(stddev * 100) / 100,
    samples: samples.length,
  };
}

