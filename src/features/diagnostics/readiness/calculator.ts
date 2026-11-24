/**
 * NetDetect Application Readiness Calculator
 * Phase 2 Stage 2.5
 *
 * Deterministic, transparent heuristic scoring models for:
 * 1. Gaming Readiness (0 - 100)
 * 2. Video Conferencing & Remote Work Readiness (0 - 100)
 *
 * Note: These scores represent heuristic network capability interpretations
 * derived strictly from genuine measurements. They are never marketed as official
 * industry certifications or guarantees of third-party service performance.
 */

import type { FullDiagnosticReport } from '../types/dashboard.ts';
import type {
  ApplicationReadinessReport,
  ReadinessFactorImpact,
  ReadinessScoreResult,
  ReadinessTier,
} from './types.ts';

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function getTierForScore(score: number): { tier: ReadinessTier; label: string; description: string } {
  if (score >= 90) {
    return {
      tier: 'excellent',
      label: 'Optimal Experience',
      description: 'Network metrics meet or exceed the requirements for top-tier performance.',
    };
  }
  if (score >= 75) {
    return {
      tier: 'good',
      label: 'Good Performance',
      description: 'Connection is stable and suitable for high quality usage with minimal friction.',
    };
  }
  if (score >= 50) {
    return {
      tier: 'fair',
      label: 'Moderate / Serviceable',
      description: 'Playable or usable, but latency spikes, jitter, or bandwidth caps may cause occasional degradation.',
    };
  }
  return {
    tier: 'poor',
    label: 'Degraded / Borderline',
    description: 'Significant network latency, packet loss, or throughput constraints may impair real-time interaction.',
  };
}

/**
 * Evaluates Gaming Readiness based on UDP DataChannel measurements.
 *
 * Weight Distribution:
 * - Round-Trip Latency (WebRTC median): 45%
 * - Interarrival Jitter (RFC 3550 max): 30%
 * - Packet Loss (max down/up %): 25%
 *
 * Requires WebRTC DataChannel metrics. If WebRTC failed, blocked by firewall,
 * or unsupported, returns an explicit 'insufficient-data' result.
 */
