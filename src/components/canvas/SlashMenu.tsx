import {
  BarChart2,
  Clock,
  Code2,
  Heading1,
  Heading2,
  Heading3,
  ImagePlus,
  List,
  ListOrdered,
  Minus,
  Quote,
  Sparkles,
  Table2,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { CanvasElement } from '../../../shared/types';

export type SlashCommandAction =
  | { kind: 'canvas'; elementType: CanvasElement['type'] }
  | { kind: 'format'; command: string; value?: string }
  | { kind: 'insert-html'; html: string };

export interface SlashCommandItem {
  id: string;
  label: string;
  description: string;
  badge?: string;
  keywords: string[];
  icon: React.ReactNode;
  action: SlashCommandAction;
}

const INLINE_TABLE_HTML =
  '<table><thead><tr><th>Column 1</th><th>Column 2</th><th>Column 3</th></tr></thead><tbody><tr><td>Item A</td><td>Detail</td><td>Status</td></tr><tr><td>Item B</td><td>Detail</td><td>Status</td></tr></tbody></table><p><br/></p>';

export const SLASH_COMMANDS: SlashCommandItem[] = [
  {
    id: 'timeline',
    label: 'Timeline',
    description: 'Milestone roadmap by date, month, quarter, or year',
    badge: 'Macro',
    keywords: ['timeline', 'roadmap', 'milestone', 'quarter', 'month', 'year', 'date', 'schedule'],
    icon: <Clock className="w-4 h-4 text-indigo-600" />,
    action: { kind: 'canvas', elementType: 'timeline' },
  },
  {
    id: 'chart',
    label: 'Chart',
    description: 'Interactive bar, line, area, or pie chart',
    badge: 'Macro',
    keywords: ['chart', 'graph', 'bar', 'line', 'area', 'pie', 'metrics', 'data'],
    icon: <BarChart2 className="w-4 h-4 text-emerald-600" />,
    action: { kind: 'canvas', elementType: 'chart' },
  },
  {
    id: 'table',
    label: 'Table Widget',
    description: 'Editable data table block on the slide',
    badge: 'Macro',
    keywords: ['table', 'grid', 'spreadsheet', 'rows', 'columns'],
    icon: <Table2 className="w-4 h-4 text-amber-600" />,
    action: { kind: 'canvas', elementType: 'table' },
  },
  {
    id: 'image',
    label: 'Image',
    description: 'Upload or embed a picture with caption',
    badge: 'Macro',
    keywords: ['image', 'photo', 'picture', 'upload', 'media'],
    icon: <ImagePlus className="w-4 h-4 text-rose-600" />,
    action: { kind: 'canvas', elementType: 'image' },
  },
  {
    id: 'h1',
    label: 'Heading 1',
    description: 'Large slide section title',
    keywords: ['h1', 'heading', 'title', 'large'],
    icon: <Heading1 className="w-4 h-4 text-slate-600" />,
    action: { kind: 'format', command: 'formatBlock', value: 'H1' },
  },
  {
    id: 'h2',
    label: 'Heading 2',
    description: 'Medium subsection heading',
    keywords: ['h2', 'subheading', 'heading'],
    icon: <Heading2 className="w-4 h-4 text-slate-600" />,
    action: { kind: 'format', command: 'formatBlock', value: 'H2' },
  },
  {
    id: 'h3',
    label: 'Heading 3',
    description: 'Compact card or section subhead',
    keywords: ['h3', 'heading', 'small', 'subhead'],
    icon: <Heading3 className="w-4 h-4 text-slate-600" />,
    action: { kind: 'format', command: 'formatBlock', value: 'H3' },
  },
  {
    id: 'bullets',
    label: 'Bullet List',
    description: 'Create a bulleted list',
    keywords: ['bullet', 'list', 'ul', 'points'],
    icon: <List className="w-4 h-4 text-slate-600" />,
    action: { kind: 'format', command: 'insertUnorderedList' },
  },
  {
    id: 'numbered',
    label: 'Numbered List',
    description: 'Create an ordered list',
    keywords: ['numbered', 'ordered', 'list', 'ol'],
    icon: <ListOrdered className="w-4 h-4 text-slate-600" />,
    action: { kind: 'format', command: 'insertOrderedList' },
  },
  {
    id: 'quote',
    label: 'Callout Quote',
    description: 'Highlight a quote or key takeaway',
    keywords: ['quote', 'callout', 'blockquote', 'highlight'],
    icon: <Quote className="w-4 h-4 text-slate-600" />,
    action: { kind: 'format', command: 'formatBlock', value: 'BLOCKQUOTE' },
  },
  {
    id: 'highlight',
    label: 'Callout Banner',
    description: 'Insert a pre-formatted key takeaway banner',
    keywords: ['callout', 'banner', 'takeaway', 'note', 'highlight'],
    icon: <Sparkles className="w-4 h-4 text-indigo-600" />,
    action: {
      kind: 'insert-html',
      html: '<blockquote><strong>Key Takeaway:</strong> Highlight an important insight here.</blockquote><p><br/></p>',
    },
  },
  {
    id: 'code-block',
    label: 'Code Block',
    description: 'Insert a monospaced code snippet block',
    keywords: ['code', 'pre', 'snippet', 'monospace'],
    icon: <Code2 className="w-4 h-4 text-slate-600" />,
    action: {
      kind: 'insert-html',
      html: '<pre><code>// code snippet</code></pre><p><br/></p>',
    },
  },
  {
    id: 'divider',
    label: 'Divider Line',
    description: 'Insert a clean horizontal rule separator',
    keywords: ['divider', 'hr', 'line', 'separator', 'rule'],
    icon: <Minus className="w-4 h-4 text-slate-600" />,
    action: {
      kind: 'insert-html',
      html: '<hr/><p><br/></p>',
    },
  },
  {
    id: 'inline-table',
    label: 'Inline Text Table',
    description: 'Insert a 3×3 table inside this text box',
    keywords: ['inline', 'table', 'cells'],
    icon: <Table2 className="w-4 h-4 text-slate-600" />,
    action: { kind: 'insert-html', html: INLINE_TABLE_HTML },
  },
];

export function filterSlashCommands(query: string): SlashCommandItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return SLASH_COMMANDS;
  return SLASH_COMMANDS.filter(
    (item) =>
      item.label.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.keywords.some((k) => k.includes(q))
  );
}

