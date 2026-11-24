/**
 * NetDetect Phase 3 Stage 3.2 Checkpoint 1
 * Evidence & Diagnostics Types and Schemas
 *
 * Defines strictly decoupled, strongly-typed representations for:
 * 1. Evidence Origin (measured, derived, user-reported)
 * 2. Evidence Evaluation (supporting, contradictory, neutral, missing, invalid)
 * 3. Evidence Reliability (reliable, degraded, unavailable)
 * 4. Diagnostic Evidence Item Schema & Profile Identifiers
 */

import type { BufferbloatReliability } from '../../diagnostics/types/bufferbloat.ts';
import type { WebRTCTransportType } from '../../diagnostics/engine/webrtc/types.ts';

/**
 * 12 Codified Troubleshooting Profile Identifiers
 */
export type TroubleshootingProfileId =
  | 'elevated-base-latency'
  | 'elevated-datachannel-jitter'
  | 'datachannel-message-loss'
  | 'downlink-bufferbloat'
  | 'uplink-bufferbloat'
  | 'potential-100mbps-link-bottleneck'
  | 'asymmetric-upload-constraint'
  | 'dns-initiation-delay'
  | 'intermittent-transport-drops'
  | 'potential-local-wireless-degradation'
  | 'realtime-gaming-constraints'
  | 'realtime-video-collaboration-constraints';

/**
 * Origin of an observation
 */
export type EvidenceOrigin =
  | 'measured'       // Directly gathered by NetDetect engines (HTTP, WebRTC, Bufferbloat)
  | 'derived'        // Computed from valid primary measurements (e.g., deltas, ratios)
  | 'user-reported'; // Supplied via explicit user context input

/**
 * Evaluative status of an observation relative to a diagnostic profile
 */
export type EvidenceEvaluation =
  | 'supporting'     // Directly corroborates the profile hypothesis
  | 'contradictory'  // Disconfirms, conflicts with, or weakens the hypothesis
  | 'neutral'        // Contextual, baseline, or informational observation
  | 'missing'        // Metric required or desirable, but not collected
  | 'invalid';       // Metric was collected but invalidated by reliability flags

/**
 * Reliability classification of the underlying measurement
 */
export type EvidenceReliability =
  | 'reliable'       // Passed all Stage 3.1 & Phase 2 validity checks
  | 'degraded'       // Usable with caveats (e.g. TURN relay, low sample count)
  | 'unavailable';   // Inoperable (e.g. blocked WebRTC, backgrounded tab, W3C sandbox limit)

/**
 * Categorical measurement source engine
 */
export type EvidenceSourceEngine =
  | 'http'
  | 'webrtc'
  | 'bufferbloat'
  | 'readiness'
  | 'browser-env'
  | 'user-context';

/**
 * Strongly typed diagnostic evidence item
 */
export interface DiagnosticEvidenceItem {
  id: string;
  metricKey: string;
  labelKey: string;                  // Localization key for metric name
  origin: EvidenceOrigin;
  evaluation: EvidenceEvaluation;
  reliability: EvidenceReliability;
  sourceEngine: EvidenceSourceEngine;
  measuredValueFormatted: string;    // Clean formatted string (e.g. "48.2 ms", "0.0%", "Wired Ethernet")
  rawNumericValue: number | null;
  unit?: string;
  explanationKey: string;            // Localization key for technical explanation
  reliabilityReasonKey?: string;     // Localization key explaining why it was degraded or invalidated
  disqualifier: boolean;             // If true, represents a hard disqualifier
  timestampMs?: number;
}

/**
 * User-reported contextual factors
 */
export interface UserReportedContext {
  connectionMode?: 'wired' | 'wifi' | 'cellular-hotspot' | 'unsure';
  subscribedTierDownMbps?: number | 'sub-100' | '100-300' | '300-500' | 'gigabit-plus' | 'unsure';
  reportedSymptom?:
    | 'gaming-lag'
    | 'video-call-drops'
    | 'slow-downloads'
    | 'general-sluggishness'
    | 'none';
}

