/**
 * NetDetect Topology Graph Representation Types
 * Phase 3 Stage 3.5 Checkpoint 2
 *
 * Defines data structures for nodes, edges, cycle detection, and layout invariants.
 */

import type {
  NetworkDeviceCategory,
  DeviceEvidenceState,
  LinkRelationshipType,
  LinkMedium,
} from './inventory.ts';

export interface GraphNode {
  id: string; // Device UUID
  label: string;
  category: NetworkDeviceCategory;
  isGateway: boolean;
  evidenceState: DeviceEvidenceState;
  x: number;
  y: number;
  interfacesCount: number;
  connectedLinksCount: number;
}

export interface GraphEdge {
  id: string; // Link UUID
  source: string; // sourceDeviceId
  target: string; // targetDeviceId
  sourceInterfaceId?: string | null;
  targetInterfaceId?: string | null;
  relationshipType: LinkRelationshipType;
  medium: LinkMedium;
  linkSpeedMbps?: number | null;
  isRedundantCycle?: boolean;
}

export interface CycleDetectionResult {
  hasCycles: boolean;
  cycleCount: number;
  cyclePaths: string[][]; // Node ID paths forming cycles
  cycleEdgeIds: string[]; // Edge IDs participating in cycles
  informationalWarning?: string;
}
