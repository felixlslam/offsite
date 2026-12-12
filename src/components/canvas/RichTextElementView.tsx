import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  Link2,
  List,
  ListOrdered,
  MinusSquare,
  Pilcrow,
  PlusSquare,
  Quote,
  RemoveFormatting,
  Strikethrough,
  Table2,
  Trash2,
  Underline,
  Unlink,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CanvasElement, TextElement } from '../../../shared/types';
import { sanitizeHtml, sanitizePlainTextToHtml } from '../../lib/sanitize';
import { filterSlashCommands, SlashMenu, type SlashCommandItem } from './SlashMenu';

const TEXT_COLOR_SWATCHES = [
  { hex: '#0f172a', label: 'Slate Dark' },
  { hex: '#ffffff', label: 'White' },
  { hex: '#4f46e5', label: 'Indigo' },
  { hex: '#059669', label: 'Emerald' },
  { hex: '#d97706', label: 'Amber' },
  { hex: '#e11d48', label: 'Rose' },
];

const FONT_SCALE_OPTIONS = [
  { label: 'S', value: 0.85, title: 'Small text scale (85%)' },
  { label: 'M', value: 1, title: 'Medium text scale (100%)' },
  { label: 'L', value: 1.15, title: 'Large text scale (115%)' },
  { label: 'XL', value: 1.35, title: 'Extra large text scale (135%)' },
];

const SHADOW_CLASS_MAP: Record<NonNullable<TextElement['shadow']>, string> = {
  none: '',
  sm: 'shadow-sm',
  md: 'shadow-lg',
};

interface ActiveFormatState {
  block: 'H1' | 'H2' | 'H3' | 'BLOCKQUOTE' | 'PRE' | 'P';
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikeThrough: boolean;
  unorderedList: boolean;
  orderedList: boolean;
  justifyLeft: boolean;
  justifyCenter: boolean;
  justifyRight: boolean;
  inCode: boolean;
  inLink: boolean;
  linkHref: string;
  inTable: boolean;
  hilite: boolean;
}

const DEFAULT_FORMAT_STATE: ActiveFormatState = {
  block: 'P',
  bold: false,
  italic: false,
  underline: false,
  strikeThrough: false,
  unorderedList: false,
  orderedList: false,
  justifyLeft: false,
  justifyCenter: false,
  justifyRight: false,
  inCode: false,
  inLink: false,
  linkHref: '',
  inTable: false,
  hilite: false,
};

function findClosestAncestor<T extends HTMLElement>(
  node: Node | null,
  root: HTMLElement | null,
  predicate: (el: HTMLElement) => boolean
): T | null {
  let cur: Node | null = node;
  while (cur && cur !== root) {
    if (cur instanceof HTMLElement && predicate(cur)) {
      return cur as T;
    }
    cur = cur.parentNode;
  }
  return null;
}

function findClosestTable(selection: Selection | null, root: HTMLElement | null): HTMLTableElement | null {
  if (!selection || selection.rangeCount === 0) return null;
  return findClosestAncestor<HTMLTableElement>(
    selection.anchorNode,
    root,
    (el) => el.tagName === 'TABLE'
  );
}

function placeCaretInside(node: Node, atEnd = false): void {
  const sel = window.getSelection();
  if (!sel) return;
  const range = document.createRange();
  range.selectNodeContents(node);
  range.collapse(!atEnd);
  sel.removeAllRanges();
  sel.addRange(range);
}

function safeQueryCommandState(cmd: string): boolean {
  try {
    return document.queryCommandState(cmd);
  } catch {
    return false;
  }
}

function normalizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript):/i.test(trimmed)) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function unwrapElement(el: HTMLElement): void {
  const parent = el.parentNode;
  if (!parent) return;
  while (el.firstChild) {
    parent.insertBefore(el.firstChild, el);
  }
  parent.removeChild(el);
}

