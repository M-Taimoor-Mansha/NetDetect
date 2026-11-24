/**
 * NetDetect Phase 3 Stage 3.1
 * Bufferbloat Concurrent Orchestration & Integration Unit Tests
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { buildBufferbloatReport } from '../bufferbloatCalculator.ts';

describe('Bufferbloat Concurrent Integration & Lifecycle Tests', () => {
  it('correctly compiles a comprehensive bufferbloat report under saturated conditions', () => {
    // Simulate 30 baseline probes (median 15ms)
    const baseline = Array.from({ length: 30 }, () => 14.5 + Math.random() * 1.0);

    // Simulate 50 download-loaded probes during 350 Mbps saturation (median 22ms -> +7ms delta)
    const download = Array.from({ length: 50 }, () => 21.0 + Math.random() * 2.0);

    // Simulate 50 upload-loaded probes during 40 Mbps saturation (median 26ms -> +11ms delta)
    const upload = Array.from({ length: 50 }, () => 25.0 + Math.random() * 2.0);

    const normalTurnaround = Array.from({ length: 50 }, () => 400); // 400us

    const report = buildBufferbloatReport({
      unloadedSamples: baseline,
      downloadSamples: download,
      uploadSamples: upload,
      downloadThroughputMbps: 350,
      uploadThroughputMbps: 40,
      downloadBytes: 85 * 1024 * 1024,
      uploadBytes: 35 * 1024 * 1024,
      downloadQuotaReached: false,
      uploadQuotaReached: false,
      downloadTurnaroundUs: normalTurnaround,
      uploadTurnaroundUs: normalTurnaround,
      baselineTurnaroundUs: normalTurnaround.slice(0, 30),
      tabBackgrounded: false,
      userCancelled: false,
      transportBlocked: false,
    });

    assert.strictEqual(report.reliability, 'reliable');
    assert.strictEqual(report.overallGrade, 'A');
    assert.ok(report.worstCaseDeltaMs !== null);
    assert.ok(report.worstCaseDeltaMs >= 9 && report.worstCaseDeltaMs <= 13);
    assert.strictEqual(report.downloadPhase?.sampleCount, 50);
    assert.strictEqual(report.uploadPhase?.sampleCount, 50);
  });

  it('marks reliability as quota-exhausted when transfer hits quota limit early', () => {
    const samples = Array.from({ length: 30 }, () => 20);
    const turnaround = Array.from({ length: 30 }, () => 500);

    const report = buildBufferbloatReport({
      unloadedSamples: samples,
      downloadSamples: samples,
      uploadSamples: samples,
      downloadThroughputMbps: 500,
      uploadThroughputMbps: 100,
      downloadBytes: 100 * 1024 * 1024, // Saturated 100 MiB quota
      uploadBytes: 50 * 1024 * 1024,   // Saturated 50 MiB quota
      downloadQuotaReached: true,      // Quota reached
      uploadQuotaReached: false,
      downloadTurnaroundUs: turnaround,
      uploadTurnaroundUs: turnaround,
      baselineTurnaroundUs: turnaround,
      tabBackgrounded: false,
      userCancelled: false,
      transportBlocked: false,
    });

    assert.strictEqual(report.reliability, 'quota-exhausted');
    assert.strictEqual(report.overallGrade, null);
    assert.ok(report.gradeLabel.includes('Quota Truncated'));
  });

  it('marks reliability as cancelled when user aborts measurement midway', () => {
    const report = buildBufferbloatReport({
      unloadedSamples: [15, 16, 17],
      downloadSamples: [],
      uploadSamples: [],
      downloadThroughputMbps: 0,
      uploadThroughputMbps: 0,
      downloadBytes: 50000,
      uploadBytes: 0,
      downloadQuotaReached: false,
      uploadQuotaReached: false,
      downloadTurnaroundUs: [],
      uploadTurnaroundUs: [],
      baselineTurnaroundUs: [],
      tabBackgrounded: false,
      userCancelled: true, // User clicked cancel
      transportBlocked: false,
    });

    assert.strictEqual(report.reliability, 'cancelled');
    assert.strictEqual(report.overallGrade, null);
    assert.strictEqual(report.worstCaseDeltaMs, null);
  });

  it('marks reliability as transport-unavailable when WebRTC connection is blocked by firewall', () => {
    const report = buildBufferbloatReport({
      unloadedSamples: [],
      downloadSamples: [],
      uploadSamples: [],
      downloadThroughputMbps: 200,
      uploadThroughputMbps: 30,
      downloadBytes: 10000000,
      uploadBytes: 2000000,
      downloadQuotaReached: false,
      uploadQuotaReached: false,
      downloadTurnaroundUs: [],
      uploadTurnaroundUs: [],
      baselineTurnaroundUs: [],
      tabBackgrounded: false,
      userCancelled: false,
      transportBlocked: true, // Firewall blocks WebRTC DataChannel
    });

    assert.strictEqual(report.reliability, 'transport-unavailable');
    assert.strictEqual(report.overallGrade, null);
    assert.ok(report.gradeLabel.includes('Transport Unavailable'));
  });

  it('assigns Grade F when worst-case latency delta exceeds 250 ms', () => {
    const baseline = Array.from({ length: 30 }, () => 20);
    // Severe queueing: upload increases RTT by +350 ms
    const uploadLoaded = Array.from({ length: 50 }, () => 370);
    const downloadLoaded = Array.from({ length: 50 }, () => 25);
    const turnaround = Array.from({ length: 50 }, () => 400);

    const report = buildBufferbloatReport({
      unloadedSamples: baseline,
      downloadSamples: downloadLoaded,
      uploadSamples: uploadLoaded,
      downloadThroughputMbps: 100,
      uploadThroughputMbps: 5,
      downloadBytes: 10000000,
      uploadBytes: 2000000,
      downloadQuotaReached: false,
      uploadQuotaReached: false,
      downloadTurnaroundUs: turnaround,
      uploadTurnaroundUs: turnaround,
      baselineTurnaroundUs: turnaround.slice(0, 30),
      tabBackgrounded: false,
      userCancelled: false,
      transportBlocked: false,
    });

    assert.strictEqual(report.reliability, 'reliable');
    assert.strictEqual(report.overallGrade, 'F');
    assert.ok(report.worstCaseDeltaMs !== null && report.worstCaseDeltaMs >= 300);
  });
});
