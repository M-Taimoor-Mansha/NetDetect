/**
 * NetDetect Throughput & Statistical Telemetry Calculations
 */

import { ENGINE_CONFIG } from './config.ts';
import type { ThroughputSample } from './types.ts';

/**
 * Converts bytes to bits.
 */
export function bytesToBits(bytes: number): number {
  return bytes * 8;
}

/**
 * Calculates throughput in decimal Megabits per second (Mbps).
 * Formula: (bytes * 8) / (durationMs / 1000 * 1,000,000)
 */
export function calculateMbps(bytes: number, durationMs: number): number {
  if (durationMs <= 0 || bytes <= 0) {
    return 0;
  }
  const bits = bytesToBits(bytes);
  const seconds = durationMs / 1000;
  return bits / (seconds * ENGINE_CONFIG.DECIMAL_MBPS_FACTOR);
}

/**
 * Formats a raw Mbps number into a human-readable string.
 */
export function formatMbps(mbps: number, decimals = 2): string {
  if (isNaN(mbps) || mbps < 0) {
    return '0.00';
  }
  return mbps.toFixed(decimals);
}

/**
 * Computes moving average of recent samples to smooth UI display without hiding real variations.
 */
export function calculateMovingAverage(samples: ThroughputSample[], windowSize = 5): number {
  if (samples.length === 0) return 0;
  const recent = samples.slice(-windowSize);
  const sum = recent.reduce((acc, s) => acc + s.instantMbps, 0);
  return sum / recent.length;
}

/**
 * Evaluates the final sustained throughput, separating the initial warm-up period.
 *
 * Requirements:
 * - Warm-up period (default 2.0s) is discarded from the sustained throughput calculation.
 * - Warm-up bytes are STILL accounted for in total bandwidth metrics and quotas.
 * - 95th percentile filtering prevents reporting single-packet timing artifacts as peak line rate.
 */
export function calculateSustainedThroughput(
  samples: ThroughputSample[],
  warmupDurationMs: number = ENGINE_CONFIG.DEFAULT_WARMUP_MS
): {
  sustainedMbps: number;
  peakMbps: number;
  averageMbps: number;
} {
  if (samples.length === 0) {
    return { sustainedMbps: 0, peakMbps: 0, averageMbps: 0 };
  }

  // 1. Overall average across the entire sample set
  const firstSample = samples[0];
  const lastSample = samples[samples.length - 1];
  const totalDurationMs = lastSample.elapsedMs - firstSample.elapsedMs;
  const totalBytes = lastSample.bytesTransferred;
  const averageMbps = calculateMbps(totalBytes, totalDurationMs);

  // 2. Filter sustained samples (post-warmup)
  const sustainedSamples = samples.filter((s) => s.elapsedMs >= warmupDurationMs);

  if (sustainedSamples.length === 0) {
    // If the test ended during warmup, fallback to overall average
    return {
      sustainedMbps: averageMbps,
      peakMbps: averageMbps,
      averageMbps,
    };
  }

  // Calculate delta throughput across the sustained period
  const sustainedStart = sustainedSamples[0];
  const sustainedEnd = sustainedSamples[sustainedSamples.length - 1];
  const sustainedBytesDelta = sustainedEnd.bytesTransferred - sustainedStart.bytesTransferred;
  const sustainedDurationMs = sustainedEnd.elapsedMs - sustainedStart.elapsedMs;

  const sustainedMbps =
    sustainedDurationMs > 0
      ? calculateMbps(sustainedBytesDelta, sustainedDurationMs)
      : sustainedEnd.instantMbps;

  // 3. Compute 95th percentile peak to exclude transient measurement outliers
  const sortedInstant = sustainedSamples
    .map((s) => s.instantMbps)
    .filter((v) => v > 0)
    .sort((a, b) => a - b);

  let peakMbps = sustainedMbps;
  if (sortedInstant.length > 0) {
    const p95Index = Math.min(
      Math.floor(sortedInstant.length * 0.95),
      sortedInstant.length - 1
    );
    peakMbps = sortedInstant[p95Index];
  }

  return {
    sustainedMbps: Math.max(0, sustainedMbps),
    peakMbps: Math.max(sustainedMbps, peakMbps),
    averageMbps: Math.max(0, averageMbps),
  };
}

/**
 * Detects whether a measurement run was prematurely truncated due to hitting
 * the server's session byte ceiling before completing the planned duration.
 */
export function detectQuotaLimitation(
  totalBytes: number,
  maxAllowedBytes: number,
  elapsedMs: number,
  plannedDurationMs: number
): boolean {
  if (maxAllowedBytes <= 0) return false;
  // If bytes reached 95%+ of quota and elapsed time is less than 90% of planned duration
  const reachedQuota = totalBytes >= maxAllowedBytes * 0.95;
  const endedEarly = elapsedMs < plannedDurationMs * 0.9;
  return reachedQuota && endedEarly;
}
