import {
  ArrowDown,
  ArrowUp,
  Copy,
  Lock,
  Pencil,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  SLIDE_THEMES,
  type CanvasElement,
  type ContentSlide,
} from '../../../shared/types';
import { ChartElementView } from './ChartElementView';
import { ImageElementView } from './ImageElementView';
import { RichTextElementView } from './RichTextElementView';
import { TableElementView } from './TableElementView';
import { TimelineElementView } from './TimelineElementView';

type HandleDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

const HANDLE_CURSORS: Record<HandleDir, string> = {
  nw: 'nwse-resize',
  n: 'ns-resize',
  ne: 'nesw-resize',
  e: 'ew-resize',
  se: 'nwse-resize',
  s: 'ns-resize',
  sw: 'nesw-resize',
  w: 'ew-resize',
};

const HANDLE_POSITIONS: Record<HandleDir, string> = {
  nw: '-top-1.5 -left-1.5',
  n: '-top-1.5 left-1/2 -translate-x-1/2',
  ne: '-top-1.5 -right-1.5',
  e: 'top-1/2 -right-1.5 -translate-y-1/2',
  se: '-bottom-1.5 -right-1.5',
  s: '-bottom-1.5 left-1/2 -translate-x-1/2',
  sw: '-bottom-1.5 -left-1.5',
  w: 'top-1/2 -left-1.5 -translate-y-1/2',
};

const MIN_W = 120;
const MIN_H = 60;
const GRID_STEP = 16;
const GUIDE_SNAP_THRESHOLD = 6;

