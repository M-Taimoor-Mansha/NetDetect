/**
 * NetDetect Smart Equipment Finder & Advisor Types
 * Phase 3 Stage 3.4 Checkpoint 1
 *
 * Defines strongly typed contracts for:
 * 1. User networking requirements (hard constraints vs. soft preferences)
 * 2. Current equipment context (catalog model or user-supplied specs)
 * 3. Diagnostic evidence integration (Stage 3.2 12 canonical profiles)
 * 4. Multi-attribute constraint evaluation states (4-state solver)
 * 5. Transparent suitability scoring and confidence levels
 * 6. Evidence-based recommendation outcomes (including 'no-upgrade-needed')
 */

import type {
  EquipmentItem,
  EquipmentCategory,
  WiFiGeneration,
} from '../types/equipment.ts';
import type {
  TroubleshootingProfileId,
} from '../../troubleshooting/types/troubleshooting.ts';
import type {
  ProfileVerdict,
} from '../../troubleshooting/types/decision.ts';

/**
 * The four discrete evaluation states for any requirement attribute
 */
export type ConstraintEvaluationState =
  | 'verified-match'      // Specification definitively meets or exceeds requirement
  | 'verified-mismatch'   // Specification definitively fails requirement
  | 'unknown'             // Specification is unknown, unmeasured, or undocumented
  | 'not-applicable';     // Requirement does not apply to this equipment category/context

/**
 * Standard requirement criterion identifiers
 */
export type AdvisorCriterionId =
  | 'wan-throughput'
  | 'lan-ports-count'
  | 'lan-ports-speed'
  | 'wifi-generation'
  | 'wifi-frequency-bands'
  | 'wifi-spatial-streams'
  | 'sqm-bufferbloat'
  | 'sqm-throughput'
  | 'openwrt-support'
  | 'mesh-capability'
  | 'wireguard-vpn'
  | 'ipv6-support'
  | 'vlan-support'
  | 'equipment-category'
  | 'target-budget';

/**
 * User-specified or diagnostically inferred requirements
 */
export interface AdvisorUserRequirements {
  // Bandwidth & Port Requirements
  wanThroughputDownMbps?: number;          // e.g. 100, 300, 500, 1000, 2500
  wanThroughputUpMbps?: number;            // e.g. 50, 100, 500, 1000
  minLanPortCount?: number;                // e.g. 4
  minLanPortSpeedMbps?: number;            // e.g. 1000, 2500, 10000

  // Wireless Standards & Bands
  minWifiGeneration?: WiFiGeneration;      // e.g. 'wifi-6', 'wifi-6e', 'wifi-7'
  requiredBands?: Array<'2.4GHz' | '5GHz' | '6GHz'>;
  minSpatialStreams?: '1x1' | '2x2' | '3x3' | '4x4';

  // Advanced Software, SQM & Firmware
  sqmRequired?: boolean;                   // Smart Queue Management (CAKE / FQ-CoDel)
  sqmTargetThroughputMbps?: number;        // Required throughput under active SQM
  openwrtRequired?: boolean;               // OpenWrt firmware compatibility
  openwrtMinTier?: 'official' | 'community'; // 'official' requires official stable build

  // Deployment & Architecture
  preferredCategory?: EquipmentCategory;   // e.g. 'router', 'mesh-system', 'access-point'
  meshRequired?: boolean;                  // Mesh backhaul / satellite support
  wireguardRequired?: boolean;             // WireGuard VPN server or client
  ipv6Required?: boolean;                  // Native IPv6 routing
  vlanRequired?: boolean;                  // 802.1Q VLAN support

  // Budget & Preferences
  targetBudgetUsd?: number;                // Maximum reference MSRP in USD

  // Explicit partition of hard constraints
  hardConstraints?: AdvisorCriterionId[];  // Criteria that MUST be satisfied for eligibility
}

/**
 * Current equipment representation provided by the user
 */
export interface CurrentEquipmentContext {
  // Either reference to a verified catalog item:
  catalogModelId?: string;