export function RichTextToolbar({
  editorRef,
  fontSizeScale = 1,
  onChangeFontSizeScale,
  onSyncHtml,
}: {
  editorRef: React.RefObject<HTMLDivElement | null>;
  fontSizeScale?: number;
  onChangeFontSizeScale?: (scale: number) => void;
  onSyncHtml: (html: string) => void;
}) {
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const linkBtnRef = useRef<HTMLButtonElement | null>(null);
  const linkInputRef = useRef<HTMLInputElement | null>(null);
  const savedRangeRef = useRef<Range | null>(null);

  const [active, setActive] = useState<ActiveFormatState>(DEFAULT_FORMAT_STATE);
  const [linkPopoverOpen, setLinkPopoverOpen] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState('https://');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState('');

  const announce = useCallback((msg: string) => {
    setStatusMessage('');
    requestAnimationFrame(() => setStatusMessage(msg));
  }, []);

  const readActiveFormatting = useCallback(() => {
    const editor = editorRef.current;
    const sel = window.getSelection();
    if (!editor || !sel || sel.rangeCount === 0) return;
    if (!editor.contains(sel.anchorNode)) return;

    let block: ActiveFormatState['block'] = 'P';
    const blockEl = findClosestAncestor(sel.anchorNode, editor, (el) =>
      ['H1', 'H2', 'H3', 'BLOCKQUOTE', 'PRE'].includes(el.tagName)
    );
    if (blockEl) {
      block = blockEl.tagName as ActiveFormatState['block'];
    }

    const codeEl = findClosestAncestor(
      sel.anchorNode,
      editor,
      (el) => el.tagName === 'CODE' && el.parentElement?.tagName !== 'PRE'
    );
    const linkEl = findClosestAncestor<HTMLAnchorElement>(
      sel.anchorNode,
      editor,
      (el) => el.tagName === 'A'
    );
    const tableEl = findClosestTable(sel, editor);
    const markOrBg = findClosestAncestor(sel.anchorNode, editor, (el) => {
      if (el.tagName === 'MARK') return true;
      const bg = el.style?.backgroundColor;
      return Boolean(bg && bg !== 'transparent' && bg !== 'rgba(0, 0, 0, 0)');
    });

    setActive({
      block,
      bold: safeQueryCommandState('bold'),
      italic: safeQueryCommandState('italic'),
      underline: safeQueryCommandState('underline'),
      strikeThrough: safeQueryCommandState('strikeThrough'),
      unorderedList: safeQueryCommandState('insertUnorderedList'),
      orderedList: safeQueryCommandState('insertOrderedList'),
      justifyLeft: safeQueryCommandState('justifyLeft'),
      justifyCenter: safeQueryCommandState('justifyCenter'),
      justifyRight: safeQueryCommandState('justifyRight'),
      inCode: Boolean(codeEl),
      inLink: Boolean(linkEl),
      linkHref: linkEl?.getAttribute('href') ?? '',
      inTable: Boolean(tableEl),
      hilite: Boolean(markOrBg),
    });
  }, [editorRef]);

  useEffect(() => {
    const editor = editorRef.current;
    const onSelectionChange = () => readActiveFormatting();
    document.addEventListener('selectionchange', onSelectionChange);
    editor?.addEventListener('keyup', onSelectionChange);
    editor?.addEventListener('mouseup', onSelectionChange);
    editor?.addEventListener('input', onSelectionChange);
    readActiveFormatting();

    return () => {
      document.removeEventListener('selectionchange', onSelectionChange);
      editor?.removeEventListener('keyup', onSelectionChange);
      editor?.removeEventListener('mouseup', onSelectionChange);
      editor?.removeEventListener('input', onSelectionChange);
    };
  }, [editorRef, readActiveFormatting]);

  // Roving tabindex fallback only when native focusgroup is unsupported
  useEffect(() => {
    const bar = toolbarRef.current;
    if (!bar || 'focusGroup' in HTMLElement.prototype) return;

    const getItems = () =>
      Array.from(bar.querySelectorAll<HTMLElement>('button, input[type="color"]')).filter(
        (el) => !el.hasAttribute('disabled') && el.getAttribute('aria-disabled') !== 'true'
      );

    const syncTabIndices = (activeEl?: HTMLElement | null) => {
      const items = getItems();
      const chosen = activeEl && items.includes(activeEl) ? activeEl : items[0];
      items.forEach((el) => {
        el.tabIndex = el === chosen ? 0 : -1;
      });
    };

    syncTabIndices();

    const onFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'BUTTON' || target.tagName === 'INPUT')) {
        syncTabIndices(target);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const items = getItems();
      if (items.length === 0) return;
      const idx = items.indexOf(document.activeElement as HTMLElement);
      if (idx === -1) return;

      const rtl = getComputedStyle(bar).direction === 'rtl';
      let nextIdx: number | null = null;
      if (e.key === 'ArrowRight') nextIdx = (idx + (rtl ? -1 : 1) + items.length) % items.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx + (rtl ? 1 : -1) + items.length) % items.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = items.length - 1;

      if (nextIdx !== null) {
        e.preventDefault();
        syncTabIndices(items[nextIdx]);
        items[nextIdx]?.focus();
      }
    };

    bar.addEventListener('focusin', onFocusIn);
    bar.addEventListener('keydown', onKeyDown);
    return () => {
      bar.removeEventListener('focusin', onFocusIn);
      bar.removeEventListener('keydown', onKeyDown);
    };
  }, [active.inTable]);

  useEffect(() => {
    if (linkPopoverOpen) {
      requestAnimationFrame(() => linkInputRef.current?.focus());
    }
  }, [linkPopoverOpen]);

  const saveCurrentRange = () => {
    const editor = editorRef.current;
    const sel = window.getSelection();
    if (editor && sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode)) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
  };

  const restoreSavedRange = () => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    const range = savedRangeRef.current;
    if (range && editor.contains(range.startContainer)) {
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(range);
      }
    }
  };

  const syncEditor = () => {
    if (editorRef.current) {
      onSyncHtml(editorRef.current.innerHTML);
      readActiveFormatting();
    }
  };

  const exec = (cmd: string, value?: string) => {
    editorRef.current?.focus();
    try {
      document.execCommand('styleWithCSS', false, 'true');
    } catch {
      // ignore unsupported styleWithCSS
    }
    document.execCommand(cmd, false, value);
    syncEditor();
  };

  const applyForeColor = (hex: string, restore = false) => {
    if (restore) {
      restoreSavedRange();
    } else {
      editorRef.current?.focus();
    }
    try {
      document.execCommand('styleWithCSS', false, 'true');
    } catch {
      // ignore
    }
    document.execCommand('foreColor', false, hex);
    syncEditor();
  };

  const toggleHighlight = () => {
    exec('hiliteColor', active.hilite ? 'transparent' : '#fef08a');
  };

  const toggleInlineCode = () => {
    const editor = editorRef.current;
    const sel = window.getSelection();
    if (!editor || !sel || sel.rangeCount === 0) return;
    editor.focus();

    const existingCode = findClosestAncestor(
      sel.anchorNode,
      editor,
      (el) => el.tagName === 'CODE' && el.parentElement?.tagName !== 'PRE'
    );
    if (existingCode) {
      const text = existingCode.textContent ?? '';
      const textNode = document.createTextNode(text);
      existingCode.replaceWith(textNode);
      const nextRange = document.createRange();
      nextRange.selectNodeContents(textNode);
      sel.removeAllRanges();
      sel.addRange(nextRange);
      syncEditor();
      return;
    }

    const range = sel.getRangeAt(0);
    if (!editor.contains(range.startContainer)) return;
    const code = document.createElement('code');
    if (range.collapsed) {
      code.textContent = 'code';
      range.insertNode(code);
      placeCaretInside(code, true);
    } else {
      const fragment = range.extractContents();
      code.appendChild(fragment);
      range.insertNode(code);
      const nextRange = document.createRange();
      nextRange.selectNodeContents(code);
      sel.removeAllRanges();
      sel.addRange(nextRange);
    }
    syncEditor();
  };

  const clearFormatting = () => {
    const editor = editorRef.current;
    const sel = window.getSelection();
    if (!editor) return;
    editor.focus();
    document.execCommand('removeFormat', false);
    if (active.block !== 'P') {
      document.execCommand('formatBlock', false, 'P');
    }
    if (sel && sel.rangeCount > 0) {
      const codeEl = findClosestAncestor(
        sel.anchorNode,
        editor,
        (el) => el.tagName === 'CODE' && el.parentElement?.tagName !== 'PRE'
      );
      if (codeEl) unwrapElement(codeEl);
    }
    syncEditor();
    announce('Formatting cleared');
  };

  const openLinkPopover = () => {
    saveCurrentRange();
    setLinkUrlInput(active.linkHref || 'https://');
    setLinkError(null);
    setLinkPopoverOpen((prev) => !prev);
  };

  const applyLink = () => {
    const normalized = normalizeHttpUrl(linkUrlInput);
    if (!normalized) {
      setLinkError('Enter a valid http:// or https:// URL');
      return;
    }
    const editor = editorRef.current;
    if (!editor) return;
    restoreSavedRange();

    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;

    const existingLink = findClosestAncestor<HTMLAnchorElement>(
      sel.anchorNode,
      editor,
      (el) => el.tagName === 'A'
    );

    if (existingLink) {
      existingLink.setAttribute('href', normalized);
      existingLink.setAttribute('target', '_blank');
      existingLink.setAttribute('rel', 'noopener noreferrer');
    } else {
      const range = sel.getRangeAt(0);
      const anchor = document.createElement('a');
      anchor.href = normalized;
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
      if (range.collapsed) {
        anchor.textContent = normalized;
        range.insertNode(anchor);
      } else {
        anchor.appendChild(range.extractContents());
        range.insertNode(anchor);
      }
      const nextRange = document.createRange();
      nextRange.selectNodeContents(anchor);
      sel.removeAllRanges();
      sel.addRange(nextRange);
    }

    setLinkPopoverOpen(false);
    setLinkError(null);
    syncEditor();
    announce('Link applied');
  };

  const removeLink = () => {
    const editor = editorRef.current;
    if (!editor) return;
    restoreSavedRange();
    const sel = window.getSelection();
    const existingLink =
      sel && sel.rangeCount > 0
        ? findClosestAncestor<HTMLAnchorElement>(sel.anchorNode, editor, (el) => el.tagName === 'A')
        : null;
    if (existingLink) {
      unwrapElement(existingLink);
    } else {
      document.execCommand('unlink', false);
    }
    setLinkPopoverOpen(false);
    setLinkError(null);
    syncEditor();
    announce('Link removed');
  };

  const insertTable = () => {
    editorRef.current?.focus();
    const html =
      '<table><thead><tr><th>Column 1</th><th>Column 2</th><th>Column 3</th></tr></thead><tbody><tr><td>Item A</td><td>Detail</td><td>Status</td></tr><tr><td>Item B</td><td>Detail</td><td>Status</td></tr></tbody></table><p><br/></p>';
    document.execCommand('insertHTML', false, html);
    syncEditor();
    announce('Table inserted');
  };

  const getTargetTableContext = () => {
    const editor = editorRef.current;
    const sel = window.getSelection();
    const closestTable = findClosestTable(sel, editor);
    const table = closestTable ?? editor?.querySelector('table') ?? null;
    if (!table) return null;
    const currentCell =
      sel && sel.rangeCount > 0
        ? findClosestAncestor<HTMLTableCellElement>(
            sel.anchorNode,
            table,
            (el) => el.tagName === 'TD' || el.tagName === 'TH'
          )
        : null;
    const currentRow = currentCell?.closest('tr') ?? table.rows[table.rows.length - 1] ?? null;
    return { table, currentCell, currentRow };
  };

  const addTableRow = () => {
    const ctx = getTargetTableContext();
    if (!ctx) return;
    const { table, currentRow } = ctx;
    const colCount =
      table.rows[0]?.cells.length || table.querySelector('tr')?.children.length || 3;
    const tr = document.createElement('tr');
    for (let i = 0; i < colCount; i++) {
      const td = document.createElement('td');
      td.innerHTML = '<br/>';
      tr.appendChild(td);
    }
    if (currentRow && currentRow.parentElement?.tagName !== 'THEAD') {
      currentRow.after(tr);
    } else {
      const tbody = table.querySelector('tbody') ?? table;
      tbody.appendChild(tr);
    }
    editorRef.current?.focus();
    if (tr.cells[0]) placeCaretInside(tr.cells[0]);
    syncEditor();
    announce('Row added');
  };

  const deleteTableRow = () => {
    const ctx = getTargetTableContext();
    if (!ctx || !ctx.currentRow) return;
    const { table, currentRow } = ctx;
    if (table.rows.length <= 1) {
      table.remove();
      editorRef.current?.focus();
      syncEditor();
      announce('Table removed');
      return;
    }
    const nextFocusRow =
      (currentRow.nextElementSibling as HTMLTableRowElement | null) ??
      (currentRow.previousElementSibling as HTMLTableRowElement | null);
    currentRow.remove();
    editorRef.current?.focus();
    if (nextFocusRow?.cells[0]) placeCaretInside(nextFocusRow.cells[0]);
    syncEditor();
    announce('Row removed');
  };

  const addTableCol = () => {
    const ctx = getTargetTableContext();
    if (!ctx) return;
    const { table, currentCell } = ctx;
    const targetIdx = currentCell ? currentCell.cellIndex : (table.rows[0]?.cells.length ?? 1) - 1;
    let focusCell: HTMLTableCellElement | null = null;

    Array.from(table.querySelectorAll('tr')).forEach((tr, idx) => {
      const isHeader = tr.parentElement?.tagName === 'THEAD' || (idx === 0 && Boolean(tr.querySelector('th')));
      const cell = document.createElement(isHeader ? 'th' : 'td');
      cell.innerHTML = isHeader ? 'Header' : '<br/>';
      const refCell = tr.cells[targetIdx] ?? null;
      if (refCell) {
        refCell.after(cell);
      } else {
        tr.appendChild(cell);
      }
      if (currentCell && tr === currentCell.parentElement) {
        focusCell = cell;
      }
    });
    editorRef.current?.focus();
    if (focusCell) placeCaretInside(focusCell);
    syncEditor();
    announce('Column added');
  };

  const deleteTableCol = () => {
    const ctx = getTargetTableContext();
    if (!ctx) return;
    const { table, currentCell } = ctx;
    const colCount = table.rows[0]?.cells.length ?? 0;
    if (colCount <= 1) {
      table.remove();
      editorRef.current?.focus();
      syncEditor();
      announce('Table removed');
      return;
    }
    const targetIdx = currentCell ? currentCell.cellIndex : colCount - 1;
    const currentRow = currentCell?.parentElement as HTMLTableRowElement | null;
    Array.from(table.querySelectorAll('tr')).forEach((tr) => {
      tr.cells[targetIdx]?.remove();
    });
    editorRef.current?.focus();
    const fallbackCell = currentRow?.cells[Math.max(0, targetIdx - 1)] ?? table.rows[0]?.cells[0];
    if (fallbackCell) placeCaretInside(fallbackCell);
    syncEditor();
    announce('Column removed');
  };

  const deleteTable = () => {
    const ctx = getTargetTableContext();
    if (!ctx) return;
    ctx.table.remove();
    editorRef.current?.focus();
    syncEditor();
    announce('Table removed');
  };

  return (
    <div data-rich-toolbar="true" className="relative flex flex-col items-center">
      <div
        ref={toolbarRef}
        role="toolbar"
        aria-label="Rich text formatting"
        {...({ focusgroup: 'toolbar wrap' } as Record<string, string>)}
        className="flex flex-wrap items-center gap-1 px-2.5 py-1.5 bg-white/95 backdrop-blur-md border border-indigo-200 rounded-2xl shadow-lg text-slate-800"
      >
        <div role="group" aria-label="Text blocks" className="flex items-center gap-0.5">
          <ToolbarButton
            title="Heading 1"
            pressed={active.block === 'H1'}
            onClick={() => exec('formatBlock', 'H1')}
          >
            <Heading1 className="w-3.5 h-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            title="Heading 2"
            pressed={active.block === 'H2'}
            onClick={() => exec('formatBlock', 'H2')}
          >
            <Heading2 className="w-3.5 h-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            title="Heading 3"
            pressed={active.block === 'H3'}
            onClick={() => exec('formatBlock', 'H3')}
          >
            <Heading3 className="w-3.5 h-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            title="Paragraph"
            pressed={active.block === 'P'}
            onClick={() => exec('formatBlock', 'P')}
          >
            <Pilcrow className="w-3.5 h-3.5" aria-hidden="true" />
          </ToolbarButton>
        </div>

        <span role="separator" aria-orientation="vertical" className="w-px h-4 bg-indigo-200 mx-0.5" />

        {onChangeFontSizeScale && (
          <>
            <div role="group" aria-label="Text scale" className="flex items-center gap-0.5">
              {FONT_SCALE_OPTIONS.map((opt) => (
                <ToolbarButton
                  key={opt.label}
                  title={opt.title}
                  pressed={Math.abs(fontSizeScale - opt.value) < 0.05}
                  onClick={() => onChangeFontSizeScale(opt.value)}
                >
                  <span className="text-[11px] font-bold px-0.5">{opt.label}</span>
                </ToolbarButton>
              ))}
            </div>
            <span role="separator" aria-orientation="vertical" className="w-px h-4 bg-indigo-200 mx-0.5" />
          </>
        )}

        <div role="group" aria-label="Inline formatting" className="flex items-center gap-0.5">
          <ToolbarButton title="Bold" pressed={active.bold} onClick={() => exec('bold')}>
            <Bold className="w-3.5 h-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton title="Italic" pressed={active.italic} onClick={() => exec('italic')}>
            <Italic className="w-3.5 h-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton title="Underline" pressed={active.underline} onClick={() => exec('underline')}>
            <Underline className="w-3.5 h-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            title="Strikethrough"
            pressed={active.strikeThrough}
            onClick={() => exec('strikeThrough')}
          >
            <Strikethrough className="w-3.5 h-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton title="Highlight" pressed={active.hilite} onClick={toggleHighlight}>
            <Highlighter className="w-3.5 h-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton title="Inline Code" pressed={active.inCode} onClick={toggleInlineCode}>
            <Code className="w-3.5 h-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            ref={linkBtnRef}
            title="Insert or edit link"
            pressed={active.inLink || linkPopoverOpen}
            onClick={openLinkPopover}
          >
            <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton title="Clear formatting" onClick={clearFormatting}>
            <RemoveFormatting className="w-3.5 h-3.5" aria-hidden="true" />
          </ToolbarButton>
        </div>

        <span role="separator" aria-orientation="vertical" className="w-px h-4 bg-indigo-200 mx-0.5" />

        <div role="group" aria-label="Lists and quotes" className="flex items-center gap-0.5">
          <ToolbarButton
            title="Bulleted List"
            pressed={active.unorderedList}
            onClick={() => exec('insertUnorderedList')}
          >
            <List className="w-3.5 h-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            title="Numbered List"
            pressed={active.orderedList}
            onClick={() => exec('insertOrderedList')}
          >
            <ListOrdered className="w-3.5 h-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            title="Quote"
            pressed={active.block === 'BLOCKQUOTE'}
            onClick={() => exec('formatBlock', active.block === 'BLOCKQUOTE' ? 'P' : 'BLOCKQUOTE')}
          >
            <Quote className="w-3.5 h-3.5" aria-hidden="true" />
          </ToolbarButton>
        </div>

        <span role="separator" aria-orientation="vertical" className="w-px h-4 bg-indigo-200 mx-0.5" />

        <div role="group" aria-label="Alignment" className="flex items-center gap-0.5">
          <ToolbarButton
            title="Align Left"
            pressed={active.justifyLeft}
            onClick={() => exec('justifyLeft')}
          >
            <AlignLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            title="Align Center"
            pressed={active.justifyCenter}
            onClick={() => exec('justifyCenter')}
          >
            <AlignCenter className="w-3.5 h-3.5" aria-hidden="true" />
          </ToolbarButton>
          <ToolbarButton
            title="Align Right"
            pressed={active.justifyRight}
            onClick={() => exec('justifyRight')}
          >
            <AlignRight className="w-3.5 h-3.5" aria-hidden="true" />
          </ToolbarButton>
        </div>

        <span role="separator" aria-orientation="vertical" className="w-px h-4 bg-indigo-200 mx-0.5" />

        <div role="group" aria-label="Text color" className="flex items-center gap-1 px-1">
          {TEXT_COLOR_SWATCHES.map((swatch) => (
            <button
              key={swatch.hex}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => applyForeColor(swatch.hex)}
              title={`Text color ${swatch.label}`}
              aria-label={`Text color ${swatch.label}`}
              className="w-4 h-4 min-w-4 min-h-4 rounded-full border border-slate-300 cursor-pointer hover:scale-110 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              style={{ backgroundColor: swatch.hex }}
            />
          ))}
          <input
            type="color"
            aria-label="Custom text color"
            title="Custom text color"
            defaultValue="#0f172a"
            onMouseDown={() => saveCurrentRange()}
            onFocus={() => saveCurrentRange()}
            onChange={(e) => applyForeColor(e.target.value, true)}
            className="w-5 h-5 rounded border border-slate-300 bg-white cursor-pointer p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          />
        </div>

        <span role="separator" aria-orientation="vertical" className="w-px h-4 bg-indigo-200 mx-0.5" />

        <div role="group" aria-label="Inline tables" className="flex items-center gap-0.5">
          <ToolbarButton title="Insert 3x3 Table" onClick={insertTable}>
            <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="text-[11px] font-semibold">Table</span>
          </ToolbarButton>

          {active.inTable && (
            <>
              <ToolbarButton title="Add Table Row" onClick={addTableRow}>
                <PlusSquare className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="text-[11px] font-semibold">+Row</span>
              </ToolbarButton>
              <ToolbarButton title="Delete Table Row" onClick={deleteTableRow}>
                <MinusSquare className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="text-[11px] font-semibold">-Row</span>
              </ToolbarButton>
              <ToolbarButton title="Add Table Column" onClick={addTableCol}>
                <PlusSquare className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="text-[11px] font-semibold">+Col</span>
              </ToolbarButton>
              <ToolbarButton title="Delete Table Column" onClick={deleteTableCol}>
                <MinusSquare className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="text-[11px] font-semibold">-Col</span>
              </ToolbarButton>
              <ToolbarButton title="Delete table" onClick={deleteTable}>
                <Trash2 className="w-3.5 h-3.5 text-rose-600" aria-hidden="true" />
              </ToolbarButton>
            </>
          )}
        </div>
      </div>

      {/* Hyperlink Popover */}
      {linkPopoverOpen && (
        <div
          data-rich-toolbar="true"
          className="mt-1.5 px-3 py-2 rounded-xl bg-white border border-indigo-200 shadow-xl flex flex-wrap items-center gap-2 text-xs animate-slide-in"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              setLinkPopoverOpen(false);
              linkBtnRef.current?.focus();
            }
          }}
        >
          <input
            ref={linkInputRef}
            type="url"
            aria-label="Link URL"
            value={linkUrlInput}
            onChange={(e) => {
              setLinkUrlInput(e.target.value);
              setLinkError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyLink();
              }
            }}
            placeholder="https://example.com"
            className="w-56 rounded-lg border border-slate-200 px-2.5 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
          />
          <button
            type="button"
            onClick={applyLink}
            className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            Apply
          </button>
          {active.inLink && (
            <button
              type="button"
              onClick={removeLink}
              aria-label="Remove link"
              title="Remove link"
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            >
              <Unlink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Unlink</span>
            </button>
          )}
          {linkError && <p className="w-full text-[11px] font-semibold text-rose-600">{linkError}</p>}
        </div>
      )}

      <span role="status" aria-live="polite" className="sr-only">
        {statusMessage}
      </span>
    </div>
  );
}

