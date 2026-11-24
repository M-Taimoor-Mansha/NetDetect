import React, { type FC, type KeyboardEvent } from 'react';
import type { GraphNode } from '../types/graph.ts';
import type { NetworkDeviceCategory, DeviceEvidenceState } from '../types/inventory.ts';

export interface TopologyGraphNodeProps {
  node: GraphNode;
  ipAddress?: string | null;
  isSelected: boolean;
  isConnectingSource: boolean;
  onSelect: (nodeId: string) => void;
  onDragStart: (nodeId: string, clientX: number, clientY: number) => void;
  onConnectTarget?: (nodeId: string) => void;
  onKeyDownNav?: (nodeId: string, direction: 'up' | 'down' | 'left' | 'right') => void;
}

/**
 * Returns an SVG path for a given category icon.
 */
function getCategoryIconPath(category: NetworkDeviceCategory): React.ReactNode {
  switch (category) {
    case 'gateway':
    case 'router':
      // Router / Gateway icon
      return (
        <path
          d="M4 11a8 8 0 0 1 16 0M7 14a5 5 0 0 1 10 0M10 17a2 2 0 0 1 4 0M12 20h.01"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      );
    case 'switch':
      // Switch icon
      return (
        <path
          d="M4 6h16M4 12h16M4 18h16M7 6v12M17 6v12"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      );
    case 'access-point':
      // Access point / Wi-Fi icon
      return (
        <path
          d="M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      );
    case 'server':
    case 'nas':
      // Server / NAS icon
      return (
        <g stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="2" width="20" height="8" rx="2" ry="2" />
          <rect x="2" y="14" width="20" height="8" rx="2" ry="2" />
          <line x1="6" y1="6" x2="6.01" y2="6" />
          <line x1="6" y1="18" x2="6.01" y2="18" />
        </g>
      );
    case 'mobile':
      // Smartphone icon
      return (
        <g stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="7" y="2" width="10" height="20" rx="2" ry="2" />
          <line x1="11" y1="18" x2="13" y2="18" />
        </g>
      );
    case 'printer':
      // Printer icon
      return (
        <g stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="6 9 6 2 18 2 18 9" />
          <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
          <rect x="6" y="14" width="12" height="8" />
        </g>
      );
    case 'iot-smart-home':
      // IoT Home icon
      return (
        <g stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </g>
      );
    case 'computer':
    default:
      // Computer / Laptop / Default icon
      return (
        <g stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
          <line x1="8" y1="21" x2="16" y2="21" />
          <line x1="12" y1="17" x2="12" y2="21" />
        </g>
      );
  }
}

/**
 * Returns color tokens for the evidence state badge ring.
 */
function getEvidenceColor(state: DeviceEvidenceState): { fill: string; stroke: string } {
  switch (state) {
    case 'user-confirmed':
      return { fill: '#10B981', stroke: '#059669' }; // Emerald verified
    case 'lease-recorded-active':
      return { fill: '#0EA5E9', stroke: '#0284C7' }; // Cyan lease active
    case 'lease-recorded-expired':
      return { fill: '#F59E0B', stroke: '#D97706' }; // Amber lease expired
    case 'inferred-gateway':
    default:
      return { fill: '#6366F1', stroke: '#4F46E5' }; // Indigo inferred
  }
}

export const TopologyGraphNode: FC<TopologyGraphNodeProps> = ({
  node,
  ipAddress,
  isSelected,
  isConnectingSource,
  onSelect,
  onDragStart,
  onConnectTarget,
  onKeyDownNav,
}) => {
  const evidenceColors = getEvidenceColor(node.evidenceState);

  const handleMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isConnectingSource && onConnectTarget) {
      onConnectTarget(node.id);
      return;
    }
    onDragStart(node.id, e.clientX, e.clientY);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (isConnectingSource && onConnectTarget) {
      onConnectTarget(node.id);
      return;
    }
    if (e.touches.length > 0) {
      const touch = e.touches[0];
      onDragStart(node.id, touch.clientX, touch.clientY);
    }
  };

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isConnectingSource && onConnectTarget) {
      onConnectTarget(node.id);
    } else {
      onSelect(node.id);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<SVGGElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleClick(e as unknown as React.MouseEvent);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      onKeyDownNav?.(node.id, 'up');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      onKeyDownNav?.(node.id, 'down');
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onKeyDownNav?.(node.id, 'left');
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      onKeyDownNav?.(node.id, 'right');
    }
  };

  // Truncate node label if longer than 15 characters
  const displayLabel =
    node.label.length > 15 ? `${node.label.substring(0, 13)}…` : node.label;

  return (
    <g
      transform={`translate(${node.x}, ${node.y})`}
      className="cursor-grab active:cursor-grabbing focus:outline-none select-none transition-transform duration-75"
      role="button"
      tabIndex={0}
      aria-label={`Device ${node.label}, ${node.category}, ${node.evidenceState}`}
      aria-selected={isSelected}
      onClick={handleClick}
      onMouseDown={handleMouseDown}
      onTouchStart={handleTouchStart}
      onKeyDown={handleKeyDown}
    >
      {/* Outer Selection Highlight Ring */}
      {isSelected && (
        <circle
          cx={0}
          cy={0}
          r={34}
          fill="none"
          stroke="#2563EB"
          strokeWidth="2.5"
          strokeDasharray="4 3"
          className="animate-pulse"
        />
      )}

      {/* Connecting Mode Target Ring */}
      {isConnectingSource && (
        <circle
          cx={0}
          cy={0}
          r={36}
          fill="none"
          stroke="#10B981"
          strokeWidth="2"
          strokeDasharray="3 3"
          className="animate-spin"
        />
      )}

      {/* Main Node Background Drop Shadow */}
      <circle cx={0} cy={2} r={26} fill="rgba(15, 23, 42, 0.08)" />

      {/* Main Node Circular Surface */}
      <circle
        cx={0}
        cy={0}
        r={26}
        fill="#FFFFFF"
        stroke={isSelected ? '#2563EB' : '#CBD5E1'}
        strokeWidth={isSelected ? '2.5' : '1.5'}
        className="transition-colors duration-150 hover:stroke-nd-teal"
      />

      {/* Category Icon */}
      <g
        transform="translate(-12, -12) scale(1)"
        className={isSelected ? 'text-blue-600' : 'text-slate-700'}
      >
        {getCategoryIconPath(node.category)}
      </g>

      {/* Evidence State Indicator Dot */}
      <circle
        cx={18}
        cy={-18}
        r={6}
        fill={evidenceColors.fill}
        stroke="#FFFFFF"
        strokeWidth="2"
      />

      {/* Gateway Badge if applicable */}
      {node.isGateway && (
        <g transform="translate(-24, -22)">
          <rect
            x={0}
            y={0}
            width={18}
            height={10}
            rx={3}
            fill="#1E3A8A"
            stroke="#FFFFFF"
            strokeWidth="1"
          />
          <text
            x={9}
            y={7.5}
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="7"
            fontFamily="var(--nd-font-mono)"
            fontWeight="bold"
          >
            GW
          </text>
        </g>
      )}

      {/* Primary Device Label */}
      <text
        x={0}
        y={40}
        textAnchor="middle"
        fontSize="11"
        fontWeight="600"
        fontFamily="var(--nd-font-heading)"
        fill="#0F172A"
        className="pointer-events-none"
      >
        {displayLabel}
      </text>

      {/* Secondary IP Address Label */}
      {ipAddress && (
        <text
          x={0}
          y={53}
          textAnchor="middle"
          fontSize="9.5"
          fontFamily="var(--nd-font-mono)"
          fill="#64748B"
          className="pointer-events-none"
        >
          {ipAddress}
        </text>
      )}
    </g>
  );
};
