import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowUp,
  Copy,
  Layers,
  Loader2,
  Lock,
  Plus,
  Trash2,
  Type,
  Unlock,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type CanvasElement,
  type ChartElement,
  type TimelineGranularity,
  type TimelineStatus,
} from '../../../shared/types';
import { uploadImageFile } from '../../lib/api';
import {
  createDefaultPeriodForIndex,
  formatTimelinePeriod,
  getTimelineSortKey,
  GRANULARITY_LABELS,
  inferRawValue,
  MONTHS,
  QUARTERS,
} from '../../lib/timeline';

const COLOR_PALETTE = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#0ea5e9', '#8b5cf6'];

const TEXT_SCALES = [
  { label: 'S', sub: '85%', value: 0.85 },
  { label: 'M', sub: '100%', value: 1 },
  { label: 'L', sub: '115%', value: 1.15 },
  { label: 'XL', sub: '135%', value: 1.35 },
];

export function ElementInspector({
  element,
  allElements,
  onChangeElement,
  onChangeAllElements,
  onStartEditText,
}: {
  element: CanvasElement;
  allElements: CanvasElement[];
  onChangeElement: (next: CanvasElement) => void;
  onChangeAllElements: (next: CanvasElement[]) => void;
  onStartEditText: (id: string) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const isLocked = Boolean(element.locked);

  const bringForward = () => {
    const maxZ = Math.max(...allElements.map((e) => e.zIndex), 1);
    onChangeElement({ ...element, zIndex: maxZ + 1 });
  };

  const sendBackward = () => {
    const minZ = Math.min(...allElements.map((e) => e.zIndex), 1);
    onChangeElement({ ...element, zIndex: Math.max(0, minZ - 1) });
  };

  const duplicate = () => {
    const maxZ = Math.max(...allElements.map((e) => e.zIndex), 1);
    const copy: CanvasElement = {
      ...structuredClone(element),
      id: crypto.randomUUID(),
      x: Math.min(CANVAS_WIDTH - element.width, element.x + 28),
      y: Math.min(CANVAS_HEIGHT - element.height, element.y + 28),
      zIndex: maxZ + 1,
      locked: false,
    };
    onChangeAllElements([...allElements, copy]);
  };

  const remove = () => {
    if (isLocked) return;
    onChangeAllElements(allElements.filter((e) => e.id !== element.id));
  };

  const handleImageUpload = async (file: File) => {
    if (element.type !== 'image') return;
    setUploading(true);
    setUploadError(null);
    try {
      const url = await uploadImageFile(file);
      onChangeElement({ ...element, src: url, alt: element.alt || file.name });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="p-4 space-y-5 text-sm">
      {/* Header & Common Actions */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full">
          {element.type} element
        </span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => onChangeElement({ ...element, locked: !isLocked })}
            title={isLocked ? 'Unlock Element' : 'Lock Element'}
            aria-label={isLocked ? 'Unlock element' : 'Lock element'}
            aria-pressed={isLocked}
            className={`p-1.5 rounded-lg cursor-pointer transition ${
              isLocked
                ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {isLocked ? (
              <Lock className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Unlock className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={bringForward}
            title="Bring Forward"
            aria-label="Bring forward"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <Layers className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={sendBackward}
            title="Send Backward"
            aria-label="Send backward"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <ArrowDown className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={duplicate}
            title="Duplicate"
            aria-label="Duplicate element"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <Copy className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            disabled={isLocked}
            onClick={remove}
            title={isLocked ? 'Unlock element to delete' : 'Delete Element'}
            aria-label="Delete element"
            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
          >
            <Trash2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Position & Size */}
      <div className="space-y-3">
        <p className="text-xs font-semibold text-slate-500">Position &amp; Size (1280×720)</p>
        <div className="grid grid-cols-2 gap-2">
          <NumField
            label="X"
            value={element.x}
            min={0}
            max={CANVAS_WIDTH - element.width}
            disabled={isLocked}
            onChange={(v) => onChangeElement({ ...element, x: v })}
          />
          <NumField
            label="Y"
            value={element.y}
            min={0}
            max={CANVAS_HEIGHT - element.height}
            disabled={isLocked}
            onChange={(v) => onChangeElement({ ...element, y: v })}
          />
          <NumField
            label="W"
            value={element.width}
            min={120}
            max={CANVAS_WIDTH - element.x}
            disabled={isLocked}
            onChange={(v) => onChangeElement({ ...element, width: v })}
          />
          <NumField
            label="H"
            value={element.height}
            min={60}
            max={CANVAS_HEIGHT - element.y}
            disabled={isLocked}
            onChange={(v) => onChangeElement({ ...element, height: v })}
          />
        </div>

        {/* Canvas Alignment Bar */}
        <div>
          <p className="text-[11px] font-medium text-slate-500 mb-1.5">Align on Slide</p>
          <div className="grid grid-cols-6 gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              disabled={isLocked}
              title="Align Left"
              aria-label="Align left on slide"
              onClick={() => onChangeElement({ ...element, x: 0 })}
              className="p-1.5 rounded-lg hover:bg-white text-slate-600 hover:text-indigo-700 disabled:opacity-40 cursor-pointer flex items-center justify-center"
            >
              <AlignStartVertical className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={isLocked}
              title="Center Horizontally"
              aria-label="Center horizontally on slide"
              onClick={() =>
                onChangeElement({
                  ...element,
                  x: Math.round((CANVAS_WIDTH - element.width) / 2),
                })
              }
              className="p-1.5 rounded-lg hover:bg-white text-slate-600 hover:text-indigo-700 disabled:opacity-40 cursor-pointer flex items-center justify-center"
            >
              <AlignCenterVertical className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={isLocked}
              title="Align Right"
              aria-label="Align right on slide"
              onClick={() =>
                onChangeElement({ ...element, x: CANVAS_WIDTH - element.width })
              }
              className="p-1.5 rounded-lg hover:bg-white text-slate-600 hover:text-indigo-700 disabled:opacity-40 cursor-pointer flex items-center justify-center"
            >
              <AlignEndVertical className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={isLocked}
              title="Align Top"
              aria-label="Align top on slide"
              onClick={() => onChangeElement({ ...element, y: 0 })}
              className="p-1.5 rounded-lg hover:bg-white text-slate-600 hover:text-indigo-700 disabled:opacity-40 cursor-pointer flex items-center justify-center"
            >
              <AlignStartHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={isLocked}
              title="Center Vertically"
              aria-label="Center vertically on slide"
              onClick={() =>
                onChangeElement({
                  ...element,
                  y: Math.round((CANVAS_HEIGHT - element.height) / 2),
                })
              }
              className="p-1.5 rounded-lg hover:bg-white text-slate-600 hover:text-indigo-700 disabled:opacity-40 cursor-pointer flex items-center justify-center"
            >
              <AlignCenterHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={isLocked}
              title="Align Bottom"
              aria-label="Align bottom on slide"
              onClick={() =>
                onChangeElement({ ...element, y: CANVAS_HEIGHT - element.height })
              }
              className="p-1.5 rounded-lg hover:bg-white text-slate-600 hover:text-indigo-700 disabled:opacity-40 cursor-pointer flex items-center justify-center"
            >
              <AlignEndHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Opacity */}
        <div>
          <label
            htmlFor="inspector-element-opacity"
            className="flex justify-between text-xs font-medium text-slate-600 mb-1"
          >
            <span>Opacity</span>
            <span>{Math.round((element.opacity ?? 1) * 100)}%</span>
          </label>
          <input
            id="inspector-element-opacity"
            type="range"
            min={10}
            max={100}
            value={Math.round((element.opacity ?? 1) * 100)}
            onChange={(e) =>
              onChangeElement({ ...element, opacity: Number(e.target.value) / 100 })
            }
            className="w-full"
          />
        </div>
      </div>

      {/* Text Element Inspector */}
      {element.type === 'text' && (
        <div className="space-y-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={isLocked}
            onClick={() => onStartEditText(element.id)}
            className="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-45 disabled:cursor-not-allowed text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Type className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isLocked ? 'Unlock to Edit Text' : 'Edit Rich Text & Tables'}</span>
          </button>

          <div>
            <span className="block text-xs font-medium text-slate-600 mb-1">Text Scale</span>
            <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-0.5">
              {TEXT_SCALES.map((opt) => {
                const currentScale = element.fontSizeScale ?? 1;
                const isActive = Math.abs(currentScale - opt.value) < 0.05;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => onChangeElement({ ...element, fontSizeScale: opt.value })}
                    className={`py-1 rounded-md text-[11px] font-semibold cursor-pointer transition ${
                      isActive ? 'bg-white shadow-2xs text-indigo-700' : 'text-slate-500'
                    }`}
                  >
                    {opt.label} <span className="text-[10px] opacity-75">{opt.sub}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="inspector-text-bg"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Background
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="inspector-text-bg"
                  type="color"
                  value={
                    element.backgroundColor === 'transparent'
                      ? '#ffffff'
                      : element.backgroundColor.startsWith('#')
                        ? element.backgroundColor
                        : '#ffffff'
                  }
                  onChange={(e) =>
                    onChangeElement({ ...element, backgroundColor: e.target.value })
                  }
                  className="w-8 h-8 rounded border border-slate-200 cursor-pointer"
                />
                <button
                  type="button"
                  onClick={() => onChangeElement({ ...element, backgroundColor: 'transparent' })}
                  className="text-[11px] px-2 py-1 rounded border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
            <div>
              <label
                htmlFor="inspector-text-color"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Text Color
              </label>
              <input
                id="inspector-text-color"
                type="color"
                value={element.textColor.startsWith('#') ? element.textColor : '#0f172a'}
                onChange={(e) => onChangeElement({ ...element, textColor: e.target.value })}
                className="w-8 h-8 rounded border border-slate-200 cursor-pointer"
              />
            </div>
          </div>

          <div className="grid grid-cols-[1fr_auto] gap-3 items-end">
            <div>
              <label
                htmlFor="inspector-text-border-width"
                className="flex justify-between text-xs font-medium text-slate-600 mb-1"
              >
                <span>Card Border</span>
                <span>{element.borderWidth ?? 0}px</span>
              </label>
              <input
                id="inspector-text-border-width"
                type="range"
                min={0}
                max={4}
                value={element.borderWidth ?? 0}
                onChange={(e) =>
                  onChangeElement({ ...element, borderWidth: Number(e.target.value) })
                }
                className="w-full"
              />
            </div>
            <input
              type="color"
              aria-label="Card border color"
              title="Card border color"
              value={
                element.borderColor && element.borderColor.startsWith('#')
                  ? element.borderColor
                  : '#cbd5e1'
              }
              onChange={(e) => onChangeElement({ ...element, borderColor: e.target.value })}
              className="w-8 h-8 rounded border border-slate-200 cursor-pointer"
            />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">Card Shadow</span>
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
              {(
                [
                  { id: 'none', label: 'None' },
                  { id: 'sm', label: 'Soft' },
                  { id: 'md', label: 'Elevated' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onChangeElement({ ...element, shadow: s.id })}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                    (element.shadow ?? 'none') === s.id
                      ? 'bg-white shadow-2xs text-slate-900'
                      : 'text-slate-500'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="inspector-text-padding"
              className="flex justify-between text-xs font-medium text-slate-600 mb-1"
            >
              <span>Padding</span>
              <span>{element.padding}px</span>
            </label>
            <input
              id="inspector-text-padding"
              type="range"
              min={0}
              max={48}
              value={element.padding}
              onChange={(e) => onChangeElement({ ...element, padding: Number(e.target.value) })}
              className="w-full"
            />
          </div>

          <div>
            <label
              htmlFor="inspector-text-radius"
              className="flex justify-between text-xs font-medium text-slate-600 mb-1"
            >
              <span>Corner Radius</span>
              <span>{element.borderRadius}px</span>
            </label>
            <input
              id="inspector-text-radius"
              type="range"
              min={0}
              max={32}
              value={element.borderRadius}
              onChange={(e) =>
                onChangeElement({ ...element, borderRadius: Number(e.target.value) })
              }
              className="w-full"
            />
          </div>
        </div>
      )}

      {/* Table Element Inspector */}
      {element.type === 'table' && (
        <div className="space-y-3 border-t border-slate-100 pt-4">
          <p className="text-xs font-semibold text-slate-500">
            Click any table cell on the canvas to edit text directly.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                onChangeElement({
                  ...element,
                  rows: [...element.rows, element.headers.map(() => 'New item')],
                })
              }
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold cursor-pointer"
            >
              + Row
            </button>
            <button
              type="button"
              disabled={element.rows.length <= 1}
              onClick={() =>
                onChangeElement({
                  ...element,
                  rows: element.rows.slice(0, -1),
                })
              }
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-xs font-semibold cursor-pointer"
            >
              - Row
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeElement({
                  ...element,
                  headers: [...element.headers, `Col ${element.headers.length + 1}`],
                  rows: element.rows.map((r) => [...r, '—']),
                })
              }
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold cursor-pointer"
            >
              + Column
            </button>
            <button
              type="button"
              disabled={element.headers.length <= 1}
              onClick={() =>
                onChangeElement({
                  ...element,
                  headers: element.headers.slice(0, -1),
                  rows: element.rows.map((r) => r.slice(0, -1)),
                })
              }
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 disabled:opacity-40 text-xs font-semibold cursor-pointer"
            >
              - Column
            </button>
          </div>

          <label className="flex items-center justify-between text-xs font-medium text-slate-700 cursor-pointer">
            <span>Show Header Row</span>
            <input
              type="checkbox"
              checked={element.showHeader}
              onChange={(e) => onChangeElement({ ...element, showHeader: e.target.checked })}
            />
          </label>
          <label className="flex items-center justify-between text-xs font-medium text-slate-700 cursor-pointer">
            <span>Striped Rows</span>
            <input
              type="checkbox"
              checked={element.striped}
              onChange={(e) => onChangeElement({ ...element, striped: e.target.checked })}
            />
          </label>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Header Accent</label>
            <div className="flex items-center gap-1.5">
              {COLOR_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  title={`Header accent ${hex}`}
                  aria-label={`Header accent ${hex}`}
                  onClick={() => onChangeElement({ ...element, accentColor: hex })}
                  className={`w-6 h-6 rounded-full cursor-pointer border-2 ${
                    element.accentColor === hex ? 'border-slate-900 scale-110' : 'border-white'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Image Element Inspector */}
      {element.type === 'image' && (
        <div className="space-y-3 border-t border-slate-100 pt-4">
          <input
            ref={fileInputRef}
            type="file"
            aria-label="Upload image file"
            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImageUpload(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{uploading ? 'Uploading...' : 'Upload Image File'}</span>
          </button>

          {uploadError && <p className="text-xs text-rose-600">{uploadError}</p>}

          <div>
            <label
              htmlFor="inspector-image-url"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Image URL
            </label>
            <input
              id="inspector-image-url"
              type="text"
              value={element.src}
              placeholder="https://... or /uploads/..."
              onChange={(e) => onChangeElement({ ...element, src: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
            />
          </div>

          <div>
            <label
              htmlFor="inspector-image-caption"
              className="block text-xs font-medium text-slate-600 mb-1"
            >
              Caption
            </label>
            <input
              id="inspector-image-caption"
              type="text"
              value={element.caption ?? ''}
              placeholder="Optional caption overlay"
              onChange={(e) => onChangeElement({ ...element, caption: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
            />
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">Image Fit</span>
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
              {(['cover', 'contain'] as const).map((fit) => (
                <button
                  key={fit}
                  type="button"
                  onClick={() => onChangeElement({ ...element, fit })}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize cursor-pointer ${
                    element.fit === fit ? 'bg-white shadow-2xs text-slate-900' : 'text-slate-500'
                  }`}
                >
                  {fit}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="inspector-image-radius"
              className="flex justify-between text-xs font-medium text-slate-600 mb-1"
            >
              <span>Corner Radius</span>
              <span>{element.borderRadius}px</span>
            </label>
            <input
              id="inspector-image-radius"
              type="range"
              min={0}
              max={40}
              value={element.borderRadius}
              onChange={(e) =>
                onChangeElement({ ...element, borderRadius: Number(e.target.value) })
              }
              className="w-full"
            />
          </div>

          <label className="flex items-center justify-between text-xs font-medium text-slate-700 cursor-pointer">
            <span>Lock Aspect Ratio on Resize</span>
            <input
              type="checkbox"
              checked={Boolean(element.lockAspectRatio)}
              onChange={(e) =>
                onChangeElement({ ...element, lockAspectRatio: e.target.checked })
              }
            />
          </label>
        </div>
      )}

      {/* Timeline Element Inspector */}
      {element.type === 'timeline' && (() => {
        const granularity: TimelineGranularity = element.granularity ?? 'quarter';

        const changeGranularity = (nextGran: TimelineGranularity) => {
          const events = element.events.map((ev) => {
            const rawValue = inferRawValue(ev, nextGran);
            return {
              ...ev,
              rawValue,
              date: formatTimelinePeriod(rawValue, nextGran),
            };
          });
          onChangeElement({ ...element, granularity: nextGran, events });
        };

        const sortChronologically = () => {
          const events = [...element.events].sort(
            (a, b) => getTimelineSortKey(a, granularity) - getTimelineSortKey(b, granularity)
          );
          onChangeElement({ ...element, events });
        };

        const updateEventPeriod = (eventId: string, rawValue: string) => {
          const events = element.events.map((item) =>
            item.id === eventId
              ? {
                  ...item,
                  rawValue,
                  date: formatTimelinePeriod(rawValue, granularity),
                }
              : item
          );
          onChangeElement({ ...element, events });
        };

        return (
          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div>
              <label
                htmlFor="inspector-timeline-title"
                className="block text-xs font-medium text-slate-600 mb-1"
              >
                Timeline Title
              </label>
              <input
                id="inspector-timeline-title"
                type="text"
                value={element.title ?? ''}
                onChange={(e) => onChangeElement({ ...element, title: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-600 mb-1.5">
                Time Scale Granularity
              </span>
              <div className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-0.5">
                {(['date', 'month', 'quarter', 'year'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => changeGranularity(g)}
                    className={`px-1.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition ${
                      granularity === g
                        ? 'bg-white shadow-2xs text-indigo-700'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {g === 'date' ? 'Date' : GRANULARITY_LABELS[g]}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-600">Layout</span>
              <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
                {(['horizontal', 'vertical'] as const).map((orient) => (
                  <button
                    key={orient}
                    type="button"
                    onClick={() => onChangeElement({ ...element, orientation: orient })}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold capitalize cursor-pointer ${
                      element.orientation === orient
                        ? 'bg-white shadow-2xs text-slate-900'
                        : 'text-slate-500'
                    }`}
                  >
                    {orient}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-semibold text-slate-600">
                Milestones ({element.events.length})
              </span>
              <div className="flex items-center gap-1.5">
                {element.events.length > 1 && (
                  <button
                    type="button"
                    onClick={sortChronologically}
                    title="Sort events chronologically"
                    className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer"
                  >
                    Sort
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const period = createDefaultPeriodForIndex(element.events.length, granularity);
                    onChangeElement({
                      ...element,
                      granularity,
                      events: [
                        ...element.events,
                        {
                          id: crypto.randomUUID(),
                          date: period.date,
                          rawValue: period.rawValue,
                          title: 'New Milestone',
                          description: 'Describe key deliverable',
                          status: 'upcoming',
                          color: COLOR_PALETTE[element.events.length % COLOR_PALETTE.length],
                        },
                      ],
                    });
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-semibold cursor-pointer"
                >
                  <Plus className="w-3 h-3" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>
            </div>

            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {element.events.map((ev, idx) => {
                const raw = inferRawValue(ev, granularity);
                const [yearPart, secondPart] = raw.split('-');
                return (
                  <div
                    key={ev.id}
                    className="rounded-xl border border-slate-200 p-2.5 space-y-2 bg-slate-50/70"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1 min-w-0">
                        {granularity === 'date' && (
                          <input
                            type="date"
                            aria-label={`Milestone ${idx + 1} date`}
                            value={raw}
                            onChange={(e) => updateEventPeriod(ev.id, e.target.value)}
                            className="rounded border border-slate-200 bg-white px-1.5 py-1 text-xs font-semibold"
                          />
                        )}
                        {granularity === 'month' && (
                          <div className="flex items-center gap-1">
                            <select
                              aria-label={`Milestone ${idx + 1} month`}
                              value={secondPart || '01'}
                              onChange={(e) =>
                                updateEventPeriod(ev.id, `${yearPart || '2026'}-${e.target.value}`)
                              }
                              className="rounded border border-slate-200 bg-white px-1.5 py-1 text-xs font-semibold"
                            >
                              {MONTHS.map((m, mIdx) => (
                                <option key={m} value={String(mIdx + 1).padStart(2, '0')}>
                                  {m}
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              aria-label={`Milestone ${idx + 1} year`}
                              min={1990}
                              max={2100}
                              value={Number(yearPart) || 2026}
                              onChange={(e) =>
                                updateEventPeriod(
                                  ev.id,
                                  `${e.target.value || '2026'}-${secondPart || '01'}`
                                )
                              }
                              className="w-16 rounded border border-slate-200 bg-white px-1.5 py-1 text-xs font-semibold"
                            />
                          </div>
                        )}
                        {granularity === 'quarter' && (
                          <div className="flex items-center gap-1">
                            <select
                              aria-label={`Milestone ${idx + 1} quarter`}
                              value={secondPart || 'Q1'}
                              onChange={(e) =>
                                updateEventPeriod(ev.id, `${yearPart || '2026'}-${e.target.value}`)
                              }
                              className="rounded border border-slate-200 bg-white px-1.5 py-1 text-xs font-semibold"
                            >
                              {QUARTERS.map((q) => (
                                <option key={q} value={q}>
                                  {q}
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              aria-label={`Milestone ${idx + 1} year`}
                              min={1990}
                              max={2100}
                              value={Number(yearPart) || 2026}
                              onChange={(e) =>
                                updateEventPeriod(
                                  ev.id,
                                  `${e.target.value || '2026'}-${secondPart || 'Q1'}`
                                )
                              }
                              className="w-16 rounded border border-slate-200 bg-white px-1.5 py-1 text-xs font-semibold"
                            />
                          </div>
                        )}
                        {granularity === 'year' && (
                          <input
                            type="number"
                            aria-label={`Milestone ${idx + 1} year`}
                            min={1990}
                            max={2100}
                            value={Number(raw) || 2026}
                            onChange={(e) => updateEventPeriod(ev.id, e.target.value || '2026')}
                            className="w-20 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-semibold"
                          />
                        )}
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          aria-label={`Move milestone ${idx + 1} up`}
                          title="Move milestone up"
                          onClick={() => {
                            const events = [...element.events];
                            [events[idx - 1], events[idx]] = [events[idx], events[idx - 1]];
                            onChangeElement({ ...element, events });
                          }}
                          className="p-1 rounded hover:bg-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === element.events.length - 1}
                          aria-label={`Move milestone ${idx + 1} down`}
                          title="Move milestone down"
                          onClick={() => {
                            const events = [...element.events];
                            [events[idx + 1], events[idx]] = [events[idx], events[idx + 1]];
                            onChangeElement({ ...element, events });
                          }}
                          className="p-1 rounded hover:bg-white disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete milestone ${idx + 1}`}
                          title="Delete milestone"
                          onClick={() =>
                            onChangeElement({
                              ...element,
                              events: element.events.filter((item) => item.id !== ev.id),
                            })
                          }
                          className="p-1 rounded text-rose-500 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <input
                      type="text"
                      aria-label={`Milestone ${idx + 1} title`}
                      value={ev.title}
                      placeholder="Milestone title"
                      onChange={(e) => {
                        const events = element.events.map((item) =>
                          item.id === ev.id ? { ...item, title: e.target.value } : item
                        );
                        onChangeElement({ ...element, events });
                      }}
                      className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium"
                    />
                    <input
                      type="text"
                      aria-label={`Milestone ${idx + 1} description`}
                      value={ev.description}
                      placeholder="Short description"
                      onChange={(e) => {
                        const events = element.events.map((item) =>
                          item.id === ev.id ? { ...item, description: e.target.value } : item
                        );
                        onChangeElement({ ...element, events });
                      }}
                      className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <select
                        aria-label={`Milestone ${idx + 1} status`}
                        value={ev.status}
                        onChange={(e) => {
                          const events = element.events.map((item) =>
                            item.id === ev.id
                              ? { ...item, status: e.target.value as TimelineStatus }
                              : item
                          );
                          onChangeElement({ ...element, events });
                        }}
                        className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                      >
                        <option value="done">Done</option>
                        <option value="current">In Progress</option>
                        <option value="upcoming">Upcoming</option>
                      </select>
                      <input
                        type="color"
                        aria-label={`Milestone ${idx + 1} color`}
                        value={ev.color}
                        onChange={(e) => {
                          const events = element.events.map((item) =>
                            item.id === ev.id ? { ...item, color: e.target.value } : item
                          );
                          onChangeElement({ ...element, events });
                        }}
                        className="w-6 h-6 rounded border border-slate-200 cursor-pointer"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Chart Element Inspector */}
      {element.type === 'chart' && (
        <ChartInspector element={element} onChangeElement={onChangeElement} />
      )}
    </div>
  );
}

function ChartInspector({
  element,
  onChangeElement,
}: {
  element: ChartElement;
  onChangeElement: (next: ChartElement) => void;
}) {
  const addSeries = () => {
    const newKey = `Series ${element.seriesKeys.length + 1}`;
    onChangeElement({
      ...element,
      seriesKeys: [...element.seriesKeys, newKey],
      data: element.data.map((row) => ({ ...row, [newKey]: 100 })),
    });
  };

  const renameSeries = (idx: number, nextName: string) => {
    const oldKey = element.seriesKeys[idx];
    const clean = nextName || oldKey;
    if (clean === oldKey) return;
    const seriesKeys = element.seriesKeys.map((k, i) => (i === idx ? clean : k));
    const data = element.data.map((row) => {
      const copy = { ...row };
      const val = copy[oldKey] ?? 0;
      delete copy[oldKey];
      copy[clean] = val;
      return copy;
    });
    onChangeElement({ ...element, seriesKeys, data });
  };

  const removeSeries = (idx: number) => {
    if (element.seriesKeys.length <= 1) return;
    const oldKey = element.seriesKeys[idx];
    const seriesKeys = element.seriesKeys.filter((_, i) => i !== idx);
    const data = element.data.map((row) => {
      const copy = { ...row };
      delete copy[oldKey];
      return copy;
    });
    onChangeElement({ ...element, seriesKeys, data });
  };

  const addDataRow = () => {
    const row: Record<string, string | number> = { name: `Item ${element.data.length + 1}` };
    for (const k of element.seriesKeys) {
      row[k] = 50;
    }
    onChangeElement({
      ...element,
      data: [...element.data, row as ChartElement['data'][number]],
    });
  };

  return (
    <div className="space-y-3 border-t border-slate-100 pt-4">
      <div>
        <label
          htmlFor="inspector-chart-title"
          className="block text-xs font-medium text-slate-600 mb-1"
        >
          Chart Title
        </label>
        <input
          id="inspector-chart-title"
          type="text"
          value={element.title}
          onChange={(e) => onChangeElement({ ...element, title: e.target.value })}
          className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
        />
      </div>

      <div>
        <span className="block text-xs font-medium text-slate-600 mb-1">Chart Type</span>
        <div className="grid grid-cols-4 gap-1 bg-slate-100 p-1 rounded-xl">
          {(['bar', 'line', 'area', 'pie'] as const).map((ct) => (
            <button
              key={ct}
              type="button"
              onClick={() => onChangeElement({ ...element, chartType: ct })}
              className={`py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                element.chartType === ct ? 'bg-white shadow-2xs text-indigo-700' : 'text-slate-500'
              }`}
            >
              {ct}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={element.showLegend}
            onChange={(e) => onChangeElement({ ...element, showLegend: e.target.checked })}
          />
          Legend
        </label>
        <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={element.showGrid}
            onChange={(e) => onChangeElement({ ...element, showGrid: e.target.checked })}
          />
          Grid Lines
        </label>
      </div>

      {/* Series Management */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-semibold text-slate-600">Series</span>
          <button
            type="button"
            onClick={addSeries}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
          >
            + Series
          </button>
        </div>
        <div className="space-y-1.5">
          {element.seriesKeys.map((key, idx) => (
            <div key={idx} className="flex items-center gap-1.5">
              <input
                type="color"
                aria-label={`Series ${idx + 1} color`}
                value={element.colors[idx % element.colors.length] ?? '#6366f1'}
                onChange={(e) => {
                  const colors = [...element.colors];
                  colors[idx] = e.target.value;
                  onChangeElement({ ...element, colors });
                }}
                className="w-6 h-6 rounded border border-slate-200 cursor-pointer shrink-0"
              />
              <input
                type="text"
                aria-label={`Series ${idx + 1} name`}
                defaultValue={key}
                onBlur={(e) => renameSeries(idx, e.target.value.trim())}
                className="flex-1 rounded border border-slate-200 px-2 py-1 text-xs"
              />
              {element.seriesKeys.length > 1 && (
                <button
                  type="button"
                  aria-label={`Remove series ${key}`}
                  title="Remove series"
                  onClick={() => removeSeries(idx)}
                  className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Data Rows */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs font-semibold text-slate-600">Data Rows</span>
          <button
            type="button"
            onClick={addDataRow}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
          >
            + Row
          </button>
        </div>
        <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
          {element.data.map((row, rIdx) => (
            <div
              key={rIdx}
              className="flex items-center gap-1 bg-slate-50 p-1.5 rounded-lg border border-slate-200"
            >
              <input
                type="text"
                aria-label={`Row ${rIdx + 1} label`}
                value={row.name}
                onChange={(e) => {
                  const data = element.data.map((item, i) =>
                    i === rIdx ? { ...item, name: e.target.value } : item
                  );
                  onChangeElement({ ...element, data });
                }}
                className="w-16 rounded border border-slate-200 bg-white px-1.5 py-1 text-xs font-medium"
              />
              {element.seriesKeys.map((k) => (
                <input
                  key={k}
                  type="number"
                  aria-label={`${row.name} ${k} value`}
                  value={Number(row[k] ?? 0)}
                  onChange={(e) => {
                    const data = element.data.map((item, i) =>
                      i === rIdx ? { ...item, [k]: Number(e.target.value) || 0 } : item
                    );
                    onChangeElement({ ...element, data });
                  }}
                  title={k}
                  className="w-14 rounded border border-slate-200 bg-white px-1.5 py-1 text-xs"
                />
              ))}
              {element.data.length > 1 && (
                <button
                  type="button"
                  aria-label={`Remove row ${row.name}`}
                  title="Remove row"
                  onClick={() =>
                    onChangeElement({
                      ...element,
                      data: element.data.filter((_, i) => i !== rIdx),
                    })
                  }
                  className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function NumField({
  label,
  value,
  min,
  max,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  disabled?: boolean;
  onChange: (val: number) => void;
}) {
  return (
    <label className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2 py-1 bg-slate-50">
      <span className="text-[11px] font-bold text-slate-400 w-4">{label}</span>
      <input
        type="number"
        disabled={disabled}
        value={Math.round(value)}
        min={min}
        max={max}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (!Number.isNaN(parsed)) {
            onChange(Math.max(min, Math.min(max, parsed)));
          }
        }}
        className="w-full bg-transparent text-xs font-semibold text-slate-800 disabled:opacity-50 focus:outline-none"
      />
    </label>
  );
}
