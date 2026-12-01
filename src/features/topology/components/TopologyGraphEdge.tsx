import React, { type FC } from 'react';
import type { GraphEdge } from '../types/graph.ts';
import { useI18n } from '../../../hooks/useI18n.ts';

export interface TopologyGraphEdgeProps {
  edge: GraphEdge;
  sourceCoords: { x: number; y: number };
  targetCoords: { x: number; y: number };
  isSelected: boolean;
  onSelect: (edgeId: string) => void;
}

export const TopologyGraphEdge: FC<TopologyGraphEdgeProps> = ({
  edge,
  sourceCoords,
  targetCoords,
  isSelected,
  onSelect,
}) => {
  const { t } = useI18n();
  const x1 = sourceCoords.x;
  const y1 = sourceCoords.y;
  const x2 = targetCoords.x;
  const y2 = targetCoords.y;

  // Midpoint calculation for badges and labels
  const midX = (x1 + x2) / 2;
  const midY = (y1 + y2) / 2;

  // Determine stroke styling based on medium & cycle state
  let strokeColor = '#94A3B8';
  let strokeDasharray = 'none';
  let strokeWidth = isSelected ? '3' : '2';

  if (edge.isRedundantCycle) {
    strokeColor = '#D97706'; // Amber highlight for redundant spanning-tree cycle
    strokeDasharray = '5 3';
    strokeWidth = '2.5';
  } else if (edge.relationshipType === 'physical-cable') {
    strokeColor = isSelected ? '#2563EB' : '#0284C7';
    strokeDasharray = 'none';
  } else if (edge.relationshipType === 'wireless-association') {
    strokeColor = isSelected ? '#059669' : '#10B981';
    strokeDasharray = '6 4';
  } else if (edge.relationshipType === 'logical-subnet') {
    strokeColor = '#64748B';
    strokeDasharray = '3 3';
  } else if (edge.relationshipType === 'inferred-gateway') {
    strokeColor = '#94A3B8';
    strokeDasharray = '4 4';
  }

  // Format speed badge if available
  let speedBadgeText: string | null = null;
  if (edge.linkSpeedMbps) {
    speedBadgeText =
      edge.linkSpeedMbps >= 1000
        ? `${(edge.linkSpeedMbps / 1000).toFixed(edge.linkSpeedMbps % 1000 === 0 ? 0 : 1)}G`
        : `${edge.linkSpeedMbps}M`;
  } else if (edge.medium === 'wifi') {
    speedBadgeText = 'Wi-Fi';
  } else if (edge.medium === 'fiber') {
    speedBadgeText = 'Fiber';
  }

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect(edge.id);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(edge.id);
    }
  };

  return (
    <g
      className="cursor-pointer group select-none"
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      aria-label={`Link from ${edge.source} to ${edge.target}, ${edge.relationshipType}, ${edge.medium}`}
    >
      {/* Invisible wider hit area for easy clicking */}
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke="transparent"
        strokeWidth="16"
        className="cursor-pointer"
      />

      {/* Main Visible Link Line */}
      <line
        x1={x1}
        y1={y1}
        x2={x2}
        y2={y2}
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeDasharray={strokeDasharray}
        className="transition-colors duration-150 group-hover:stroke-blue-600"
      />

      {/* Cycle Indicator or Speed Badge at Midpoint */}
      {edge.isRedundantCycle ? (
        <g transform={`translate(${midX}, ${midY})`}>
          <rect
            x={-18}
            y={-8}
            width={36}
            height={16}
            rx={4}
            fill="#FEF3C7"
            stroke="#D97706"
            strokeWidth="1.2"
          />
          <text
            x={0}
            y={3.5}
            textAnchor="middle"
            fill="#92400E"
            fontSize="8"
            fontFamily="var(--nd-font-mono)"
            fontWeight="bold"
          >
            {t.topology.loopBadge}
          </text>
        </g>
      ) : speedBadgeText ? (
        <g transform={`translate(${midX}, ${midY})`}>
          <rect
            x={-16}
            y={-7}
            width={32}
            height={14}
            rx={3}
            fill="#FFFFFF"
            stroke={isSelected ? '#2563EB' : '#CBD5E1'}
            strokeWidth="1"
          />
          <text
            x={0}
            y={3}
            textAnchor="middle"
            fill="#475569"
            fontSize="8"
            fontFamily="var(--nd-font-mono)"
            fontWeight="600"
          >
            {speedBadgeText}
          </text>
        </g>
      ) : null}
    </g>
  );
};