import { forwardRef } from 'react';

const ToolbarButton = forwardRef<
  HTMLButtonElement,
  {
    title: string;
    pressed?: boolean;
    onClick: () => void;
    children: React.ReactNode;
  }
>(function ToolbarButton({ title, pressed, onClick, children }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      title={title}
      aria-label={title}
      {...(typeof pressed === 'boolean' ? { 'aria-pressed': pressed } : {})}
      onMouseDown={(e) => {
        // Keep contentEditable focused when clicking toolbar buttons with mouse
        e.preventDefault();
      }}
      onClick={onClick}
      className="inline-flex items-center justify-center gap-1 min-w-6 min-h-6 px-1.5 py-1 rounded-lg text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 aria-[pressed=true]:bg-indigo-600 aria-[pressed=true]:text-white transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
    >
      {children}
    </button>
  );
});

type MarkdownShortcut =
  | { kind: 'block'; tag: 'h1' | 'h2' | 'h3' | 'blockquote' }
  | { kind: 'list'; tag: 'ul' | 'ol' }
  | { kind: 'hr' };

const MARKDOWN_SPACE_SHORTCUTS: Record<string, MarkdownShortcut> = {
  '#': { kind: 'block', tag: 'h1' },
  '##': { kind: 'block', tag: 'h2' },
  '###': { kind: 'block', tag: 'h3' },
  '-': { kind: 'list', tag: 'ul' },
  '*': { kind: 'list', tag: 'ul' },
  '1.': { kind: 'list', tag: 'ol' },
  '>': { kind: 'block', tag: 'blockquote' },
  '---': { kind: 'hr' },
};

