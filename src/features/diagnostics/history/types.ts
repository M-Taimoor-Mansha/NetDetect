/**
 * NetDetect Private Local Diagnostic History Types
 * Phase 2 Stage 2.5
 *
 * Enforces strict privacy boundaries:
 * - No session tokens or cryptographic secrets.
 * - No client IP addresses or identifying network fingerprints.
 * - Versioned schema with migration and corruption safeguards.
 */

import type { ReadinessTier } from '../readiness/types.ts';

export const CURRENT_HISTORY_SCHEMA_VERSION = 1;
export const MAX_HISTORY_RECORDS = 50;
export const LOCAL_STORAGE_HISTORY_KEY = 'netdetect_local_history_v1';

export interface HistoricalMetricsSnapshot {
  downloadMbps: number | null;
  downloadBytes: number | null;
  uploadMbps: number | null;
  uploadBytes: number | null;
  uploadMethod?: 'streaming' | 'pipelined-chunk';
  httpRttMs: number | null;
  webrtcRttMs: number | null;
  downlinkJitterMs: number | null;
  uplinkJitterMs: number | null;
  downlinkLossPercent: number | null;
  uplinkLossPercent: number | null;
  transportType: string;
  isDirectUdp: boolean;
  bufferbloatGrade?: string | null;
  bufferbloatDeltaMs?: number | null;
  bufferbloatReliability?: string | null;
}

export interface HistoricalReadinessSnapshot {
  gamingScore: number | null;
  gamingTier: ReadinessTier;
  videoScore: number | null;
  videoTier: ReadinessTier;
  confidencePercent: number;
}

export interface HistoricalDiagnosticRecord {
  id: string;
  schemaVersion: number;
  timestamp: string; // ISO 8601 string
  displayDate: string; // Formatted date string for local UI display
  nodeEndpoint: string; // Hostname / sanitized URL (never includes query params or auth)
  overallStatus: 'completed' | 'partially-completed';
  metrics: HistoricalMetricsSnapshot;
  readiness: HistoricalReadinessSnapshot;
  limitations: string[];
}

export type ComparisonMetricDirection =
  | 'improved'
  | 'degraded'
  | 'unchanged'
  | 'incomparable';

export interface MetricDifference {
  key: string;
  label: string;
  baselineValue: number | null;
  currentValue: number | null;
  formattedBaseline: string;
  formattedCurrent: string;
  unit: string;
  numericDelta: number | null;
  percentChange: number | null;
  direction: ComparisonMetricDirection;
  isDesirable: boolean; // e.g. lower RTT is improved; higher Mbps is improved
  explanation: string;
}

export interface HistoricalComparisonResult {
  baselineRecord: HistoricalDiagnosticRecord;
  currentRecord: HistoricalDiagnosticRecord;
  elapsedBetween: string;
  metrics: MetricDifference[];
  summary: string;
}

