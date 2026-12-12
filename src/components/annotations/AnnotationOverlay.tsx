import { useEffect, useRef, useState } from 'react';
import type {
  AnnotationItem,
  AnnotationStampKind,
  AnnotationTool,
  FreehandAnnotation,
  LaserPointerState,
  NormalizedPoint,
  ShapeAnnotation,
  TextAnnotation,
} from '../../../shared/types';
import {
  ANNOTATION_STAMPS,
  buildSmoothPath,
  clamp01,
  getAnnotationBounds,
  getArrowHeadPoints,
  hitTestAnnotation,
  translateAnnotation,
} from './annotationConstants';
import type { AuthorBadge } from './useAnnotations';

function isShapeTool(
  tool: AnnotationTool
): tool is 'line' | 'arrow' | 'rect' | 'ellipse' {
  return tool === 'line' || tool === 'arrow' || tool === 'rect' || tool === 'ellipse';
}

function isFreehandTool(
  tool: AnnotationTool
): tool is 'pen' | 'highlighter' | 'vanishing' {
  return tool === 'pen' || tool === 'highlighter' || tool === 'vanishing';
}

function constrainShapeEnd(
  start: NormalizedPoint,
  rawEnd: NormalizedPoint,
  kind: 'line' | 'arrow' | 'rect' | 'ellipse',
  width: number,
  height: number,
  shiftKey: boolean
): NormalizedPoint {
  if (!shiftKey) return rawEnd;
  const dx = (rawEnd.x - start.x) * width;
  const dy = (rawEnd.y - start.y) * height;
  if (kind === 'rect' || kind === 'ellipse') {
    const side = Math.max(Math.abs(dx), Math.abs(dy));
    return {
      x: clamp01(start.x + (Math.sign(dx) || 1) * (side / width)),
      y: clamp01(start.y + (Math.sign(dy) || 1) * (side / height)),
    };
  }
  const angle = Math.atan2(dy, dx);
  const snappedAngle = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
  const len = Math.hypot(dx, dy);
  return {
    x: clamp01(start.x + (len * Math.cos(snappedAngle)) / width),
    y: clamp01(start.y + (len * Math.sin(snappedAngle)) / height),
  };
}

