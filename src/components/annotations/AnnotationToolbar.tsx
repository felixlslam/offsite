import {
  Check,
  ChevronDown,
  Circle,
  Eraser,
  Eye,
  EyeOff,
  GripVertical,
  Highlighter,
  Lock,
  Minus,
  MousePointer,
  MousePointer2,
  MoveRight,
  Palette,
  Pen,
  Redo2,
  Settings2,
  Shapes,
  Sparkles,
  Square,
  Stamp,
  Target,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type {
  AnnotationSettings,
  AnnotationStampKind,
  AnnotationTool,
} from '../../../shared/types';
import {
  ANNOTATION_COLORS,
  ANNOTATION_STAMPS,
  SHAPE_TOOLS,
  STROKE_WIDTHS,
} from './annotationConstants';

type OpenPopover = null | 'shapes' | 'stamps' | 'format' | 'clear' | 'settings';

function ShapeIcon({ kind }: { kind: 'line' | 'arrow' | 'rect' | 'ellipse' }) {
  if (kind === 'line') return <Minus className="w-4 h-4 -rotate-45" aria-hidden="true" />;
  if (kind === 'arrow') return <MoveRight className="w-4 h-4 -rotate-45" aria-hidden="true" />;
  if (kind === 'rect') return <Square className="w-4 h-4" aria-hidden="true" />;
  return <Circle className="w-4 h-4" aria-hidden="true" />;
}

export function AnnotationToolbar({
  role,
  tool,
  color,
  strokeWidth,
  stamp,
  visible,
  canAnnotate,
  canUndo,
  canRedo,
  settings,
  announcement,
  onSelectTool,
  onSelectColor,
  onSelectStrokeWidth,
  onSelectStamp,
  onToggleVisible,
  onUndo,
  onRedo,
  onClear,
  onUpdateSettings,
  onClose,
}: {
  role: 'admin' | 'member';
  tool: AnnotationTool;
  color: string;
  strokeWidth: number;
  stamp: AnnotationStampKind;
  visible: boolean;
  canAnnotate: boolean;
  canUndo: boolean;
  canRedo: boolean;
  settings: AnnotationSettings;
  announcement: string;
  onSelectTool: (tool: AnnotationTool) => void;
  onSelectColor: (hex: string) => void;
  onSelectStrokeWidth: (w: number) => void;
  onSelectStamp: (stamp: AnnotationStampKind) => void;
  onToggleVisible: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: (scope: 'all' | 'mine' | 'viewers') => void;
  onUpdateSettings: (patch: Partial<AnnotationSettings>) => void;
  onClose: () => void;
}) {
  const toolbarRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [openPopover, setOpenPopover] = useState<OpenPopover>(null);
  const [popoverCoords, setPopoverCoords] = useState<{ left: number; top: number; placeAbove: boolean }>({
    left: 16,
    top: 80,
    placeAbove: true,
  });

  // Draggable floating position on sm+ screens; null = centered bottom dock
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [scrollEdges, setScrollEdges] = useState({ left: false, right: false });
  const dragOffsetRef = useRef({ x: 0, y: 0 });
  const lastTriggerRef = useRef<HTMLButtonElement | null>(null);

  const isPausedMember = role === 'member' && !settings.allowMemberAnnotations;

  // Track horizontal overflow fade cues on narrow mobile screens
  useEffect(() => {
    const el = toolbarRef.current;
    if (!el) return;
    const updateScrollEdges = () => {
      const hasOverflow = el.scrollWidth > el.clientWidth + 2;
      if (!hasOverflow) {
        setScrollEdges((prev) =>
          prev.left || prev.right ? { left: false, right: false } : prev
        );
        return;
      }
      const nextLeft = el.scrollLeft > 4;
      const nextRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
      setScrollEdges((prev) =>
        prev.left === nextLeft && prev.right === nextRight
          ? prev
          : { left: nextLeft, right: nextRight }
      );
    };
    updateScrollEdges();
    el.addEventListener('scroll', updateScrollEdges, { passive: true });
    const observer = new ResizeObserver(updateScrollEdges);
    observer.observe(el);
    return () => {
      el.removeEventListener('scroll', updateScrollEdges);
      observer.disconnect();
    };
  }, [isPausedMember, role]);

  // Clamp open popover to actual rendered dimensions within viewport
  useLayoutEffect(() => {
    if (!openPopover || !popoverRef.current) return;
    const rect = popoverRef.current.getBoundingClientRect();
    const maxLeft = Math.max(8, window.innerWidth - rect.width - 8);
    if (rect.left > maxLeft || rect.left < 8) {
      setPopoverCoords((prev) => ({
        ...prev,
        left: Math.max(8, Math.min(prev.left, maxLeft)),
      }));
    }
  }, [openPopover]);

  // Clamp floating position within viewport on resize
  useEffect(() => {
    const clampPos = () => {
      const el = toolbarRef.current;
      if (!el) return;
      if (window.innerWidth < 640) {
        setPos(null);
        return;
      }
      setPos((prev) => {
        if (!prev) return null;
        const maxLeft = Math.max(8, window.innerWidth - el.offsetWidth - 8);
        const maxTop = Math.max(60, window.innerHeight - el.offsetHeight - 8);
        return {
          left: Math.max(8, Math.min(prev.left, maxLeft)),
          top: Math.max(60, Math.min(prev.top, maxTop)),
        };
      });
    };
    window.addEventListener('resize', clampPos);
    return () => window.removeEventListener('resize', clampPos);
  }, []);

  // Roving tabindex fallback ONLY when native focusgroup is unsupported
  useEffect(() => {
    const bar = toolbarRef.current;
    if (!bar || 'focusGroup' in HTMLElement.prototype) return;

    const getItems = () =>
      Array.from(bar.querySelectorAll<HTMLButtonElement>('button[data-tb-item="true"]'));

    const items = getItems();
    if (items.length === 0) return;
    if (!items.some((b) => b.tabIndex === 0)) {
      items.forEach((b, idx) => {
        b.tabIndex = idx === 0 ? 0 : -1;
      });
    }

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLButtonElement | null;
      const curItems = getItems();
      if (target && curItems.includes(target)) {
        curItems.forEach((b) => {
          b.tabIndex = b === target ? 0 : -1;
        });
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const curItems = getItems();
      const idx = curItems.indexOf(document.activeElement as HTMLButtonElement);
      if (idx < 0) return;

      let nextIdx: number | null = null;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % curItems.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + curItems.length) % curItems.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = curItems.length - 1;

      if (nextIdx !== null) {
        e.preventDefault();
        e.stopPropagation();
        curItems[nextIdx]?.focus();
      }
    };

    bar.addEventListener('focusin', onFocusIn);
    bar.addEventListener('keydown', onKeyDown);
    return () => {
      bar.removeEventListener('focusin', onFocusIn);
      bar.removeEventListener('keydown', onKeyDown);
    };
  }, [isPausedMember, role]);

  // Outside click and Escape close for popovers
  useEffect(() => {
    if (!openPopover) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        lastTriggerRef.current?.contains(target)
      ) {
        return;
      }
      setOpenPopover(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpenPopover(null);
        lastTriggerRef.current?.focus();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [openPopover]);

  const togglePopover = (
    which: Exclude<OpenPopover, null>,
    btn: HTMLButtonElement
  ) => {
    lastTriggerRef.current = btn;
    if (openPopover === which) {
      setOpenPopover(null);
      return;
    }
    const rect = btn.getBoundingClientRect();
    const estWidth =
      which === 'format'
        ? 256
        : which === 'settings'
          ? 268
          : which === 'stamps'
            ? 248
            : which === 'clear'
              ? 220
              : 204;
    const placeAbove = rect.top > 240;
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - estWidth - 8));
    const top = placeAbove ? rect.top - 10 : rect.bottom + 10;
    setPopoverCoords({ left, top, placeAbove });
    setOpenPopover(which);
  };

  // Drag handle handlers
  const handleDragStart = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 || window.innerWidth < 640) return;
    const bar = toolbarRef.current;
    if (!bar) return;
    const rect = bar.getBoundingClientRect();
    dragOffsetRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
  };

  const handleDragMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const bar = toolbarRef.current;
    if (!bar) return;
    const maxLeft = Math.max(8, window.innerWidth - bar.offsetWidth - 8);
    const maxTop = Math.max(60, window.innerHeight - bar.offsetHeight - 8);
    setPos({
      left: Math.max(8, Math.min(e.clientX - dragOffsetRef.current.x, maxLeft)),
      top: Math.max(60, Math.min(e.clientY - dragOffsetRef.current.y, maxTop)),
    });
  };

  const handleDragEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);
  };

  const handleDragHandleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (
      e.key !== 'ArrowUp' &&
      e.key !== 'ArrowDown' &&
      e.key !== 'ArrowLeft' &&
      e.key !== 'ArrowRight'
    ) {
      return;
    }
    const bar = toolbarRef.current;
    if (!bar || window.innerWidth < 640) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = bar.getBoundingClientRect();
    const step = e.shiftKey ? 32 : 16;
    const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
    const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
    const maxLeft = Math.max(8, window.innerWidth - bar.offsetWidth - 8);
    const maxTop = Math.max(60, window.innerHeight - bar.offsetHeight - 8);
    setPos({
      left: Math.max(8, Math.min(rect.left + dx, maxLeft)),
      top: Math.max(60, Math.min(rect.top + dy, maxTop)),
    });
  };

  const toolBtnClass = (active: boolean, disabled = false) =>
    `inline-flex items-center justify-center gap-1 min-w-9 min-h-9 sm:min-w-9 sm:min-h-9 px-2 rounded-xl text-xs font-semibold transition shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 ${
      disabled
        ? 'opacity-40 cursor-not-allowed text-slate-400'
        : active
          ? 'bg-indigo-600 text-white shadow-md ring-1 ring-indigo-300/60 cursor-pointer'
          : 'text-slate-200 hover:bg-white/15 cursor-pointer'
    }`;

  const selectDrawingTool = (next: AnnotationTool) => {
    if (isPausedMember && next !== 'mouse') return;
    onSelectTool(next);
    setOpenPopover(null);
  };

  const activeStampDef =
    ANNOTATION_STAMPS.find((s) => s.kind === stamp) ?? ANNOTATION_STAMPS[0];

  const scrollMask =
    scrollEdges.left && scrollEdges.right
      ? 'linear-gradient(to right, transparent 0px, black 14px, black calc(100% - 14px), transparent 100%)'
      : scrollEdges.right
        ? 'linear-gradient(to right, black 0px, black calc(100% - 14px), transparent 100%)'
        : scrollEdges.left
          ? 'linear-gradient(to right, transparent 0px, black 14px, black 100%)'
          : undefined;

  const floatingStyle: React.CSSProperties = {
    ...(pos !== null
      ? { left: `${pos.left}px`, top: `${pos.top}px` }
      : {
          left: '50%',
          bottom: role === 'admin' ? '76px' : '16px',
          transform: 'translateX(-50%)',
        }),
    ...(scrollMask ? { maskImage: scrollMask, WebkitMaskImage: scrollMask } : {}),
  };

  return (
    <>
      <div
        ref={toolbarRef}
        role="toolbar"
        aria-label="Annotation tools"
        {...({ focusgroup: 'toolbar wrap' } as Record<string, string>)}
        style={floatingStyle}
        className="fixed z-40 max-w-[calc(100vw-16px)] flex items-center gap-1 px-2 py-1.5 rounded-2xl bg-slate-900/95 text-white border border-white/15 shadow-2xl backdrop-blur-md overflow-x-auto annotation-toolbar-scroll"
      >
        {/* Drag Handle (Desktop) */}
        <button
          type="button"
          data-tb-item="true"
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onLostPointerCapture={() => setIsDragging(false)}
          onKeyDown={handleDragHandleKeyDown}
          aria-label="Move annotation toolbar. Drag or use arrow keys."
          title="Drag to move toolbar"
          style={{ touchAction: 'none', WebkitUserSelect: 'none', userSelect: 'none' }}
          className={`hidden sm:inline-flex items-center justify-center min-w-7 min-h-9 px-0.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <GripVertical className="w-4 h-4" aria-hidden="true" />
        </button>

        {isPausedMember && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-bold whitespace-nowrap shrink-0">
            <Lock className="w-3 h-3" aria-hidden="true" />
            Paused by host
          </span>
        )}

        {/* Group 1: Pointer & Selection */}
        <div role="group" aria-label="Pointer and selection" className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            data-tb-item="true"
            aria-label="Mouse pointer (interact with slide)"
            aria-pressed={tool === 'mouse'}
            title="Mouse (interact with slide)"
            onClick={() => selectDrawingTool('mouse')}
            className={toolBtnClass(tool === 'mouse')}
          >
            <MousePointer className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-tb-item="true"
            aria-label="Select and move annotations"
            aria-pressed={tool === 'select'}
            aria-disabled={isPausedMember}
            title={isPausedMember ? 'Paused by host' : 'Select & Move'}
            onClick={() => selectDrawingTool('select')}
            className={toolBtnClass(tool === 'select', isPausedMember)}
          >
            <MousePointer2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <span
          role="separator"
          aria-orientation="vertical"
          className="w-px h-5 bg-white/15 mx-0.5 shrink-0"
        />

        {/* Group 2: Drawing & Shapes */}
        <div role="group" aria-label="Drawing tools" className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            data-tb-item="true"
            aria-label="Pen"
            aria-pressed={tool === 'pen'}
            aria-disabled={isPausedMember}
            title="Pen"
            onClick={() => selectDrawingTool('pen')}
            className={toolBtnClass(tool === 'pen', isPausedMember)}
          >
            <Pen className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-tb-item="true"
            aria-label="Highlighter"
            aria-pressed={tool === 'highlighter'}
            aria-disabled={isPausedMember}
            title="Highlighter"
            onClick={() => selectDrawingTool('highlighter')}
            className={toolBtnClass(tool === 'highlighter', isPausedMember)}
          >
            <Highlighter className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-tb-item="true"
            aria-label="Vanishing Pen"
            aria-pressed={tool === 'vanishing'}
            aria-disabled={isPausedMember}
            title="Vanishing Pen (fades after 3s)"
            onClick={() => selectDrawingTool('vanishing')}
            className={toolBtnClass(tool === 'vanishing', isPausedMember)}
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-tb-item="true"
            aria-label="Shapes"
            aria-pressed={
              tool === 'line' || tool === 'arrow' || tool === 'rect' || tool === 'ellipse'
            }
            aria-expanded={openPopover === 'shapes'}
            aria-disabled={isPausedMember}
            title="Shapes (Line, Arrow, Rectangle, Ellipse)"
            onClick={(e) => {
              if (isPausedMember) return;
              togglePopover('shapes', e.currentTarget);
            }}
            className={toolBtnClass(
              tool === 'line' || tool === 'arrow' || tool === 'rect' || tool === 'ellipse',
              isPausedMember
            )}
          >
            <Shapes className="w-4 h-4" aria-hidden="true" />
            <ChevronDown className="w-3 h-3 opacity-75" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-tb-item="true"
            aria-label="Text note"
            aria-pressed={tool === 'text'}
            aria-disabled={isPausedMember}
            title="Text note"
            onClick={() => selectDrawingTool('text')}
            className={toolBtnClass(tool === 'text', isPausedMember)}
          >
            <Type className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-tb-item="true"
            aria-label="Stamp"
            aria-pressed={tool === 'stamp'}
            aria-expanded={openPopover === 'stamps'}
            aria-disabled={isPausedMember}
            title={`Stamp (${activeStampDef.label})`}
            onClick={(e) => {
              if (isPausedMember) return;
              togglePopover('stamps', e.currentTarget);
            }}
            className={toolBtnClass(tool === 'stamp', isPausedMember)}
          >
            <Stamp className="w-4 h-4" aria-hidden="true" />
            <ChevronDown className="w-3 h-3 opacity-75" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-tb-item="true"
            aria-label="Laser spotlight"
            aria-pressed={tool === 'laser'}
            aria-disabled={isPausedMember}
            title="Laser Spotlight"
            onClick={() => selectDrawingTool('laser')}
            className={toolBtnClass(tool === 'laser', isPausedMember)}
          >
            <Target className="w-4 h-4 text-rose-400" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-tb-item="true"
            aria-label="Eraser"
            aria-pressed={tool === 'eraser'}
            aria-disabled={isPausedMember}
            title="Eraser"
            onClick={() => selectDrawingTool('eraser')}
            className={toolBtnClass(tool === 'eraser', isPausedMember)}
          >
            <Eraser className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <span
          role="separator"
          aria-orientation="vertical"
          className="w-px h-5 bg-white/15 mx-0.5 shrink-0"
        />

        {/* Group 3: Format, Undo/Redo, Clear, Visibility */}
        <div role="group" aria-label="Format and history" className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            data-tb-item="true"
            aria-label="Color and stroke size"
            aria-expanded={openPopover === 'format'}
            aria-disabled={isPausedMember}
            title="Color & Stroke Width"
            onClick={(e) => {
              if (isPausedMember) return;
              togglePopover('format', e.currentTarget);
            }}
            className={toolBtnClass(openPopover === 'format', isPausedMember)}
          >
            <span
              className="w-4 h-4 rounded-full border-2 border-white/80 shrink-0"
              style={{ backgroundColor: color }}
              aria-hidden="true"
            />
            <Palette className="w-3.5 h-3.5 hidden md:inline" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-tb-item="true"
            aria-label="Undo annotation"
            aria-disabled={!canUndo}
            title="Undo (Cmd/Ctrl+Z)"
            onClick={() => {
              if (!canUndo) return;
              onUndo();
            }}
            className={toolBtnClass(false, !canUndo)}
          >
            <Undo2 className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-tb-item="true"
            aria-label="Redo annotation"
            aria-disabled={!canRedo}
            title="Redo (Cmd/Ctrl+Shift+Z)"
            onClick={() => {
              if (!canRedo) return;
              onRedo();
            }}
            className={toolBtnClass(false, !canRedo)}
          >
            <Redo2 className="w-4 h-4" aria-hidden="true" />
          </button>

          {role === 'admin' ? (
            <button
              type="button"
              data-tb-item="true"
              aria-label="Clear annotations"
              aria-expanded={openPopover === 'clear'}
              title="Clear Annotations"
              onClick={(e) => togglePopover('clear', e.currentTarget)}
              className={toolBtnClass(openPopover === 'clear')}
            >
              <Trash2 className="w-4 h-4 text-rose-300" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              data-tb-item="true"
              aria-label="Clear my annotations"
              aria-disabled={!canAnnotate}
              title="Clear My Drawings"
              onClick={() => {
                if (!canAnnotate) return;
                onClear('mine');
              }}
              className={toolBtnClass(false, !canAnnotate)}
            >
              <Trash2 className="w-4 h-4 text-rose-300" aria-hidden="true" />
            </button>
          )}
        </div>

        <span
          role="separator"
          aria-orientation="vertical"
          className="w-px h-5 bg-white/15 mx-0.5 shrink-0"
        />

        {/* Group 4: Visibility, Host Settings, Close */}
        <div role="group" aria-label="View and settings" className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            data-tb-item="true"
            aria-label={visible ? 'Hide annotations' : 'Show annotations'}
            aria-pressed={!visible}
            title={visible ? 'Hide Annotations' : 'Show Annotations'}
            onClick={onToggleVisible}
            className={toolBtnClass(!visible)}
          >
            {visible ? (
              <Eye className="w-4 h-4" aria-hidden="true" />
            ) : (
              <EyeOff className="w-4 h-4 text-amber-300" aria-hidden="true" />
            )}
          </button>

          {role === 'admin' && (
            <button
              type="button"
              data-tb-item="true"
              aria-label="Annotation permissions"
              aria-expanded={openPopover === 'settings'}
              title="Host Annotation Settings"
              onClick={(e) => togglePopover('settings', e.currentTarget)}
              className={toolBtnClass(openPopover === 'settings')}
            >
              <Settings2 className="w-4 h-4" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            data-tb-item="true"
            aria-label="Close annotation toolbar"
            title="Close Annotate"
            onClick={onClose}
            className="inline-flex items-center justify-center min-w-9 min-h-9 px-2 rounded-xl text-slate-300 hover:bg-rose-500/25 hover:text-white cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Viewport-Safe Fixed Popovers (never clipped by overflow-x-auto on mobile) */}
      {openPopover && (
        <div
          ref={popoverRef}
          style={{
            position: 'fixed',
            left: `${popoverCoords.left}px`,
            top: `${popoverCoords.top}px`,
            transform: popoverCoords.placeAbove ? 'translateY(-100%)' : 'none',
          }}
          className="z-50 max-w-[calc(100vw-16px)] rounded-2xl bg-slate-900/98 text-white border border-white/15 shadow-2xl p-2.5 backdrop-blur-md animate-slide-in"
        >
          {openPopover === 'shapes' && (
            <div className="grid grid-cols-2 gap-1.5 w-44">
              {SHAPE_TOOLS.map((s) => {
                const selected = tool === s.kind;
                return (
                  <button
                    key={s.kind}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => selectDrawingTool(s.kind)}
                    className={`flex items-center gap-2 px-3 py-2 min-h-10 rounded-xl text-xs font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-400 ${
                      selected
                        ? 'bg-indigo-600 text-white'
                        : 'hover:bg-white/10 text-slate-200'
                    }`}
                  >
                    <ShapeIcon kind={s.kind} />
                    <span>{s.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {openPopover === 'stamps' && (
            <div className="grid grid-cols-3 gap-1.5 w-56">
              {ANNOTATION_STAMPS.map((s) => {
                const selected = stamp === s.kind && tool === 'stamp';
                const shortLabels: Record<AnnotationStampKind, string> = {
                  check: 'Check',
                  cross: 'Cross',
                  star: 'Star',
                  heart: 'Heart',
                  question: 'Ask',
                  thumbsup: 'Like',
                };
                return (
                  <button
                    key={s.kind}
                    type="button"
                    aria-label={s.label}
                    aria-pressed={selected}
                    onClick={() => {
                      onSelectStamp(s.kind);
                      selectDrawingTool('stamp');
                    }}
                    className={`flex flex-col items-center justify-center gap-0.5 px-2 py-2 min-h-11 rounded-xl text-[11px] font-semibold cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-400 ${
                      selected
                        ? 'bg-indigo-600 text-white'
                        : 'hover:bg-white/10 text-slate-200'
                    }`}
                  >
                    <span className="text-base leading-none" style={{ color: s.color }}>
                      {s.symbol}
                    </span>
                    <span className="whitespace-nowrap">{shortLabels[s.kind]}</span>
                  </button>
                );
              })}
            </div>
          )}

          {openPopover === 'format' && (
            <div className="w-56 space-y-3 p-1">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Ink Color
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {ANNOTATION_COLORS.map((c) => {
                    const selected = color.toLowerCase() === c.hex.toLowerCase();
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        aria-label={`Color ${c.name}`}
                        aria-pressed={selected}
                        onClick={() => {
                          onSelectColor(c.hex);
                          setOpenPopover(null);
                        }}
                        style={{ backgroundColor: c.hex }}
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-400 ${
                          selected
                            ? 'ring-2 ring-indigo-400 border-white scale-105'
                            : 'border-white/25 hover:scale-105'
                        }`}
                      >
                        {selected && (
                          <Check
                            className={`w-4 h-4 stroke-[3] ${
                              c.hex === '#ffffff' || c.hex === '#facc15'
                                ? 'text-slate-900'
                                : 'text-white'
                            }`}
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  Line Width
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {STROKE_WIDTHS.map((w) => {
                    const selected = strokeWidth === w.value;
                    return (
                      <button
                        key={w.value}
                        type="button"
                        aria-label={`${w.label} stroke`}
                        aria-pressed={selected}
                        onClick={() => {
                          onSelectStrokeWidth(w.value);
                          setOpenPopover(null);
                        }}
                        className={`flex items-center justify-center gap-1.5 py-2 min-h-10 rounded-xl text-xs font-bold cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-400 ${
                          selected
                            ? 'bg-indigo-600 text-white'
                            : 'bg-white/10 hover:bg-white/20 text-slate-200'
                        }`}
                      >
                        <span
                          className="rounded-full bg-current"
                          style={{
                            width: `${Math.max(4, w.value + 2)}px`,
                            height: `${Math.max(4, w.value + 2)}px`,
                          }}
                        />
                        <span>{w.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {openPopover === 'clear' && role === 'admin' && (
            <div className="flex flex-col gap-1 w-48">
              <button
                type="button"
                onClick={() => {
                  onClear('all');
                  setOpenPopover(null);
                }}
                className="w-full text-left px-3 py-2.5 min-h-10 rounded-xl text-xs font-semibold text-rose-300 hover:bg-rose-500/20 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-400"
              >
                Clear All Drawings
              </button>
              <button
                type="button"
                onClick={() => {
                  onClear('mine');
                  setOpenPopover(null);
                }}
                className="w-full text-left px-3 py-2.5 min-h-10 rounded-xl text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-400"
              >
                Clear My Drawings
              </button>
              <button
                type="button"
                onClick={() => {
                  onClear('viewers');
                  setOpenPopover(null);
                }}
                className="w-full text-left px-3 py-2.5 min-h-10 rounded-xl text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-400"
              >
                Clear Viewers&apos; Drawings
              </button>
            </div>
          )}

          {openPopover === 'settings' && role === 'admin' && (
            <div className="w-60 space-y-1.5 p-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-1 pb-1">
                Host Annotation Controls
              </p>
              <button
                type="button"
                role="switch"
                aria-checked={settings.allowMemberAnnotations}
                onClick={() =>
                  onUpdateSettings({
                    allowMemberAnnotations: !settings.allowMemberAnnotations,
                  })
                }
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 min-h-10 rounded-xl text-xs font-semibold hover:bg-white/10 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-400"
              >
                <span>Allow members to annotate</span>
                <span
                  className={`w-9 h-5 rounded-full p-0.5 transition flex items-center ${
                    settings.allowMemberAnnotations ? 'bg-emerald-500 justify-end' : 'bg-slate-600 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow" />
                </span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={settings.showAnnotatorNames}
                onClick={() =>
                  onUpdateSettings({
                    showAnnotatorNames: !settings.showAnnotatorNames,
                  })
                }
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 min-h-10 rounded-xl text-xs font-semibold hover:bg-white/10 cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-400"
              >
                <span>Show annotator names</span>
                <span
                  className={`w-9 h-5 rounded-full p-0.5 transition flex items-center ${
                    settings.showAnnotatorNames ? 'bg-emerald-500 justify-end' : 'bg-slate-600 justify-start'
                  }`}
                >
                  <span className="w-4 h-4 rounded-full bg-white shadow" />
                </span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Polite status live region outside toolbar */}
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </>
  );
}
