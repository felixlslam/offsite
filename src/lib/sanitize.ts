const ALLOWED_TAGS = new Set([
  'H1',
  'H2',
  'H3',
  'P',
  'BR',
  'STRONG',
  'B',
  'EM',
  'I',
  'U',
  'S',
  'UL',
  'OL',
  'LI',
  'BLOCKQUOTE',
  'SPAN',
  'DIV',
  'TABLE',
  'THEAD',
  'TBODY',
  'TR',
  'TH',
  'TD',
  'A',
]);

const ALLOWED_STYLES = new Set([
  'color',
  'background-color',
  'text-align',
  'font-weight',
  'font-style',
  'text-decoration',
]);

export function sanitizeHtml(dirty: string): string {
  if (!dirty) return '';
  const template = document.createElement('template');
  template.innerHTML = dirty;

  const cleanNode = (node: Node): void => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;
        if (!ALLOWED_TAGS.has(el.tagName)) {
          // Replace disallowed container tags with their text content, drop scripts/styles completely
          if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.tagName === 'IFRAME') {
            el.remove();
            continue;
          }
          const span = document.createElement('span');
          span.textContent = el.textContent ?? '';
          el.replaceWith(span);
          continue;
        }

        // Strip disallowed attributes
        for (const attr of Array.from(el.attributes)) {
          const name = attr.name.toLowerCase();
          if (name === 'style') {
            const safeDecls: string[] = [];
            for (const part of attr.value.split(';')) {
              const colonIdx = part.indexOf(':');
              if (colonIdx === -1) continue;
              const prop = part.slice(0, colonIdx).trim().toLowerCase();
              const val = part.slice(colonIdx + 1).trim();
              if (
                ALLOWED_STYLES.has(prop) &&
                val &&
                !/expression|javascript:|url\(/i.test(val)
              ) {
                safeDecls.push(`${prop}: ${val}`);
              }
            }
            if (safeDecls.length > 0) {
              el.setAttribute('style', safeDecls.join('; '));
            } else {
              el.removeAttribute('style');
            }
          } else if (el.tagName === 'A' && name === 'href') {
            const href = attr.value.trim();
            if (!/^https?:\/\//i.test(href)) {
              el.removeAttribute('href');
            } else {
              el.setAttribute('target', '_blank');
              el.setAttribute('rel', 'noopener noreferrer');
            }
          } else if (el.tagName === 'A' && (name === 'target' || name === 'rel')) {
            // handled above
          } else {
            el.removeAttribute(attr.name);
          }
        }

        cleanNode(el);
      } else if (child.nodeType === Node.COMMENT_NODE) {
        child.remove();
      }
    }
  };

  cleanNode(template.content);
  return template.innerHTML;
}
