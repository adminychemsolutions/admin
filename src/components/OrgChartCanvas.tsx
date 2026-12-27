import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ImagePlus,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { DEPARTMENT_META } from '../data/defaultOrg';
import type { OrgChartState, OrgNode } from '../types/org';
import {
  BADGE_GAP_Y,
  BADGE_HEIGHT,
  computeChartLayout,
  getCardBoxHeight,
} from '../utils/layout';
import { AvatarBox } from './AvatarBox';
import { OrganicBackdrop, THEME_GREEN } from './OrganicBackdrop';

interface OrgChartCanvasProps {
  state: OrgChartState;
  images: Record<string, string>;
  selectedNodeId: string | null;
  searchQuery: string;
  onSelectNode: (id: string) => void;
  onQuickAddChild: (parentId: string) => void;
  onToggleCollapse: (id: string) => void;
  onUploadPhotoFile: (nodeId: string, file: File) => void;
  onUploadLogoFile: (file: File) => void;
  onUploadSecondaryLogoFile: (file: File) => void;
  onTriggerNodePhotoPicker: (nodeId: string) => void;
  onExpandCollapseAll: (collapsed: boolean) => void;
}

export const OrgChartCanvas: React.FC<OrgChartCanvasProps> = ({
  state,
  images,
  selectedNodeId,
  searchQuery,
  onSelectNode,
  onQuickAddChild,
  onToggleCollapse,
  onUploadPhotoFile,
  onUploadLogoFile,
  onUploadSecondaryLogoFile,
  onTriggerNodePhotoPicker,
  onExpandCollapseAll,
}) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const secondaryLogoInputRef = useRef<HTMLInputElement>(null);

  const [scale, setScale] = useState(0.72);
  const [pan, setPan] = useState({ x: 24, y: 20 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0, origX: 0, origY: 0 });
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const [logoDropActive, setLogoDropActive] = useState(false);
  const [secondaryLogoDropActive, setSecondaryLogoDropActive] = useState(false);

  const layout = useMemo(
    () => computeChartLayout(state.nodes, state.crossLinks, state.settings),
    [state.nodes, state.crossLinks, state.settings]
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchingIds = useMemo(() => {
    if (!normalizedQuery) return null;
    const set = new Set<string>();
    for (const n of state.nodes) {
      const hay = [
        n.title,
        n.name,
        ...(n.additionalNames || []),
        ...n.duties,
        n.brand,
        DEPARTMENT_META[n.department].label,
      ]
        .join(' ')
        .toLowerCase();
      if (hay.includes(normalizedQuery)) set.add(n.id);
    }
    return set;
  }, [state.nodes, normalizedQuery]);

  const fitToView = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const vw = vp.clientWidth;
    const vh = vp.clientHeight;
    if (vw <= 0 || vh <= 0) return;
    const pad = 28;
    const nextScale = Math.max(
      0.12,
      Math.min(1.05, Math.min((vw - pad * 2) / layout.width, (vh - pad * 2) / layout.height))
    );
    const nextX = Math.max(12, Math.round((vw - layout.width * nextScale) / 2));
    const nextY = Math.max(14, Math.round((vh - layout.height * nextScale) / 2));
    setScale(Number(nextScale.toFixed(3)));
    setPan({ x: nextX, y: nextY });
  }, [layout.width, layout.height]);

  // Fit nicely on initial mount and when viewport resizes cleanly
  const didAutoFitRef = useRef(false);
  useEffect(() => {
    if (!didAutoFitRef.current && viewportRef.current) {
      didAutoFitRef.current = true;
      fitToView();
    }
  }, [fitToView]);

  // Zoom toward pointer wheel
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > 0) {
      // Allow zoom with Ctrl/Meta+wheel or regular wheel while keeping feel natural
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.1 : 0.91;
        const vp = viewportRef.current;
        if (!vp) return;
        const rect = vp.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        setScale((prev) => {
          const next = Math.max(0.12, Math.min(2.0, prev * factor));
          const ratio = next / prev;
          setPan((p) => ({
            x: mx - (mx - p.x) * ratio,
            y: my - (my - p.y) * ratio,
          }));
          return next;
        });
      } else {
        // Normal wheel pans smoothly
        setPan((p) => ({
          x: p.x - e.deltaX,
          y: p.y - e.deltaY,
        }));
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Only pan when clicking the background canvas itself
    const target = e.target as HTMLElement;
    if (target.closest('[data-org-node]') || target.closest('[data-canvas-ui]')) return;
    if (e.button !== 0) return;
    setIsPanning(true);
    panStartRef.current = { x: e.clientX, y: e.clientY, origX: pan.x, origY: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPanning) return;
    const dx = e.clientX - panStartRef.current.x;
    const dy = e.clientY - panStartRef.current.y;
    setPan({ x: panStartRef.current.origX + dx, y: panStartRef.current.origY + dy });
  };

  const handlePointerUp = () => {
    setIsPanning(false);
  };

  const zoomBy = (factor: number) => {
    const vp = viewportRef.current;
    if (!vp) return;
    const cx = vp.clientWidth / 2;
    const cy = vp.clientHeight / 2;
    setScale((prev) => {
      const next = Math.max(0.12, Math.min(2.0, prev * factor));
      const ratio = next / prev;
      setPan((p) => ({
        x: cx - (cx - p.x) * ratio,
        y: cy - (cy - p.y) * ratio,
      }));
      return Number(next.toFixed(3));
    });
  };

  const resetZoom100 = () => {
    const vp = viewportRef.current;
    const vw = vp?.clientWidth || 1200;
    setScale(1);
    setPan({ x: Math.max(24, Math.round((vw - layout.width) / 2)), y: 20 });
  };

  const handleCardDragOver = (e: React.DragEvent, nodeId: string) => {
    if (!e.dataTransfer.types.includes('Files')) return;
    e.preventDefault();
    e.stopPropagation();
    if (dropTargetId !== nodeId) setDropTargetId(nodeId);
  };

  const handleCardDrop = (e: React.DragEvent, nodeId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDropTargetId(null);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      onUploadPhotoFile(nodeId, file);
    }
  };

  const totalRoles = state.nodes.filter((n) => n.tier !== 'division').length;
  const vacantCount = state.nodes.filter((n) => n.isVacant).length;
  const logoSrc = state.settings.logoImageId ? images[state.settings.logoImageId] : undefined;
  const secondaryLogoSrc = state.settings.secondaryLogoImageId
    ? images[state.settings.secondaryLogoImageId]
    : undefined;

  return (
    <div
      ref={viewportRef}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`org-canvas-grid print-chart-surface relative h-full w-full overflow-hidden select-none ${
        isPanning ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      {/* Scaled Chart Plane */}
      <div
        style={{
          width: layout.width,
          height: layout.height,
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
          transformOrigin: '0 0',
        }}
        className="relative overflow-hidden rounded-2xl border border-[#D4E0D6] bg-white shadow-[0_14px_44px_-22px_rgba(27,101,46,0.22)]"
      >
        {/* Organic Green Decorative Background Artwork */}
        <OrganicBackdrop width={layout.width} height={layout.height} />

        {/* Position Summary pinned to top-right edge */}
        <div className="pointer-events-none absolute right-16 top-7 z-10 flex items-center gap-4 text-[22px] text-slate-500 font-mono tabular-nums whitespace-nowrap">
          <span>{totalRoles} positions</span>
          {vacantCount > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span className="text-red-700 font-medium">{vacantCount} open</span>
            </>
          )}
        </div>

        {/* Enlarged Primary Company Logo (YChem) pinned to top-left corner */}
        <div className="absolute left-16 top-12 z-10 flex flex-col items-start text-left">
          <input
            ref={logoInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadLogoFile(f);
              e.currentTarget.value = '';
            }}
          />
          <button
            type="button"
            data-canvas-ui
            onClick={() => logoInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setLogoDropActive(true);
            }}
            onDragLeave={() => setLogoDropActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setLogoDropActive(false);
              const f = e.dataTransfer.files?.[0];
              if (f && f.type.startsWith('image/')) onUploadLogoFile(f);
            }}
            title="Click or drop image to upload company logo"
            className={`group flex shrink-0 items-start justify-start rounded-2xl border-2 transition-colors ${
              logoSrc
                ? 'h-[560px] w-[920px] border-transparent bg-transparent p-0 hover:border-[#1B652E]/25'
                : logoDropActive
                ? 'h-48 items-center border-dashed border-[#1B652E] bg-[#E9F2EB] px-12'
                : 'h-48 items-center border-dashed border-[#8EB191] bg-[#F5F9F5] px-12 hover:border-[#1B652E] hover:bg-[#E9F2EB]'
            }`}
          >
            {logoSrc ? (
              <img
                src={logoSrc}
                alt="Company logo"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain object-left-top"
              />
            ) : (
              <span className="flex items-center gap-3 text-2xl font-medium text-[#1B652E]/80 group-hover:text-[#1B652E] whitespace-nowrap">
                <ImagePlus className="h-8 w-8" />
                Insert Logo
              </span>
            )}
          </button>
        </div>

        {/* Enlarged Besteam Logo pinned to top-right corner */}
        <div className="absolute right-16 top-16 z-10 flex flex-col items-end text-right">
          <input
            ref={secondaryLogoInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadSecondaryLogoFile(f);
              e.currentTarget.value = '';
            }}
          />
          <button
            type="button"
            data-canvas-ui
            onClick={() => secondaryLogoInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setSecondaryLogoDropActive(true);
            }}
            onDragLeave={() => setSecondaryLogoDropActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setSecondaryLogoDropActive(false);
              const f = e.dataTransfer.files?.[0];
              if (f && f.type.startsWith('image/')) onUploadSecondaryLogoFile(f);
            }}
            title="Click or drop image to upload Besteam logo"
            className={`group flex shrink-0 items-start justify-end rounded-2xl border-2 transition-colors ${
              secondaryLogoSrc
                ? 'h-[560px] w-[920px] border-transparent bg-transparent p-0 hover:border-[#1B652E]/25'
                : secondaryLogoDropActive
                ? 'h-48 items-center border-dashed border-[#1B652E] bg-[#E9F2EB] px-12'
                : 'h-48 items-center border-dashed border-[#8EB191] bg-[#F5F9F5] px-12 hover:border-[#1B652E] hover:bg-[#E9F2EB]'
            }`}
          >
            {secondaryLogoSrc ? (
              <img
                src={secondaryLogoSrc}
                alt="Besteam logo"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain object-right-top"
              />
            ) : (
              <span className="flex items-center gap-3 text-2xl font-medium text-[#1B652E]/80 group-hover:text-[#1B652E] whitespace-nowrap">
                <ImagePlus className="h-8 w-8" />
                Insert Besteam Logo
              </span>
            )}
          </button>
        </div>

        {/* Company Title & Subtitle centered directly above the org structure */}
        <div className="pointer-events-none absolute left-1/2 top-14 z-10 max-w-[1800px] -translate-x-1/2 px-10 text-center">
          <h2
            style={{ color: THEME_GREEN }}
            className="text-[68px] font-extrabold uppercase tracking-[0.03em] leading-[1.06]"
          >
            {state.settings.orgName}
          </h2>
          <p
            style={{ color: THEME_GREEN }}
            className="text-[30px] font-semibold tracking-[0.02em] opacity-85 mt-3"
          >
            {state.settings.subtitle}
          </p>
        </div>

        {/* SVG Connector Layer */}
        <svg
          width={layout.width}
          height={layout.height}
          className="pointer-events-none absolute inset-0"
          aria-hidden="true"
        >
          {/* Direct reporting lines */}
          {layout.edges.map((edge) => (
            <path
              key={edge.id}
              d={edge.d}
              fill="none"
              stroke="#6B7C70"
              strokeWidth={2.6}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}

          {/* Cross-functional dashed coordination lines */}
          {layout.crossLinks.map((rl) => {
            const fromNode = layout.nodes.find((n) => n.node.id === rl.link.fromId);
            const toNode = layout.nodes.find((n) => n.node.id === rl.link.toId);
            const strokeColor = rl.link.color || '#D97706';
            const left =
              fromNode && toNode ? (fromNode.x <= toNode.x ? fromNode : toNode) : null;
            const right =
              fromNode && toNode ? (fromNode.x <= toNode.x ? toNode : fromNode) : null;
            return (
              <g key={rl.link.id}>
                <path
                  d={rl.d}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={2.8}
                  strokeDasharray="10 8"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  opacity={0.92}
                />
                {left && right && (
                  <>
                    <circle
                      cx={left.x + left.width}
                      cy={left.y + left.height * 0.5}
                      r={6}
                      fill={strokeColor}
                    />
                    <circle
                      cx={right.x}
                      cy={right.y + right.height * 0.5}
                      r={6}
                      fill={strokeColor}
                    />
                  </>
                )}
              </g>
            );
          })}
        </svg>

        {/* Cross-link legend pills inside chart only when links are shown */}
        {layout.crossLinks.length > 0 && (
          <div className="pointer-events-none absolute right-20 bottom-8 flex items-center gap-7 text-[20px] text-slate-500">
            <span className="flex items-center gap-2.5">
              <span className="inline-block h-[3px] w-9 bg-slate-400" />
              Direct reporting
            </span>
            <span className="flex items-center gap-2.5">
              <span className="inline-block w-9 border-t-[3px] border-dashed border-amber-600" />
              Cross-functional coordination
            </span>
          </div>
        )}

        {/* Interactive Node Cards */}
        {layout.nodes.map((ln) => {
          const { node, x, y, width, height, hiddenDescendantCount, totalChildCount } = ln;
          const dept = DEPARTMENT_META[node.department];
          const isSelected = selectedNodeId === node.id;
          const isDimmed = matchingIds !== null && !matchingIds.has(node.id);
          const isDropTarget = dropTargetId === node.id;
          const photoSrc = node.photoId ? images[node.photoId] : undefined;

          return (
            <NodeCard
              key={node.id}
              node={node}
              x={x}
              y={y}
              width={width}
              height={height}
              dept={dept}
              photoSrc={photoSrc}
              showPhotos={state.settings.showPhotos}
              showDuties={state.settings.showDuties}
              showBrandLabels={state.settings.showBrandLabels}
              isSelected={isSelected}
              isDimmed={isDimmed}
              isDropTarget={isDropTarget}
              hiddenDescendantCount={hiddenDescendantCount}
              totalChildCount={totalChildCount}
              onSelect={() => onSelectNode(node.id)}
              onQuickAdd={() => onQuickAddChild(node.id)}
              onToggleCollapse={() => onToggleCollapse(node.id)}
              onQuickPhotoPicker={() => onTriggerNodePhotoPicker(node.id)}
              onDragOver={(e) => handleCardDragOver(e, node.id)}
              onDragLeave={() => setDropTargetId((cur) => (cur === node.id ? null : cur))}
              onDrop={(e) => handleCardDrop(e, node.id)}
            />
          );
        })}
      </div>

      {/* Floating Bottom-Left Zoom Controls */}
      <div
        data-canvas-ui
        className="no-print absolute bottom-4 left-4 flex items-center gap-1 rounded-xl border border-[#DCE2E9] bg-white/95 p-1.5 shadow-[0_8px_24px_-12px_rgba(15,23,42,0.2)] backdrop-blur-sm"
      >
        <button
          type="button"
          onClick={() => zoomBy(0.86)}
          aria-label="Zoom out"
          title="Zoom out"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="min-w-[50px] text-center font-mono text-xs font-medium text-slate-700 tabular-nums">
          {Math.round(scale * 100)}%
        </span>
        <button
          type="button"
          onClick={() => zoomBy(1.16)}
          aria-label="Zoom in"
          title="Zoom in"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
        >
          <Plus className="h-4 w-4" />
        </button>
        <span className="mx-1 h-4 w-px bg-slate-200" aria-hidden="true" />
        <button
          type="button"
          onClick={fitToView}
          title="Fit chart to view"
          className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          Fit
        </button>
        <button
          type="button"
          onClick={resetZoom100}
          title="Reset zoom to 100%"
          className="flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          100%
        </button>
        <span className="mx-1 h-4 w-px bg-slate-200" aria-hidden="true" />
        <button
          type="button"
          onClick={() => onExpandCollapseAll(false)}
          className="flex h-8 items-center rounded-lg px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap"
        >
          Expand All
        </button>
      </div>

      {/* Quiet Canvas Hint on Bottom-Right */}
      <div
        data-canvas-ui
        className="no-print pointer-events-none absolute right-4 bottom-4 hidden rounded-lg bg-white/85 px-3 py-1.5 text-[11px] text-slate-500 backdrop-blur-sm border border-[#E2E6EB] lg:block"
      >
        Click any card to edit · Drop an image on a card to set photo · Drag canvas to pan · Ctrl + Scroll to zoom
      </div>
    </div>
  );
};

interface NodeCardProps {
  node: OrgNode;
  x: number;
  y: number;
  width: number;
  height: number;
  dept: (typeof DEPARTMENT_META)[keyof typeof DEPARTMENT_META];
  photoSrc?: string;
  showPhotos: boolean;
  showDuties: boolean;
  showBrandLabels: boolean;
  isSelected: boolean;
  isDimmed: boolean;
  isDropTarget: boolean;
  hiddenDescendantCount: number;
  totalChildCount: number;
  onSelect: () => void;
  onQuickAdd: () => void;
  onToggleCollapse: () => void;
  onQuickPhotoPicker: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
}

const NodeCard: React.FC<NodeCardProps> = ({
  node,
  x,
  y,
  width,
  height,
  dept,
  photoSrc,
  showPhotos,
  showDuties,
  showBrandLabels,
  isSelected,
  isDimmed,
  isDropTarget,
  hiddenDescendantCount,
  totalChildCount,
  onSelect,
  onQuickAdd,
  onToggleCollapse,
  onQuickPhotoPicker,
  onDragOver,
  onDragLeave,
  onDrop,
}) => {
  const activeDuties = showDuties ? node.duties.filter((d) => d.trim().length > 0) : [];
  const extraNames = node.additionalNames?.filter(Boolean) || [];

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect();
    }
  };

  if (node.tier === 'division') {
    return (
      <div
        data-org-node
        role="button"
        tabIndex={0}
        onClick={onSelect}
        onKeyDown={handleKey}
        style={{
          left: x,
          top: y,
          width,
          height,
          backgroundColor: THEME_GREEN,
          borderColor: isSelected ? '#0F3C1B' : THEME_GREEN,
        }}
        className={`group absolute flex cursor-pointer items-center justify-center rounded-full border-3 px-7 text-center text-white transition-all duration-150 ${
          isSelected
            ? 'ring-4 ring-[#1B652E]/35 shadow-lg'
            : 'shadow-[0_10px_24px_-12px_rgba(27,101,46,0.45)] hover:shadow-lg'
        } ${isDimmed ? 'opacity-30' : 'opacity-100'}`}
      >
        <span className="font-display text-[24px] font-bold leading-tight tracking-[0.01em]">
          {node.title}
        </span>

        {/* Quick add report button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onQuickAdd();
          }}
          title={`Add position under ${node.title}`}
          aria-label={`Add position under ${node.title}`}
          className="no-print absolute -right-4 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 opacity-0 shadow-sm transition-all hover:border-[#1B652E] hover:bg-[#1B652E] hover:text-white group-hover:opacity-100 focus:opacity-100"
        >
          <Plus className="h-5 w-5" />
        </button>

        {/* Collapse / expand button */}
        {totalChildCount > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse();
            }}
            title={node.collapsed ? 'Expand team' : 'Collapse team'}
            aria-label={node.collapsed ? 'Expand team' : 'Collapse team'}
            className="no-print absolute -bottom-4 left-1/2 flex h-7 min-w-[34px] -translate-x-1/2 items-center justify-center gap-0.5 rounded-full border-2 border-[#8EB191] bg-white px-2 text-xs font-mono font-medium text-[#1B652E] shadow-sm transition-colors hover:border-[#1B652E] hover:bg-[#E9F2EB]"
          >
            {node.collapsed ? (
              <>
                <ChevronRight className="h-4 w-4" />
                {hiddenDescendantCount}
              </>
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        )}
      </div>
    );
  }

  // Executive or Role Card — pure white rounded box + signature green role capsule below
  const isExec = node.tier === 'executive';
  const boxHeight = getCardBoxHeight(node, height);
  const capsuleColor = node.isVacant ? '#B91C1C' : THEME_GREEN;
  const displayName = node.isVacant ? 'Open Position' : node.name || 'Unassigned';

  return (
    <div
      data-org-node
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={handleKey}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      style={{
        left: x,
        top: y,
        width,
        minHeight: height,
      }}
      className={`group absolute flex cursor-pointer flex-col items-center overflow-visible transition-opacity duration-150 ${
        isSelected ? 'z-20' : 'z-10'
      } ${isDimmed ? 'opacity-25' : 'opacity-100'}`}
    >
      {/* White Rounded Profile Card */}
      <div
        style={{
          minHeight: boxHeight,
          borderColor: isDropTarget
            ? THEME_GREEN
            : isSelected
            ? THEME_GREEN
            : node.isVacant
            ? '#DC2626'
            : '#68776B',
        }}
        className={`relative flex w-full flex-col justify-center rounded-[24px] bg-white px-5 py-4 transition-all duration-150 ${
          node.isVacant ? 'border-[2.2px] border-dashed' : isExec ? 'border-[2.6px]' : 'border-[2px]'
        } ${
          isDropTarget
            ? 'ring-4 ring-[#1B652E]/35 shadow-lg scale-[1.02]'
            : isSelected
            ? 'ring-4 ring-[#1B652E]/30 shadow-md'
            : 'shadow-[0_6px_22px_-12px_rgba(27,101,46,0.22)] group-hover:border-[#1B652E] group-hover:shadow-md'
        }`}
      >
        {/* Drop overlay indicator */}
        {isDropTarget && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center rounded-[22px] bg-[#1B652E]/12 backdrop-blur-[1px]">
            <span className="rounded-xl bg-[#1B652E] px-4 py-2 text-lg font-semibold text-white shadow">
              Drop to set photo
            </span>
          </div>
        )}

        <div className="flex items-start gap-4">
          {showPhotos && (
            <AvatarBox
              name={node.name}
              title={node.title}
              department={node.department}
              isVacant={node.isVacant}
              photoSrc={photoSrc}
              shape="rounded"
              forestStyle
              focusX={node.photoFocusX ?? 50}
              focusY={node.photoFocusY ?? 30}
              zoom={node.photoZoom ?? 1}
              size={isExec ? 102 : 92}
              interactiveUpload
              onQuickUpload={onQuickPhotoPicker}
            />
          )}

          <div className="min-w-0 flex-1 pt-0.5">
            <div
              style={{ color: node.isVacant ? '#B91C1C' : THEME_GREEN }}
              className={`font-display leading-tight truncate ${
                isExec ? 'text-[26px] font-bold' : 'text-[23px] font-bold'
              }`}
            >
              {displayName}
            </div>

            <div className="mt-2 space-y-1 text-[18.5px] leading-snug text-slate-600">
              <div className="flex gap-2 min-w-0">
                <span className="text-slate-400 shrink-0">Dept:</span>
                <span className="truncate font-medium text-slate-700">{dept.shortLabel}</span>
              </div>
              {showBrandLabels && node.brand !== 'shared' && (
                <div className="flex gap-2 min-w-0">
                  <span className="text-slate-400 shrink-0">Unit:</span>
                  <span
                    className={`truncate font-semibold ${
                      node.brand === 'ychem' ? 'text-[#1B652E]' : 'text-[#1D4ED8]'
                    }`}
                  >
                    {node.brand === 'ychem' ? 'YChem' : 'Besteam'}
                  </span>
                </div>
              )}
              {extraNames.map((n, i) => (
                <div key={i} className="truncate text-slate-600">
                  + {n}
                </div>
              ))}
              {isExec && node.note && (
                <div className="truncate text-[17px] text-slate-500">{node.note}</div>
              )}
            </div>
          </div>
        </div>

        {/* Job responsibilities / duties */}
        {activeDuties.length > 0 && (
          <div className="mt-3 border-t border-slate-100 pt-2.5 space-y-1">
            {activeDuties.map((duty, i) => (
              <div key={i} className="text-[19px] leading-snug text-[#1B652E]">
                <span className="font-mono text-[17px] mr-1.5 tabular-nums opacity-75">{i + 1}.</span>
                {duty}
              </div>
            ))}
          </div>
        )}

        {/* Quick add report button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onQuickAdd();
          }}
          title={`Add report under ${node.title}`}
          aria-label={`Add report under ${node.title}`}
          className="no-print absolute -right-4 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 opacity-0 shadow-sm transition-all hover:border-[#1B652E] hover:bg-[#1B652E] hover:text-white group-hover:opacity-100 focus:opacity-100"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>

      {/* Signature Forest Green Role Capsule directly underneath the card */}
      <div
        style={{
          marginTop: BADGE_GAP_Y,
          minHeight: BADGE_HEIGHT,
          backgroundColor: capsuleColor,
        }}
        className="relative flex max-w-[96%] items-center justify-center rounded-full px-7 py-2 text-center shadow-[0_6px_16px_-6px_rgba(27,101,46,0.45)]"
      >
        <span className="font-display text-[21px] font-bold leading-tight text-white">
          {node.title}
        </span>

        {/* Collapse / expand button */}
        {totalChildCount > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse();
            }}
            title={node.collapsed ? 'Expand direct reports' : 'Collapse direct reports'}
            aria-label={node.collapsed ? 'Expand direct reports' : 'Collapse direct reports'}
            className="no-print absolute -bottom-4 left-1/2 flex h-7 min-w-[34px] -translate-x-1/2 items-center justify-center gap-0.5 rounded-full border-2 border-[#8EB191] bg-white px-2 text-xs font-mono font-medium text-[#1B652E] shadow-sm transition-colors hover:border-[#1B652E] hover:bg-[#E9F2EB]"
          >
            {node.collapsed ? (
              <>
                <ChevronRight className="h-4 w-4" />
                {hiddenDescendantCount}
              </>
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        )}
      </div>
    </div>
  );
};