/**
 * Normalized source telemetry vector extracted from FullDiagnosticReport
 */
export interface NormalizedSourceTelemetry {
  reportId: string;
  evaluatedAt: string;
  overallStatus: 'completed' | 'partially-completed' | 'failed' | 'cancelled';
  isRunCancelled: boolean;

  // HTTP Telemetry
  httpRtt: {
    rttMs: number | null;
    status: 'ok' | 'degraded' | 'unreachable' | 'unmeasured';
    reliability: EvidenceReliability;
    reliabilityReasonKey?: string;
  };

  // Throughput
  download: {
    sustainedMbps: number | null;
    peakMbps: number | null;
    bytesReceived: number;
    quotaReached: boolean;
    status: 'completed' | 'quota-limited' | 'failed' | 'skipped' | 'unmeasured';
    reliability: EvidenceReliability;
    reliabilityReasonKey?: string;
  };

  upload: {
    sustainedMbps: number | null;
    peakMbps: number | null;
    bytesAcknowledged: number;
    quotaReached: boolean;
    status: 'completed' | 'quota-limited' | 'failed' | 'skipped' | 'unmeasured';
    reliability: EvidenceReliability;
    reliabilityReasonKey?: string;
  };

  // WebRTC Diagnostics
  webrtc: {
    supported: boolean;
    transportType: WebRTCTransportType;
    isDirectUdp: boolean;
    statusText: string;
    reliability: EvidenceReliability;
    reliabilityReasonKey?: string;

    rtt: {
      medianMs: number | null;
      stddevMs: number | null;
      sampleCount: number;
      reliability: EvidenceReliability;
      reliabilityReasonKey?: string;
    };

    // Labelled as DataChannel interarrival delay variation, not raw RTP jitter
    jitter: {
      rfc3550FilteredJitterMs: number | null;
      maxSpikeMs: number | null;
      sampleCount: number;
      isTabBackgrounded: boolean;
      reliability: EvidenceReliability;
      reliabilityReasonKey?: string;
    };

    // Labelled as Application Message Sequence Loss, not raw IP packet loss
    messageLoss: {
      lossPercent: number | null;
      expectedCount: number;
      receivedCount: number;
      lostCount: number;
      isTabBackgrounded: boolean;
      reliability: EvidenceReliability;
      reliabilityReasonKey?: string;
    };
  };

  // Stage 3.1 Bufferbloat Diagnostics
  bufferbloat: {
    measured: boolean;
    reliability: BufferbloatReliability;
    reliabilityReasonKey?: string;
    overallGrade: string | null;
    worstCaseDeltaMs: number | null;

    downloadPhase: {
      measured: boolean;
      deltaMedianMs: number | null;
      deltaP90Ms: number | null;
      quotaReached: boolean;
      serverCongested: boolean;
      tabBackgrounded: boolean;
      sampleCount: number;
      reliability: EvidenceReliability;
      reliabilityReasonKey?: string;
    } | null;

    uploadPhase: {
      measured: boolean;
      deltaMedianMs: number | null;
      deltaP90Ms: number | null;
      quotaReached: boolean;
      serverCongested: boolean;
      tabBackgrounded: boolean;
      sampleCount: number;
      reliability: EvidenceReliability;
      reliabilityReasonKey?: string;
    } | null;
  };

  // Derived readiness indicators (if available)
  readiness?: {
    gamingScore: number | null;
    gamingTier: string | null;
    gamingConfidencePercent: number;
    videoScore: number | null;
    videoTier: string | null;
    videoConfidencePercent: number;
  };

  // Browser environmental metrics
  environment: {
    dnsLookupMs: number | null;
    isDnsTimingCached: boolean;
    effectiveType?: string;
    downlinkEstimate?: string;
  };
}

/**
 * Extracted Evidence Collection for a specific profile or general diagnostic evaluation
 */
export interface ExtractedEvidenceSet {
  reportId: string;
  timestamp: number;
  isRunCancelled: boolean;
  items: DiagnosticEvidenceItem[];
  missingMetricKeys: string[];
  invalidMetricKeys: string[];
}