function snap(val: number, enabled: boolean): number {
  return enabled ? Math.round(val / GRID_STEP) * GRID_STEP : Math.round(val);
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function snapAxisToGuides(
  rawPos: number,
  size: number,
  targets: number[],
  maxPos: number,
  gridSnap: boolean
): { pos: number; guides: number[] } {
  const anchors = [0, size / 2, size];
  let bestDelta = GUIDE_SNAP_THRESHOLD + 1;
  let bestPos: number | null = null;

  for (const target of targets) {
    for (const offset of anchors) {
      const delta = Math.abs(rawPos + offset - target);
      if (delta < bestDelta && delta <= GUIDE_SNAP_THRESHOLD) {
        const candidate = clamp(Math.round(target - offset), 0, maxPos);
        if (Math.abs(candidate + offset - target) <= GUIDE_SNAP_THRESHOLD) {
          bestDelta = delta;
          bestPos = candidate;
        }
      }
    }
  }

  const finalPos = bestPos !== null ? bestPos : clamp(snap(rawPos, gridSnap), 0, maxPos);
  const guides: number[] = [];
  const seen = new Set<number>();
  for (const target of targets) {
    for (const offset of anchors) {
      if (Math.abs(finalPos + offset - target) <= 0.75 && !seen.has(target)) {
        seen.add(target);
        guides.push(target);
      }
    }
  }

  return { pos: finalPos, guides };
}

export function FreeformCanvas({
  slide,
  editable = false,
  snapToGrid = true,
  selectedElementId = null,
  editingTextId = null,
  activeEditorRef,
  onSelectElement,
  onChangeEditingTextId,
  onChangeElements,
  onInsertCanvasElement,
  overlay,
}: {
  slide: ContentSlide;
  editable?: boolean;
  snapToGrid?: boolean;
  selectedElementId?: string | null;
  editingTextId?: string | null;
  activeEditorRef?: React.RefObject<HTMLDivElement | null>;
  onSelectElement?: (id: string | null) => void;
  onChangeEditingTextId?: (id: string | null) => void;
  onChangeElements?: (elements: CanvasElement[]) => void;
  onInsertCanvasElement?: (kind: CanvasElement['type']) => void;
  overlay?: React.ReactNode;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.75);
  const [activeGuides, setActiveGuides] = useState<{ x: number[]; y: number[] }>({
    x: [],
    y: [],
  });
  const [dragHud, setDragHud] = useState<{ x: number; y: number; text: string } | null>(null);

  const elementsRef = useRef(slide.elements);
  elementsRef.current = slide.elements;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nextScale = Math.max(
        0.15,
        Math.min(rect.width / CANVAS_WIDTH, rect.height / CANVAS_HEIGHT)
      );
      setScale(nextScale);
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Keyboard shortcuts for selected element (Delete, Arrow nudge, Cmd/Ctrl+D duplicate, Escape deselect)
  useEffect(() => {
    if (!editable || !selectedElementId || editingTextId || !onChangeElements) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const selectedEl = elementsRef.current.find((item) => item.id === selectedElementId);
      if (!selectedEl) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onSelectElement?.(null);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        const maxZ = elementsRef.current.reduce((max, item) => Math.max(max, item.zIndex), 1);
        const copy: CanvasElement = {
          ...structuredClone(selectedEl),
          id: crypto.randomUUID(),
          x: Math.min(CANVAS_WIDTH - selectedEl.width, selectedEl.x + 28),
          y: Math.min(CANVAS_HEIGHT - selectedEl.height, selectedEl.y + 28),
          zIndex: maxZ + 1,
          locked: false,
        };
        onChangeElements([...elementsRef.current, copy]);
        onSelectElement?.(copy.id);
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedEl.locked) return;
        e.preventDefault();
        onChangeElements(elementsRef.current.filter((item) => item.id !== selectedElementId));
        onSelectElement?.(null);
        return;
      }

      if (
        !selectedEl.locked &&
        (e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight' ||
          e.key === 'ArrowUp' ||
          e.key === 'ArrowDown')
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 16 : 1;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        const nx = clamp(selectedEl.x + dx, 0, CANVAS_WIDTH - selectedEl.width);
        const ny = clamp(selectedEl.y + dy, 0, CANVAS_HEIGHT - selectedEl.height);
        onChangeElements(
          elementsRef.current.map((item) =>
            item.id === selectedEl.id ? { ...item, x: nx, y: ny } : item
          )
        );
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editable, selectedElementId, editingTextId, onChangeElements, onSelectElement]);

  const startMove = (e: React.PointerEvent, el: CanvasElement) => {
    if (!editable || !onChangeElements) return;
    if (e.button !== 0) return;
    if (editingTextId === el.id) return;
    e.stopPropagation();
    onSelectElement?.(el.id);
    if (editingTextId && editingTextId !== el.id) {
      onChangeEditingTextId?.(null);
    }
    if (el.locked) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const origX = el.x;
    const origY = el.y;
    const currentScale = scale;
    let movedPastDeadzone = false;

    const others = elementsRef.current.filter((item) => item.id !== el.id);
    const xTargets = [
      0,
      CANVAS_WIDTH / 2,
      CANVAS_WIDTH,
      ...others.flatMap((o) => [o.x, o.x + o.width / 2, o.x + o.width]),
    ];
    const yTargets = [
      0,
      CANVAS_HEIGHT / 2,
      CANVAS_HEIGHT,
      ...others.flatMap((o) => [o.y, o.y + o.height / 2, o.y + o.height]),
    ];

    const onMove = (ev: PointerEvent) => {
      if (!movedPastDeadzone) {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 3) return;
        movedPastDeadzone = true;
      }
      const dx = (ev.clientX - startX) / currentScale;
      const dy = (ev.clientY - startY) / currentScale;
      const snappedX = snapAxisToGuides(
        origX + dx,
        el.width,
        xTargets,
        CANVAS_WIDTH - el.width,
        snapToGrid
      );
      const snappedY = snapAxisToGuides(
        origY + dy,
        el.height,
        yTargets,
        CANVAS_HEIGHT - el.height,
        snapToGrid
      );

      setActiveGuides({ x: snappedX.guides, y: snappedY.guides });
      setDragHud({
        x: snappedX.pos,
        y: snappedY.pos,
        text: `X: ${snappedX.pos}, Y: ${snappedY.pos}`,
      });
      onChangeElements(
        elementsRef.current.map((item) =>
          item.id === el.id ? { ...item, x: snappedX.pos, y: snappedY.pos } : item
        )
      );
    };

    const onUp = () => {
      setActiveGuides({ x: [], y: [] });
      setDragHud(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const startResize = (e: React.PointerEvent, el: CanvasElement, dir: HandleDir) => {
    if (!editable || !onChangeElements || el.locked) return;
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();

    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { x: el.x, y: el.y, w: el.width, h: el.height };
    const ratio = orig.w / Math.max(1, orig.h);
    const lockRatio = el.type === 'image' && Boolean(el.lockAspectRatio);
    const currentScale = scale;
    let movedPastDeadzone = false;

    const onMove = (ev: PointerEvent) => {
      if (!movedPastDeadzone) {
        if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 3) return;
        movedPastDeadzone = true;
      }
      const dx = (ev.clientX - startX) / currentScale;
      const dy = (ev.clientY - startY) / currentScale;

      let nx = orig.x;
      let ny = orig.y;
      let nw = orig.w;
      let nh = orig.h;

      if (dir.includes('e')) {
        nw = clamp(snap(orig.w + dx, snapToGrid), MIN_W, CANVAS_WIDTH - orig.x);
      }
      if (dir.includes('s')) {
        nh = clamp(snap(orig.h + dy, snapToGrid), MIN_H, CANVAS_HEIGHT - orig.y);
      }
      if (dir.includes('w')) {
        const proposedX = clamp(snap(orig.x + dx, snapToGrid), 0, orig.x + orig.w - MIN_W);
        nw = orig.w + (orig.x - proposedX);
        nx = proposedX;
      }
      if (dir.includes('n')) {
        const proposedY = clamp(snap(orig.y + dy, snapToGrid), 0, orig.y + orig.h - MIN_H);
        nh = orig.h + (orig.y - proposedY);
        ny = proposedY;
      }

      if (lockRatio) {
        if (dir === 'e' || dir === 'w') {
          nh = Math.max(MIN_H, Math.round(nw / ratio));
        } else {
          nw = Math.max(MIN_W, Math.round(nh * ratio));
        }
        nw = clamp(nw, MIN_W, CANVAS_WIDTH - nx);
        nh = clamp(nh, MIN_H, CANVAS_HEIGHT - ny);
      }

      setDragHud({
        x: nx,
        y: ny,
        text: `${nw} × ${nh}`,
      });
      onChangeElements(
        elementsRef.current.map((item) =>
          item.id === el.id ? { ...item, x: nx, y: ny, width: nw, height: nh } : item
        )
      );
    };

    const onUp = () => {
      setDragHud(null);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const updateElement = (nextEl: CanvasElement) => {
    if (!onChangeElements) return;
    onChangeElements(elementsRef.current.map((item) => (item.id === nextEl.id ? nextEl : item)));
  };

  const bringForward = (el: CanvasElement) => {
    if (!onChangeElements) return;
    const maxZ = elementsRef.current.reduce((max, item) => Math.max(max, item.zIndex), 1);
    updateElement({ ...el, zIndex: maxZ + 1 });
  };

  const sendBackward = (el: CanvasElement) => {
    if (!onChangeElements) return;
    const minZ = elementsRef.current.reduce((min, item) => Math.min(min, item.zIndex), 1);
    updateElement({ ...el, zIndex: Math.max(0, minZ - 1) });
  };

  const duplicateElement = (el: CanvasElement) => {
    if (!onChangeElements) return;
    const maxZ = elementsRef.current.reduce((max, item) => Math.max(max, item.zIndex), 1);
    const copy: CanvasElement = {
      ...structuredClone(el),
      id: crypto.randomUUID(),
      x: Math.min(CANVAS_WIDTH - el.width, el.x + 28),
      y: Math.min(CANVAS_HEIGHT - el.height, el.y + 28),
      zIndex: maxZ + 1,
      locked: false,
    };
    onChangeElements([...elementsRef.current, copy]);
    onSelectElement?.(copy.id);
  };

  const removeElement = (el: CanvasElement) => {
    if (!onChangeElements || el.locked) return;
    onChangeElements(elementsRef.current.filter((item) => item.id !== el.id));
    onSelectElement?.(null);
  };

  const theme = SLIDE_THEMES[slide.theme] ?? SLIDE_THEMES.light;
  const sortedElements = [...slide.elements].sort((a, b) => a.zIndex - b.zIndex);

  return (
    <div
      ref={containerRef}
      className="w-full h-full flex items-center justify-center overflow-hidden select-none"
      onPointerDown={() => {
        if (editable) {
          onSelectElement?.(null);
          onChangeEditingTextId?.(null);
        }
      }}
    >
      <div
        className="relative shadow-2xl rounded-2xl overflow-hidden shrink-0 ring-1 ring-black/10"
        style={{
          width: `${CANVAS_WIDTH * scale}px`,
          height: `${CANVAS_HEIGHT * scale}px`,
        }}
      >
        <div
          className={`relative origin-top-left ${theme.bgClass} ${theme.textClass}`}
          style={{
            width: `${CANVAS_WIDTH}px`,
            height: `${CANVAS_HEIGHT}px`,
            transform: `scale(${scale})`,
            backgroundImage:
              editable && snapToGrid
                ? theme.isDark
                  ? 'radial-gradient(rgba(255,255,255,0.12) 1px, transparent 1px)'
                  : 'radial-gradient(rgba(15,23,42,0.1) 1px, transparent 1px)'
                : undefined,
            backgroundSize: editable && snapToGrid ? '16px 16px' : undefined,
          }}
        >
          {sortedElements.map((el) => {
            const isSelected = editable && selectedElementId === el.id;
            const isEditingText = editable && editingTextId === el.id;
            const isLocked = Boolean(el.locked);
            const pillPlacement = el.y >= 48 ? '-top-11 left-0' : 'top-2 left-2';

            return (
              <div
                key={el.id}
                style={{
                  position: 'absolute',
                  left: `${el.x}px`,
                  top: `${el.y}px`,
                  width: `${el.width}px`,
                  height: `${el.height}px`,
                  zIndex: el.zIndex,
                  opacity: el.opacity ?? 1,
                }}
                onPointerDown={(e) => startMove(e, el)}
                onDoubleClick={(e) => {
                  if (!editable || el.type !== 'text' || isLocked) return;
                  e.stopPropagation();
                  onSelectElement?.(el.id);
                  onChangeEditingTextId?.(el.id);
                }}
                className={`group ${
                  editable
                    ? isSelected
                      ? isLocked
                        ? 'ring-2 ring-amber-500 shadow-lg'
                        : 'ring-2 ring-indigo-500 shadow-lg'
                      : isLocked
                        ? 'hover:ring-2 hover:ring-amber-400/50 cursor-default'
                        : 'hover:ring-2 hover:ring-indigo-400/50 cursor-move'
                    : ''
                }`}
              >
                {el.type === 'text' && (
                  <RichTextElementView
                    element={el}
                    isEditing={isEditingText}
                    editorRef={isEditingText ? activeEditorRef : undefined}
                    onChangeHtml={(html) => updateElement({ ...el, html })}
                    onStopEdit={() => onChangeEditingTextId?.(null)}
                    onInsertCanvasElement={onInsertCanvasElement}
                  />
                )}

                {el.type === 'table' && (
                  <TableElementView
                    element={el}
                    editable={editable && isSelected && !isLocked}
                    isDarkTheme={theme.isDark}
                    onUpdate={updateElement}
                  />
                )}

                {el.type === 'image' && (
                  <ImageElementView
                    element={el}
                    editable={editable}
                    isDarkTheme={theme.isDark}
                  />
                )}

                {el.type === 'timeline' && (
                  <TimelineElementView element={el} isDarkTheme={theme.isDark} />
                )}

                {el.type === 'chart' && (
                  <ChartElementView element={el} isDarkTheme={theme.isDark} />
                )}

                {/* Lock indicator badge when selected */}
                {isSelected && isLocked && (
                  <div className="absolute -top-3 -right-3 w-6 h-6 rounded-full bg-amber-500 text-white shadow flex items-center justify-center pointer-events-none z-50">
                    <Lock className="w-3 h-3" aria-hidden="true" />
                  </div>
                )}

                {/* Floating Quick-Action Pill on selected element */}
                {isSelected && !isEditingText && (
                  <div
                    onPointerDown={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => e.stopPropagation()}
                    className={`absolute ${pillPlacement} z-50 inline-flex items-center gap-0.5 px-1.5 py-1 rounded-xl bg-slate-900/95 text-white shadow-xl border border-white/15 backdrop-blur-sm`}
                  >
                    {el.type === 'text' && !isLocked && (
                      <button
                        type="button"
                        aria-label="Edit text"
                        title="Edit text"
                        onClick={() => onChangeEditingTextId?.(el.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-white/15 text-[11px] font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                      >
                        <Pencil className="w-3 h-3" aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="Bring forward"
                      title="Bring forward"
                      onClick={() => bringForward(el)}
                      className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                    >
                      <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Send backward"
                      title="Send backward"
                      onClick={() => sendBackward(el)}
                      className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                    >
                      <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Duplicate element"
                      title="Duplicate (Cmd/Ctrl+D)"
                      onClick={() => duplicateElement(el)}
                      className="p-1.5 rounded-lg hover:bg-white/15 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={isLocked ? 'Unlock element' : 'Lock element'}
                      title={isLocked ? 'Unlock element' : 'Lock element'}
                      onClick={() => updateElement({ ...el, locked: !isLocked })}
                      className={`p-1.5 rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 ${
                        isLocked ? 'bg-amber-500 text-white' : 'hover:bg-white/15'
                      }`}
                    >
                      {isLocked ? (
                        <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={isLocked}
                      aria-label="Delete element"
                      title={isLocked ? 'Unlock to delete' : 'Delete element'}
                      onClick={() => removeElement(el)}
                      className="p-1.5 rounded-lg text-rose-300 hover:bg-rose-500/25 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                {isSelected && !isEditingText && !isLocked && (
                  <>
                    {(Object.keys(HANDLE_POSITIONS) as HandleDir[]).map((dir) => (
                      <div
                        key={dir}
                        onPointerDown={(e) => startResize(e, el, dir)}
                        style={{ cursor: HANDLE_CURSORS[dir], touchAction: 'none' }}
                        className={`absolute ${HANDLE_POSITIONS[dir]} w-3 h-3 rounded-full bg-white border-2 border-indigo-600 shadow-sm z-50`}
                      />
                    ))}
                  </>
                )}
              </div>
            );
          })}

          {/* Smart Alignment Guide Lines */}
          {editable &&
            activeGuides.x.map((gx) => (
              <div
                key={`gx-${gx}`}
                aria-hidden="true"
                className="pointer-events-none absolute top-0 bottom-0 w-px border-l border-dashed border-rose-500 z-[999]"
                style={{ left: `${gx}px` }}
              />
            ))}
          {editable &&
            activeGuides.y.map((gy) => (
              <div
                key={`gy-${gy}`}
                aria-hidden="true"
                className="pointer-events-none absolute left-0 right-0 h-px border-t border-dashed border-rose-500 z-[999]"
                style={{ top: `${gy}px` }}
              />
            ))}

          {/* Live Coordinate / Dimension HUD */}
          {editable && dragHud && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute z-[1000] px-2.5 py-1 rounded-lg bg-slate-900/90 text-white font-mono text-xs font-semibold shadow-lg border border-white/15 whitespace-nowrap"
              style={{
                left: `${Math.min(CANVAS_WIDTH - 140, Math.max(8, dragHud.x))}px`,
                top: `${Math.max(8, dragHud.y >= 40 ? dragHud.y - 34 : dragHud.y + 8)}px`,
              }}
            >
              {dragHud.text}
            </div>
          )}
        </div>
        {overlay}
      </div>
    </div>
  );
}