export function SlashMenu({
  items,
  selectedIndex,
  position,
  onSelect,
}: {
  items: SlashCommandItem[];
  selectedIndex: number;
  position: { top: number; left: number };
  onSelect: (item: SlashCommandItem) => void;
}) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [measuredHeight, setMeasuredHeight] = useState(320);

  useLayoutEffect(() => {
    if (menuRef.current) {
      const rect = menuRef.current.getBoundingClientRect();
      if (rect.height > 0) {
        setMeasuredHeight(rect.height);
      }
    }
  }, [items.length]);

  useEffect(() => {
    const activeBtn = optionRefs.current[selectedIndex];
    activeBtn?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  if (items.length === 0 || typeof document === 'undefined') return null;

  const menuWidth = 288;
  const maxLeft = typeof window !== 'undefined' ? window.innerWidth - menuWidth - 12 : position.left;
  const clampedLeft = Math.max(12, Math.min(position.left, maxLeft));
  const viewportHeight = typeof window !== 'undefined' ? window.innerHeight : 900;
  const clampedTop =
    position.top + measuredHeight + 12 > viewportHeight
      ? Math.max(12, Math.min(position.top - measuredHeight - 28, viewportHeight - measuredHeight - 12))
      : Math.max(12, position.top);

  const menuNode = (
    <div
      ref={menuRef}
      data-rich-toolbar="true"
      style={{ top: `${clampedTop}px`, left: `${clampedLeft}px`, width: `${menuWidth}px` }}
      className="fixed z-[120] rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden text-slate-900 animate-slide-in"
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="px-3 py-2 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Insert Macro or Block
        </span>
        <span className="text-[10px] font-mono text-slate-400">↑↓ Enter</span>
      </div>
      <div
        role="listbox"
        aria-label="Insert macro or block"
        className="max-h-72 overflow-y-auto p-1.5 space-y-0.5"
      >
        {items.map((item, idx) => {
          const active = idx === selectedIndex;
          return (
            <button
              key={item.id}
              ref={(el) => {
                optionRefs.current[idx] = el;
              }}
              type="button"
              role="option"
              aria-selected={active}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={() => onSelect(item)}
              className={`w-full px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-left transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                active ? 'bg-indigo-50 text-indigo-950' : 'hover:bg-slate-50 text-slate-800'
              }`}
            >
              <div className="w-8 h-8 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center shrink-0 shadow-2xs">
                {item.icon}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-bold truncate">{item.label}</span>
                  {item.badge && (
                    <span className="px-1.5 py-0.2 rounded bg-indigo-100 text-indigo-700 text-[9px] font-bold uppercase tracking-wide">
                      {item.badge}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 truncate">{item.description}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  return createPortal(menuNode, document.body);
}
