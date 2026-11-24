/**
 * NetDetect Consumer Diagnostics Dashboard Types
 * Phase 2 Stage 2.4
 */

import type { WebRTCTransportType } from '../engine/webrtc/types.ts';
import type { BufferbloatReport } from './bufferbloat.ts';

export type DiagnosticRunnerState =
  | 'idle'
  | 'checking-environment'
  | 'connecting'
  | 'creating-session'
  | 'measuring-unloaded-rtt'
  | 'measuring-download'
  | 'measuring-upload'
  | 'establishing-webrtc'
  | 'measuring-webrtc-rtt'
  | 'measuring-jitter-loss'
  | 'finalizing'
  | 'completed'
  | 'cancelled'
  | 'failed'
  | 'partially-completed';

export interface LiveProgressState {
  phase: DiagnosticRunnerState;
  percent: number; // 0 to 100
  phaseLabel: string;
  currentDownloadMbps: number;
  currentUploadMbps: number;
  bytesDownloaded: number;
  bytesUploaded: number;
  currentHttpRttMs?: number;
  currentWebRtcRttMs?: number;
  currentLoadedRttMs?: number;
  currentLoadedDeltaMs?: number;
  currentDownlinkJitterMs?: number;
  currentUplinkJitterMs?: number;
  currentDownlinkLossPercent?: number;
  currentUplinkLossPercent?: number;
}

export interface FullDiagnosticReport {
  id: string;
  timestamp: string; // ISO & formatted string
  nodeUrl: string;
  overallStatus: 'completed' | 'partially-completed' | 'failed' | 'cancelled';

  // HTTP Telemetry
  httpRtt: {
    rttMs: number;
    endpoint: string;
    sampleCount: number;
    status: 'ok' | 'degraded' | 'unreachable';
  };

  // Downlink Throughput
  download: {
    mbps: number;
    bytesReceived: number;
    durationMs: number;
    peakMbps: number;
    quotaReached: boolean;
    status: 'completed' | 'quota-limited' | 'failed' | 'skipped';
  } | null;

  // Uplink Throughput
  upload: {
    mbps: number;
    bytesAcknowledged: number;
    durationMs: number;
    peakMbps: number;
    quotaReached: boolean;
    method: 'streaming' | 'pipelined-chunk';
    status: 'completed' | 'quota-limited' | 'failed' | 'skipped';
  } | null;

  // WebRTC DataChannel UDP Diagnostics
  webrtc: {
    supported: boolean;
    transportType: WebRTCTransportType;
    isDirectUdp: boolean;
    statusText: string;
    rtt: {
      min: number;
      median: number;
      mean: number;
      max: number;
      stddev: number;
      samples: number;
    } | null;
    jitter: {
      downlinkJitterMs: number;
      downlinkMaxSpikeMs: number;
      uplinkJitterMs: number;
      samples: number;
    } | null;
    packetLoss: {
      downlinkLossPercent: number;
      downlinkExpected: number;
      downlinkReceived: number;
      downlinkLost: number;
      uplinkLossPercent: number;
      uplinkExpected: number;
      uplinkReceived: number;
      uplinkLost: number;
    } | null;
  };

  // Bufferbloat & Loaded Latency (Optional In-Depth Diagnostic)
  bufferbloat?: BufferbloatReport | null;

  // Browser Environmental Estimates (Disclosed as Estimates)
  environment: {
    effectiveType?: string;
    downlinkEstimate?: string;
    protocol?: string;
  };

  // Disclaimers & Limitations
  limitations: string[];
}

export interface DiagnosticsErrorState {
  title: string;
  message: string;
  retryAfterSec?: number;
}

