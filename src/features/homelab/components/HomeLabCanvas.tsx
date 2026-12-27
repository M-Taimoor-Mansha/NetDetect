import React, { useState, useRef, useCallback, useEffect, type FC } from 'react';
import { ZoomIn, ZoomOut, Maximize2, RotateCcw, Map as MapIcon, Info, Link2 } from 'lucide-react';
import type { InventoryDevice, TopologyLink } from '../../topology/types/inventory.ts';
import type { CycleDetectionResult } from '../../topology/types/graph.ts';
import type { MapGroup } from '../types.ts';
import {
  getCategoryMeta,
  getConnectionStyle,
  HOMELAB_CONNECTION_STYLES,
  MANUAL_STATUS_META,
} from '../services/homelabCatalog.ts';
import { useI18n } from '../../../hooks/useI18n.ts';

export interface HomeLabCanvasProps {
  devices: InventoryDevice[];
  links: TopologyLink[];
  groups: MapGroup[];
  cycleResult: CycleDetectionResult;
  selectedDeviceId: string | null;
  selectedLinkId: string | null;
  selectedGroupId: string | null;
  isConnectingMode: boolean;
  connectSourceId: string | null;
  onSelectDevice: (id: string | null) => void;
  onSelectLink: (id: string | null) => void;
  onSelectGroup: (id: string | null) => void;
  onUpdateNodePosition: (id: string, x: number, y: number) => void;
  onUpdateGroupPosition: (id: string, x: number, y: number) => void;
  onNodeClickForConnect: (id: string) => void;
  onCancelConnect: () => void;
}

const NODE_WIDTH = 176;
const NODE_HEIGHT = 64;

