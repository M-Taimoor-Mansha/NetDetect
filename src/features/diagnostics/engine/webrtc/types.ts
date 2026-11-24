/**
 * NetDetect WebRTC DataChannel UDP Diagnostic Engine Types
 * Phase 2 Stage 2.3
 */

export type DiagnosticPhase =
  | 'idle'
  | 'signaling'
  | 'connecting'
  | 'rtt'
  | 'uplink-jitter'
  | 'downlink-jitter'
  | 'complete'
  | 'error'
  | 'aborted';

export type WebRTCTransportType =
  | 'udp-host'
  | 'udp-srflx'
  | 'turn-relay'
  | 'unknown';

export interface WebRTCDiagnosticOptions {
  nodeUrl: string;
  token: string;
  rttProbesCount?: number;      // Default: 15
  uplinkProbesCount?: number;   // Default: 50
  downlinkProbesCount?: number; // Default: 50
  probeIntervalMs?: number;     // Default: 20ms
  timeoutMs?: number;           // Default: 8000ms
  stunServers?: string[];
  signal?: AbortSignal;
  onProgress?: (progress: WebRTCProgressEvent) => void;
}

export interface WebRTCProgressEvent {
  phase: DiagnosticPhase;
  percent: number; // 0 to 100
  currentRttMs?: number;
  currentJitterMs?: number;
  currentLossPercent?: number;
}

export interface RTTStatistics {
  min: number;
  max: number;
  mean: number;
  median: number;
  stddev: number;
  samples: number;
}

export interface JitterStatistics {
  rfc3550JitterMs: number;
  maxSpikeMs: number;
  samples: number;
}

export interface PacketLossStatistics {
  expected: number;
  received: number;
  lost: number;
  lossPercent: number;
  duplicates: number;
  outOfOrder: number;
}

export interface WebRTCDiagnosticResult {
  supported: boolean;
  transportType: WebRTCTransportType;
  isDirectUdp: boolean;
  rtt: RTTStatistics;
  downlinkJitter: JitterStatistics;
  downlinkLoss: PacketLossStatistics;
  uplinkJitter: JitterStatistics;
  uplinkLoss: PacketLossStatistics;
  durationMs: number;
  observationWindowMs: number;
  timestamp: number;
}

