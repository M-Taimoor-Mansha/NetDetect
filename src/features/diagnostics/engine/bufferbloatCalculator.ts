/**
 * NetDetect Phase 3 Stage 3.1
 * Bufferbloat Math & Evaluation Engine
 * Evaluates latency-under-load using NetDetect-specific heuristic grading referencing RFC 8290 / CAKE principles.
 */

import type {
  BufferbloatGrade,
  BufferbloatReliability,
  BufferbloatReport,
  BufferbloatDirectionResult,
  LatencyDistribution,
} from '../types/bufferbloat.ts';

export const MIN_VALID_SAMPLES = 15;
export const SERVER_CONGESTION_THRESHOLD_MS = 2.0;
export const SERVER_CONGESTION_PERCENT_LIMIT = 20.0;

/**
 * Computes the requested percentile (0 to 100) from an array of numeric values
 * using linear interpolation between closest ranks (NIST method).
 */
export function calculatePercentile(values: number[], percentile: number): number {
  if (!values || values.length === 0) return 0;
  if (percentile <= 0) return values[0];
  if (percentile >= 100) return values[values.length - 1];

  // Filter out any NaN, Infinity, or negative values
  const valid = values
    .filter((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0)
    .sort((a, b) => a - b);

  if (valid.length === 0) return 0;
  if (valid.length === 1) return valid[0];

  const rank = (percentile / 100) * (valid.length - 1);
  const lowerIndex = Math.floor(rank);
  const upperIndex = Math.ceil(rank);
  const weight = rank - lowerIndex;

  if (lowerIndex === upperIndex) {
    return valid[lowerIndex];
  }

  return valid[lowerIndex] * (1 - weight) + valid[upperIndex] * weight;
}

/**
 * Computes min, max, median (p50), and percentiles (p25, p75, p90, p95)
 * for a series of RTT latency measurements.
 */
export function calculateLatencyDistribution(samples: number[]): LatencyDistribution {
  const valid = (samples || [])
    .filter((s) => typeof s === 'number' && Number.isFinite(s) && s >= 0)
    .sort((a, b) => a - b);

  if (valid.length === 0) {
    return {
      minMs: 0,
      p25Ms: 0,
      medianMs: 0,
      p75Ms: 0,
      p90Ms: 0,
      p95Ms: 0,
      maxMs: 0,
      validSampleCount: 0,
    };
  }

  return {
    minMs: valid[0],
    p25Ms: calculatePercentile(valid, 25),
    medianMs: calculatePercentile(valid, 50),
    p75Ms: calculatePercentile(valid, 75),
    p90Ms: calculatePercentile(valid, 90),
    p95Ms: calculatePercentile(valid, 95),
    maxMs: valid[valid.length - 1],
    validSampleCount: valid.length,
  };
}

/**
 * Evaluates RTT delta between loaded state and baseline unloaded state.
 * Preserves raw delta (which may be negative due to wireless jitter or route fluctuations),
 * but clamps displayDeltaMs to >= 0 for grading calculation.
 */
export function calculateRttDelta(
  loadedMedian: number,
  baselineMedian: number
): { rawDeltaMs: number; displayDeltaMs: number } {
  if (
    !Number.isFinite(loadedMedian) ||
    !Number.isFinite(baselineMedian) ||
    loadedMedian <= 0 ||
    baselineMedian <= 0
  ) {
    return { rawDeltaMs: 0, displayDeltaMs: 0 };
  }

  const rawDeltaMs = loadedMedian - baselineMedian;
  const displayDeltaMs = Math.max(0, rawDeltaMs);

  return {
    rawDeltaMs,
    displayDeltaMs,
  };
}

/**
 * Analyzes server turnaround times (recorded in microseconds) from probe packets.
 * Turnaround time is measured strictly within the same server clock domain (tx - rx).
 * If server processing exceeds 2.0 ms for > 20% of samples, server congestion is flagged.
 */
export function analyzeServerCongestion(turnaroundUsList: number[]): {
  serverCongested: boolean;
  maxTurnaroundMs: number;
  congestedSamplePercent: number;
} {
  if (!turnaroundUsList || turnaroundUsList.length === 0) {
    return { serverCongested: false, maxTurnaroundMs: 0, congestedSamplePercent: 0 };
  }

  const valid = turnaroundUsList.filter((us) => typeof us === 'number' && Number.isFinite(us) && us >= 0);
  if (valid.length === 0) {
    return { serverCongested: false, maxTurnaroundMs: 0, congestedSamplePercent: 0 };
  }

  const turnaroundMsList = valid.map((us) => us / 1000);
  const maxTurnaroundMs = Math.max(...turnaroundMsList);
  const congestedCount = turnaroundMsList.filter((ms) => ms > SERVER_CONGESTION_THRESHOLD_MS).length;
  const congestedSamplePercent = (congestedCount / turnaroundMsList.length) * 100;

  return {
    serverCongested: congestedSamplePercent > SERVER_CONGESTION_PERCENT_LIMIT,
    maxTurnaroundMs,
    congestedSamplePercent,
  };
}

/**
 * Evaluates NetDetect-specific heuristic Bufferbloat grade.
 *
 * Grade Thresholds (based on worst-case deltaRTT = max(downloadDelta, uploadDelta)):
 * - A+: <= 5 ms
 * - A:  > 5 ms and <= 15 ms
 * - B:  > 15 ms and <= 40 ms
 * - C:  > 40 ms and <= 100 ms
 * - D:  > 100 ms and <= 250 ms
 * - F:  > 250 ms
 *
 * Requirements:
 * - If reliability is NOT 'reliable', grade is null.
 */
export function evaluateBufferbloatGrade(
  worstCaseDeltaMs: number,
  reliability: BufferbloatReliability
): {
  grade: BufferbloatGrade | null;
  gradeLabel: string;
  explanation: string;
} {
  if (reliability !== 'reliable') {
    switch (reliability) {
      case 'insufficient-samples':
        return {
          grade: null,
          gradeLabel: 'Insufficient Samples',
          explanation: `Fewer than ${MIN_VALID_SAMPLES} valid probe samples were recorded under load. Bufferbloat cannot be graded accurately.`,
        };
      case 'unreliable-tab-backgrounded':
        return {
          grade: null,
          gradeLabel: 'Unreliable (Background Tab)',
          explanation: 'The browser tab was hidden or suspended during measurement, which causes operating system background throttling and inflated latency.',
        };
      case 'server-congested':
        return {
          grade: null,
          gradeLabel: 'Server Congested',
          explanation: 'The measurement server experienced internal CPU turnaround spikes (>2.0 ms) during test execution. Test results cannot confirm network queueing.',
        };
      case 'transport-unavailable':
        return {
          grade: null,
          gradeLabel: 'Transport Unavailable',
          explanation: 'WebRTC DataChannel UDP transport was blocked or disconnected by a firewall. Loaded latency could not be probed.',
        };
      case 'quota-exhausted':
        return {
          grade: null,
          gradeLabel: 'Quota Truncated',
          explanation: 'Server session byte quota was reached before full saturation was sustained. The measurement is partial.',
        };
      case 'incomplete-load':
        return {
          grade: null,
          gradeLabel: 'Incomplete Load',
          explanation: 'Traffic saturation was interrupted before sufficient latency probes could be gathered.',
        };
      case 'cancelled':
        return {
          grade: null,
          gradeLabel: 'Cancelled',
          explanation: 'Measurement was cancelled by user.',
        };
      case 'failed':
      default:
        return {
          grade: null,
          gradeLabel: 'Test Failed',
          explanation: 'An unexpected network error interrupted loaded latency diagnostics.',
        };
    }
  }

  if (!Number.isFinite(worstCaseDeltaMs) || worstCaseDeltaMs < 0) {
    return {
      grade: null,
      gradeLabel: 'Indeterminate',
      explanation: 'Invalid latency delta encountered.',
    };
  }

  if (worstCaseDeltaMs <= 5) {
    return {
      grade: 'A+',
      gradeLabel: 'Grade A+ (Excellent Queue Management)',
      explanation: `Loaded latency increased by only +${worstCaseDeltaMs.toFixed(1)} ms. Smart Queue Management (e.g. CAKE or FQ-CoDel) is active and keeping buffers empty.`,
    };
  }

  if (worstCaseDeltaMs <= 15) {
    return {
      grade: 'A',
      gradeLabel: 'Grade A (Very Good)',
      explanation: `Loaded latency increased by +${worstCaseDeltaMs.toFixed(1)} ms. Real-time traffic, gaming, and video calls remain smooth during heavy household use.`,
    };
  }

  if (worstCaseDeltaMs <= 40) {
    return {
      grade: 'B',
      gradeLabel: 'Grade B (Moderate Buffering)',
      explanation: `Loaded latency increased by +${worstCaseDeltaMs.toFixed(1)} ms. Minor lag may be noticeable in competitive games during large downloads or uploads.`,
    };
  }

  if (worstCaseDeltaMs <= 100) {
    return {
      grade: 'C',
      gradeLabel: 'Grade C (Noticeable Bufferbloat)',
      explanation: `Loaded latency increased by +${worstCaseDeltaMs.toFixed(1)} ms. Network buffers are accumulating packets under load, which can cause gaming jitter and voice hiccups.`,
    };
  }

  if (worstCaseDeltaMs <= 250) {
    return {
      grade: 'D',
      gradeLabel: 'Grade D (Severe Bufferbloat)',
      explanation: `Loaded latency increased by +${worstCaseDeltaMs.toFixed(1)} ms. Queueing delay is substantial; video calls are likely to stutter or freeze when downloads or uploads occur.`,
    };
  }

  return {
    grade: 'F',
    gradeLabel: 'Grade F (Catastrophic Bufferbloat)',
    explanation: `Loaded latency increased by +${worstCaseDeltaMs.toFixed(1)} ms under load. Excessive queueing in router or modem FIFO buffers causes extreme latency spikes.`,
  };
}

/**
 * Builds a complete BufferbloatReport given baseline, download, and upload measurement data.
 */
export function buildBufferbloatReport(params: {
  unloadedSamples: number[];
  downloadSamples: number[];
  uploadSamples: number[];
  downloadThroughputMbps: number;
  uploadThroughputMbps: number;
  downloadBytes: number;
  uploadBytes: number;
  downloadQuotaReached: boolean;
  uploadQuotaReached: boolean;
  downloadTurnaroundUs: number[];
  uploadTurnaroundUs: number[];
  baselineTurnaroundUs: number[];
  tabBackgrounded: boolean;
  userCancelled: boolean;
  transportBlocked: boolean;
}): BufferbloatReport {
  const timestamp = Date.now();
  const limitations: string[] = [
    'NetDetect Bufferbloat evaluation uses application-level WebRTC DataChannel (SCTP/UDP) RTT, not kernel ICMP ping.',
    'Grading scale is a NetDetect-specific heuristic referencing RFC 8290 / CAKE principles.',
    'Results reflect measured latency increase under test conditions; they do not prove a specific hardware or ISP fault.',
  ];

  const unloadedLatency = calculateLatencyDistribution(params.unloadedSamples);

  let reliability: BufferbloatReliability = 'reliable';

  if (params.userCancelled) {
    reliability = 'cancelled';
  } else if (params.transportBlocked) {
    reliability = 'transport-unavailable';
  } else if (params.tabBackgrounded) {
    reliability = 'unreliable-tab-backgrounded';
    limitations.push('Browser tab was hidden during testing, introducing OS thread scheduling jitter.');
  } else if (
    unloadedLatency.validSampleCount < MIN_VALID_SAMPLES ||
    params.downloadSamples.length < MIN_VALID_SAMPLES ||
    params.uploadSamples.length < MIN_VALID_SAMPLES
  ) {
    reliability = 'insufficient-samples';
    limitations.push(
      `Fewer than ${MIN_VALID_SAMPLES} valid probe samples were collected in one or more phases.`
    );
  } else {
    // Check server turnaround time for baseline, download, and upload
    const allTurnaround = [
      ...params.baselineTurnaroundUs,
      ...params.downloadTurnaroundUs,
      ...params.uploadTurnaroundUs,
    ];
    const serverCheck = analyzeServerCongestion(allTurnaround);
    if (serverCheck.serverCongested) {
      reliability = 'server-congested';
      limitations.push(
        `Server processing delay exceeded ${SERVER_CONGESTION_THRESHOLD_MS} ms across ${serverCheck.congestedSamplePercent.toFixed(1)}% of probes.`
      );
    } else if (params.downloadQuotaReached || params.uploadQuotaReached) {
      reliability = 'quota-exhausted';
      limitations.push('Server session byte quota was reached, truncating saturation early.');
    }
  }

  // Calculate download phase results
  let downloadPhase: BufferbloatDirectionResult | null = null;
  if (params.downloadSamples.length > 0) {
    const loaded = calculateLatencyDistribution(params.downloadSamples);
    const { rawDeltaMs, displayDeltaMs } = calculateRttDelta(loaded.medianMs, unloadedLatency.medianMs);
    const deltaP90 = Math.max(0, loaded.p90Ms - unloadedLatency.p90Ms);
    const srvCheck = analyzeServerCongestion(params.downloadTurnaroundUs);

    downloadPhase = {
      loadedLatency: loaded,
      deltaLatencyMedianMs: displayDeltaMs,
      rawDeltaMedianMs: rawDeltaMs,
      deltaLatencyP90Ms: deltaP90,
      sustainedThroughputMbps: params.downloadThroughputMbps,
      sampleCount: loaded.validSampleCount,
      durationMs: 7000,
      bytesTransferred: params.downloadBytes,
      quotaReached: params.downloadQuotaReached,
      serverCongested: srvCheck.serverCongested,
      tabBackgrounded: params.tabBackgrounded,
    };
  }

  // Calculate upload phase results
  let uploadPhase: BufferbloatDirectionResult | null = null;
  if (params.uploadSamples.length > 0) {
    const loaded = calculateLatencyDistribution(params.uploadSamples);
    const { rawDeltaMs, displayDeltaMs } = calculateRttDelta(loaded.medianMs, unloadedLatency.medianMs);
    const deltaP90 = Math.max(0, loaded.p90Ms - unloadedLatency.p90Ms);
    const srvCheck = analyzeServerCongestion(params.uploadTurnaroundUs);

    uploadPhase = {
      loadedLatency: loaded,
      deltaLatencyMedianMs: displayDeltaMs,
      rawDeltaMedianMs: rawDeltaMs,
      deltaLatencyP90Ms: deltaP90,
      sustainedThroughputMbps: params.uploadThroughputMbps,
      sampleCount: loaded.validSampleCount,
      durationMs: 7000,
      bytesTransferred: params.uploadBytes,
      quotaReached: params.uploadQuotaReached,
      serverCongested: srvCheck.serverCongested,
      tabBackgrounded: params.tabBackgrounded,
    };
  }

  // Worst-case delta
  let worstCaseDeltaMs: number | null = null;
  if (downloadPhase && uploadPhase && reliability === 'reliable') {
    worstCaseDeltaMs = Math.max(downloadPhase.deltaLatencyMedianMs, uploadPhase.deltaLatencyMedianMs);
  }

  const { grade, gradeLabel, explanation } = evaluateBufferbloatGrade(
    worstCaseDeltaMs ?? 0,
    reliability
  );

  return {
    overallGrade: grade,
    gradeLabel,
    unloadedLatency,
    downloadPhase,
    uploadPhase,
    worstCaseDeltaMs,
    reliability,
    isHeuristic: true,
    dataTransferredBytes: params.downloadBytes + params.uploadBytes,
    timestamp,
    summaryExplanation: explanation,
    limitations,
  };
}

