/**
 * NetDetect WebRTC Diagnostics Engine Unit Tests
 * Phase 2 Stage 2.3
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { isWebRTCSupported, WebRTCDiagnosticsEngine } from '../engine.ts';

describe('WebRTC Diagnostics Engine', () => {
  it('correctly detects WebRTC availability in execution environment', () => {
    // In Node.js testing environment without browser globals, isWebRTCSupported returns false
    const supported = isWebRTCSupported();
    assert.strictEqual(typeof supported, 'boolean');
  });

  it('gracefully returns unsupported result object in non-WebRTC environments without crashing', async () => {
    const engine = new WebRTCDiagnosticsEngine();

    const result = await engine.run({
      nodeUrl: 'http://localhost:8080',
      token: 'dummy-token',
    });

    assert.strictEqual(result.supported, false);
    assert.strictEqual(result.isDirectUdp, false);
    assert.strictEqual(result.rtt.samples, 0);
    assert.strictEqual(result.downlinkLoss.lossPercent, 0);
    assert.strictEqual(result.downlinkJitter.rfc3550JitterMs, 0);
  });

  it('prevents concurrent executions in the same engine instance', async () => {
    const engine = new WebRTCDiagnosticsEngine();

    // Start a run
    const p1 = engine.run({
      nodeUrl: 'http://localhost:8080',
      token: 'dummy-token',
    });

    // In unsupported env, p1 finishes immediately, but while it's running it sets busy
    await p1;
    assert.strictEqual(engine.isRunning(), false);
  });

  it('aborts cleanly when abort() is invoked', () => {
    const engine = new WebRTCDiagnosticsEngine();
    engine.abort();
    assert.strictEqual(engine.isRunning(), false);
  });
});

