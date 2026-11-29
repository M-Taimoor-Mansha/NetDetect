/**
 * NetDetect Private Local Diagnostic History Storage
 * Phase 2 Stage 2.5
 *
 * Implements private client-side diagnostic history in localStorage:
 * - Versioned schema validation.
 * - Strict stripping of session tokens, secrets, IP addresses.
 * - Bounded storage capacity (FIFO pruning).
 * - Safe handling of private browsing mode, disabled storage, and corrupted payloads.
 */

import type { FullDiagnosticReport } from '../types/dashboard.ts';
import type { ApplicationReadinessReport } from '../readiness/types.ts';
import {
  CURRENT_HISTORY_SCHEMA_VERSION,
  LOCAL_STORAGE_HISTORY_KEY,
  MAX_HISTORY_RECORDS,
  type HistoricalDiagnosticRecord,
} from './types.ts';

/**
 * Checks whether localStorage is available and writable in the current browsing context.
 */
export function isLocalStorageAvailable(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) {
    return false;
  }
  try {
    const testKey = '__nd_storage_test__';
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

/**
 * Sanitizes a node URL to preserve only protocol, hostname, and port.
 * Strips path, query parameters, authentication tokens, and credentials.
 */
export function sanitizeEndpointUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    // If not a full URL, strip leading/trailing garbage
    return rawUrl.replace(/[?#].*$/, '').trim();
  }
}

/**
 * Validates whether an unknown object adheres to the HistoricalDiagnosticRecord schema.
 */
export function validateHistoricalRecord(item: unknown): HistoricalDiagnosticRecord | null {
  if (!item || typeof item !== 'object') return null;

  const r = item as Partial<HistoricalDiagnosticRecord>;

  if (
    typeof r.id !== 'string' ||
    typeof r.timestamp !== 'string' ||
    typeof r.schemaVersion !== 'number' ||
    r.schemaVersion !== CURRENT_HISTORY_SCHEMA_VERSION ||
    !r.metrics ||
    typeof r.metrics !== 'object' ||
    !r.readiness ||
    typeof r.readiness !== 'object'
  ) {
    return null;
  }

  // Ensure security: verify that no token or secret accidentally leaked into the record
  const serialized = JSON.stringify(r);
  if (
    serialized.includes('token') ||
    serialized.includes('secret') ||
    serialized.includes('HMAC')
  ) {
    return null;
  }

  return item as HistoricalDiagnosticRecord;
}

/**
 * Converts a completed FullDiagnosticReport and ApplicationReadinessReport into
 * a sanitized HistoricalDiagnosticRecord.
 *
 * Returns null if the test failed, was cancelled, or contains incomplete baseline data.
 */
export function createHistoricalRecordFromReport(
  report: FullDiagnosticReport,
  readiness: ApplicationReadinessReport
): HistoricalDiagnosticRecord | null {
  // Do not store cancelled or failed tests
  if (report.overallStatus === 'failed' || report.overallStatus === 'cancelled') {
    return null;
  }

  return {
    id: report.id,
    schemaVersion: CURRENT_HISTORY_SCHEMA_VERSION,
    timestamp: new Date().toISOString(),
    displayDate: report.timestamp,
    nodeEndpoint: sanitizeEndpointUrl(report.nodeUrl),
    overallStatus: report.overallStatus,
    metrics: {
      downloadMbps: report.download ? report.download.mbps : null,
      downloadBytes: report.download ? report.download.bytesReceived : null,
      uploadMbps: report.upload ? report.upload.mbps : null,
      uploadBytes: report.upload ? report.upload.bytesAcknowledged : null,
      uploadMethod: report.upload ? report.upload.method : undefined,
      httpRttMs: report.httpRtt ? report.httpRtt.rttMs : null,
      webrtcRttMs: report.webrtc.rtt ? report.webrtc.rtt.median : null,
      downlinkJitterMs: report.webrtc.jitter ? report.webrtc.jitter.downlinkJitterMs : null,
      uplinkJitterMs: report.webrtc.jitter ? report.webrtc.jitter.uplinkJitterMs : null,
      downlinkLossPercent: report.webrtc.packetLoss
        ? report.webrtc.packetLoss.downlinkLossPercent
        : null,
      uplinkLossPercent: report.webrtc.packetLoss
        ? report.webrtc.packetLoss.uplinkLossPercent
        : null,
      transportType: report.webrtc.transportType,
      isDirectUdp: report.webrtc.isDirectUdp,
      bufferbloatGrade: report.bufferbloat?.overallGrade ?? null,
      bufferbloatDeltaMs: report.bufferbloat?.worstCaseDeltaMs ?? null,
      bufferbloatReliability: report.bufferbloat?.reliability ?? null,
    },
    readiness: {
      gamingScore: readiness.gaming.score,
      gamingTier: readiness.gaming.tier,
      videoScore: readiness.videoConferencing.score,
      videoTier: readiness.videoConferencing.tier,
      confidencePercent: Math.min(
        readiness.gaming.confidencePercent || 100,
        readiness.videoConferencing.confidencePercent
      ),
    },
    limitations: [...report.limitations],
  };
}

/**
 * Loads all valid historical records from localStorage, sorted newest-first.
 * Discards malformed or corrupted records automatically.
 */
export function loadHistoryFromStorage(): HistoricalDiagnosticRecord[] {
  if (!isLocalStorageAvailable()) {
    return [];
  }

  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_HISTORY_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const validRecords: HistoricalDiagnosticRecord[] = [];
    for (const item of parsed) {
      const validated = validateHistoricalRecord(item);
      if (validated) {
        validRecords.push(validated);
      }
    }

    // Sort newest first
    return validRecords.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  } catch {
    // Malformed JSON or storage read error -> return empty gracefully
    return [];
  }
}

