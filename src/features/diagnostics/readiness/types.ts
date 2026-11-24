/**
 * NetDetect Application Readiness Types
 * Phase 2 Stage 2.5
 *
 * Defines deterministic scoring types for Gaming and Video Conferencing / Remote Work.
 */

export type ReadinessTier = 'excellent' | 'good' | 'fair' | 'poor' | 'insufficient-data';

export interface ReadinessFactorImpact {
  name: string;
  measuredValue: string;
  score: number; // 0 - 100 contribution
  weightPercent: number; // e.g. 45 for 45%
  rating: 'optimal' | 'acceptable' | 'degraded' | 'poor' | 'unmeasured';
  detail: string;
}

export interface ReadinessScoreResult {
  application: 'gaming' | 'video-conferencing';
  title: string;
  score: number | null; // null if insufficient data
  tier: ReadinessTier;
  tierLabel: string;
  tierDescription: string;
  confidencePercent: number; // 0 - 100% confidence based on completeness of genuine inputs
  factors: ReadinessFactorImpact[];
  limitations: string[];
  isHeuristic: true; // Explicit declaration that this is a derived heuristic, not an official certification
}

export interface ApplicationReadinessReport {
  gaming: ReadinessScoreResult;
  videoConferencing: ReadinessScoreResult;
  evaluatedAt: string;
  unmeasuredCapabilities: string[]; // e.g. ['Loaded Latency / Bufferbloat']
}