export function calculateGamingReadiness(report: FullDiagnosticReport): ReadinessScoreResult {
  const limitations: string[] = [
    'Loaded latency / bufferbloat was not measured in this run; network congestion during background downloads may increase latency.',
    'Assesses network transport to the measurement node. Distance to specific regional game servers and netcode implementation will affect real-world experience.',
  ];

  // WebRTC is mandatory for genuine gaming evaluation (UDP required)
  if (!report.webrtc.supported || !report.webrtc.rtt || !report.webrtc.jitter || !report.webrtc.packetLoss) {
    return {
      application: 'gaming',
      title: 'Gaming Readiness',
      score: null,
      tier: 'insufficient-data',
      tierLabel: 'Insufficient Measurement Data',
      tierDescription: 'Gaming readiness requires UDP latency, jitter, and packet loss measurements. WebRTC diagnostics were unavailable or blocked.',
      confidencePercent: 0,
      factors: [
        {
          name: 'UDP Round-Trip Time',
          measuredValue: 'Unavailable',
          score: 0,
          weightPercent: 45,
          rating: 'unmeasured',
          detail: 'WebRTC DataChannel RTT was not recorded.',
        },
        {
          name: 'RFC 3550 Jitter',
          measuredValue: 'Unavailable',
          score: 0,
          weightPercent: 30,
          rating: 'unmeasured',
          detail: 'UDP interarrival variance was not recorded.',
        },
        {
          name: 'Packet Loss',
          measuredValue: 'Unavailable',
          score: 0,
          weightPercent: 25,
          rating: 'unmeasured',
          detail: 'UDP packet loss accounting was not recorded.',
        },
      ],
      limitations: [
        ...limitations,
        'UDP transport could not be negotiated; gaming readiness cannot be fabricated from HTTP TCP metrics.',
      ],
      isHeuristic: true,
    };
  }

  const { rtt, jitter, packetLoss, isDirectUdp, transportType } = report.webrtc;

  // 1. Latency Score (45% weight)
  // Optimal: <= 20ms = 100, <= 40ms = 90, <= 80ms = 70, <= 150ms = 40, > 250ms = 0
  const medianRtt = rtt.median;
  let rttScore: number;
  let rttRating: ReadinessFactorImpact['rating'];

  if (medianRtt <= 20) {
    rttScore = 100;
    rttRating = 'optimal';
  } else if (medianRtt <= 40) {
    rttScore = 90 + ((40 - medianRtt) / 20) * 10;
    rttRating = 'optimal';
  } else if (medianRtt <= 80) {
    rttScore = 70 + ((80 - medianRtt) / 40) * 20;
    rttRating = 'acceptable';
  } else if (medianRtt <= 150) {
    rttScore = 40 + ((150 - medianRtt) / 70) * 30;
    rttRating = 'degraded';
  } else if (medianRtt <= 250) {
    rttScore = ((250 - medianRtt) / 100) * 40;
    rttRating = 'poor';
  } else {
    rttScore = 0;
    rttRating = 'poor';
  }

  // 2. Jitter Score (30% weight)
  // Optimal: <= 1.0ms = 100, <= 3.0ms = 90, <= 10.0ms = 60, <= 30.0ms = 20, > 50ms = 0
  const maxJitter = Math.max(jitter.downlinkJitterMs, jitter.uplinkJitterMs);
  let jitterScore: number;
  let jitterRating: ReadinessFactorImpact['rating'];

  if (maxJitter <= 1.0) {
    jitterScore = 100;
    jitterRating = 'optimal';
  } else if (maxJitter <= 3.0) {
    jitterScore = 90 + ((3.0 - maxJitter) / 2.0) * 10;
    jitterRating = 'optimal';
  } else if (maxJitter <= 10.0) {
    jitterScore = 60 + ((10.0 - maxJitter) / 7.0) * 30;
    jitterRating = 'acceptable';
  } else if (maxJitter <= 30.0) {
    jitterScore = 20 + ((30.0 - maxJitter) / 20.0) * 40;
    jitterRating = 'degraded';
  } else if (maxJitter <= 50.0) {
    jitterScore = ((50.0 - maxJitter) / 20.0) * 20;
    jitterRating = 'poor';
  } else {
    jitterScore = 0;
    jitterRating = 'poor';
  }

  // 3. Packet Loss Score (25% weight)
  // Optimal: 0% = 100, <= 0.5% = 80, <= 1.5% = 50, <= 3.0% = 20, > 5.0% = 0
  const maxLoss = Math.max(packetLoss.downlinkLossPercent, packetLoss.uplinkLossPercent);
  let lossScore: number;
  let lossRating: ReadinessFactorImpact['rating'];

  if (maxLoss === 0) {
    lossScore = 100;
    lossRating = 'optimal';
  } else if (maxLoss <= 0.5) {
    lossScore = 80 + ((0.5 - maxLoss) / 0.5) * 20;
    lossRating = 'acceptable';
  } else if (maxLoss <= 1.5) {
    lossScore = 50 + ((1.5 - maxLoss) / 1.0) * 30;
    lossRating = 'degraded';
  } else if (maxLoss <= 3.0) {
    lossScore = 20 + ((3.0 - maxLoss) / 1.5) * 30;
    lossRating = 'poor';
  } else if (maxLoss <= 5.0) {
    lossScore = ((5.0 - maxLoss) / 2.0) * 20;
    lossRating = 'poor';
  } else {
    lossScore = 0;
    lossRating = 'poor';
  }

  // Aggregate weighted score
  const finalScore = Math.round(rttScore * 0.45 + jitterScore * 0.30 + lossScore * 0.25);
  const tierInfo = getTierForScore(finalScore);

  // Confidence assessment
  const confidencePercent = isDirectUdp ? 100 : 75;
  if (!isDirectUdp) {
    limitations.push(
      `Traffic was relayed through an intermediate TURN relay (${transportType}). Latency and jitter include relay server transit overhead.`
    );
  }

  const factors: ReadinessFactorImpact[] = [
    {
      name: 'UDP Round-Trip Time',
      measuredValue: `${medianRtt.toFixed(1)} ms`,
      score: Math.round(rttScore),
      weightPercent: 45,
      rating: rttRating,
      detail: `Median of ${rtt.samples} monotonic probes (Min: ${rtt.min.toFixed(1)} ms, Max: ${rtt.max.toFixed(1)} ms).`,
    },
    {
      name: 'RFC 3550 Jitter',
      measuredValue: `${maxJitter.toFixed(2)} ms`,
      score: Math.round(jitterScore),
      weightPercent: 30,
      rating: jitterRating,
      detail: `Peak statistical arrival variance (Down: ${jitter.downlinkJitterMs.toFixed(2)} ms, Up: ${jitter.uplinkJitterMs.toFixed(2)} ms).`,
    },
    {
      name: 'UDP Packet Loss',
      measuredValue: `${maxLoss.toFixed(1)}%`,
      score: Math.round(lossScore),
      weightPercent: 25,
      rating: lossRating,
      detail: `Down: ${packetLoss.downlinkLost}/${packetLoss.downlinkExpected} lost, Up: ${packetLoss.uplinkLost}/${packetLoss.uplinkExpected} lost.`,
    },
  ];

  return {
    application: 'gaming',
    title: 'Gaming Readiness',
    score: clamp(finalScore, 0, 100),
    tier: tierInfo.tier,
    tierLabel: tierInfo.label,
    tierDescription: tierInfo.description,
    confidencePercent,
    factors,
    limitations,
    isHeuristic: true,
  };
}

