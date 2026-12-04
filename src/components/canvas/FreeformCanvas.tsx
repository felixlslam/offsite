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

function snap(val: number, enabled: boolean): number {
  return enabled ? Math.round(val / GRID_STEP) * GRID_STEP : Math.round(val);
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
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
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.75);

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

  // Delete selected element on Delete / Backspace
  useEffect(() => {
    if (!editable || !selectedElementId || !onChangeElements) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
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
      e.preventDefault();
      onChangeElements(elementsRef.current.filter((item) => item.id !== selectedElementId));
      onSelectElement?.(null);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editable, selectedElementId, onChangeElements, onSelectElement]);

  const startMove = (e: React.MouseEvent, el: CanvasElement) => {
    if (!editable || !onChangeElements) return;
    if (editingTextId === el.id) return;
    e.stopPropagation();
    onSelectElement?.(el.id);
    if (editingTextId && editingTextId !== el.id) {
      onChangeEditingTextId?.(null);
    }

    const startX = e.clientX;
    const startY = e.clientY;
    const origX = el.x;
    const origY = el.y;
    const currentScale = scale;

    const onMove = (ev: MouseEvent) => {
      const dx = (ev.clientX - startX) / currentScale;
      const dy = (ev.clientY - startY) / currentScale;
      const nx = clamp(snap(origX + dx, snapToGrid), 0, CANVAS_WIDTH - el.width);
      const ny = clamp(snap(origY + dy, snapToGrid), 0, CANVAS_HEIGHT - el.height);

      onChangeElements(
        elementsRef.current.map((item) =>
          item.id === el.id ? { ...item, x: nx, y: ny } : item
        )
      );
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const startResize = (e: React.MouseEvent, el: CanvasElement, dir: HandleDir) => {
    if (!editable || !onChangeElements) return;
    e.stopPropagation();
    e.preventDefault();

    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { x: el.x, y: el.y, w: el.width, h: el.height };
    const ratio = orig.w / Math.max(1, orig.h);
    const lockRatio = el.type === 'image' && Boolean(el.lockAspectRatio);
    const currentScale = scale;

    const onMove = (ev: MouseEvent) => {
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

      onChangeElements(
        elementsRef.current.map((item) =>
          item.id === el.id ? { ...item, x: nx, y: ny, width: nw, height: nh } : item
        )
      );
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const updateElement = (nextEl: CanvasElement) => {
    if (!onChangeElements) return;
    onChangeElements(elementsRef.current.map((item) => (item.id === nextEl.id ? nextEl : item)));
  };

  const theme = SLIDE_THEMES[slide.theme] ?? SLIDE_THEMES.light;
  const sortedElements = [...slide.elements].sort((a, b) => a.zIndex - b.zIndex);

  return (
    <div
      ref={containerRef}
      className="w-full h-full flex items-center justify-center overflow-hidden select-none"
      onMouseDown={() => {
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
                }}
                onMouseDown={(e) => startMove(e, el)}
                onDoubleClick={(e) => {
                  if (!editable || el.type !== 'text') return;
                  e.stopPropagation();
                  onSelectElement?.(el.id);
                  onChangeEditingTextId?.(el.id);
                }}
                className={`group ${
                  editable
                    ? isSelected
                      ? 'ring-2 ring-indigo-500 shadow-lg'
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
                    editable={editable && isSelected}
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

                {isSelected && !isEditingText && (
                  <>
                    {(Object.keys(HANDLE_POSITIONS) as HandleDir[]).map((dir) => (
                      <div
                        key={dir}
                        onMouseDown={(e) => startResize(e, el, dir)}
                        style={{ cursor: HANDLE_CURSORS[dir] }}
                        className={`absolute ${HANDLE_POSITIONS[dir]} w-3 h-3 rounded-full bg-white border-2 border-indigo-600 shadow-sm z-50`}
                      />
                    ))}
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
