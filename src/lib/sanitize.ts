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
  'SUB',
  'SUP',
  'CODE',
  'PRE',
  'MARK',
  'HR',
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

const DANGEROUS_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'IFRAME',
  'OBJECT',
  'EMBED',
  'SVG',
  'MATH',
  'LINK',
  'META',
  'NOSCRIPT',
  'TEMPLATE',
]);

const ALLOWED_STYLES = new Set([
  'color',
  'background-color',
  'text-align',
  'font-weight',
  'font-style',
  'text-decoration',
  'font-size',
]);

const SAFE_FONT_SIZE_RE = /^\d+(?:\.\d+)?(?:px|rem|em|%)$/;

function isSafeCssValue(prop: string, val: string): boolean {
  if (!val || /expression|javascript:|url\(/i.test(val)) return false;
  if (prop === 'font-size') {
    return SAFE_FONT_SIZE_RE.test(val);
  }
  return true;
}

export function sanitizeHtml(dirty: string): string {
  if (!dirty) return '';
  const template = document.createElement('template');
  template.innerHTML = dirty;

  const cleanNode = (node: Node): void => {
    const children = Array.from(node.childNodes);
    for (const child of children) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const el = child as HTMLElement;

        if (DANGEROUS_TAGS.has(el.tagName)) {
          el.remove();
          continue;
        }

        // Convert legacy <font color="..."> tags from execCommand('foreColor') into safe <span>
        if (el.tagName === 'FONT') {
          const span = document.createElement('span');
          const fontColor = el.getAttribute('color')?.trim();
          if (fontColor && isSafeCssValue('color', fontColor)) {
            span.style.color = fontColor;
          }
          while (el.firstChild) {
            span.appendChild(el.firstChild);
          }
          el.replaceWith(span);
          cleanNode(span);
          continue;
        }

        // Unwrap harmless unknown container tags while preserving sanitized children
        if (!ALLOWED_TAGS.has(el.tagName)) {
          const fragment = document.createDocumentFragment();
          while (el.firstChild) {
            fragment.appendChild(el.firstChild);
          }
          cleanNode(fragment);
          el.replaceWith(fragment);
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
              if (ALLOWED_STYLES.has(prop) && isSafeCssValue(prop, val)) {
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

function escapeHtmlText(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function sanitizePlainTextToHtml(text: string): string {
  if (!text) return '';
  const normalized = text.replace(/\r\n?/g, '\n');
  const paragraphs = normalized.split(/\n{2,}/);
  if (paragraphs.length === 1) {
    return escapeHtmlText(normalized).replace(/\n/g, '<br/>');
  }
  return paragraphs
    .map((p) => `<p>${escapeHtmlText(p).replace(/\n/g, '<br/>') || '<br/>'}</p>`)
    .join('');
}