/**
 * Evaluates Video Conferencing & Remote Work Readiness.
 *
 * Weight Distribution:
 * - Download Bandwidth: 25% (1080p stream + document sync)
 * - Upload Bandwidth: 25% (HD camera feed + desktop screen sharing)
 * - Round-Trip Latency: 20% (conversational delay)
 * - Real-Time Jitter: 15% (audio dropouts, video freezes)
 * - Packet Loss: 15% (retransmission stutter, frame tearing)
 *
 * Handles partial completion: If WebRTC is unavailable, calculates score
 * based on available throughput and HTTP latency, capping confidence at 50%.
 */
export function calculateVideoConferencingReadiness(report: FullDiagnosticReport): ReadinessScoreResult {
  const limitations: string[] = [
    'Loaded latency / bufferbloat was not measured in this run; concurrent local household bandwidth use may impact call quality.',
  ];

  // Must have at least download and upload measurements
  if (!report.download || !report.upload) {
    return {
      application: 'video-conferencing',
      title: 'Video Conferencing & Remote Work',
      score: null,
      tier: 'insufficient-data',
      tierLabel: 'Insufficient Measurement Data',
      tierDescription: 'Throughput measurements for download and upload are required to evaluate remote work readiness.',
      confidencePercent: 0,
      factors: [],
      limitations: [...limitations, 'Download or upload test did not complete.'],
      isHeuristic: true,
    };
  }

  const downMbps = report.download.mbps;
  const upMbps = report.upload.mbps;

  // 1. Download Bandwidth Score (25% weight)
  // >= 50 Mbps = 100, >= 25 = 90, >= 10 = 75, >= 5 = 50, >= 2 = 25, < 2 = 0
  let downScore: number;
  let downRating: ReadinessFactorImpact['rating'];

  if (downMbps >= 50) {
    downScore = 100;
    downRating = 'optimal';
  } else if (downMbps >= 25) {
    downScore = 90 + ((downMbps - 25) / 25) * 10;
    downRating = 'optimal';
  } else if (downMbps >= 10) {
    downScore = 75 + ((downMbps - 10) / 15) * 15;
    downRating = 'acceptable';
  } else if (downMbps >= 5) {
    downScore = 50 + ((downMbps - 5) / 5) * 25;
    downRating = 'degraded';
  } else if (downMbps >= 2) {
    downScore = ((downMbps - 2) / 3) * 50;
    downRating = 'poor';
  } else {
    downScore = 0;
    downRating = 'poor';
  }

  // 2. Upload Bandwidth Score (25% weight)
  // >= 20 Mbps = 100, >= 10 = 90, >= 5 = 75, >= 2 = 50, >= 1 = 25, < 1 = 0
  let upScore: number;
  let upRating: ReadinessFactorImpact['rating'];

  if (upMbps >= 20) {
    upScore = 100;
    upRating = 'optimal';
  } else if (upMbps >= 10) {
    upScore = 90 + ((upMbps - 10) / 10) * 10;
    upRating = 'optimal';
  } else if (upMbps >= 5) {
    upScore = 75 + ((upMbps - 5) / 5) * 15;
    upRating = 'acceptable';
  } else if (upMbps >= 2) {
    upScore = 50 + ((upMbps - 2) / 3) * 25;
    upRating = 'degraded';
  } else if (upMbps >= 1) {
    upScore = ((upMbps - 1) / 1) * 50;
    upRating = 'poor';
  } else {
    upScore = 0;
    upRating = 'poor';
  }

  // 3. Latency Score (20% weight)
  // Use WebRTC median RTT if available, fallback to HTTP RTT with caveat
  const hasWebrtc = report.webrtc.supported && report.webrtc.rtt !== null;
  const effectiveRtt = hasWebrtc ? report.webrtc.rtt!.median : report.httpRtt.rttMs;
  let rttScore: number;
  let rttRating: ReadinessFactorImpact['rating'];

  if (effectiveRtt <= 30) {
    rttScore = 100;
    rttRating = 'optimal';
  } else if (effectiveRtt <= 75) {
    rttScore = 85 + ((75 - effectiveRtt) / 45) * 15;
    rttRating = 'optimal';
  } else if (effectiveRtt <= 150) {
    rttScore = 65 + ((150 - effectiveRtt) / 75) * 20;
    rttRating = 'acceptable';
  } else if (effectiveRtt <= 300) {
    rttScore = 30 + ((300 - effectiveRtt) / 150) * 35;
    rttRating = 'degraded';
  } else if (effectiveRtt <= 500) {
    rttScore = ((500 - effectiveRtt) / 200) * 30;
    rttRating = 'poor';
  } else {
    rttScore = 0;
    rttRating = 'poor';
  }

  // 4. Jitter and Packet Loss (15% + 15% = 30% weight)
  const hasJitterLoss =
    hasWebrtc && report.webrtc.jitter !== null && report.webrtc.packetLoss !== null;

  let jitterScore = 0;
  let lossScore = 0;
  let jitterRating: ReadinessFactorImpact['rating'] = 'unmeasured';
  let lossRating: ReadinessFactorImpact['rating'] = 'unmeasured';
  let confidencePercent = 100;
  let finalScore: number;

  if (hasJitterLoss) {
    const maxJitter = Math.max(
      report.webrtc.jitter!.downlinkJitterMs,
      report.webrtc.jitter!.uplinkJitterMs
    );
    if (maxJitter <= 5.0) {
      jitterScore = 100;
      jitterRating = 'optimal';
    } else if (maxJitter <= 15.0) {
      jitterScore = 80 + ((15.0 - maxJitter) / 10.0) * 20;
      jitterRating = 'acceptable';
    } else if (maxJitter <= 30.0) {
      jitterScore = 50 + ((30.0 - maxJitter) / 15.0) * 30;
      jitterRating = 'degraded';
    } else {
      jitterScore = Math.max(0, 50 - ((maxJitter - 30.0) / 20.0) * 50);
      jitterRating = 'poor';
    }

    const maxLoss = Math.max(
      report.webrtc.packetLoss!.downlinkLossPercent,
      report.webrtc.packetLoss!.uplinkLossPercent
    );
    if (maxLoss === 0) {
      lossScore = 100;
      lossRating = 'optimal';
    } else if (maxLoss <= 1.0) {
      lossScore = 80 + ((1.0 - maxLoss) / 1.0) * 20;
      lossRating = 'acceptable';
    } else if (maxLoss <= 3.0) {
      lossScore = 40 + ((3.0 - maxLoss) / 2.0) * 40;
      lossRating = 'degraded';
    } else {
      lossScore = Math.max(0, 40 - ((maxLoss - 3.0) / 3.0) * 40);
      lossRating = 'poor';
    }

    if (!report.webrtc.isDirectUdp) {
      confidencePercent = 85;
      limitations.push('WebRTC traffic was TURN-relayed; direct peer connections in enterprise video calls may behave differently.');
    }

    finalScore = Math.round(
      downScore * 0.25 +
      upScore * 0.25 +
      rttScore * 0.20 +
      jitterScore * 0.15 +
      lossScore * 0.15
    );
  } else {
    // WebRTC was unavailable: renormalize throughput and HTTP latency over 100%
    // Weights: Down 35.7%, Up 35.7%, Latency 28.6% (ratio 25 : 25 : 20)
    finalScore = Math.round(
      (downScore * 0.25 + upScore * 0.25 + rttScore * 0.20) / 0.70
    );
    confidencePercent = 50;
    limitations.push(
      'WebRTC UDP reliability (jitter and packet loss) could not be evaluated. Video/voice stability under packet loss is unverified; confidence is capped at 50%.'
    );
  }

  const tierInfo = getTierForScore(finalScore);

  const factors: ReadinessFactorImpact[] = [
    {
      name: 'Download Bandwidth',
      measuredValue: `${downMbps.toFixed(1)} Mbps`,
      score: Math.round(downScore),
      weightPercent: 25,
      rating: downRating,
      detail: 'Sustained throughput for high-definition video, screen share reception, and cloud files.',
    },
    {
      name: 'Upload Bandwidth',
      measuredValue: `${upMbps.toFixed(1)} Mbps`,
      score: Math.round(upScore),
      weightPercent: 25,
      rating: upRating,
      detail: 'Server-confirmed throughput for outbound 1080p camera stream and live screen presentation.',
    },
    {
      name: 'Round-Trip Latency',
      measuredValue: `${effectiveRtt.toFixed(1)} ms`,
      score: Math.round(rttScore),
      weightPercent: 20,
      rating: rttRating,
      detail: hasWebrtc
        ? 'WebRTC DataChannel median latency.'
        : 'Origin HTTP application RTT (WebRTC unavailable).',
    },
    {
      name: 'Call Jitter',
      measuredValue: hasJitterLoss
        ? `${Math.max(report.webrtc.jitter!.downlinkJitterMs, report.webrtc.jitter!.uplinkJitterMs).toFixed(2)} ms`
        : 'Unmeasured',
      score: Math.round(jitterScore),
      weightPercent: 15,
      rating: jitterRating,
      detail: hasJitterLoss
        ? 'RFC 3550 inter-arrival variance on voice/video packets.'
        : 'UDP jitter not available in this test run.',
    },
    {
      name: 'Packet Loss',
      measuredValue: hasJitterLoss
        ? `${Math.max(report.webrtc.packetLoss!.downlinkLossPercent, report.webrtc.packetLoss!.uplinkLossPercent).toFixed(1)}%`
        : 'Unmeasured',
      score: Math.round(lossScore),
      weightPercent: 15,
      rating: lossRating,
      detail: hasJitterLoss
        ? 'Unordered UDP probe loss rate.'
        : 'UDP packet loss not available in this test run.',
    },
  ];

  return {
    application: 'video-conferencing',
    title: 'Video Conferencing & Remote Work',
    score: clamp(finalScore, 0, 100),
    tier: tierInfo.tier,
    tierLabel: tierInfo.label,
    tierDescription: tierInfo.description,
    confidencePercent,
    factors,
    limitations,
    isHeuristic: true,
  };
}

/**
 * Generates the complete dual Application Readiness Report.
 */
export function evaluateApplicationReadiness(report: FullDiagnosticReport): ApplicationReadinessReport {
  return {
    gaming: calculateGamingReadiness(report),
    videoConferencing: calculateVideoConferencingReadiness(report),
    evaluatedAt: new Date().toISOString(),
    unmeasuredCapabilities: [
      'Loaded Latency / Bufferbloat (Sequential test architecture measures unloaded RTT only)',
    ],
  };
}
