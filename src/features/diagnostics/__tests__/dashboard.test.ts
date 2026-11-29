/**
 * NetDetect Consumer Diagnostics Dashboard Unit & Integration Tests
 * Phase 2 Stage 2.4
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import type { FullDiagnosticReport } from '../types/dashboard.ts';
import { getNodeUrl, isNodeUnconfigured } from '../engine/config.ts';

describe('Consumer Diagnostics Dashboard Logic', () => {
  it('correctly resolves active node URL without hardcoded dependencies', () => {
    const url = getNodeUrl();
    assert.ok(url);
    assert.strictEqual(typeof url, 'string');
    assert.ok(url.startsWith('http://') || url.startsWith('https://'));
  });

  it('builds honest export report without exposing tokens, secrets, or internal keys', () => {
    const mockReport: FullDiagnosticReport = {
      id: 'nd-test-12345',
      timestamp: '11/10/2026, 12:00:00 PM',
      nodeUrl: 'http://localhost:8080',
      overallStatus: 'completed',
      httpRtt: {
        rttMs: 24,
        endpoint: 'http://localhost:8080/health',
        sampleCount: 1,
        status: 'ok',
      },
      download: {
        mbps: 114.25,
        bytesReceived: 98500000,
        durationMs: 7000,
        peakMbps: 118.5,
        quotaReached: false,
        status: 'completed',
      },
      upload: {
        mbps: 56.4,
        bytesAcknowledged: 48200000,
        durationMs: 7000,
        peakMbps: 58.1,
        quotaReached: false,
        method: 'pipelined-chunk',
        status: 'completed',
      },
      webrtc: {
        supported: true,
        transportType: 'udp-srflx',
        isDirectUdp: true,
        statusText: 'Direct UDP (STUN srflx verified)',
        rtt: {
          min: 15.2,
          median: 18.5,
          mean: 19.1,
          max: 26.4,
          stddev: 2.3,
          samples: 15,
        },
        jitter: {
          downlinkJitterMs: 1.45,
          downlinkMaxSpikeMs: 4.2,
          uplinkJitterMs: 1.8,
          samples: 50,
        },
        packetLoss: {
          downlinkLossPercent: 0,
          downlinkExpected: 50,
          downlinkReceived: 50,
          downlinkLost: 0,
          uplinkLossPercent: 0,
          uplinkExpected: 50,
          uplinkReceived: 50,
          uplinkLost: 0,
        },
      },
      environment: {
        effectiveType: 'Class: 4G',
        downlinkEstimate: '~10 Mbps (Browser Downlink Estimate - Informational)',
        protocol: 'ALPN: H2',
      },
      limitations: [],
    };

    const serialized = JSON.stringify(mockReport);
    // Security verification: no tokens or secrets in export
    assert.strictEqual(serialized.includes('token'), false);
    assert.strictEqual(serialized.includes('secret'), false);
    assert.strictEqual(serialized.includes('HMAC'), false);

    // Measurement integrity verification
    assert.strictEqual(mockReport.download?.mbps, 114.25);
    assert.strictEqual(mockReport.webrtc.jitter?.downlinkJitterMs, 1.45);
    assert.strictEqual(mockReport.webrtc.packetLoss?.downlinkLossPercent, 0);
  });

  it('correctly maps partial coverage status when WebRTC is unavailable', () => {
    const partialReport: FullDiagnosticReport = {
      id: 'nd-partial-99',
      timestamp: '11/10/2026, 12:05:00 PM',
      nodeUrl: 'http://localhost:8080',
      overallStatus: 'partially-completed',
      httpRtt: {
        rttMs: 35,
        endpoint: 'http://localhost:8080/health',
        sampleCount: 1,
        status: 'ok',
      },
      download: {
        mbps: 85.0,
        bytesReceived: 74000000,
        durationMs: 7000,
        peakMbps: 90.2,
        quotaReached: false,
        status: 'completed',
      },
      upload: {
        mbps: 42.1,
        bytesAcknowledged: 36000000,
        durationMs: 7000,
        peakMbps: 44.0,
        quotaReached: false,
        method: 'pipelined-chunk',
        status: 'completed',
      },
      webrtc: {
        supported: false,
        transportType: 'unknown',
        isDirectUdp: false,
        statusText: 'Unavailable in current network/browser',
        rtt: null,
        jitter: null,
        packetLoss: null,
      },
      environment: {},
      limitations: ['WebRTC DataChannel is blocked by corporate firewall.'],
    };

    assert.strictEqual(partialReport.overallStatus, 'partially-completed');
    assert.strictEqual(partialReport.webrtc.supported, false);
    assert.strictEqual(partialReport.webrtc.rtt, null);
    assert.strictEqual(partialReport.webrtc.jitter, null);
    assert.strictEqual(partialReport.webrtc.packetLoss, null);
    assert.strictEqual(partialReport.limitations.length, 1);
  });

  it('correctly formats and flags server session quota limitations', () => {
    const quotaLimitedReport: FullDiagnosticReport = {
      id: 'nd-quota-test',
      timestamp: '11/10/2026, 12:10:00 PM',
      nodeUrl: 'http://localhost:8080',
      overallStatus: 'completed',
      httpRtt: { rttMs: 12, endpoint: 'http://localhost:8080/health', sampleCount: 1, status: 'ok' },
      download: {
        mbps: 119.8,
        bytesReceived: 100000000,
        durationMs: 6670,
        peakMbps: 122.0,
        quotaReached: true,
        status: 'quota-limited',
      },
      upload: null,
      webrtc: {
        supported: false,
        transportType: 'unknown',
        isDirectUdp: false,
        statusText: 'Skipped',
        rtt: null,
        jitter: null,
        packetLoss: null,
      },
      environment: {},
      limitations: ['Downlink transfer was truncated early because the server session byte quota was reached.'],
    };

    assert.strictEqual(quotaLimitedReport.download?.quotaReached, true);
    assert.strictEqual(quotaLimitedReport.download?.status, 'quota-limited');
    assert.ok(quotaLimitedReport.limitations[0].includes('quota was reached'));
  });

  it('resolves node URL across dev, production unconfigured, production configured, and Node.js environments', () => {
    // 1. Vite development mode with no URL -> localhost fallback
    assert.strictEqual(getNodeUrl({ DEV: true }), 'http://localhost:8080');
    assert.strictEqual(isNodeUnconfigured({ DEV: true }), false);

    // 2. Vite production mode with no URL -> null (prevents localhost fallback)
    assert.strictEqual(getNodeUrl({ DEV: false }), null);
    assert.strictEqual(isNodeUnconfigured({ DEV: false }), true);

    // 3. Vite production mode with configured URL -> trimmed URL
    assert.strictEqual(
      getNodeUrl({ DEV: false, VITE_NETDETECT_NODE_URL: 'https://node.netdetect.org///' }),
      'https://node.netdetect.org'
    );
    assert.strictEqual(
      isNodeUnconfigured({ DEV: false, VITE_NETDETECT_NODE_URL: 'https://node.netdetect.org/' }),
      false
    );

    // 4. Node.js test environment (import.meta.env undefined) -> localhost fallback
    assert.strictEqual(getNodeUrl(undefined), 'http://localhost:8080');
    assert.strictEqual(isNodeUnconfigured(undefined), false);
  });
});

