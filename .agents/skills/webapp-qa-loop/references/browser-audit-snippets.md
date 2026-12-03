# Browser DOM, Layout & Accessibility Audit Snippets

Run these snippets inside the live page context (via Chrome DevTools MCP `evaluate_script` or browser console) on every route and viewport (`1440×900` and `390×844`) during Phase 1 and Phase 4.

---

## 1. Comprehensive Automated Audit (`runPageAudit`)

Returns a compact JSON object listing document checks, unnamed buttons/links, orphaned form inputs, missing/broken images, horizontal overflow, undersized mobile tap targets, and low-contrast text candidates.

```js
(() => {
  const isVisible = (el) => {
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };

  const getAccessibleName = (el) => {
    const aria = el.getAttribute('aria-label');
    if (aria && aria.trim()) return aria.trim();
    const labelledBy = el.getAttribute('aria-labelledby');
    if (labelledBy) {
      const text = labelledBy
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent?.trim() || '')
        .join(' ')
        .trim();
      if (text) return text;
    }
    const title = el.getAttribute('title');
    const txt = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
    if (txt) return txt;
    const imgAlt = el.querySelector('img[alt]')?.getAttribute('alt')?.trim();
    if (imgAlt) return imgAlt;
    if (title && title.trim()) return `[title-only] ${title.trim()}`;
    return '';
  };

  const describe = (el) => {
    const tag = el.tagName.toLowerCase();
    const id = el.id ? `#${el.id}` : '';
    const cls =
      typeof el.className === 'string' && el.className.trim()
        ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.')
        : '';
    return `${tag}${id}${cls}`;
  };

  // 1. Document & Landmarks
  const docChecks = {
    lang: document.documentElement.getAttribute('lang') || null,
    title: document.title || null,
    hasMain: Boolean(document.querySelector('main')),
    hasHeader: Boolean(document.querySelector('header')),
    h1Count: document.querySelectorAll('h1').length,
  };

  const headings = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6')).filter(isVisible);
  const skippedHeadings = [];
  let prevLevel = 0;
  for (const h of headings) {
    const level = Number(h.tagName[1]);
    if (prevLevel > 0 && level > prevLevel + 1) {
      skippedHeadings.push({ from: `h${prevLevel}`, to: `h${level}`, text: h.textContent?.trim().slice(0, 40) });
    }
    prevLevel = level;
  }

  // 2. Unnamed Interactive Controls
  const unnamedControls = [];
  for (const el of document.querySelectorAll('button, a[href], [role="button"]')) {
    if (!isVisible(el)) continue;
    const name = getAccessibleName(el);
    if (!name || name.startsWith('[title-only]')) {
      unnamedControls.push({
        selector: describe(el),
        issue: name ? 'Relies only on title attribute; add aria-label' : 'Missing accessible name',
        rect: el.getBoundingClientRect().toJSON(),
      });
    }
  }

  // 3. Orphaned Form Inputs
  const orphanedInputs = [];
  for (const input of document.querySelectorAll('input, textarea, select')) {
    if (!isVisible(input)) continue;
    if (input.getAttribute('type') === 'hidden') continue;
    const hasAria =
      Boolean(input.getAttribute('aria-label')?.trim()) ||
      Boolean(input.getAttribute('aria-labelledby')?.trim());
    const hasWrappingLabel = Boolean(input.closest('label'));
    const hasForLabel = Boolean(
      input.id && document.querySelector(`label[for="${CSS.escape(input.id)}"]`)
    );
    if (!hasAria && !hasWrappingLabel && !hasForLabel) {
      orphanedInputs.push({
        selector: describe(input),
        type: input.getAttribute('type') || input.tagName.toLowerCase(),
        placeholder: input.getAttribute('placeholder') || null,
      });
    }
  }

  // 4. Images
  const brokenOrUnlabeledImages = [];
  for (const img of document.querySelectorAll('img')) {
    if (!isVisible(img)) continue;
    const alt = img.getAttribute('alt');
    if (alt === null) {
      brokenOrUnlabeledImages.push({ src: img.src.slice(0, 80), issue: 'Missing alt attribute' });
    } else if (!img.complete || img.naturalWidth === 0) {
      brokenOrUnlabeledImages.push({ src: img.src.slice(0, 80), issue: 'Broken image (naturalWidth=0)' });
    }
  }

  // 5. Horizontal Overflow
  const viewportWidth = window.innerWidth;
  const horizontalOverflow = document.documentElement.scrollWidth > viewportWidth + 1;
  const overflowingElements = [];
  if (horizontalOverflow) {
    for (const el of document.querySelectorAll('*')) {
      if (!isVisible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.right > viewportWidth + 2 || r.left < -2) {
        overflowingElements.push({
          selector: describe(el),
          left: Math.round(r.left),
          right: Math.round(r.right),
          viewportWidth,
        });
        if (overflowingElements.length >= 10) break;
      }
    }
  }

  // 6. Tap Target Size Check (flag < 40x40 on narrow/mobile viewports)
  const smallTapTargets = [];
  if (viewportWidth <= 640) {
    for (const el of document.querySelectorAll('button, a[href], input[type="submit"]')) {
      if (!isVisible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 36 || r.height < 36) {
        smallTapTargets.push({
          selector: describe(el),
          name: getAccessibleName(el).slice(0, 30),
          width: Math.round(r.width),
          height: Math.round(r.height),
        });
      }
    }
  }

  // 7. Basic Contrast Check for opaque backgrounds
  const parseRgba = (str) => {
    const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (!m) return null;
    return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] ? Number(m[4]) : 1 };
  };
  const lum = ({ r, g, b }) => {
    const [R, G, B] = [r, g, b].map((v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * R + 0.7152 * G + 0.0722 * B;
  };
  const getBg = (el) => {
    let cur = el;
    while (cur) {
      const c = parseRgba(window.getComputedStyle(cur).backgroundColor);
      if (c && c.a > 0.85) return c;
      cur = cur.parentElement;
    }
    return { r: 255, g: 255, b: 255, a: 1 };
  };

  const lowContrast = [];
  for (const el of document.querySelectorAll('p, span, button, a, label, h1, h2, h3, td, th')) {
    if (!isVisible(el)) continue;
    const directText = Array.from(el.childNodes)
      .filter((n) => n.nodeType === 3)
      .map((n) => n.textContent?.trim() || '')
      .join('');
    if (!directText) continue;
    const style = window.getComputedStyle(el);
    const fg = parseRgba(style.color);
    const bg = getBg(el);
    if (!fg) continue;
    const l1 = lum(fg);
    const l2 = lum(bg);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    const fontSize = parseFloat(style.fontSize);
    const isLarge = fontSize >= 24 || (fontSize >= 18.66 && Number(style.fontWeight) >= 700);
    const minRatio = isLarge ? 3.0 : 4.5;
    if (ratio < minRatio) {
      lowContrast.push({
        selector: describe(el),
        text: directText.slice(0, 30),
        ratio: Number(ratio.toFixed(2)),
        required: minRatio,
      });
      if (lowContrast.length >= 12) break;
    }
  }

  return {
    url: window.location.pathname,
    viewport: `${viewportWidth}x${window.innerHeight}`,
    docChecks,
    skippedHeadings,
    unnamedControlsCount: unnamedControls.length,
    unnamedControls: unnamedControls.slice(0, 15),
    orphanedInputsCount: orphanedInputs.length,
    orphanedInputs: orphanedInputs.slice(0, 15),
    brokenOrUnlabeledImages,
    horizontalOverflow,
    overflowingElements,
    smallTapTargets: smallTapTargets.slice(0, 12),
    lowContrast,
  };
})();
```

---

## 2. Active Focus & Visibility Probe

Run after pressing `Tab` / `Shift+Tab` to verify which element holds focus and whether it has a visible outline/ring:

```js
(() => {
  const el = document.activeElement;
  if (!el || el === document.body) return { focused: 'BODY (no interactive element focused)' };
  const s = window.getComputedStyle(el);
  return {
    tag: el.tagName.toLowerCase(),
    text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 40),
    outline: `${s.outlineWidth} ${s.outlineStyle} ${s.outlineColor}`,
    boxShadow: s.boxShadow,
    rect: el.getBoundingClientRect().toJSON(),
  };
})();
```