function applyMarkdownBlockShortcut(
  editor: HTMLElement,
  textNode: Text,
  triggerEndOffset: number,
  shortcut: MarkdownShortcut
): void {
  const sel = window.getSelection();
  if (!sel) return;

  // Remove the markdown trigger characters from the start of textNode
  textNode.deleteData(0, triggerEndOffset);

  const block = findClosestAncestor<HTMLElement>(textNode, editor, (el) =>
    ['P', 'DIV', 'H1', 'H2', 'H3', 'BLOCKQUOTE', 'LI'].includes(el.tagName)
  );

  // Extract remaining content of the current line/block
  const contentNodes: Node[] = [];
  if (block) {
    while (block.firstChild) {
      const child = block.firstChild;
      block.removeChild(child);
      if (child.nodeType === Node.TEXT_NODE && child.textContent === '') continue;
      contentNodes.push(child);
    }
  } else {
    // textNode sits directly inside editor; collect only inline nodes on this line
    let prev: Node | null = textNode.previousSibling;
    while (prev) {
      const p = prev.previousSibling;
      if (prev instanceof HTMLElement && (prev.tagName === 'BR' || ['P', 'DIV', 'H1', 'H2', 'H3', 'UL', 'OL', 'BLOCKQUOTE', 'HR'].includes(prev.tagName))) {
        break;
      }
      prev.parentNode?.removeChild(prev);
      prev = p;
    }
    let cur: Node | null = textNode;
    while (cur) {
      const next: Node | null = cur.nextSibling;
      if (cur instanceof HTMLElement && (cur.tagName === 'BR' || ['P', 'DIV', 'H1', 'H2', 'H3', 'UL', 'OL', 'BLOCKQUOTE', 'HR'].includes(cur.tagName))) {
        if (cur.tagName === 'BR') cur.parentNode?.removeChild(cur);
        break;
      }
      if (!(cur.nodeType === Node.TEXT_NODE && cur.textContent === '')) {
        contentNodes.push(cur);
      }
      cur = next;
    }
  }

  // Strip a lonely trailing <br> if real text/content exists, or keep clean placeholder
  const hasRealText = contentNodes.some((n) =>
    n.nodeType === Node.TEXT_NODE ? Boolean(n.textContent) : n.nodeName !== 'BR'
  );
  const cleanNodes = hasRealText
    ? contentNodes.filter((n) => n.nodeName !== 'BR')
    : [];

  let focusTarget: HTMLElement;
  let insertedNodes: Node[];

  if (shortcut.kind === 'hr') {
    const hr = document.createElement('hr');
    const p = document.createElement('p');
    if (cleanNodes.length > 0) {
      cleanNodes.forEach((n) => p.appendChild(n));
    } else {
      p.innerHTML = '<br/>';
    }
    insertedNodes = [hr, p];
    focusTarget = p;
  } else if (shortcut.kind === 'list') {
    const list = document.createElement(shortcut.tag);
    const li = document.createElement('li');
    if (cleanNodes.length > 0) {
      cleanNodes.forEach((n) => li.appendChild(n));
    } else {
      li.innerHTML = '<br/>';
    }
    list.appendChild(li);
    insertedNodes = [list];
    focusTarget = li;
  } else {
    const newBlock = document.createElement(shortcut.tag);
    if (cleanNodes.length > 0) {
      cleanNodes.forEach((n) => newBlock.appendChild(n));
    } else {
      newBlock.innerHTML = '<br/>';
    }
    insertedNodes = [newBlock];
    focusTarget = newBlock;
  }

  if (block) {
    const parent = block.parentNode;
    if (parent) {
      for (const node of insertedNodes) {
        parent.insertBefore(node, block);
      }
      parent.removeChild(block);
    }
  } else {
    for (const node of insertedNodes) {
      editor.appendChild(node);
    }
  }

  const nextRange = document.createRange();
  if (focusTarget.firstChild && focusTarget.firstChild.nodeType === Node.TEXT_NODE) {
    nextRange.setStart(focusTarget.firstChild, 0);
    nextRange.collapse(true);
  } else {
    nextRange.selectNodeContents(focusTarget);
    nextRange.collapse(true);
  }
  sel.removeAllRanges();
  sel.addRange(nextRange);
}

