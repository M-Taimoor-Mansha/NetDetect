package webrtc

import (
	"encoding/binary"
	"errors"
)

// Magic bytes identifying NetDetect diagnostic UDP datagrams
const (
	MagicByte0 byte = 0x4E // 'N'
	MagicByte1 byte = 0x44 // 'D'
	PacketSize      = 32   // Exact 32-byte datagram size
)

// Message types
const (
	MsgTypeRTTPing           byte = 0x01 // Client -> Server: RTT measurement ping
	MsgTypeRTTPong           byte = 0x02 // Server -> Client: RTT measurement pong echo
	MsgTypeUplinkProbe       byte = 0x03 // Client -> Server: Uplink jitter & loss probe
	MsgTypeDownlinkProbe     byte = 0x04 // Server -> Client: Downlink jitter & loss probe
	MsgTypeUplinkStatsReq    byte = 0x05 // Client -> Server: Request summary of uplink stats
	MsgTypeUplinkStatsResp   byte = 0x06 // Server -> Client: Uplink loss & jitter summary
)

var (
	ErrPacketTooShort   = errors.New("datagram shorter than minimum NetDetect packet size")
	ErrInvalidMagic     = errors.New("invalid NetDetect packet magic header")
	ErrUnknownMsgType   = errors.New("unknown NetDetect message type")
)

// ProbePacket represents a binary diagnostic probe transmitted over the DataChannel.
type ProbePacket struct {
	Type        byte
	Flags       byte
	Seq         uint32
	SendTimeMs  int64  // Monotonic milliseconds
	RecvTimeMs  int64  // Echo or receiver timestamp
	ExtraMetric uint32 // E.g. Jitter in micro-units or packets count
	Reserved    uint32
}

// Encode serializes the probe packet into a 32-byte big-endian binary slice.
func (p *ProbePacket) Encode() []byte {
	buf := make([]byte, PacketSize)
	buf[0] = MagicByte0
	buf[1] = MagicByte1
	buf[2] = p.Type
	buf[3] = p.Flags
	binary.BigEndian.PutUint32(buf[4:8], p.Seq)
	binary.BigEndian.PutUint64(buf[8:16], uint64(p.SendTimeMs))
	binary.BigEndian.PutUint64(buf[16:24], uint64(p.RecvTimeMs))
	binary.BigEndian.PutUint32(buf[24:28], p.ExtraMetric)
	binary.BigEndian.PutUint32(buf[28:32], p.Reserved)
	return buf
}

// DecodeProbe parses a 32-byte binary slice into a ProbePacket.
func DecodeProbe(data []byte) (*ProbePacket, error) {
	if len(data) < PacketSize {
		return nil, ErrPacketTooShort
	}
	if data[0] != MagicByte0 || data[1] != MagicByte1 {
		return nil, ErrInvalidMagic
	}

	msgType := data[2]
	if msgType < MsgTypeRTTPing || msgType > MsgTypeUplinkStatsResp {
		return nil, ErrUnknownMsgType
	}

	return &ProbePacket{
		Type:        msgType,
		Flags:       data[3],
		Seq:         binary.BigEndian.Uint32(data[4:8]),
		SendTimeMs:  int64(binary.BigEndian.Uint64(data[8:16])),
		RecvTimeMs:  int64(binary.BigEndian.Uint64(data[16:24])),
		ExtraMetric: binary.BigEndian.Uint32(data[24:28]),
		Reserved:    binary.BigEndian.Uint32(data[28:32]),
	}, nil
}

