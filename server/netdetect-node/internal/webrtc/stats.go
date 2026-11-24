package webrtc

import (
	"math"
	"sync"
)

// RFC3550Jitter tracks interarrival jitter variance as defined in RFC 3550 Section 6.4.1.
// J(i) = J(i-1) + (|D(i-1, i)| - J(i-1)) / 16
// Note: Clocks do not need to be synchronized between sender and receiver, because the difference
// D(i-1, i) = (R_i - R_{i-1}) - (S_i - S_{i-1}) cancels out any constant clock offset.
type RFC3550Jitter struct {
	mu           sync.Mutex
	hasFirst     bool
	lastSendTime int64
	lastRecvTime int64
	jitter       float64 // Jitter estimate in milliseconds
	maxSpike     float64 // Peak delay variation in milliseconds
	samplesCount int
}

// NewRFC3550Jitter creates a new jitter estimator.
func NewRFC3550Jitter() *RFC3550Jitter {
	return &RFC3550Jitter{}
}

// Update records a new packet arrival with sender transmit timestamp and receiver arrival timestamp.
// Timestamps are in milliseconds with float or integer precision.
func (j *RFC3550Jitter) Update(sendTimeMs, recvTimeMs int64) float64 {
	j.mu.Lock()
	defer j.mu.Unlock()

	if !j.hasFirst {
		j.hasFirst = true
		j.lastSendTime = sendTimeMs
		j.lastRecvTime = recvTimeMs
		j.samplesCount = 1
		return 0.0
	}

	// Delay variance: D = (R_j - S_j) - (R_i - S_i) = (R_j - R_i) - (S_j - S_i)
	delta := float64((recvTimeMs - j.lastRecvTime) - (sendTimeMs - j.lastSendTime))
	d := math.Abs(delta)

	if d > j.maxSpike {
		j.maxSpike = d
	}

	// RFC 3550 smoothing filter: J = J + (|D| - J) / 16
	j.jitter = j.jitter + (d-j.jitter)/16.0
	j.lastSendTime = sendTimeMs
	j.lastRecvTime = recvTimeMs
	j.samplesCount++

	return j.jitter
}

// JitterMs returns the smoothed RFC 3550 jitter estimate in milliseconds.
func (j *RFC3550Jitter) JitterMs() float64 {
	j.mu.Lock()
	defer j.mu.Unlock()
	return math.Round(j.jitter*100) / 100
}

// MaxSpikeMs returns the maximum observed delay variation spike in milliseconds.
func (j *RFC3550Jitter) MaxSpikeMs() float64 {
	j.mu.Lock()
	defer j.mu.Unlock()
	return math.Round(j.maxSpike*100) / 100
}

// Samples returns the number of arrival intervals recorded.
func (j *RFC3550Jitter) Samples() int {
	j.mu.Lock()
	defer j.mu.Unlock()
	return j.samplesCount
}

// SequenceLossTracker tracks sequence numbers to calculate packet loss over an observation window.
type SequenceLossTracker struct {
	mu           sync.Mutex
	minSeq       uint32
	maxSeq       uint32
	received     map[uint32]struct{}
	duplicates   int
	outOfOrder   int
	lastSeqSeen  uint32
	hasFirst     bool
	totalPackets int
}

// NewSequenceLossTracker creates a sequence loss tracker for a probe burst.
func NewSequenceLossTracker(expectedCount int) *SequenceLossTracker {
	return &SequenceLossTracker{
		received: make(map[uint32]struct{}, expectedCount),
	}
}

// RecordPacket records the arrival of a packet sequence number.
func (t *SequenceLossTracker) RecordPacket(seq uint32) {
	t.mu.Lock()
	defer t.mu.Unlock()

	if _, exists := t.received[seq]; exists {
		t.duplicates++
		return
	}

	t.received[seq] = struct{}{}

	if !t.hasFirst {
		t.hasFirst = true
		t.minSeq = seq
		t.maxSeq = seq
		t.lastSeqSeen = seq
		return
	}

	if seq < t.minSeq {
		t.minSeq = seq
	}
	if seq > t.maxSeq {
		t.maxSeq = seq
	}

	// Check if arrived out of order
	if seq < t.lastSeqSeen {
		t.outOfOrder++
	}
	t.lastSeqSeen = seq
}

// LossStats calculates the packet loss statistics based on the observed sequence range.
type LossStats struct {
	TotalExpected int     `json:"total_expected"`
	TotalReceived int     `json:"total_received"`
	LostCount     int     `json:"lost_count"`
	LossPercent   float64 `json:"loss_percent"`
	Duplicates    int     `json:"duplicates"`
	OutOfOrder    int     `json:"out_of_order"`
}

// CalculateStats computes packet loss based on total expected packets.
func (t *SequenceLossTracker) CalculateStats(expectedPackets int) LossStats {
	t.mu.Lock()
	defer t.mu.Unlock()

	recvCount := len(t.received)
	totalExp := expectedPackets
	if totalExp <= 0 && t.hasFirst {
		totalExp = int(t.maxSeq - t.minSeq + 1)
	}

	lost := totalExp - recvCount
	if lost < 0 {
		lost = 0
	}

	lossPercent := 0.0
	if totalExp > 0 {
		lossPercent = (float64(lost) / float64(totalExp)) * 100.0
		lossPercent = math.Round(lossPercent*100) / 100
	}

	return LossStats{
		TotalExpected: totalExp,
		TotalReceived: recvCount,
		LostCount:     lost,
		LossPercent:   lossPercent,
		Duplicates:    t.duplicates,
		OutOfOrder:    t.outOfOrder,
	}
}