function isAtStartOfBlock(textNode: Text, editor: HTMLElement): boolean {
  let cur: Node | null = textNode;
  while (cur && cur !== editor) {
    let prev = cur.previousSibling;
    while (prev) {
      if (prev.textContent && prev.textContent.trim().length > 0) {
        return false;
      }
      prev = prev.previousSibling;
    }
    const parentEl: HTMLElement | null = cur.parentElement;
    if (
      parentEl &&
      ['P', 'DIV', 'LI', 'H1', 'H2', 'H3', 'BLOCKQUOTE'].includes(parentEl.tagName)
    ) {
      return true;
    }
    cur = parentEl;
  }
  return true;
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
      } else if (item.action.kind === 'insert-html') {
        document.execCommand('insertHTML', false, item.action.html);
      }
      onChangeHtml?.(editor.innerHTML);
    }
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const editor = activeRef.current;
    if (!editor) return;

    // 1. Slash menu navigation
    if (slashState && slashItems.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSlashState((prev) =>
          prev
            ? { ...prev, selectedIndex: (prev.selectedIndex + 1) % slashItems.length }
            : prev
        );
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSlashState((prev) =>
          prev
            ? {
                ...prev,
                selectedIndex: (prev.selectedIndex - 1 + slashItems.length) % slashItems.length,
              }
            : prev
        );
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = slashItems[slashState.selectedIndex] ?? slashItems[0];
        if (chosen) executeSlashCommand(chosen);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setSlashState(null);
        return;
      }
    }

    // 2. Escape exits rich text edit mode cleanly
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onChangeHtml?.(sanitizeHtml(editor.innerHTML));
      onStopEdit?.();
      return;
    }

    // 3. Tab / Shift+Tab inside inline table or list items
    if (e.key === 'Tab') {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const cell = findClosestAncestor<HTMLTableCellElement>(
        sel.anchorNode,
        editor,
        (el) => el.tagName === 'TD' || el.tagName === 'TH'
      );
      if (cell) {
        e.preventDefault();
        const table = cell.closest('table');
        if (!table) return;
        const cells = Array.from(table.querySelectorAll<HTMLTableCellElement>('th, td'));
        const idx = cells.indexOf(cell);
        if (idx === -1) return;

        if (!e.shiftKey) {
          if (idx < cells.length - 1) {
            placeCaretInside(cells[idx + 1]);
          } else {
            const colCount = table.rows[0]?.cells.length || 1;
            const tr = document.createElement('tr');
            for (let i = 0; i < colCount; i++) {
              const td = document.createElement('td');
              td.innerHTML = '<br/>';
              tr.appendChild(td);
            }
            const tbody = table.querySelector('tbody') ?? table;
            tbody.appendChild(tr);
            if (tr.cells[0]) placeCaretInside(tr.cells[0]);
            onChangeHtml?.(editor.innerHTML);
          }
        } else if (idx > 0) {
          placeCaretInside(cells[idx - 1]);
        }
        return;
      }

      const listItem = findClosestAncestor<HTMLLIElement>(
        sel.anchorNode,
        editor,
        (el) => el.tagName === 'LI'
      );
      if (listItem) {
        e.preventDefault();
        document.execCommand(e.shiftKey ? 'outdent' : 'indent', false);
        onChangeHtml?.(editor.innerHTML);
        return;
      }
    }

    // 4. Markdown live block shortcuts on Space
    if (e.key === ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return;
      const range = sel.getRangeAt(0);
      if (range.startContainer.nodeType !== Node.TEXT_NODE) return;
      const textNode = range.startContainer as Text;
      const before = textNode.data.slice(0, range.startOffset);
      const shortcut = MARKDOWN_SPACE_SHORTCUTS[before];
      if (shortcut && isAtStartOfBlock(textNode, editor)) {
        e.preventDefault();
        applyMarkdownBlockShortcut(editor, textNode, range.startOffset, shortcut);
        onChangeHtml?.(editor.innerHTML);
      }
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    const editor = activeRef.current;
    if (!editor) return;
    e.preventDefault();

    const htmlData = e.clipboardData.getData('text/html');
    const plainData = e.clipboardData.getData('text/plain');
    const safeHtml = htmlData ? sanitizeHtml(htmlData) : sanitizePlainTextToHtml(plainData);

    if (safeHtml) {
      document.execCommand('insertHTML', false, safeHtml);
      onChangeHtml?.(editor.innerHTML);
    }
  };

  const borderWidth = element.borderWidth ?? 0;
  const shadowClass = SHADOW_CLASS_MAP[element.shadow ?? 'none'];
  const fontScalePercent = Math.round((element.fontSizeScale ?? 1) * 100);

  return (
    <div
      className={`w-full h-full overflow-auto ${shadowClass}`}
      style={{
        backgroundColor: element.backgroundColor,
        color: element.textColor,
        borderRadius: `${element.borderRadius}px`,
        padding: `${element.padding}px`,
        border:
          borderWidth > 0
            ? `${borderWidth}px solid ${element.borderColor || 'rgba(148, 163, 184, 0.45)'}`
            : undefined,
        fontSize: `${fontScalePercent}%`,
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
            onKeyDown={handleEditorKeyDown}
            onPaste={handlePaste}
            onInput={(e) => {
              onChangeHtml?.(e.currentTarget.innerHTML);
              detectSlashTrigger();
            }}
            onClick={() => detectSlashTrigger()}
            onBlur={(e) => {
              const nextFocused = e.relatedTarget as HTMLElement | null;
              if (nextFocused?.closest('[data-rich-toolbar="true"]')) {
                return;
              }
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