function renderAnnotationSvgItem(
  item: AnnotationItem,
  width: number,
  height: number,
  isDraft = false
) {
  if (item.kind === 'pen' || item.kind === 'highlighter' || item.kind === 'vanishing') {
    const isHighlighter = item.kind === 'highlighter';
    const isVanishing = item.kind === 'vanishing';
    const d = buildSmoothPath(item.points, width, height);
    const strokeW = isHighlighter ? item.strokeWidth * 2.6 : item.strokeWidth;
    const opacity = isHighlighter ? 0.38 : isDraft ? 0.88 : 1;

    return (
      <g
        key={item.id}
        className={isVanishing && !isDraft ? 'animate-annotation-vanish' : undefined}
        style={{ opacity }}
      >
        {isVanishing && (
          <path
            d={d}
            fill="none"
            stroke={item.color}
            strokeWidth={strokeW + 6}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.22}
          />
        )}
        <path
          d={d}
          fill="none"
          stroke={item.color}
          strokeWidth={strokeW}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    );
  }

  if (item.kind === 'line' || item.kind === 'arrow') {
    const x1 = item.start.x * width;
    const y1 = item.start.y * height;
    const x2 = item.end.x * width;
    const y2 = item.end.y * height;
    return (
      <g key={item.id} style={{ opacity: isDraft ? 0.85 : 1 }}>
        <line
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke={item.color}
          strokeWidth={item.strokeWidth}
          strokeLinecap="round"
        />
        {item.kind === 'arrow' && Math.hypot(x2 - x1, y2 - y1) > 6 && (
          <polygon
            points={getArrowHeadPoints(x1, y1, x2, y2, item.strokeWidth)}
            fill={item.color}
          />
        )}
      </g>
    );
  }

  if (item.kind === 'rect') {
    const x = Math.min(item.start.x, item.end.x) * width;
    const y = Math.min(item.start.y, item.end.y) * height;
    const w = Math.abs(item.end.x - item.start.x) * width;
    const h = Math.abs(item.end.y - item.start.y) * height;
    return (
      <rect
        key={item.id}
        x={x}
        y={y}
        width={Math.max(2, w)}
        height={Math.max(2, h)}
        rx={4}
        fill="none"
        stroke={item.color}
        strokeWidth={item.strokeWidth}
        style={{ opacity: isDraft ? 0.85 : 1 }}
      />
    );
  }

  if (item.kind === 'ellipse') {
    const cx = ((item.start.x + item.end.x) / 2) * width;
    const cy = ((item.start.y + item.end.y) / 2) * height;
    const rx = Math.max(1, (Math.abs(item.end.x - item.start.x) * width) / 2);
    const ry = Math.max(1, (Math.abs(item.end.y - item.start.y) * height) / 2);
    return (
      <ellipse
        key={item.id}
        cx={cx}
        cy={cy}
        rx={rx}
        ry={ry}
        fill="none"
        stroke={item.color}
        strokeWidth={item.strokeWidth}
        style={{ opacity: isDraft ? 0.85 : 1 }}
      />
    );
  }

  if (item.kind === 'stamp') {
    const def =
      ANNOTATION_STAMPS.find((s) => s.kind === item.stamp) ?? ANNOTATION_STAMPS[0];
    const cx = item.x * width;
    const cy = item.y * height;
    const size = item.size || 32;
    const useColor = item.stamp === 'thumbsup' ? def.color : def.color;
    return (
      <g
        key={item.id}
        transform={`translate(${cx.toFixed(1)}, ${cy.toFixed(1)})`}
        className="animate-stamp-pop"
      >
        <circle
          r={size * 0.52}
          fill="#ffffff"
          fillOpacity={0.92}
          stroke={useColor}
          strokeWidth={2.5}
        />
        <text
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={size * 0.62}
          fontWeight={800}
          fill={useColor}
          style={{ userSelect: 'none' }}
        >
          {def.symbol}
        </text>
      </g>
    );
  }

  if (item.kind === 'text') {
    // Text annotation rendered cleanly in SVG with subtle high-contrast pill
    const tx = item.x * width;
    const ty = item.y * height;
    const fontSize = item.fontSize || 20;
    const isLightInk =
      item.color.toLowerCase() === '#ffffff' || item.color.toLowerCase() === '#facc15';
    const pillBg = isLightInk ? 'rgba(15, 23, 42, 0.78)' : 'rgba(255, 255, 255, 0.88)';
    const pillBorder = isLightInk ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.12)';
    const estWidth = Math.max(44, item.text.length * fontSize * 0.58 + 18);
    const estHeight = fontSize * 1.45;

    return (
      <g key={item.id} transform={`translate(${tx.toFixed(1)}, ${ty.toFixed(1)})`}>
        <rect
          x={0}
          y={0}
          width={estWidth}
          height={estHeight}
          rx={8}
          fill={pillBg}
          stroke={pillBorder}
          strokeWidth={1}
        />
        <text
          x={9}
          y={estHeight / 2}
          dominantBaseline="central"
          fill={item.color}
          fontSize={fontSize}
          fontWeight={700}
          fontFamily="Inter, system-ui, sans-serif"
        >
          {item.text}
        </text>
      </g>
    );
  }

  return null;
}

