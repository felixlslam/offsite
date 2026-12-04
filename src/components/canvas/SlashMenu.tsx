import {
  BarChart2,
  Clock,
  Heading1,
  Heading2,
  ImagePlus,
  List,
  ListOrdered,
  Quote,
  Table2,
} from 'lucide-react';
import type { CanvasElement } from '../../../shared/types';

export type SlashCommandAction =
  | { kind: 'canvas'; elementType: CanvasElement['type'] }
  | { kind: 'format'; command: string; value?: string }
  | { kind: 'inline-table' };

export interface SlashCommandItem {
  id: string;
  label: string;
  description: string;
  badge?: string;
  keywords: string[];
  icon: React.ReactNode;
  action: SlashCommandAction;
}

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
    id: 'inline-table',
    label: 'Inline Text Table',
    description: 'Insert a 3×3 table inside this text box',
    keywords: ['inline', 'table', 'cells'],
    icon: <Table2 className="w-4 h-4 text-slate-600" />,
    action: { kind: 'inline-table' },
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
  if (items.length === 0) return null;

  const menuWidth = 288;
  const maxLeft = typeof window !== 'undefined' ? window.innerWidth - menuWidth - 16 : position.left;
  const clampedLeft = Math.max(12, Math.min(position.left, maxLeft));
  const clampedTop =
    typeof window !== 'undefined' && position.top + 320 > window.innerHeight
      ? Math.max(12, position.top - 320)
      : position.top;

  return (
    <div
      style={{ top: `${clampedTop}px`, left: `${clampedLeft}px`, width: `${menuWidth}px` }}
      className="fixed z-[100] rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden text-slate-900 animate-slide-in"
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="px-3 py-2 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
          Insert Macro or Block
        </span>
        <span className="text-[10px] font-mono text-slate-400">↑↓ Enter</span>
      </div>
      <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
        {items.map((item, idx) => {
          const active = idx === selectedIndex;
          return (
            <button
              key={item.id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onSelect(item);
              }}
              className={`w-full px-2.5 py-2 rounded-xl flex items-center gap-2.5 text-left transition cursor-pointer ${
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
}