export const HomeLabCanvas: FC<HomeLabCanvasProps> = ({
  devices,
  links,
  groups,
  cycleResult,
  selectedDeviceId,
  selectedLinkId,
  selectedGroupId,
  isConnectingMode,
  connectSourceId,
  onSelectDevice,
  onSelectLink,
  onSelectGroup,
  onUpdateNodePosition,
  onUpdateGroupPosition,
  onNodeClickForConnect,
  onCancelConnect,
}) => {
  const { t } = useI18n();
  const hl = t.homelab;

  const svgRef = useRef<SVGSVGElement | null>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [showLegend, setShowLegend] = useState(true);
  const [showMinimap, setShowMinimap] = useState(true);

  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  const [dragNode, setDragNode] = useState<{ id: string; offsetX: number; offsetY: number } | null>(null);
  const [dragGroup, setDragGroup] = useState<{ id: string; offsetX: number; offsetY: number } | null>(null);

  const deviceMap = new Map(devices.map((d) => [d.id, d]));

  const handleZoomIn = () => setZoom((z) => Math.min(z + 0.15, 2.4));
  const handleZoomOut = () => setZoom((z) => Math.max(z - 0.15, 0.35));
  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleFitToScreen = useCallback(() => {
    if (!svgRef.current || (devices.length === 0 && groups.length === 0)) return;
    const rect = svgRef.current.getBoundingClientRect();
    const viewW = rect.width || 900;
    const viewH = rect.height || 560;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const d of devices) {
      minX = Math.min(minX, d.uiPosition.x - NODE_WIDTH / 2);
      maxX = Math.max(maxX, d.uiPosition.x + NODE_WIDTH / 2);
      minY = Math.min(minY, d.uiPosition.y - NODE_HEIGHT / 2);
      maxY = Math.max(maxY, d.uiPosition.y + NODE_HEIGHT / 2);
    }
    for (const g of groups) {
      minX = Math.min(minX, g.x);
      maxX = Math.max(maxX, g.x + g.width);
      minY = Math.min(minY, g.y);
      maxY = Math.max(maxY, g.y + g.height);
    }

    if (!Number.isFinite(minX)) return;
    const pad = 48;
    const contentW = Math.max(maxX - minX + pad * 2, 320);
    const contentH = Math.max(maxY - minY + pad * 2, 240);
    const nextZoom = Math.min(Math.max(Math.min(viewW / contentW, viewH / contentH), 0.4), 1.35);
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    setZoom(nextZoom);
    setPan({
      x: viewW / 2 - centerX * nextZoom,
      y: viewH / 2 - centerY * nextZoom,
    });
  }, [devices, groups]);

  const prevCountRef = useRef(0);
  useEffect(() => {
    if (devices.length > 0 && prevCountRef.current === 0) {
      handleFitToScreen();
    }
    prevCountRef.current = devices.length;
  }, [devices.length, handleFitToScreen]);

  const getSvgCoords = (clientX: number, clientY: number) => {
    if (!svgRef.current) return { x: 0, y: 0 };
    const rect = svgRef.current.getBoundingClientRect();
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  const handleSvgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (e.target === svgRef.current || (e.target as Element).getAttribute('data-bg') === 'true') {
      onSelectDevice(null);
      onSelectLink(null);
      onSelectGroup(null);
      setIsPanning(true);
      setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (isPanning) {
      setPan({ x: e.clientX - panStart.x, y: e.clientY - panStart.y });
      return;
    }
    if (dragNode) {
      const coords = getSvgCoords(e.clientX, e.clientY);
      onUpdateNodePosition(
        dragNode.id,
        Math.round(coords.x - dragNode.offsetX),
        Math.round(coords.y - dragNode.offsetY)
      );
      return;
    }
    if (dragGroup) {
      const coords = getSvgCoords(e.clientX, e.clientY);
      onUpdateGroupPosition(
        dragGroup.id,
        Math.round(coords.x - dragGroup.offsetX),
        Math.round(coords.y - dragGroup.offsetY)
      );
    }
  };

  const handleSvgPointerUp = () => {
    setIsPanning(false);
    setDragNode(null);
    setDragGroup(null);
  };

  return (
    <div
      className="relative w-full h-[540px] lg:h-[620px] rounded-xl overflow-hidden border border-nd-border-dark bg-nd-surface-dark select-none"
      data-testid="homelab-canvas-container"
    >
      {/* Top Canvas Controls */}
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={handleZoomIn}
          title={hl.zoomIn}
          aria-label={hl.zoomIn}
          data-testid="homelab-zoom-in"
          className="p-2 rounded-md bg-[#22252D]/95 border border-[#343844] text-slate-200 hover:bg-[#2C303A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nd-brass cursor-pointer"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleZoomOut}
          title={hl.zoomOut}
          aria-label={hl.zoomOut}
          data-testid="homelab-zoom-out"
          className="p-2 rounded-md bg-[#22252D]/95 border border-[#343844] text-slate-200 hover:bg-[#2C303A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nd-brass cursor-pointer"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleFitToScreen}
          title={hl.fitToScreen}
          aria-label={hl.fitToScreen}
          data-testid="homelab-fit-screen"
          className="p-2 rounded-md bg-[#22252D]/95 border border-[#343844] text-slate-200 hover:bg-[#2C303A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nd-brass cursor-pointer"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleResetView}
          title={hl.resetLayout}
          aria-label={hl.resetLayout}
          data-testid="homelab-reset-view"
          className="p-2 rounded-md bg-[#22252D]/95 border border-[#343844] text-slate-200 hover:bg-[#2C303A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nd-brass cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <span className="px-2 py-1 rounded bg-[#22252D]/90 border border-[#343844] text-[11px] font-mono text-slate-300">
          {Math.round(zoom * 100)}%
        </span>
      </div>

      {/* Top-Right Toggles */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setShowLegend((v) => !v)}
          aria-pressed={showLegend}
          className={`px-2.5 py-1.5 rounded-md text-xs font-medium border flex items-center gap-1.5 cursor-pointer ${
            showLegend
              ? 'bg-nd-brass/20 border-nd-brass text-[#F5D08A]'
              : 'bg-[#22252D]/95 border-[#343844] text-slate-300'
          }`}
        >
          <Info className="w-3.5 h-3.5" />
          <span>{hl.toggleLegend}</span>
        </button>
        <button
          type="button"
          onClick={() => setShowMinimap((v) => !v)}
          aria-pressed={showMinimap}
          className={`px-2.5 py-1.5 rounded-md text-xs font-medium border flex items-center gap-1.5 cursor-pointer ${
            showMinimap
              ? 'bg-nd-brass/20 border-nd-brass text-[#F5D08A]'
              : 'bg-[#22252D]/95 border-[#343844] text-slate-300'
          }`}
        >
          <MapIcon className="w-3.5 h-3.5" />
          <span>{hl.toggleMinimap}</span>
        </button>
      </div>

      {/* Connecting Mode Banner */}
      {isConnectingMode && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-20 px-3.5 py-1.5 rounded-full bg-nd-brass text-nd-text-inverse text-xs font-bold flex items-center gap-2 shadow-md">
          <Link2 className="w-3.5 h-3.5" />
          <span>
            {connectSourceId
              ? 'Click destination node to connect'
              : 'Click source node to start connection'}
          </span>
          <button
            type="button"
            onClick={onCancelConnect}
            className="underline ml-1 cursor-pointer"
          >
            {hl.cancel}
          </button>
        </div>
      )}

      {/* Main Interactive SVG Canvas */}
      <svg
        ref={svgRef}
        className={`w-full h-full touch-none ${isPanning ? 'cursor-grabbing' : 'cursor-grab'}`}
        onPointerDown={handleSvgPointerDown}
        onPointerMove={handleSvgPointerMove}
        onPointerUp={handleSvgPointerUp}
        onPointerLeave={handleSvgPointerUp}
        data-testid="homelab-svg-canvas"
        role="img"
        aria-label={hl.studioTitle}
      >
        <defs>
          <pattern id="homelab-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <circle cx="1" cy="1" r="1" fill="#2A2E39" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#homelab-grid)" data-bg="true" />

        <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {/* Layer 1: Groups */}
          {groups.map((grp) => {
            const isSelected = grp.id === selectedGroupId;
            return (
              <g key={grp.id} data-testid={`homelab-group-${grp.id}`}>
                <rect
                  x={grp.x}
                  y={grp.y}
                  width={grp.width}
                  height={grp.height}
                  rx={12}
                  fill="#20232B"
                  fillOpacity={0.65}
                  stroke={isSelected ? '#C28B38' : '#343947'}
                  strokeWidth={isSelected ? 2 : 1.25}
                  strokeDasharray="6 4"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectGroup(grp.id);
                  }}
                />
                <g
                  className="cursor-move"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onSelectGroup(grp.id);
                    const coords = getSvgCoords(e.clientX, e.clientY);
                    setDragGroup({
                      id: grp.id,
                      offsetX: coords.x - grp.x,
                      offsetY: coords.y - grp.y,
                    });
                  }}
                >
                  <rect
                    x={grp.x + 12}
                    y={grp.y - 11}
                    width={Math.min(Math.max(grp.name.length * 7.5 + 24, 110), grp.width - 24)}
                    height={22}
                    rx={6}
                    fill="#262A34"
                    stroke={isSelected ? '#C28B38' : '#3E4454'}
                  />
                  <text
                    x={grp.x + 22}
                    y={grp.y + 4}
                    fill="#E2E8F0"
                    fontSize="11"
                    fontWeight="600"
                  >
                    {grp.name}
                  </text>
                </g>
              </g>
            );
          })}

          {/* Layer 2: Connections */}
          {links.map((lnk) => {
            const src = deviceMap.get(lnk.sourceDeviceId);
            const dst = deviceMap.get(lnk.targetDeviceId);
            if (!src || !dst) return null;

            const style = getConnectionStyle(lnk.relationshipType, lnk.medium);
            const isSelected = lnk.id === selectedLinkId;
            const isCycle = cycleResult.cycleEdgeIds.includes(lnk.id);
            const midX = (src.uiPosition.x + dst.uiPosition.x) / 2;
            const midY = (src.uiPosition.y + dst.uiPosition.y) / 2;

            return (
              <g
                key={lnk.id}
                className="cursor-pointer"
                data-testid={`homelab-edge-${lnk.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectLink(lnk.id);
                }}
              >
                {/* Invisible wider hit target */}
                <line
                  x1={src.uiPosition.x}
                  y1={src.uiPosition.y}
                  x2={dst.uiPosition.x}
                  y2={dst.uiPosition.y}
                  stroke="transparent"
                  strokeWidth={14}
                />
                <line
                  x1={src.uiPosition.x}
                  y1={src.uiPosition.y}
                  x2={dst.uiPosition.x}
                  y2={dst.uiPosition.y}
                  stroke={isSelected ? '#FFFFFF' : style.strokeHex}
                  strokeWidth={isSelected ? 3 : style.isPhysical ? 2.4 : 1.8}
                  strokeDasharray={style.dashArray}
                  strokeOpacity={isSelected ? 1 : 0.85}
                />
                {(lnk.label || lnk.vlanId || lnk.linkSpeedMbps || isCycle) && (
                  <g transform={`translate(${midX}, ${midY})`}>
                    <rect
                      x={-48}
                      y={-10}
                      width={96}
                      height={20}
                      rx={4}
                      fill="#18191E"
                      stroke={isSelected ? '#FFFFFF' : style.strokeHex}
                      strokeWidth={1}
                    />
                    <text
                      x={0}
                      y={3.5}
                      textAnchor="middle"
                      fill="#E2E8F0"
                      fontSize="9.5"
                      fontFamily="monospace"
                    >
                      {(
                        lnk.label ||
                        lnk.vlanId ||
                        (lnk.linkSpeedMbps ? `${lnk.linkSpeedMbps}M` : 'Cycle')
                      ).slice(0, 14)}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Layer 3: Nodes */}
          {devices.map((dev) => {
            const catMeta = getCategoryMeta(dev.category);
            const status = dev.manualStatus ?? 'unknown';
            const statusMeta = MANUAL_STATUS_META[status];
            const isSelected = dev.id === selectedDeviceId || dev.id === connectSourceId;
            const x = dev.uiPosition.x - NODE_WIDTH / 2;
            const y = dev.uiPosition.y - NODE_HEIGHT / 2;

            return (
              <g
                key={dev.id}
                transform={`translate(${x}, ${y})`}
                className="cursor-pointer"
                data-testid={`homelab-node-${dev.id}`}
                tabIndex={0}
                role="button"
                aria-label={`${dev.name} (${catMeta.defaultLabel})`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (isConnectingMode) {
                      onNodeClickForConnect(dev.id);
                    } else {
                      onSelectDevice(dev.id);
                    }
                  }
                }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (isConnectingMode) {
                    onNodeClickForConnect(dev.id);
                    return;
                  }
                  onSelectDevice(dev.id);
                  const coords = getSvgCoords(e.clientX, e.clientY);
                  setDragNode({
                    id: dev.id,
                    offsetX: coords.x - dev.uiPosition.x,
                    offsetY: coords.y - dev.uiPosition.y,
                  });
                }}
              >
                <rect
                  width={NODE_WIDTH}
                  height={NODE_HEIGHT}
                  rx={8}
                  fill="#232630"
                  stroke={isSelected ? '#C28B38' : '#3A3F4E'}
                  strokeWidth={isSelected ? 2.2 : 1.2}
                />
                {/* Left accent bar */}
                <rect
                  x={0}
                  y={0}
                  width={4}
                  height={NODE_HEIGHT}
                  rx={2}
                  fill={catMeta.accentHex}
                />
                {/* Status dot */}
                <circle cx={NODE_WIDTH - 12} cy={14} r={4} fill={statusMeta.dotHex} />
                {/* Title */}
                <text
                  x={14}
                  y={22}
                  fill="#F8FAFC"
                  fontSize="11.5"
                  fontWeight="600"
                >
                  {dev.name.length > 20 ? `${dev.name.slice(0, 19)}…` : dev.name}
                </text>
                {/* Category label */}
                <text x={14} y={38} fill="#94A3B8" fontSize="9.5">
                  {catMeta.defaultLabel}
                </text>
                {/* IP / Hostname / Network */}
                <text x={14} y={53} fill="#CBD5E1" fontSize="9.5" fontFamily="monospace">
                  {(dev.network.primaryIp || dev.network.hostname || dev.networkAssignment || '—').slice(
                    0,
                    22
                  )}
                </text>
              </g>
            );
          })}
        </g>
      </svg>

      {/* Empty Map Overlay */}
      {devices.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none px-6">
          <div className="max-w-sm text-center p-5 rounded-xl bg-[#22252D]/95 border border-[#343844] space-y-2">
            <p className="text-sm font-semibold text-white">{hl.emptyMapTitle}</p>
            <p className="text-xs text-slate-300 leading-relaxed">{hl.emptyMapDesc}</p>
          </div>
        </div>
      )}

      {/* Legend Overlay */}
      {showLegend && (
        <div
          className="absolute bottom-3 left-3 z-20 p-3 rounded-lg bg-[#20232B]/95 border border-[#343844] text-[11px] text-slate-200 max-w-[260px] space-y-1.5"
          data-testid="homelab-legend"
        >
          <p className="font-semibold text-slate-100">{hl.legendTitle}</p>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1">
            {HOMELAB_CONNECTION_STYLES.slice(0, 6).map((st) => (
              <div key={st.id} className="flex items-center gap-1.5 truncate">
                <svg width="18" height="6" aria-hidden="true">
                  <line
                    x1="0"
                    y1="3"
                    x2="18"
                    y2="3"
                    stroke={st.strokeHex}
                    strokeWidth="2"
                    strokeDasharray={st.dashArray}
                  />
                </svg>
                <span className="truncate text-[10px] text-slate-300">
                  {st.defaultLabel.split(' (')[0]}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Minimap Overview */}
      {showMinimap && devices.length > 0 && (
        <div
          className="hidden sm:block absolute bottom-3 right-3 z-20 w-36 h-24 rounded-lg bg-[#121318]/90 border border-[#343844] overflow-hidden p-1.5"
          aria-hidden="true"
          data-testid="homelab-minimap"
        >
          <svg viewBox="0 0 850 560" className="w-full h-full">
            {groups.map((g) => (
              <rect
                key={g.id}
                x={g.x}
                y={g.y}
                width={g.width}
                height={g.height}
                fill="#262A34"
                stroke="#475569"
                strokeWidth="4"
              />
            ))}
            {devices.map((d) => (
              <circle
                key={d.id}
                cx={d.uiPosition.x}
                cy={d.uiPosition.y}
                r={12}
                fill={d.id === selectedDeviceId ? '#C28B38' : '#38BDF8'}
              />
            ))}
          </svg>
        </div>
      )}
    </div>
  );
};
