/**
 * NetDetect WebRTC Binary Protocol Unit Tests
 * Phase 2 Stage 2.3
 */

import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  decodeProbe,
  encodeProbe,
  MSG_TYPE_DOWNLINK_PROBE,
  MSG_TYPE_RTT_PING,
  MSG_TYPE_RTT_PONG,
  MSG_TYPE_UPLINK_PROBE,
  MSG_TYPE_UPLINK_STATS_REQ,
  MSG_TYPE_UPLINK_STATS_RESP,
  PACKET_SIZE,
  type RawProbePacket,
} from '../protocol.ts';

describe('WebRTC Binary Protocol', () => {
  it('correctly encodes and decodes RTT ping packet', () => {
    const original: RawProbePacket = {
      type: MSG_TYPE_RTT_PING,
      flags: 0x01,
      seq: 101,
      sendTimeMs: 1700000001000,
      recvTimeMs: 0,
      extraMetric: 0,
      reserved: 0,
    };

    const encoded = encodeProbe(original);
    assert.strictEqual(encoded.byteLength, PACKET_SIZE);

    const decoded = decodeProbe(encoded);
    assert.ok(decoded);
    assert.strictEqual(decoded.type, MSG_TYPE_RTT_PING);
    assert.strictEqual(decoded.flags, 0x01);
    assert.strictEqual(decoded.seq, 101);
    assert.strictEqual(decoded.sendTimeMs, 1700000001000);
    assert.strictEqual(decoded.recvTimeMs, 0);
  });

  it('correctly encodes and decodes RTT pong echo packet', () => {
    const original: RawProbePacket = {
      type: MSG_TYPE_RTT_PONG,
      flags: 0,
      seq: 101,
      sendTimeMs: 1700000001000,
      recvTimeMs: 1700000001025,
      extraMetric: 0,
      reserved: 0,
    };

    const decoded = decodeProbe(encodeProbe(original));
    assert.ok(decoded);
    assert.strictEqual(decoded.type, MSG_TYPE_RTT_PONG);
    assert.strictEqual(decoded.sendTimeMs, 1700000001000);
    assert.strictEqual(decoded.recvTimeMs, 1700000001025);
  });

  it('correctly encodes all probe message types', () => {
    const types = [
      MSG_TYPE_UPLINK_PROBE,
      MSG_TYPE_DOWNLINK_PROBE,
      MSG_TYPE_UPLINK_STATS_REQ,
      MSG_TYPE_UPLINK_STATS_RESP,
    ];

    for (const t of types) {
      const pkt: RawProbePacket = {
        type: t,
        flags: 0,
        seq: 55,
        sendTimeMs: 100,
        recvTimeMs: 200,
        extraMetric: 300,
        reserved: 0,
      };
      const decoded = decodeProbe(encodeProbe(pkt));
      assert.ok(decoded);
      assert.strictEqual(decoded.type, t);
      assert.strictEqual(decoded.extraMetric, 300);
    }
  });

  it('rejects packets with invalid magic header', () => {
    const valid = encodeProbe({
      type: MSG_TYPE_RTT_PING,
      flags: 0,
      seq: 1,
      sendTimeMs: 0,
      recvTimeMs: 0,
      extraMetric: 0,
      reserved: 0,
    });

    const corrupted = new Uint8Array(valid);
    corrupted[0] = 0x00; // corrupt magic

    const decoded = decodeProbe(corrupted.buffer);
    assert.strictEqual(decoded, null);
  });

  it('rejects short truncated buffers', () => {
    const shortBuffer = new ArrayBuffer(16); // Only 16 bytes, expected 32
    assert.strictEqual(decodeProbe(shortBuffer), null);
  });
});
