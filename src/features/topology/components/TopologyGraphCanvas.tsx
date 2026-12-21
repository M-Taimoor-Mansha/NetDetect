import React, { useState, useRef, useCallback, useEffect, type FC } from 'react';
import { ZoomIn, ZoomOut, Maximize2, RotateCcw, AlertTriangle, Link2, Info } from 'lucide-react';
import type { GraphNode, GraphEdge, CycleDetectionResult } from '../types/graph.ts';
import type { InventoryDevice } from '../types/inventory.ts';
import { TopologyGraphNode } from './TopologyGraphNode.tsx';
import { TopologyGraphEdge } from './TopologyGraphEdge.tsx';
import { useI18n } from '../../../hooks/useI18n.ts';

export interface TopologyGraphCanvasProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  rawDevices: InventoryDevice[];
  cycleResult: CycleDetectionResult;
  selectedDeviceId: string | null;
  selectedEdgeId: string | null;
  isConnectingMode: boolean;
  onSelectDevice: (deviceId: string | null) => void;
  onSelectEdge: (edgeId: string | null) => void;
  onUpdateNodePosition: (nodeId: string, x: number, y: number) => void;
  onRequestConnect: (sourceId: string, targetId: string) => void;
  onCancelConnect?: () => void;
}

export const TopologyGraphCanvas: FC<TopologyGraphCanvasProps> = ({
  nodes,
  edges,
  rawDevices,
  cycleResult,
  selectedDeviceId,
  selectedEdgeId,
  isConnectingMode,
  onSelectDevice,
  onSelectEdge,
  onUpdateNodePosition,
  onRequestConnect,
  onCancelConnect,
}) => {
  const { t } = useI18n();
  const top = t.topology;

  const svgRef = useRef<SVGSVGElement | null>(null);

  // Pan and Zoom View State
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);

  // Interaction dragging states
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });

  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // Connect source tracking
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);

  // Build device lookup map for IP addresses
  const deviceMap = new Map<string, InventoryDevice>(rawDevices.map((d) => [d.id, d]));

  // Build node coordinates lookup map for edges
  const nodeCoordsMap = new Map<string, { x: number; y: number }>(
    nodes.map((n) => [n.id, { x: n.x, y: n.y }]),
  );

  // Zoom handlers
  const handleZoomIn = () => setZoom((prev) => Math.min(prev + 0.2, 2.5));
  const handleZoomOut = () => setZoom((prev) => Math.max(prev - 0.2, 0.4));
  const handleResetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // Fit to view calculation
  const handleFitToView = useCallback(() => {
    if (nodes.length === 0 || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const width = rect.width || 800;
    const height = rect.height || 600;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    nodes.forEach((n) => {
      if (n.x < minX) minX = n.x;
      if (n.x > maxX) maxX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.y > maxY) maxY = n.y;
    });

    const padding = 120;
    const graphWidth = Math.max(maxX - minX + padding * 2, 400);
    const graphHeight = Math.max(maxY - minY + padding * 2, 300);

    const scaleX = width / graphWidth;
    const scaleY = height / graphHeight;
    const newZoom = Math.min(Math.max(Math.min(scaleX, scaleY), 0.5), 1.6);

    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    setZoom(newZoom);
    setPan({
      x: width / 2 - centerX * newZoom,
      y: height / 2 - centerY * newZoom,
    });
  }, [nodes]);

  // Initial auto-fit when nodes first load (avoid resetting pan/zoom while dragging nodes)
  const hasAutoFittedRef = useRef(false);
  useEffect(() => {
    if (nodes.length > 0 && !hasAutoFittedRef.current) {
      hasAutoFittedRef.current = true;
      handleFitToView();
    } else if (nodes.length === 0) {
      hasAutoFittedRef.current = false;
    }
  }, [nodes.length, handleFitToView]);

  // Canvas Mouse / Touch events for Panning and Dragging
  const handleCanvasMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return; // Only primary mouse button
    setIsPanning(true);
    setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (draggedNodeId) {
      // Dragging a specific node
      const currentSvg = svgRef.current;
      if (!currentSvg) return;
      const rect = currentSvg.getBoundingClientRect();
      const mouseSvgX = (e.clientX - rect.left - pan.x) / zoom;
      const mouseSvgY = (e.clientY - rect.top - pan.y) / zoom;
      onUpdateNodePosition(
        draggedNodeId,
        Math.round(mouseSvgX - dragOffset.x),
        Math.round(mouseSvgY - dragOffset.y),
      );
    } else if (isPanning) {
      // Panning canvas background
      setPan({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y,
      });
    }
  };

  const handleCanvasMouseUp = () => {
    setIsPanning(false);
    setDraggedNodeId(null);
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const zoomDelta = e.deltaY > 0 ? -0.1 : 0.1;
    setZoom((prev) => Math.min(Math.max(prev + zoomDelta, 0.4), 2.5));
  };

  // Node drag start callback from TopologyGraphNode
  const handleNodeDragStart = (nodeId: string, clientX: number, clientY: number) => {
    const currentSvg = svgRef.current;
    if (!currentSvg) return;
    const rect = currentSvg.getBoundingClientRect();
    const targetNode = nodes.find((n) => n.id === nodeId);
    if (!targetNode) return;

    const mouseSvgX = (clientX - rect.left - pan.x) / zoom;
    const mouseSvgY = (clientY - rect.top - pan.y) / zoom;

    setDraggedNodeId(nodeId);
    setDragOffset({
      x: mouseSvgX - targetNode.x,
      y: mouseSvgY - targetNode.y,
    });
  };

  // Handle connecting mode node selection
  const handleConnectNodeClick = (nodeId: string) => {
    if (!connectSourceId) {
      setConnectSourceId(nodeId);
    } else if (connectSourceId !== nodeId) {
      onRequestConnect(connectSourceId, nodeId);
      setConnectSourceId(null);
    }
  };

  // Handle keyboard navigation between connected nodes
  const handleKeyDownNav = (nodeId: string, direction: 'up' | 'down' | 'left' | 'right') => {
    const currentNode = nodes.find((n) => n.id === nodeId);
    if (!currentNode) return;

    // Find all adjacent nodes connected via edges
    const neighborIds = edges
      .filter((e) => e.source === nodeId || e.target === nodeId)
      .map((e) => (e.source === nodeId ? e.target : e.source));

    const neighborNodes = nodes.filter((n) => neighborIds.includes(n.id));
    if (neighborNodes.length === 0) return;

    // Filter by direction
    let candidates = neighborNodes;
    if (direction === 'up') candidates = neighborNodes.filter((n) => n.y < currentNode.y);
    else if (direction === 'down') candidates = neighborNodes.filter((n) => n.y > currentNode.y);
    else if (direction === 'left') candidates = neighborNodes.filter((n) => n.x < currentNode.x);
    else if (direction === 'right') candidates = neighborNodes.filter((n) => n.x > currentNode.x);

    const target = candidates.length > 0 ? candidates[0] : neighborNodes[0];
    if (target) {
      onSelectDevice(target.id);
    }
  };

  return (
    <div className="relative w-full h-[580px] bg-nd-surface-stone border border-nd-border rounded-xl overflow-hidden select-none">
      {/* Top Floating Controls & Cycle Warning */}
      <div className="absolute top-4 inset-x-4 z-20 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
        {/* Left Status & Cycle Warning Pill */}
        <div className="flex items-center gap-2 pointer-events-auto">
          {cycleResult.hasCycles && (
            <div className="flex items-center gap-2 bg-amber-50 text-amber-900 border border-amber-300 px-3 py-1.5 rounded-lg text-xs font-medium shadow-xs animate-in fade-in">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                <strong>{top.cycleWarning}:</strong> {top.cycleWarningDetail}
              </span>
            </div>
          )}

          {isConnectingMode && (
            <div className="flex items-center gap-2 bg-blue-50 text-blue-900 border border-blue-300 px-3 py-1.5 rounded-lg text-xs font-medium shadow-xs">
              <Link2 className="w-4 h-4 text-blue-600 animate-pulse shrink-0" />
              <span>
                {connectSourceId
                  ? 'Click target device to complete connection'
                  : 'Click first device to begin link'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setConnectSourceId(null);
                  onCancelConnect?.();
                }}
                className="ms-2 px-2 py-0.5 rounded bg-blue-200 text-blue-800 text-[10px] font-bold hover:bg-blue-300"
              >
                {top.cancel}
              </button>
            </div>
          )}
        </div>

        {/* Right Canvas Toolbar (Zoom, Fit, Reset) */}
        <div className="flex items-center gap-1.5 bg-white/95 backdrop-blur-sm border border-nd-border p-1 rounded-lg shadow-sm pointer-events-auto">
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label={top.zoomIn}
            title={top.zoomIn}
            className="p-1.5 rounded hover:bg-slate-100 text-slate-700 transition-colors"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            aria-label={top.zoomOut}
            title={top.zoomOut}
            className="p-1.5 rounded hover:bg-slate-100 text-slate-700 transition-colors"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="font-mono text-xs px-1.5 text-slate-500 min-w-[42px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <div className="w-px h-4 bg-slate-200" />
          <button
            type="button"
            onClick={handleFitToView}
            aria-label={top.fitToView}
            title={top.fitToView}
            className="p-1.5 rounded hover:bg-slate-100 text-slate-700 transition-colors"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleResetZoom}
            aria-label={top.resetView}
            title={top.resetView}
            className="p-1.5 rounded hover:bg-slate-100 text-slate-700 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom Hint Banner */}
      <div className="absolute bottom-3 start-4 z-20 pointer-events-none hidden sm:flex items-center gap-3 text-[11px] text-slate-500 font-sans">
        <span className="flex items-center gap-1 bg-white/90 backdrop-blur-xs px-2.5 py-1 rounded-md border border-slate-200">
          <Info className="w-3.5 h-3.5 text-slate-400" />
          {top.dragHint}
        </span>
        <span className="bg-white/90 backdrop-blur-xs px-2.5 py-1 rounded-md border border-slate-200">
          {top.keyboardNavHint}
        </span>
      </div>

      {/* SVG Interactive Canvas */}
      <svg
        ref={svgRef}
        className="w-full h-full cursor-grab active:cursor-grabbing focus:outline-none"
        onMouseDown={handleCanvasMouseDown}
        onMouseMove={handleCanvasMouseMove}
        onMouseUp={handleCanvasMouseUp}
        onMouseLeave={handleCanvasMouseUp}
        onWheel={handleWheel}
        tabIndex={0}
        aria-label={top.viewCanvas}
      >
        <defs>
          {/* Subtle Grid Dot Pattern */}
          <pattern
            id="nd-topo-grid"
            width={30 * zoom}
            height={30 * zoom}
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(${pan.x % (30 * zoom)}, ${pan.y % (30 * zoom)})`}
          >
            <circle cx="2" cy="2" r="1" fill="#D4CDC3" opacity="0.8" />
          </pattern>
        </defs>

        {/* Background Grid Layer */}
        <rect width="100%" height="100%" fill="url(#nd-topo-grid)" />

        {/* Transformed Scene Graph */}
        <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {/* Edges Layer (Rendered below nodes) */}
          <g className="edges-layer">
            {edges.map((edge) => {
              const sourceCoords = nodeCoordsMap.get(edge.source);
              const targetCoords = nodeCoordsMap.get(edge.target);
              if (!sourceCoords || !targetCoords) return null;

              const isEdgeCyclic = cycleResult.cycleEdgeIds.includes(edge.id);

              return (
                <TopologyGraphEdge
                  key={edge.id}
                  edge={{
                    ...edge,
                    isRedundantCycle: isEdgeCyclic,
                  }}
                  sourceCoords={sourceCoords}
                  targetCoords={targetCoords}
                  isSelected={selectedEdgeId === edge.id}
                  onSelect={onSelectEdge}
                />
              );
            })}
          </g>

          {/* Nodes Layer */}
          <g className="nodes-layer">
            {nodes.map((node) => {
              const rawDevice = deviceMap.get(node.id);
              const isSelected = selectedDeviceId === node.id;
              const isConnectingSource = connectSourceId === node.id;

              return (
                <TopologyGraphNode
                  key={node.id}
                  node={node}
                  ipAddress={rawDevice?.network.primaryIp}
                  isSelected={isSelected}
                  isConnectingSource={isConnectingSource}
                  onSelect={(id) => onSelectDevice(id)}
                  onDragStart={handleNodeDragStart}
                  onConnectTarget={isConnectingMode ? handleConnectNodeClick : undefined}
                  onKeyDownNav={handleKeyDownNav}
                />
              );
            })}
          </g>
        </g>
      </svg>
    </div>
  );
};
