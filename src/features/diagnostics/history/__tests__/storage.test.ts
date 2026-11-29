/**
 * NetDetect Local History Storage Unit Tests
 * Phase 2 Stage 2.5
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert';
import {
  clearAllHistory,
  createHistoricalRecordFromReport,
  deleteHistoryRecord,
  isLocalStorageAvailable,
  loadHistoryFromStorage,
  sanitizeEndpointUrl,
  saveHistoryRecord,
  validateHistoricalRecord,
} from '../storage.ts';
import {
  CURRENT_HISTORY_SCHEMA_VERSION,
  LOCAL_STORAGE_HISTORY_KEY,
  MAX_HISTORY_RECORDS,
  type HistoricalDiagnosticRecord,
} from '../types.ts';
import type { FullDiagnosticReport } from '../../types/dashboard.ts';
import type { ApplicationReadinessReport } from '../../readiness/types.ts';

// In-memory localStorage mock for headless node environment
class MockLocalStorage {
  private store = new Map<string, string>();
  public shouldThrowOnSet = false;

  public getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  public setItem(key: string, value: string): void {
    if (this.shouldThrowOnSet) {
      throw new Error('QuotaExceededError: storage capacity exceeded');
    }
    this.store.set(key, value);
  }

  public removeItem(key: string): void {
    this.store.delete(key);
  }

  public clear(): void {
    this.store.clear();
  }
}

describe('Private Local Diagnostic History Storage', () => {
  let mockStorage: MockLocalStorage;

  beforeEach(() => {
    mockStorage = new MockLocalStorage();
    (globalThis as unknown as { window: { localStorage: MockLocalStorage } }).window = {
      localStorage: mockStorage,
    };
  });

  afterEach(() => {
    mockStorage.clear();
  });

  it('detects localStorage availability correctly', () => {
    assert.strictEqual(isLocalStorageAvailable(), true);
  });

  it('sanitizes node URL to host only without query parameters or credentials', () => {
    const raw = 'http://test-user:secret-token@measure-node.internal:8080/api/v1/session?token=abc123xyz';
    const sanitized = sanitizeEndpointUrl(raw);
    assert.strictEqual(sanitized, 'http://measure-node.internal:8080');
    assert.strictEqual(sanitized.includes('token'), false);
    assert.strictEqual(sanitized.includes('secret'), false);
  });

  it('rejects records containing session tokens or cryptographic secrets', () => {
    const validRecord: HistoricalDiagnosticRecord = {
      id: 'nd-rec-1',
      schemaVersion: CURRENT_HISTORY_SCHEMA_VERSION,
      timestamp: new Date().toISOString(),
      displayDate: '11/10/2026, 1:00 PM',
      nodeEndpoint: 'http://localhost:8080',
      overallStatus: 'completed',
      metrics: {
        downloadMbps: 100,
        downloadBytes: 80000000,
        uploadMbps: 50,
        uploadBytes: 40000000,
        httpRttMs: 15,
        webrtcRttMs: 12,
        downlinkJitterMs: 1.0,
        uplinkJitterMs: 1.2,
        downlinkLossPercent: 0,
        uplinkLossPercent: 0,
        transportType: 'udp-srflx',
        isDirectUdp: true,
      },
      readiness: {
        gamingScore: 92,
        gamingTier: 'excellent',
        videoScore: 90,
        videoTier: 'excellent',
        confidencePercent: 100,
      },
      limitations: [],
    };

    assert.ok(validateHistoricalRecord(validRecord) !== null);

    // Contaminate with a leaked token
    const leaked = {
      ...validRecord,
      metrics: {
        ...validRecord.metrics,
        leak: 'session_token_abc',
      },
    };
    assert.strictEqual(validateHistoricalRecord(leaked), null);
  });

  it('never stores cancelled or failed diagnostic runs', () => {
    const cancelledReport: FullDiagnosticReport = {
      id: 'nd-cancel-1',
      timestamp: '11/10/2026',
      nodeUrl: 'http://localhost:8080',
      overallStatus: 'cancelled',
      httpRtt: { rttMs: 20, endpoint: '/health', sampleCount: 1, status: 'ok' },
      download: null,
      upload: null,
      webrtc: {
        supported: false,
        transportType: 'unknown',
        isDirectUdp: false,
        statusText: 'Cancelled',
        rtt: null,
        jitter: null,
        packetLoss: null,
      },
      environment: {},
      limitations: [],
    };

    const dummyReadiness: ApplicationReadinessReport = {
      gaming: {
        application: 'gaming',
        title: 'Gaming',
        score: null,
        tier: 'insufficient-data',
        tierLabel: 'N/A',
        tierDescription: '',
        confidencePercent: 0,
        factors: [],
        limitations: [],
        isHeuristic: true,
      },
      videoConferencing: {
        application: 'video-conferencing',
        title: 'Video',
        score: null,
        tier: 'insufficient-data',
        tierLabel: 'N/A',
        tierDescription: '',
        confidencePercent: 0,
        factors: [],
        limitations: [],
        isHeuristic: true,
      },
      evaluatedAt: new Date().toISOString(),
      unmeasuredCapabilities: [],
    };

    const record = createHistoricalRecordFromReport(cancelledReport, dummyReadiness);
    assert.strictEqual(record, null);
  });

  it('persists and loads records, enforcing MAX_HISTORY_RECORDS FIFO pruning', () => {
    for (let i = 1; i <= 60; i++) {
      const record: HistoricalDiagnosticRecord = {
        id: `rec-${i}`,
        schemaVersion: CURRENT_HISTORY_SCHEMA_VERSION,
        timestamp: new Date(Date.now() + i * 1000).toISOString(),
        displayDate: `11/10/2026 ${i}`,
        nodeEndpoint: 'http://localhost:8080',
        overallStatus: 'completed',
        metrics: {
          downloadMbps: 50 + i,
          downloadBytes: 1000000,
          uploadMbps: 20 + i,
          uploadBytes: 500000,
          httpRttMs: 15,
          webrtcRttMs: 12,
          downlinkJitterMs: 1.0,
          uplinkJitterMs: 1.0,
          downlinkLossPercent: 0,
          uplinkLossPercent: 0,
          transportType: 'udp-srflx',
          isDirectUdp: true,
        },
        readiness: {
          gamingScore: 80,
          gamingTier: 'good',
          videoScore: 85,
          videoTier: 'good',
          confidencePercent: 100,
        },
        limitations: [],
      };
      saveHistoryRecord(record);
    }

    const loaded = loadHistoryFromStorage();
    assert.strictEqual(loaded.length, MAX_HISTORY_RECORDS);
    // Newest record (rec-60) should be at index 0
    assert.strictEqual(loaded[0].id, 'rec-60');
  });

  it('deletes individual records and purges entire history cleanly', () => {
    const record: HistoricalDiagnosticRecord = {
      id: 'target-record',
      schemaVersion: CURRENT_HISTORY_SCHEMA_VERSION,
      timestamp: new Date().toISOString(),
      displayDate: '11/10/2026',
      nodeEndpoint: 'http://localhost:8080',
      overallStatus: 'completed',
      metrics: {
        downloadMbps: 88,
        downloadBytes: 1000000,
        uploadMbps: 44,
        uploadBytes: 500000,
        httpRttMs: 10,
        webrtcRttMs: 9,
        downlinkJitterMs: 0.5,
        uplinkJitterMs: 0.5,
        downlinkLossPercent: 0,
        uplinkLossPercent: 0,
        transportType: 'udp-srflx',
        isDirectUdp: true,
      },
      readiness: {
        gamingScore: 95,
        gamingTier: 'excellent',
        videoScore: 92,
        videoTier: 'excellent',
        confidencePercent: 100,
      },
      limitations: [],
    };

    saveHistoryRecord(record);
    assert.strictEqual(loadHistoryFromStorage().length, 1);

    // Delete target
    deleteHistoryRecord('target-record');
    assert.strictEqual(loadHistoryFromStorage().length, 0);

    // Add again and clear all
    saveHistoryRecord(record);
    assert.strictEqual(loadHistoryFromStorage().length, 1);
    clearAllHistory();
    assert.strictEqual(loadHistoryFromStorage().length, 0);
  });

  it('handles corrupted localStorage JSON gracefully without throwing', () => {
    mockStorage.setItem(LOCAL_STORAGE_HISTORY_KEY, 'invalid-json{{{corrupted');
    const records = loadHistoryFromStorage();
    assert.deepStrictEqual(records, []);
  });

  it('dispatches nd:history-updated when browser event APIs exist and stays safe in Node-only environments', () => {
    const win = (globalThis as unknown as { window: Record<string, unknown> }).window;
    const origDispatch = win.dispatchEvent;
    const origCustomEvent = (globalThis as unknown as { CustomEvent?: unknown }).CustomEvent;

    try {
      // 1. Node-only environment without dispatchEvent / CustomEvent -> no throw
      delete win.dispatchEvent;
      const r1: HistoricalDiagnosticRecord = {
        id: 'nd-event-1',
        schemaVersion: CURRENT_HISTORY_SCHEMA_VERSION,
        timestamp: new Date().toISOString(),
        displayDate: 'Today',
        nodeEndpoint: 'http://localhost:8080',
        overallStatus: 'completed',
        metrics: {
          downloadMbps: 100,
          downloadBytes: 1000000,
          uploadMbps: 50,
          uploadBytes: 500000,
          httpRttMs: 12,
          webrtcRttMs: 14,
          downlinkJitterMs: 1,
          uplinkJitterMs: 1,
          downlinkLossPercent: 0,
          uplinkLossPercent: 0,
          transportType: 'udp-srflx',
          isDirectUdp: true,
        },
        readiness: {
          gamingScore: 95,
          gamingTier: 'excellent',
          videoScore: 95,
          videoTier: 'excellent',
          confidencePercent: 100,
        },
        limitations: [],
      };
      const resNoEvent = saveHistoryRecord(r1);
      assert.strictEqual(resNoEvent.success, true);

      // 2. Browser environment with dispatchEvent & CustomEvent -> dispatches once per save
      const dispatchedTypes: string[] = [];
      (globalThis as unknown as { CustomEvent: unknown }).CustomEvent = class MockCustomEvent {
        type: string;
        constructor(type: string) {
          this.type = type;
        }
      };
      win.dispatchEvent = (ev: { type: string }) => {
        dispatchedTypes.push(ev.type);
        return true;
      };

      const resWithEvent = saveHistoryRecord({ ...r1, id: 'nd-event-2' });
      const resWithEvent2 = saveHistoryRecord({ ...r1, id: 'nd-event-3' });
      assert.strictEqual(resWithEvent.success, true);
      assert.strictEqual(resWithEvent2.success, true);
      assert.deepStrictEqual(dispatchedTypes, ['nd:history-updated', 'nd:history-updated']);
    } finally {
      if (origDispatch === undefined) {
        delete win.dispatchEvent;
      } else {
        win.dispatchEvent = origDispatch;
      }
      if (origCustomEvent === undefined) {
        delete (globalThis as unknown as { CustomEvent?: unknown }).CustomEvent;
      } else {
        (globalThis as unknown as { CustomEvent: unknown }).CustomEvent = origCustomEvent;
      }
    }
  });
});

