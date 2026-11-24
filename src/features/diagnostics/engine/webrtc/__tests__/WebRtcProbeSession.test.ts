/**
 * NetDetect Phase 3 Stage 3.1
 * WebRTC Probe Session Unit Tests
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import { WebRtcProbeSession } from '../WebRtcProbeSession.ts';
import { encodeProbe, decodeProbe, MSG_TYPE_RTT_PONG, type RawProbePacket } from '../protocol.ts';

describe('WebRTC Probe Session Manager', () => {
  it('initializes in disconnected and clean state', () => {
    const session = new WebRtcProbeSession();
    assert.strictEqual(session.isConnected(), false);
    assert.strictEqual(session.wasTabBackgrounded(), false);
  });

  it('safely handles stopContinuousProbing when no session is active', () => {
    const session = new WebRtcProbeSession();
    const result = session.stopContinuousProbing();
    assert.strictEqual(result.samples.length, 0);
    assert.strictEqual(result.turnaroundUs.length, 0);
    assert.strictEqual(result.tabBackgrounded, false);
  });

  it('closes cleanly without throwing when not connected', () => {
    const session = new WebRtcProbeSession();
    assert.doesNotThrow(() => {
      session.close();
    });
    assert.strictEqual(session.isConnected(), false);
  });

  it('handles candidate diagnostics safely in disconnected state', async () => {
    const session = new WebRtcProbeSession();
    const diags = await session.getCandidateDiagnostics();
    assert.strictEqual(diags.localCandidateType, 'unknown');
    assert.strictEqual(diags.isDirectUdp, false);
    assert.strictEqual(diags.selectedCandidatePair, 'None');
  });

  it('correctly decodes server turnaround ExtraMetric from MsgTypeRTTPong', () => {
    const pongPacket: RawProbePacket = {
      type: MSG_TYPE_RTT_PONG,
      flags: 0,
      seq: 101,
      sendTimeMs: 1700000000000,
      recvTimeMs: 1700000000015,
      extraMetric: 450, // 450 microseconds turnaround in Go server
      reserved: 0,
    };

    const encoded = encodeProbe(pongPacket);
    const decoded = decodeProbe(encoded);

    assert.ok(decoded !== null);
    assert.strictEqual(decoded.type, MSG_TYPE_RTT_PONG);
    assert.strictEqual(decoded.seq, 101);
    assert.strictEqual(decoded.extraMetric, 450);
  });
});

