/**
 * NetDetect Topology Edge Visual Logic Test Suite
 * Phase 3 Stage 3.5 Checkpoint 3
 *
 * Tests pure visual computation functions extracted from TopologyGraphEdge:
 * 1. Stroke colour selection per relationship type and cycle state
 * 2. Speed/medium badge text formatting
 * 3. Edge midpoint geometry
 *
 * Note: React TSX component rendering is not tested here (requires jsdom).
 * All functions under test are pure deterministic computations.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { GraphEdge } from '../types/graph.ts';

// ─── Pure helpers (mirror of TopologyGraphEdge internal logic) ─────────────

function getEdgeStroke(edge: GraphEdge, isSelected: boolean): string {
  if (edge.isRedundantCycle) return '#D97706';
  if (edge.relationshipType === 'physical-cable') return isSelected ? '#2563EB' : '#0284C7';
  if (edge.relationshipType === 'wireless-association') return isSelected ? '#059669' : '#10B981';
  if (edge.relationshipType === 'logical-subnet') return '#64748B';
  if (edge.relationshipType === 'inferred-gateway') return '#94A3B8';
  return '#94A3B8';
}

function getEdgeDasharray(edge: GraphEdge): string {
  if (edge.isRedundantCycle) return '5 3';
  if (edge.relationshipType === 'physical-cable') return 'none';
  if (edge.relationshipType === 'wireless-association') return '6 4';
  if (edge.relationshipType === 'logical-subnet') return '3 3';
  if (edge.relationshipType === 'inferred-gateway') return '4 4';
  return 'none';
}

function formatSpeedBadge(edge: GraphEdge): string | null {
  if (edge.linkSpeedMbps) {
    return edge.linkSpeedMbps >= 1000
      ? `${(edge.linkSpeedMbps / 1000).toFixed(edge.linkSpeedMbps % 1000 === 0 ? 0 : 1)}G`
      : `${edge.linkSpeedMbps}M`;
  }
  if (edge.medium === 'wifi') return 'Wi-Fi';
  if (edge.medium === 'fiber') return 'Fiber';
  return null;
}

function midpoint(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): { midX: number; midY: number } {
  return { midX: (x1 + x2) / 2, midY: (y1 + y2) / 2 };
}

// ─── Shared fixture helpers ────────────────────────────────────────────────

function makeEdge(overrides: Partial<GraphEdge> = {}): GraphEdge {
  return {
    id: 'e-test-1',
    source: 'dev-a',
    target: 'dev-b',
    relationshipType: 'physical-cable',
    medium: 'ethernet',
    isRedundantCycle: false,
    ...overrides,
  };
}

// ─── Stroke colour tests ───────────────────────────────────────────────────

describe('Stage 3.5 CP3: Edge stroke colour selection', () => {
  it('physical-cable uses cobalt blue unselected', () => {
    const edge = makeEdge({ relationshipType: 'physical-cable' });
    assert.equal(getEdgeStroke(edge, false), '#0284C7');
  });

  it('physical-cable uses darker blue when selected', () => {
    const edge = makeEdge({ relationshipType: 'physical-cable' });
    assert.equal(getEdgeStroke(edge, true), '#2563EB');
  });

  it('wireless-association uses emerald green unselected', () => {
    const edge = makeEdge({ relationshipType: 'wireless-association', medium: 'wifi' });
    assert.equal(getEdgeStroke(edge, false), '#10B981');
  });

  it('wireless-association uses darker green when selected', () => {
    const edge = makeEdge({ relationshipType: 'wireless-association', medium: 'wifi' });
    assert.equal(getEdgeStroke(edge, true), '#059669');
  });

  it('logical-subnet uses slate grey', () => {
    const edge = makeEdge({ relationshipType: 'logical-subnet' });
    assert.equal(getEdgeStroke(edge, false), '#64748B');
  });

  it('inferred-gateway uses muted grey', () => {
    const edge = makeEdge({ relationshipType: 'inferred-gateway' });
    assert.equal(getEdgeStroke(edge, false), '#94A3B8');
  });

  it('redundant cycle edge uses amber regardless of relationship type', () => {
    const edge = makeEdge({
      relationshipType: 'physical-cable',
      isRedundantCycle: true,
    });
    assert.equal(getEdgeStroke(edge, false), '#D97706');
    assert.equal(getEdgeStroke(edge, true), '#D97706');
  });
});

// ─── Dash array tests ──────────────────────────────────────────────────────

describe('Stage 3.5 CP3: Edge dash array selection', () => {
  it('physical-cable renders solid line', () => {
    assert.equal(getEdgeDasharray(makeEdge({ relationshipType: 'physical-cable' })), 'none');
  });

  it('wireless-association renders dashed line', () => {
    assert.equal(
      getEdgeDasharray(makeEdge({ relationshipType: 'wireless-association' })),
      '6 4',
    );
  });

  it('logical-subnet renders dotted line', () => {
    assert.equal(getEdgeDasharray(makeEdge({ relationshipType: 'logical-subnet' })), '3 3');
  });

  it('redundant cycle uses amber dash pattern', () => {
    assert.equal(getEdgeDasharray(makeEdge({ isRedundantCycle: true })), '5 3');
  });
});

// ─── Speed badge formatting tests ─────────────────────────────────────────

describe('Stage 3.5 CP3: Edge speed badge formatting', () => {
  it('formats 100 Mbps as 100M', () => {
    assert.equal(formatSpeedBadge(makeEdge({ linkSpeedMbps: 100 })), '100M');
  });

  it('formats exactly 1000 Mbps as 1G', () => {
    assert.equal(formatSpeedBadge(makeEdge({ linkSpeedMbps: 1000 })), '1G');
  });

  it('formats 2500 Mbps as 2.5G', () => {
    assert.equal(formatSpeedBadge(makeEdge({ linkSpeedMbps: 2500 })), '2.5G');
  });

  it('formats 10000 Mbps as 10G', () => {
    assert.equal(formatSpeedBadge(makeEdge({ linkSpeedMbps: 10000 })), '10G');
  });

  it('shows Wi-Fi label when no speed set and medium is wifi', () => {
    assert.equal(formatSpeedBadge(makeEdge({ medium: 'wifi', linkSpeedMbps: undefined })), 'Wi-Fi');
  });

  it('shows Fiber label when no speed set and medium is fiber', () => {
    assert.equal(
      formatSpeedBadge(makeEdge({ medium: 'fiber', linkSpeedMbps: undefined })),
      'Fiber',
    );
  });

  it('returns null when no speed or special medium', () => {
    assert.equal(formatSpeedBadge(makeEdge({ medium: 'ethernet', linkSpeedMbps: undefined })), null);
  });
});

// ─── Midpoint geometry tests ───────────────────────────────────────────────

describe('Stage 3.5 CP3: Edge midpoint geometry', () => {
  it('computes midpoint of horizontal segment', () => {
    const { midX, midY } = midpoint(0, 100, 200, 100);
    assert.equal(midX, 100);
    assert.equal(midY, 100);
  });

  it('computes midpoint of diagonal segment', () => {
    const { midX, midY } = midpoint(0, 0, 100, 200);
    assert.equal(midX, 50);
    assert.equal(midY, 100);
  });

  it('handles negative coordinates', () => {
    const { midX, midY } = midpoint(-100, -100, 100, 100);
    assert.equal(midX, 0);
    assert.equal(midY, 0);
  });
});
