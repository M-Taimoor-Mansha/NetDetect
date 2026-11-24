/**
 * NetDetect WebRTC Binary Datagram Protocol
 * Phase 2 Stage 2.3
 */

export const MAGIC_0 = 0x4e; // 'N'
export const MAGIC_1 = 0x44; // 'D'
export const PACKET_SIZE = 32;

export const MSG_TYPE_RTT_PING = 0x01;
export const MSG_TYPE_RTT_PONG = 0x02;
export const MSG_TYPE_UPLINK_PROBE = 0x03;
export const MSG_TYPE_DOWNLINK_PROBE = 0x04;
export const MSG_TYPE_UPLINK_STATS_REQ = 0x05;
export const MSG_TYPE_UPLINK_STATS_RESP = 0x06;

export interface RawProbePacket {
  type: number;
  flags: number;
  seq: number;
  sendTimeMs: number;
  recvTimeMs: number;
  extraMetric: number;
  reserved: number;
}

/**
 * Encodes a probe packet into a 32-byte big-endian ArrayBuffer.
 */
export function encodeProbe(packet: RawProbePacket): ArrayBuffer {
  const buffer = new ArrayBuffer(PACKET_SIZE);
  const view = new DataView(buffer);

  view.setUint8(0, MAGIC_0);
  view.setUint8(1, MAGIC_1);
  view.setUint8(2, packet.type);
  view.setUint8(3, packet.flags);
  view.setUint32(4, packet.seq, false); // big-endian
  view.setBigInt64(8, BigInt(Math.round(packet.sendTimeMs)), false);
  view.setBigInt64(16, BigInt(Math.round(packet.recvTimeMs)), false);
  view.setUint32(24, packet.extraMetric, false);
  view.setUint32(28, packet.reserved, false);

  return buffer;
}

/**
 * Decodes a binary ArrayBuffer into a RawProbePacket.
 */
export function decodeProbe(buffer: ArrayBuffer): RawProbePacket | null {
  if (buffer.byteLength < PACKET_SIZE) {
    return null;
  }

  const view = new DataView(buffer);
  if (view.getUint8(0) !== MAGIC_0 || view.getUint8(1) !== MAGIC_1) {
    return null;
  }

  const type = view.getUint8(2);
  const flags = view.getUint8(3);
  const seq = view.getUint32(4, false);
  const sendTimeMs = Number(view.getBigInt64(8, false));
  const recvTimeMs = Number(view.getBigInt64(16, false));
  const extraMetric = view.getUint32(24, false);
  const reserved = view.getUint32(28, false);

  return {
    type,
    flags,
    seq,
    sendTimeMs,
    recvTimeMs,
    extraMetric,
    reserved,
  };
}

