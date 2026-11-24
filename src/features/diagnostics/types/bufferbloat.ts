/**
 * NetDetect Phase 3 Stage 3.1
 * Loaded Latency & Bufferbloat Type Definitions
 */

export type BufferbloatGrade = 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';

export type BufferbloatReliability =
  | 'reliable'
  | 'insufficient-samples'
  | 'unreliable-tab-backgrounded'
  | 'server-congested'
  | 'transport-unavailable'
  | 'quota-exhausted'
  | 'incomplete-load'
  | 'cancelled'
  | 'failed';

export interface LatencyDistribution {
  minMs: number;
  p25Ms: number;
  medianMs: number; // p50
  p75Ms: number;
  p90Ms: number;
  p95Ms: number;
  maxMs: number;
  validSampleCount: number;
}

export interface BufferbloatDirectionResult {
  loadedLatency: LatencyDistribution;
  deltaLatencyMedianMs: number; // loaded.median - baseline.median (clamped >= 0 for grading)
  rawDeltaMedianMs: number;     // un-clamped raw delta (can be negative due to jitter)
  deltaLatencyP90Ms: number;    // loaded.p90 - baseline.p90
  sustainedThroughputMbps: number;
  sampleCount: number;
  durationMs: number;
  bytesTransferred: number;
  quotaReached: boolean;
  serverCongested: boolean;
  tabBackgrounded: boolean;
}

export interface BufferbloatReport {
  overallGrade: BufferbloatGrade | null;
  gradeLabel: string;
  unloadedLatency: LatencyDistribution;
  downloadPhase: BufferbloatDirectionResult | null;
  uploadPhase: BufferbloatDirectionResult | null;
  worstCaseDeltaMs: number | null; // max(download.deltaLatencyMedianMs, upload.deltaLatencyMedianMs)
  reliability: BufferbloatReliability;
  isHeuristic: true;
  dataTransferredBytes: number;
  timestamp: number;
  summaryExplanation: string;
  limitations: string[];
}

export interface BufferbloatProgressEvent {
  phase:
    | 'idle'
    | 'connecting'
    | 'baseline'
    | 'download_load'
    | 'upload_load'
    | 'evaluating'
    | 'completed'
    | 'failed'
    | 'cancelled';
  percent: number;
  currentRttMs?: number;
  currentDeltaMs?: number;
  phaseLabel: string;
  sampleCount: number;
}

