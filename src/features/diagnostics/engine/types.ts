/**
 * NetDetect Diagnostic Engine Type Definitions
 * Phase 2 Stage 2.2 - Web Worker Measurement Engine
 */

export type EnginePhase =
  | 'idle'
  | 'discovering'
  | 'session_init'
  | 'download_warmup'
  | 'download_sustained'
  | 'upload_warmup'
  | 'upload_sustained'
  | 'complete'
  | 'aborted'
  | 'error';

export type SpeedTier = 'standard' | 'high' | 'gigabit';

export interface SessionConfig {
  nodeUrl: string;
  token: string;
  maxDownloadBytes: number;
  maxUploadBytes: number;
  maxDurationMs: number;
  expiresInSeconds: number;
}

export interface NodeHealthInfo {
  status: 'ok' | 'degraded' | 'unreachable';
  timestamp: number;
  rttMs: number;
}

export interface ThroughputSample {
  timestamp: number; // performance.now()
  bytesTransferred: number;
  elapsedMs: number;
  instantMbps: number;
  averageMbps: number;
  isWarmup: boolean;
}

export interface EngineProgressEvent {
  phase: EnginePhase;
  currentMbps: number;
  averageMbps: number;
  bytesTransferred: number;
  elapsedMs: number;
  totalDurationMs: number;
  quotaReached: boolean;
  activeWorkers: number;
}

export interface MeasurementResult {
  phase: 'download' | 'upload';
  sustainedMbps: number; // Primary reported metric (excluding warmup)
  averageMbps: number;   // Average over total sustained duration
  peakMbps: number;      // 95th-percentile capped peak
  totalBytes: number;    // Total bytes transferred including warmup
  durationMs: number;    // Total duration in ms
  samples: ThroughputSample[];
  quotaReached: boolean; // Flagged if capped by server session limit
  completedNormally: boolean;
}

export interface DiagnosticsRunResult {
  nodeUrl: string;
  download?: MeasurementResult;
  upload?: MeasurementResult;
  latencyRttMs?: number;
  timestamp: number;
}

export interface DiagnosticsOptions {
  tier?: SpeedTier;
  workerCount?: number;
  warmupDurationMs?: number;
  sustainedDurationMs?: number;
  onProgress?: (progress: EngineProgressEvent) => void;
  signal?: AbortSignal;
}

// ---------------------------------------------------------------------------
// Worker Message Contracts
// ---------------------------------------------------------------------------

export type WorkerInboundMessage =
  | {
      type: 'init';
      workerId: number;
      nodeUrl: string;
      token: string;
      maxBytes: number;
      durationMs: number;
      chunkSize?: number;
    }
  | { type: 'start' }
  | { type: 'stop' };

export type WorkerOutboundMessage =
  | {
      type: 'progress';
      workerId: number;
      bytesDelta: number;
      totalBytes: number;
      timestamp: number;
    }
  | {
      type: 'complete';
      workerId: number;
      totalBytes: number;
      durationMs: number;
      reason: 'normal' | 'quota' | 'timeout' | 'stopped';
    }
  | {
      type: 'error';
      workerId: number;
      error: string;
    };