export function AnnotationOverlay({
  slideId,
  items,
  drafts,
  lasers,
  recentBadges,
  visible,
  active,
  tool,
  color,
  strokeWidth,
  stamp,
  role,
  myAuthorId,
  myAuthorName,
  showAnnotatorNames,
  logicalSize,
  onAdd,
  onUpdate,
  onDelete,
  onDraft,
  onLaser,
}: {
  slideId: string;
  items: AnnotationItem[];
  drafts: AnnotationItem[];
  lasers: LaserPointerState[];
  recentBadges: AuthorBadge[];
  visible: boolean;
  active: boolean;
  tool: AnnotationTool;
  color: string;
  strokeWidth: number;
  stamp: AnnotationStampKind;
  role: 'admin' | 'member';
  myAuthorId: string;
  myAuthorName: string;
  showAnnotatorNames: boolean;
  logicalSize?: { width: number; height: number };
  onAdd: (item: AnnotationItem) => void;
  onUpdate: (before: AnnotationItem, after: AnnotationItem) => void;
  onDelete: (item: AnnotationItem) => void;
  onDraft: (item: AnnotationItem | null) => void;
  onLaser: (x: number, y: number, color: string, active: boolean) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [measuredSize, setMeasuredSize] = useState({ width: 960, height: 540 });
  const [localDraft, setLocalDraft] = useState<AnnotationItem | null>(null);
  const [localLaser, setLocalLaser] = useState<{ x: number; y: number } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dragMoveItem, setDragMoveItem] = useState<AnnotationItem | null>(null);
  const [pendingTextPos, setPendingTextPos] = useState<{ x: number; y: number } | null>(null);
  const [pendingTextValue, setPendingTextValue] = useState('');

  const pointerActiveRef = useRef(false);
  const dragOriginRef = useRef<{
    xNorm: number;
    yNorm: number;
    originalItem: AnnotationItem;
  } | null>(null);
  const erasedInDragRef = useRef<Set<string>>(new Set());
  const localDraftRef = useRef<AnnotationItem | null>(null);
  localDraftRef.current = localDraft;

  const width = logicalSize?.width ?? measuredSize.width;
  const height = logicalSize?.height ?? measuredSize.height;

  // Measure live container when not fixed to a 16:9 logical canvas
  useEffect(() => {
    if (logicalSize) return;
    const el = containerRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setMeasuredSize({
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [logicalSize]);

  // Reset tool-transient states on slide/tool/active change
  useEffect(() => {
    if (!active || tool !== 'select') {
      setSelectedId(null);
      setDragMoveItem(null);
    }
    if (!active || tool !== 'text') {
      setPendingTextPos(null);
      setPendingTextValue('');
    }
    if (!active || tool !== 'laser') {
      setLocalLaser((prev) => {
        if (prev) onLaser(0, 0, color, false);
        return null;
      });
    }
  }, [active, tool, slideId, color, onLaser]);

  // Delete selected annotation with Delete / Backspace
  useEffect(() => {
    if (!active || tool !== 'select' || !selectedId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const targetItem = items.find((i) => i.id === selectedId);
        if (targetItem && (role === 'admin' || targetItem.authorId === myAuthorId)) {
          e.preventDefault();
          onDelete(targetItem);
          setSelectedId(null);
        }
      } else if (e.key === 'Escape') {
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, tool, selectedId, items, role, myAuthorId, onDelete]);

  const canEditItem = (item: AnnotationItem) =>
    role === 'admin' || item.authorId === myAuthorId;

  const getNormalizedCoords = (clientX: number, clientY: number): NormalizedPoint => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0.5, y: 0.5 };
    return {
      x: clamp01((clientX - rect.left) / rect.width),
      y: clamp01((clientY - rect.top) / rect.height),
    };
  };

  const commitPendingText = () => {
    if (!pendingTextPos) return;
    const trimmed = pendingTextValue.trim();
    if (trimmed) {
      const item: TextAnnotation = {
        id: crypto.randomUUID(),
        slideId,
        authorId: myAuthorId,
        authorName: myAuthorName,
        authorRole: role,
        color,
        strokeWidth,
        createdAt: Date.now(),
        kind: 'text',
        x: pendingTextPos.x,
        y: pendingTextPos.y,
        text: trimmed.slice(0, 200),
        fontSize: strokeWidth <= 3 ? 16 : strokeWidth >= 10 ? 26 : 20,
      };
      onAdd(item);
    }
    setPendingTextPos(null);
    setPendingTextValue('');
  };

  const eraseAtPoint = (pt: NormalizedPoint) => {
    const px = pt.x * width;
    const py = pt.y * height;
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      if (!canEditItem(item) || erasedInDragRef.current.has(item.id)) continue;
      if (hitTestAnnotation(item, px, py, width, height, 14)) {
        erasedInDragRef.current.add(item.id);
        onDelete(item);
        break;
      }
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!active || e.button !== 0) return;
    if (pendingTextPos) {
      commitPendingText();
      return;
    }
    e.stopPropagation();

    const pt = getNormalizedCoords(e.clientX, e.clientY);

    if (tool === 'text') {
      setPendingTextPos({
        x: Math.max(0.03, Math.min(0.78, pt.x)),
        y: Math.max(0.04, Math.min(0.86, pt.y)),
      });
      setPendingTextValue('');
      return;
    }

    if (tool === 'stamp') {
      onAdd({
        id: crypto.randomUUID(),
        slideId,
        authorId: myAuthorId,
        authorName: myAuthorName,
        authorRole: role,
        color,
        strokeWidth,
        createdAt: Date.now(),
        kind: 'stamp',
        x: pt.x,
        y: pt.y,
        stamp,
        size: strokeWidth <= 3 ? 26 : strokeWidth >= 10 ? 40 : 32,
      });
      return;
    }

    if (tool === 'laser') {
      pointerActiveRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      setLocalLaser(pt);
      onLaser(pt.x, pt.y, color, true);
      return;
    }

    if (tool === 'eraser') {
      pointerActiveRef.current = true;
      erasedInDragRef.current = new Set();
      e.currentTarget.setPointerCapture(e.pointerId);
      eraseAtPoint(pt);
      return;
    }

    if (tool === 'select') {
      const px = pt.x * width;
      const py = pt.y * height;
      let hit: AnnotationItem | null = null;
      for (let i = items.length - 1; i >= 0; i--) {
        const candidate = items[i];
        if (!canEditItem(candidate)) continue;
        if (hitTestAnnotation(candidate, px, py, width, height, 14)) {
          hit = candidate;
          break;
        }
      }
      if (hit) {
        setSelectedId(hit.id);
        setDragMoveItem(hit);
        dragOriginRef.current = { xNorm: pt.x, yNorm: pt.y, originalItem: hit };
        pointerActiveRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      } else {
        setSelectedId(null);
      }
      return;
    }

    if (isFreehandTool(tool)) {
      pointerActiveRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      const draft: FreehandAnnotation = {
        id: crypto.randomUUID(),
        slideId,
        authorId: myAuthorId,
        authorName: myAuthorName,
        authorRole: role,
        color,
        strokeWidth,
        createdAt: Date.now(),
        kind: tool,
        points: [pt],
      };
      setLocalDraft(draft);
      onDraft(draft);
      return;
    }

    if (isShapeTool(tool)) {
      pointerActiveRef.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      const draft: ShapeAnnotation = {
        id: crypto.randomUUID(),
        slideId,
        authorId: myAuthorId,
        authorName: myAuthorName,
        authorRole: role,
        color,
        strokeWidth,
        createdAt: Date.now(),
        kind: tool,
        start: pt,
        end: pt,
      };
      setLocalDraft(draft);
      onDraft(draft);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!active) return;
    const pt = getNormalizedCoords(e.clientX, e.clientY);

    if (tool === 'laser') {
      if (e.pointerType !== 'touch' || pointerActiveRef.current) {
        setLocalLaser(pt);
        onLaser(pt.x, pt.y, color, true);
      }
      return;
    }

    if (!pointerActiveRef.current) return;

    if (tool === 'eraser') {
      eraseAtPoint(pt);
      return;
    }

    if (tool === 'select' && dragOriginRef.current) {
      const dx = pt.x - dragOriginRef.current.xNorm;
      const dy = pt.y - dragOriginRef.current.yNorm;
      setDragMoveItem(translateAnnotation(dragOriginRef.current.originalItem, dx, dy));
      return;
    }

    const current = localDraftRef.current;
    if (!current) return;

    if (
      current.kind === 'pen' ||
      current.kind === 'highlighter' ||
      current.kind === 'vanishing'
    ) {
      const last = current.points[current.points.length - 1];
      if (last) {
        const distPx = Math.hypot((pt.x - last.x) * width, (pt.y - last.y) * height);
        if (distPx < 2.2) return;
      }
      const next: FreehandAnnotation = {
        ...current,
        points: [...current.points, pt],
      };
      setLocalDraft(next);
      onDraft(next);
      return;
    }

    if (
      current.kind === 'line' ||
      current.kind === 'arrow' ||
      current.kind === 'rect' ||
      current.kind === 'ellipse'
    ) {
      const end = constrainShapeEnd(
        current.start,
        pt,
        current.kind,
        width,
        height,
        e.shiftKey
      );
      const next: ShapeAnnotation = { ...current, end };
      setLocalDraft(next);
      onDraft(next);
    }
  };

  const finishPointerInteraction = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!pointerActiveRef.current) return;
    pointerActiveRef.current = false;

    if (tool === 'laser') {
      if (e.pointerType === 'touch') {
        setLocalLaser(null);
        onLaser(0, 0, color, false);
      }
      return;
    }

    if (tool === 'eraser') {
      erasedInDragRef.current = new Set();
      return;
    }

    if (tool === 'select' && dragOriginRef.current && dragMoveItem) {
      const orig = dragOriginRef.current.originalItem;
      dragOriginRef.current = null;
      if (JSON.stringify(orig) !== JSON.stringify(dragMoveItem)) {
        onUpdate(orig, dragMoveItem);
      }
      setDragMoveItem(null);
      return;
    }

    const finished = localDraftRef.current;
    if (!finished) return;
    setLocalDraft(null);
    onDraft(null);

    if (
      finished.kind === 'line' ||
      finished.kind === 'arrow' ||
      finished.kind === 'rect' ||
      finished.kind === 'ellipse'
    ) {
      const dist = Math.hypot(
        (finished.end.x - finished.start.x) * width,
        (finished.end.y - finished.start.y) * height
      );
      if (dist < 4) return;
    }

    onAdd(finished);
  };

  const handlePointerLeave = () => {
    if (tool === 'laser' && localLaser) {
      setLocalLaser(null);
      onLaser(0, 0, color, false);
    }
  };

  const displayedItems = items.map((item) =>
    dragMoveItem && item.id === dragMoveItem.id ? dragMoveItem : item
  );
  const selectedItem = selectedId
    ? displayedItems.find((item) => item.id === selectedId) ?? null
    : null;
  const selectedBounds = selectedItem
    ? getAnnotationBounds(selectedItem, width, height)
    : null;

  const cursorClass = !active
    ? ''
    : tool === 'text'
      ? 'cursor-text'
      : tool === 'select'
        ? 'cursor-move'
        : tool === 'eraser'
          ? 'cursor-cell'
          : tool === 'laser'
            ? 'cursor-none'
            : 'cursor-crosshair';

  return (
    <div
      ref={containerRef}
      data-testid="annotation-overlay"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={finishPointerInteraction}
      onPointerCancel={finishPointerInteraction}
      onPointerLeave={handlePointerLeave}
      className={`absolute inset-0 z-25 overflow-hidden select-none ${cursorClass}`}
      style={{
        pointerEvents: active ? 'auto' : 'none',
        touchAction: active ? 'none' : 'auto',
      }}
    >
      {visible && (
        <svg
          className="w-full h-full block pointer-events-none"
          viewBox={`0 0 ${Math.max(1, width)} ${Math.max(1, height)}`}
          aria-hidden="true"
        >
          {displayedItems.map((item) => renderAnnotationSvgItem(item, width, height, false))}
          {drafts.map((item) => renderAnnotationSvgItem(item, width, height, true))}
          {localDraft && renderAnnotationSvgItem(localDraft, width, height, true)}

          {selectedBounds && (
            <rect
              x={selectedBounds.minX}
              y={selectedBounds.minY}
              width={Math.max(16, selectedBounds.maxX - selectedBounds.minX)}
              height={Math.max(16, selectedBounds.maxY - selectedBounds.minY)}
              rx={6}
              fill="rgba(99, 102, 241, 0.08)"
              stroke="#6366f1"
              strokeWidth={2}
              strokeDasharray="6 4"
            />
          )}

          {/* Remote & Local Laser Pointers */}
          {lasers.map((l) => (
            <g
              key={`laser-${l.authorId}`}
              transform={`translate(${(l.x * width).toFixed(1)}, ${(l.y * height).toFixed(1)})`}
            >
              <circle
                r={18}
                fill={l.color}
                fillOpacity={0.22}
                className="animate-laser-pulse"
              />
              <circle r={7} fill={l.color} stroke="#ffffff" strokeWidth={2} />
              {showAnnotatorNames && (
                <g transform="translate(14, -10)">
                  <rect
                    x={0}
                    y={-10}
                    width={Math.max(48, l.authorName.length * 7.2 + 16)}
                    height={20}
                    rx={10}
                    fill="#0f172a"
                    fillOpacity={0.85}
                  />
                  <text
                    x={8}
                    y={0}
                    dominantBaseline="central"
                    fill="#ffffff"
                    fontSize={11}
                    fontWeight={700}
                    fontFamily="Inter, system-ui, sans-serif"
                  >
                    {l.authorName}
                  </text>
                </g>
              )}
            </g>
          ))}

          {localLaser && active && tool === 'laser' && (
            <g
              transform={`translate(${(localLaser.x * width).toFixed(1)}, ${(localLaser.y * height).toFixed(1)})`}
            >
              <circle
                r={18}
                fill={color}
                fillOpacity={0.24}
                className="animate-laser-pulse"
              />
              <circle r={7} fill={color} stroke="#ffffff" strokeWidth={2} />
            </g>
          )}
        </svg>
      )}

      {/* Recent Remote Annotator Name Pills */}
      {visible &&
        showAnnotatorNames &&
        recentBadges.map((b) => (
          <div
            key={`badge-${b.authorId}`}
            className="pointer-events-none absolute -translate-y-full px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white shadow-md whitespace-nowrap flex items-center gap-1.5"
            style={{
              left: `${Math.max(2, Math.min(86, b.x * 100))}%`,
              top: `${Math.max(6, Math.min(94, b.y * 100))}%`,
              backgroundColor: 'rgba(15, 23, 42, 0.86)',
            }}
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: b.color }}
            />
            <span>{b.authorName}</span>
          </div>
        ))}

      {/* Inline Text Annotation Input */}
      {active && tool === 'text' && pendingTextPos && (
        <div
          className="absolute z-40"
          style={{
            left: `${pendingTextPos.x * 100}%`,
            top: `${pendingTextPos.y * 100}%`,
          }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          <input
            id="annotation-text-input"
            name="annotationText"
            type="text"
            aria-label="Annotation text"
            value={pendingTextValue}
            autoFocus
            maxLength={200}
            placeholder="Type note, press Enter..."
            onChange={(e) => setPendingTextValue(e.target.value)}
            onBlur={commitPendingText}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              if (e.key === 'Enter') {
                e.preventDefault();
                commitPendingText();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setPendingTextPos(null);
                setPendingTextValue('');
              }
            }}
            style={{ color }}
            className="min-w-[180px] max-w-[280px] px-3 py-1.5 rounded-xl bg-slate-900/90 border border-indigo-400 text-sm font-bold placeholder:text-slate-400 shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          />
        </div>
      )}
    </div>
  );
}
