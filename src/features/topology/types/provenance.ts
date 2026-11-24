/**
 * NetDetect Provenance and Confidence Types
 * Phase 3 Stage 3.5 Checkpoint 2
 *
 * Enforces provenance tracking, source attribution, and uncertainty signaling.
 */

export type ProvenanceSource =
  | 'manual'
  | 'imported-openwrt'
  | 'imported-dhcp'
  | 'inferred';

export type ConfidenceLevel =
  | 'verified'      // Lab-verified or user-confirmed
  | 'user-stated'   // Directly typed/chosen by the user
  | 'inferred'      // Deduced by deterministic logic (e.g. gateway IP match)
  | 'unverified';   // Passive discovery from unauthenticated text files (e.g. DHCP)

export interface DataProvenance {
  source: ProvenanceSource;
  confidence: ConfidenceLevel;
  importedAt?: string; // ISO 8601
  sourceFilename?: string;
  sourceRecordId?: string; // e.g. line number or lease index
  caveat?: string; // Specific uncertainty caveat if applicable
}

export interface FieldProvenance {
  field: string;
  source: ProvenanceSource;
  confidence: ConfidenceLevel;
  originalValue?: string | number | boolean | null;
}
