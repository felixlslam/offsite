import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Pilcrow,
  PlusSquare,
  Quote,
  Table2,
  Underline,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CanvasElement, TextElement } from '../../../shared/types';
import { sanitizeHtml } from '../../lib/sanitize';
import { filterSlashCommands, SlashMenu, type SlashCommandItem } from './SlashMenu';

const TEXT_COLOR_SWATCHES = ['#0f172a', '#ffffff', '#4f46e5', '#059669', '#d97706', '#e11d48'];

function findClosestTable(selection: Selection | null): HTMLTableElement | null {
  if (!selection || selection.rangeCount === 0) return null;
  let node: Node | null = selection.anchorNode;
  while (node) {
    if (node instanceof HTMLTableElement) return node;
    node = node.parentNode;
  }
  return null;
}

export function RichTextToolbar({
  editorRef,
  onSyncHtml,
}: {
  editorRef: React.RefObject<HTMLDivElement | null>;
  onSyncHtml: (html: string) => void;
}) {
  const exec = (cmd: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, value);
    if (editorRef.current) {
      onSyncHtml(editorRef.current.innerHTML);
    }
  };

  const insertTable = () => {
    editorRef.current?.focus();
    const html =
      '<table><thead><tr><th>Column 1</th><th>Column 2</th><th>Column 3</th></tr></thead><tbody><tr><td>Item A</td><td>Detail</td><td>Status</td></tr><tr><td>Item B</td><td>Detail</td><td>Status</td></tr></tbody></table><p><br/></p>';
    document.execCommand('insertHTML', false, html);
    if (editorRef.current) {
      onSyncHtml(editorRef.current.innerHTML);
    }
  };

  const addTableRow = () => {
    const sel = window.getSelection();
    const table = findClosestTable(sel);
    const fallbackTable = table ?? editorRef.current?.querySelector('table');
    if (!fallbackTable) return;
    const tbody = fallbackTable.querySelector('tbody') ?? fallbackTable;
    const colCount =
      fallbackTable.rows[0]?.cells.length ||
      fallbackTable.querySelector('tr')?.children.length ||
      3;
    const tr = document.createElement('tr');
    for (let i = 0; i < colCount; i++) {
      const td = document.createElement('td');
      td.textContent = 'Cell';
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
    if (editorRef.current) {
      onSyncHtml(editorRef.current.innerHTML);
    }
  };

  const addTableCol = () => {
    const sel = window.getSelection();
    const table = findClosestTable(sel);
    const fallbackTable = table ?? editorRef.current?.querySelector('table');
    if (!fallbackTable) return;
    const rows = Array.from(fallbackTable.querySelectorAll('tr'));
    rows.forEach((tr, idx) => {
      const isHeader = tr.parentElement?.tagName === 'THEAD' || idx === 0;
      const cell = document.createElement(isHeader && tr.querySelector('th') ? 'th' : 'td');
      cell.textContent = cell.tagName === 'TH' ? 'Header' : 'Cell';
      tr.appendChild(cell);
    });
    if (editorRef.current) {
      onSyncHtml(editorRef.current.innerHTML);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-1 px-2.5 py-1.5 bg-indigo-50/90 border border-indigo-200 rounded-xl shadow-2xs">
      <ToolbarButton title="Heading 1" onClick={() => exec('formatBlock', 'H1')}>
        <Heading1 className="w-3.5 h-3.5" />
      </ToolbarButton>
      <ToolbarButton title="Heading 2" onClick={() => exec('formatBlock', 'H2')}>
        <Heading2 className="w-3.5 h-3.5" />
      </ToolbarButton>
      <ToolbarButton title="Heading 3" onClick={() => exec('formatBlock', 'H3')}>
        <Heading3 className="w-3.5 h-3.5" />
      </ToolbarButton>
      <ToolbarButton title="Paragraph" onClick={() => exec('formatBlock', 'P')}>
        <Pilcrow className="w-3.5 h-3.5" />
      </ToolbarButton>

      <div className="w-px h-4 bg-indigo-200 mx-0.5" />

      <ToolbarButton title="Bold" onClick={() => exec('bold')}>
        <Bold className="w-3.5 h-3.5" />
      </ToolbarButton>
      <ToolbarButton title="Italic" onClick={() => exec('italic')}>
        <Italic className="w-3.5 h-3.5" />
      </ToolbarButton>
      <ToolbarButton title="Underline" onClick={() => exec('underline')}>
        <Underline className="w-3.5 h-3.5" />
      </ToolbarButton>

      <div className="w-px h-4 bg-indigo-200 mx-0.5" />

      <ToolbarButton title="Bulleted List" onClick={() => exec('insertUnorderedList')}>
        <List className="w-3.5 h-3.5" />
      </ToolbarButton>
      <ToolbarButton title="Numbered List" onClick={() => exec('insertOrderedList')}>
        <ListOrdered className="w-3.5 h-3.5" />
      </ToolbarButton>
      <ToolbarButton title="Quote" onClick={() => exec('formatBlock', 'BLOCKQUOTE')}>
        <Quote className="w-3.5 h-3.5" />
      </ToolbarButton>

      <div className="w-px h-4 bg-indigo-200 mx-0.5" />

      <ToolbarButton title="Align Left" onClick={() => exec('justifyLeft')}>
        <AlignLeft className="w-3.5 h-3.5" />
      </ToolbarButton>
      <ToolbarButton title="Align Center" onClick={() => exec('justifyCenter')}>
        <AlignCenter className="w-3.5 h-3.5" />
      </ToolbarButton>
      <ToolbarButton title="Align Right" onClick={() => exec('justifyRight')}>
        <AlignRight className="w-3.5 h-3.5" />
      </ToolbarButton>

      <div className="w-px h-4 bg-indigo-200 mx-0.5" />

      <div className="flex items-center gap-1 px-1">
        {TEXT_COLOR_SWATCHES.map((hex) => (
          <button
            key={hex}
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              exec('foreColor', hex);
            }}
            title={`Text color ${hex}`}
            className="w-4 h-4 rounded-full border border-slate-300 cursor-pointer hover:scale-110 transition"
            style={{ backgroundColor: hex }}
          />
        ))}
      </div>

      <div className="w-px h-4 bg-indigo-200 mx-0.5" />

      <ToolbarButton title="Insert 3x3 Table" onClick={insertTable}>
        <Table2 className="w-3.5 h-3.5" />
        <span className="text-[11px] font-semibold">Table</span>
      </ToolbarButton>
      <ToolbarButton title="Add Table Row" onClick={addTableRow}>
        <PlusSquare className="w-3.5 h-3.5" />
        <span className="text-[11px] font-semibold">+Row</span>
      </ToolbarButton>
      <ToolbarButton title="Add Table Column" onClick={addTableCol}>
        <PlusSquare className="w-3.5 h-3.5" />
        <span className="text-[11px] font-semibold">+Col</span>
      </ToolbarButton>
    </div>
  );
}