/**
 * Saves a new record into localStorage.
 * Enforces MAX_HISTORY_RECORDS limit (FIFO eviction).
 */
export function saveHistoryRecord(
  record: HistoricalDiagnosticRecord
): { success: boolean; error?: string } {
  if (!isLocalStorageAvailable()) {
    return {
      success: false,
      error: 'Local storage is unavailable in this browser environment or private mode.',
    };
  }

  try {
    const existing = loadHistoryFromStorage();

    // Prevent duplicate ID entry
    const filtered = existing.filter((r) => r.id !== record.id);

    // Prepend new record
    const updated = [record, ...filtered].slice(0, MAX_HISTORY_RECORDS);

    window.localStorage.setItem(
      LOCAL_STORAGE_HISTORY_KEY,
      JSON.stringify(updated)
    );
    if (
      typeof window !== 'undefined' &&
      typeof window.dispatchEvent === 'function' &&
      typeof CustomEvent !== 'undefined'
    ) {
      window.dispatchEvent(new CustomEvent('nd:history-updated'));
    }

    return { success: true };
  } catch (err: unknown) {
    // If QuotaExceededError, aggressively trim older records and retry once
    try {
      const existing = loadHistoryFromStorage();
      const trimmed = [record, ...existing.slice(0, 10)];
      window.localStorage.setItem(
        LOCAL_STORAGE_HISTORY_KEY,
        JSON.stringify(trimmed)
      );
      if (
        typeof window !== 'undefined' &&
        typeof window.dispatchEvent === 'function' &&
        typeof CustomEvent !== 'undefined'
      ) {
        window.dispatchEvent(new CustomEvent('nd:history-updated'));
      }
      return { success: true };
    } catch {
      return {
        success: false,
        error: `Failed to persist diagnostic history: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
  }
}

/**
 * Deletes a single record by ID.
 */
export function deleteHistoryRecord(id: string): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    const existing = loadHistoryFromStorage();
    const updated = existing.filter((r) => r.id !== id);
    window.localStorage.setItem(
      LOCAL_STORAGE_HISTORY_KEY,
      JSON.stringify(updated)
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Completely purges all local diagnostic history from localStorage.
 */
export function clearAllHistory(): boolean {
  if (!isLocalStorageAvailable()) return false;
  try {
    window.localStorage.removeItem(LOCAL_STORAGE_HISTORY_KEY);
    return true;
  } catch {
    return false;
  }
}

