/**
 * NetDetect Topology Link Modeler & Cycle Detection
 * Phase 3 Stage 3.5 Checkpoint 2
 *
 * Implements link creation, validation against invalid self-loops/duplicates,
 * and graph cycle detection for redundant network architectures (Mesh, STP, Multi-Homing).
 */

import type {
  TopologyLink,
  LinkRelationshipType,
  LinkMedium,
  InventoryDevice,
} from '../types/inventory.ts';
import type { CycleDetectionResult } from '../types/graph.ts';
import { generateStableUuid } from './deviceFactory.ts';

export interface CreateLinkParams {
  id?: string;
  sourceDeviceId: string;
  sourceInterfaceId?: string | null;
  targetDeviceId: string;
  targetInterfaceId?: string | null;
  relationshipType?: LinkRelationshipType;
  medium?: LinkMedium;
  label?: string;
  vlanId?: string | null;
  linkSpeedMbps?: number | null;
  provenance: {
    source: 'manual' | 'imported-config' | 'inferred';
    confidence: 'confirmed-by-user' | 'imported-config' | 'inferred';
  };
  notes?: string;
}

/**
 * Creates a validated TopologyLink.
 * Rejects invalid self-connections where sourceDeviceId === targetDeviceId.
 */
export function createTopologyLink(params: CreateLinkParams): TopologyLink {
  if (params.sourceDeviceId.trim() === params.targetDeviceId.trim()) {
    throw new Error('Self-connections are invalid: A device cannot connect to itself.');
  }

  return {
    id: params.id && params.id.trim().length > 0 ? params.id.trim() : generateStableUuid(),
    sourceDeviceId: params.sourceDeviceId.trim(),
    sourceInterfaceId: params.sourceInterfaceId ?? null,
    targetDeviceId: params.targetDeviceId.trim(),
    targetInterfaceId: params.targetInterfaceId ?? null,
    relationshipType: params.relationshipType ?? 'physical-cable',
    medium: params.medium ?? 'ethernet',
    ...(params.label !== undefined && params.label.trim().length > 0
      ? { label: params.label.trim().slice(0, 80) }
      : {}),
    ...(params.vlanId !== undefined
      ? { vlanId: params.vlanId ? params.vlanId.trim().slice(0, 40) : null }
      : {}),
    linkSpeedMbps: params.linkSpeedMbps ?? null,
    isRedundantCycle: false,
    provenance: {
      source: params.provenance.source,
      confidence: params.provenance.confidence,
    },
    notes: params.notes?.slice(0, 300),
  };
}

/**
 * Validates whether a proposed link duplicates an identical existing relationship.
 */
export function validateLink(
  link: TopologyLink,
  existingLinks: TopologyLink[]
): { valid: boolean; error?: string } {
  if (link.sourceDeviceId === link.targetDeviceId) {
    return { valid: false, error: 'Self-connection rejected: source and target must be distinct devices.' };
  }

  // Check for duplicate identical connection between same devices, interfaces, and relationshipType
  const isDuplicate = existingLinks.some((existing) => {
    if (existing.id === link.id) return false;
    if (existing.relationshipType !== link.relationshipType) return false;

    const sameEndpointsForward =
      existing.sourceDeviceId === link.sourceDeviceId &&
      existing.targetDeviceId === link.targetDeviceId &&
      existing.sourceInterfaceId === link.sourceInterfaceId &&
      existing.targetInterfaceId === link.targetInterfaceId;

    const sameEndpointsReverse =
      existing.sourceDeviceId === link.targetDeviceId &&
      existing.targetDeviceId === link.sourceDeviceId &&
      existing.sourceInterfaceId === link.targetInterfaceId &&
      existing.targetInterfaceId === link.sourceInterfaceId;

    return sameEndpointsForward || sameEndpointsReverse;
  });

  if (isDuplicate) {
    return { valid: false, error: 'Duplicate link: An identical relationship already exists between these interfaces.' };
  }

  return { valid: true };
}

/**
 * Detects graph cycles/loops in the network topology using Depth-First Search.
 *
 * Supported Legitimate Redundant Architectures:
 * - Wi-Fi Mesh multi-hop backhauls (AiMesh, EasyMesh, 802.11s)
 * - Spanning Tree Protocol (STP / RSTP) redundant switch cabling
 * - Multi-homed servers (dual NICs)
 * - Link Aggregation (LACP / 802.3ad)
 *
 * This function does NOT reject or invalidate cycles; it identifies them and
 * returns an informational diagnostic report with participating edge IDs.
 */
export function detectGraphCycles(
  devices: InventoryDevice[],
  links: TopologyLink[]
): CycleDetectionResult {
  if (devices.length === 0 || links.length === 0) {
    return { hasCycles: false, cycleCount: 0, cyclePaths: [], cycleEdgeIds: [] };
  }

  // Build undirected adjacency list with edge tracking
  interface AdjEdge {
    neighbor: string;
    edgeId: string;
  }
  const adj = new Map<string, AdjEdge[]>();

  for (const d of devices) {
    adj.set(d.id, []);
  }

  for (const l of links) {
    if (!adj.has(l.sourceDeviceId)) adj.set(l.sourceDeviceId, []);
    if (!adj.has(l.targetDeviceId)) adj.set(l.targetDeviceId, []);

    adj.get(l.sourceDeviceId)!.push({ neighbor: l.targetDeviceId, edgeId: l.id });
    adj.get(l.targetDeviceId)!.push({ neighbor: l.sourceDeviceId, edgeId: l.id });
  }

  const visited = new Set<string>();
  const cycleEdgeIds = new Set<string>();
  const cyclePaths: string[][] = [];

  // DFS to detect back-edges
  function dfs(
    current: string,
    parentEdgeId: string | null,
    path: string[]
  ): void {
    visited.add(current);
    path.push(current);

    const neighbors = adj.get(current) ?? [];
    for (const { neighbor, edgeId } of neighbors) {
      if (edgeId === parentEdgeId) continue; // Don't traverse directly back over the same edge

      if (path.includes(neighbor)) {
        // Found a cycle! Extract the path from neighbor to current
        const cycleStartIndex = path.indexOf(neighbor);
        const cyclePath = [...path.slice(cycleStartIndex), neighbor];
        cyclePaths.push(cyclePath);
        cycleEdgeIds.add(edgeId);
      } else if (!visited.has(neighbor)) {
        dfs(neighbor, edgeId, path);
      }
    }

    path.pop();
  }

  for (const d of devices) {
    if (!visited.has(d.id)) {
      dfs(d.id, null, []);
    }
  }

  const hasCycles = cyclePaths.length > 0;
  const cycleEdgeList = Array.from(cycleEdgeIds);

  return {
    hasCycles,
    cycleCount: cyclePaths.length,
    cyclePaths,
    cycleEdgeIds: cycleEdgeList,
    informationalWarning: hasCycles
      ? `Redundant Network Path Detected (${cyclePaths.length} loop(s)). Ensure Spanning Tree Protocol (STP/RSTP) is active on physical switches to prevent broadcast storms.`
      : undefined,
  };
}