  // Or manual user-supplied specifications for existing hardware:
  customItem?: {
    manufacturer?: string;
    model?: string;
    category?: EquipmentCategory;
    wanPortSpeedMbps?: number;
    lanPortCount?: number;
    lanPortSpeedMbps?: number;
    wifiGeneration?: WiFiGeneration;
    bands?: Array<'2.4GHz' | '5GHz' | '6GHz'>;
    spatialStreams?: '1x1' | '2x2' | '3x3' | '4x4' | 'unknown';
    sqmCapable?: boolean | 'unknown';
    openwrtSupport?: 'official' | 'community' | 'unsupported' | 'unknown';
    meshSupported?: boolean;
    wireguardSupported?: boolean;
    ipv6Supported?: boolean;
  };
}

/**
 * Diagnostic findings from Stage 3.2 passed into the advisor
 */
export interface DiagnosticAdvisorInput {
  profileId: TroubleshootingProfileId;
  verdict: ProfileVerdict;
  isActionable: boolean;
  measuredThroughputDownMbps?: number;
  measuredThroughputUpMbps?: number;
}

/**
 * Granular evaluation of a single requirement criterion against an equipment item
 */
export interface RequirementEvaluation {
  criterionId: AdvisorCriterionId;
  titleKey: string;                        // Localization key
  status: ConstraintEvaluationState;
  isHardConstraint: boolean;
  weight: number;                          // Base weight for scoring (1-25)
  scoreContribution: number;               // 0 to weight
  requiredValueFormatted: string;
  actualValueFormatted: string;
  explanationKey: string;                  // Localization key explaining the evaluation
}

/**
 * Evaluated candidate equipment item with score breakdown and eligibility
 */
export interface CandidateEvaluation {
  equipment: EquipmentItem;
  isEligible: boolean;                     // True ONLY if zero hard constraint failures
  hardRequirementsPassed: number;
  hardRequirementsTotal: number;
  failedHardConstraints: AdvisorCriterionId[];
  
  // Scoring
  softPreferenceScore: number;             // 0-100 normalized score of applicable soft preferences
  overallScore: number;                    // 0-100 overall suitability score
  confidence: 'high' | 'medium' | 'low';   // Confidence based on verified vs unknown specs

  // Granular details
  requirementsBreakdown: RequirementEvaluation[];
  applicableRequirementsCount: number;
  satisfiedRequirementsCount: number;
  satisfactionPercentage: number;          // e.g. 87.5% (used for the 85% rule)
}

/**
 * Corroboration record documenting how Stage 3.2 diagnostic findings influenced requirements
 */
export interface DiagnosticRecommendationCorroboration {
  profileId: TroubleshootingProfileId;
  verdict: ProfileVerdict;
  technicalFindingKey: string;
  inferredRequirementKey: string;
}

/**
 * Primary outcome classification for the advisor
 */
export type AdvisorOutcome =
  | 'no-upgrade-needed'      // Current equipment satisfies >= 85% of applicable requirements with 0 hard failures
  | 'upgrade-recommended'    // One or more eligible catalog devices address genuine unmet needs
  | 'no-suitable-match'      // No equipment in catalog satisfies all mandatory constraints
  | 'insufficient-data';     // Critical user requirements or current equipment specs are missing

/**
 * Complete recommendation response returned by the recommendation engine
 */
export interface AdvisorRecommendationResult {
  outcome: AdvisorOutcome;
  outcomeReasonKey: string;                // Stable localization key for why this outcome occurred
  
  // Current equipment evaluation (if provided)
  currentEquipmentEvaluation?: CandidateEvaluation;
  meetsSufficiencyThreshold: boolean;      // True if current equipment satisfies >= 85% applicable requirements
  sufficiencyPercentage: number;           // Actual calculated percentage for current equipment (0-100)

  // Recommended candidates from catalog
  rankedCandidates: CandidateEvaluation[]; // Top matching eligible catalog items, sorted deterministically
  topRecommendation?: CandidateEvaluation;

  // Unmet requirements of current equipment
  unmetRequirements: Array<{
    criterionId: AdvisorCriterionId;
    titleKey: string;
    status: ConstraintEvaluationState;
    explanationKey: string;
  }>;

  // Diagnostic evidence integration traceability
  diagnosticCorroborations: DiagnosticRecommendationCorroboration[];

  // Metadata
  evaluatedAt: string;                     // ISO 8601 timestamp
  catalogVersion: string;
}