function ToolbarButton({
  title,
  onClick,
  children,
}: {
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => {
        e.preventDefault();
        onClick();
      }}
      className="inline-flex items-center gap-1 px-1.5 py-1 rounded-md text-slate-700 hover:bg-white hover:text-indigo-700 transition cursor-pointer"
    >
      {children}
    </button>
  );
}

export function RichTextElementView({
  element,
  isEditing,
  editorRef,
  onChangeHtml,
  onStopEdit,
  onInsertCanvasElement,
}: {
  element: TextElement;
  isEditing: boolean;
  editorRef?: React.RefObject<HTMLDivElement | null>;
  onChangeHtml?: (html: string) => void;
  onStopEdit?: () => void;
  onInsertCanvasElement?: (kind: CanvasElement['type']) => void;
}) {
  const localRef = useRef<HTMLDivElement | null>(null);
  const activeRef = editorRef ?? localRef;

  const [slashState, setSlashState] = useState<{
    query: string;
    position: { top: number; left: number };
    selectedIndex: number;
  } | null>(null);

  const slashItems = useMemo(
    () => (slashState ? filterSlashCommands(slashState.query) : []),
    [slashState]
  );

  const cleanHtml = useMemo(() => sanitizeHtml(element.html), [element.html]);

  // Sync innerHTML ONLY when entering edit mode or switching to a different element ID
  useEffect(() => {
    if (isEditing && activeRef.current) {
      activeRef.current.innerHTML = sanitizeHtml(element.html);
      activeRef.current.focus();
    } else {
      setSlashState(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing, element.id]);

  const detectSlashTrigger = () => {
    const editor = activeRef.current;
    const sel = window.getSelection();
    if (!editor || !sel || sel.rangeCount === 0 || !sel.isCollapsed) {
      setSlashState(null);
      return;
    }
    const range = sel.getRangeAt(0);
    if (!editor.contains(range.startContainer) || range.startContainer.nodeType !== Node.TEXT_NODE) {
      setSlashState(null);
      return;
    }

    const textNode = range.startContainer as Text;
    const beforeCaret = textNode.data.slice(0, range.startOffset);
    const match = beforeCaret.match(/(?:^|\s)\/([a-zA-Z0-9_-]*)$/);
    if (!match) {
      setSlashState(null);
      return;
    }

    const query = match[1] ?? '';
    const rect = range.getBoundingClientRect();
    const fallbackRect = editor.getBoundingClientRect();
    const top = (rect.height > 0 ? rect.bottom : fallbackRect.top + 36) + 6;
    const left = rect.width > 0 || rect.left > 0 ? rect.left : fallbackRect.left + 12;

    setSlashState((prev) => ({
      query,
      position: { top, left },
      selectedIndex: prev && prev.query === query ? prev.selectedIndex : 0,
    }));
  };

  const executeSlashCommand = (item: SlashCommandItem) => {
    const editor = activeRef.current;
    const sel = window.getSelection();
    if (editor && sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      if (range.startContainer.nodeType === Node.TEXT_NODE) {
        const textNode = range.startContainer as Text;
        const beforeCaret = textNode.data.slice(0, range.startOffset);
        const match = beforeCaret.match(/(\/[a-zA-Z0-9_-]*)$/);
        if (match) {
          const slashStart = range.startOffset - match[1].length;
          const delRange = document.createRange();
          delRange.setStart(textNode, slashStart);
          delRange.setEnd(textNode, range.startOffset);
          delRange.deleteContents();
          sel.removeAllRanges();
          sel.addRange(delRange);
        }
      }
      onChangeHtml?.(editor.innerHTML);
    }

    setSlashState(null);

    if (item.action.kind === 'canvas') {
      onInsertCanvasElement?.(item.action.elementType);
      return;
    }

    if (editor) {
      editor.focus();
      if (item.action.kind === 'format') {
        document.execCommand(item.action.command, false, item.action.value);
      } else if (item.action.kind === 'inline-table') {
        const html =
          '<table><thead><tr><th>Column 1</th><th>Column 2</th><th>Column 3</th></tr></thead><tbody><tr><td>Item A</td><td>Detail</td><td>Status</td></tr><tr><td>Item B</td><td>Detail</td><td>Status</td></tr></tbody></table><p><br/></p>';
        document.execCommand('insertHTML', false, html);
      }
      onChangeHtml?.(editor.innerHTML);
    }
  };

  return (
    <div
      className="w-full h-full overflow-auto"
      style={{
        backgroundColor: element.backgroundColor,
        color: element.textColor,
        borderRadius: `${element.borderRadius}px`,
        padding: `${element.padding}px`,
      }}
    >
      {isEditing ? (
        <>
          <div
            ref={activeRef}
            contentEditable
            suppressContentEditableWarning
            data-placeholder="Type your text here... (type / for macros)"
            className="rich-editor w-full h-full min-h-[40px] cursor-text"
            onMouseDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (!slashState || slashItems.length === 0) return;
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSlashState((prev) =>
                  prev
                    ? { ...prev, selectedIndex: (prev.selectedIndex + 1) % slashItems.length }
                    : prev
                );
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSlashState((prev) =>
                  prev
                    ? {
                        ...prev,
                        selectedIndex:
                          (prev.selectedIndex - 1 + slashItems.length) % slashItems.length,
                      }
                    : prev
                );
              } else if (e.key === 'Enter') {
                e.preventDefault();
                const chosen = slashItems[slashState.selectedIndex] ?? slashItems[0];
                if (chosen) executeSlashCommand(chosen);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                setSlashState(null);
              }
            }}
            onInput={(e) => {
              onChangeHtml?.(e.currentTarget.innerHTML);
              detectSlashTrigger();
            }}
            onClick={() => detectSlashTrigger()}
            onBlur={(e) => {
              setSlashState(null);
              onChangeHtml?.(sanitizeHtml(e.currentTarget.innerHTML));
              onStopEdit?.();
            }}
          />
          {slashState && slashItems.length > 0 && (
            <SlashMenu
              items={slashItems}
              selectedIndex={slashState.selectedIndex}
              position={slashState.position}
              onSelect={executeSlashCommand}
            />
          )}
        </>
      ) : (
        <div
          className="rich-editor w-full h-full"
          dangerouslySetInnerHTML={{ __html: cleanHtml }}
        />
      )}
    </div>
  );
}
