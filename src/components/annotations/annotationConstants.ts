import type {
  AnnotationItem,
  AnnotationStampKind,
  NormalizedPoint,
} from '../../../shared/types';

export interface AnnotationColorSwatch {
  hex: string;
  name: string;
}

export const ANNOTATION_COLORS: AnnotationColorSwatch[] = [
  { hex: '#ef4444', name: 'Red' },
  { hex: '#f97316', name: 'Orange' },
  { hex: '#facc15', name: 'Yellow' },
  { hex: '#22c55e', name: 'Green' },
  { hex: '#0ea5e9', name: 'Sky' },
  { hex: '#6366f1', name: 'Indigo' },
  { hex: '#ffffff', name: 'White' },
  { hex: '#0f172a', name: 'Slate' },
];

export const STROKE_WIDTHS: Array<{ label: string; short: string; value: number }> = [
  { label: 'Thin', short: 'S', value: 3 },
  { label: 'Medium', short: 'M', value: 6 },
  { label: 'Thick', short: 'L', value: 10 },
];

export interface StampDefinition {
  kind: AnnotationStampKind;
  label: string;
  color: string;
  symbol: string;
}

export const ANNOTATION_STAMPS: StampDefinition[] = [
  { kind: 'check', label: 'Checkmark', color: '#22c55e', symbol: '✓' },
  { kind: 'cross', label: 'Cross', color: '#ef4444', symbol: '✕' },
  { kind: 'star', label: 'Star', color: '#eab308', symbol: '★' },
  { kind: 'heart', label: 'Heart', color: '#ec4899', symbol: '♥' },
  { kind: 'question', label: 'Question', color: '#6366f1', symbol: '?' },
  { kind: 'thumbsup', label: 'Thumbs Up', color: '#0ea5e9', symbol: '👍' },
];

export const SHAPE_TOOLS: Array<{ kind: 'line' | 'arrow' | 'rect' | 'ellipse'; label: string }> = [
  { kind: 'line', label: 'Line' },
  { kind: 'arrow', label: 'Arrow' },
  { kind: 'rect', label: 'Rectangle' },
  { kind: 'ellipse', label: 'Ellipse' },
];

export function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

export function buildSmoothPath(
  points: NormalizedPoint[],
  width: number,
  height: number
): string {
  if (points.length === 0) return '';
  const px = points.map((p) => ({ x: p.x * width, y: p.y * height }));
  if (px.length === 1) {
    return `M ${px[0].x.toFixed(1)} ${px[0].y.toFixed(1)} L ${(px[0].x + 0.5).toFixed(1)} ${px[0].y.toFixed(1)}`;
  }
  let d = `M ${px[0].x.toFixed(1)} ${px[0].y.toFixed(1)}`;
  for (let i = 1; i < px.length - 1; i++) {
    const midX = (px[i].x + px[i + 1].x) / 2;
    const midY = (px[i].y + px[i + 1].y) / 2;
    d += ` Q ${px[i].x.toFixed(1)} ${px[i].y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = px[px.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

export function getArrowHeadPoints(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  strokeWidth: number
): string {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const len = Math.max(12, strokeWidth * 3.1);
  const spread = Math.PI / 6.5;
  const p1x = x2 - len * Math.cos(angle - spread);
  const p1y = y2 - len * Math.sin(angle - spread);
  const p2x = x2 - len * Math.cos(angle + spread);
  const p2y = y2 - len * Math.sin(angle + spread);
  return `${x2.toFixed(1)},${y2.toFixed(1)} ${p1x.toFixed(1)},${p1y.toFixed(1)} ${p2x.toFixed(1)},${p2y.toFixed(1)}`;
}

export function getAnnotationBounds(
  item: AnnotationItem,
  width: number,
  height: number
): { minX: number; minY: number; maxX: number; maxY: number } {
  if (item.kind === 'pen' || item.kind === 'highlighter' || item.kind === 'vanishing') {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of item.points) {
      const px = p.x * width;
      const py = p.y * height;
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    }
    const pad = Math.max(8, item.strokeWidth);
    return {
      minX: minX - pad,
      minY: minY - pad,
      maxX: maxX + pad,
      maxY: maxY + pad,
    };
  }

  if (item.kind === 'line' || item.kind === 'arrow' || item.kind === 'rect' || item.kind === 'ellipse') {
    const x1 = item.start.x * width;
    const y1 = item.start.y * height;
    const x2 = item.end.x * width;
    const y2 = item.end.y * height;
    const pad = Math.max(8, item.strokeWidth);
    return {
      minX: Math.min(x1, x2) - pad,
      minY: Math.min(y1, y2) - pad,
      maxX: Math.max(x1, x2) + pad,
      maxY: Math.max(y1, y2) + pad,
    };
  }

  if (item.kind === 'stamp') {
    const cx = item.x * width;
    const cy = item.y * height;
    const half = (item.size || 32) * 0.65;
    return {
      minX: cx - half,
      minY: cy - half,
      maxX: cx + half,
      maxY: cy + half,
    };
  }

  if (item.kind === 'text') {
    const tx = item.x * width;
    const ty = item.y * height;
    const estWidth = Math.max(64, item.text.length * item.fontSize * 0.58 + 20);
    const estHeight = item.fontSize * 1.65;
    return {
      minX: tx - 6,
      minY: ty - 6,
      maxX: tx + estWidth,
      maxY: ty + estHeight,
    };
  }

  return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
}

function distToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return Math.hypot(px - projX, py - projY);
}

export function hitTestAnnotation(
  item: AnnotationItem,
  px: number,
  py: number,
  width: number,
  height: number,
  tolerance = 12
): boolean {
  if (item.kind === 'pen' || item.kind === 'highlighter' || item.kind === 'vanishing') {
    const threshold = tolerance + (item.kind === 'highlighter' ? item.strokeWidth * 1.2 : item.strokeWidth * 0.6);
    if (item.points.length === 1) {
      return Math.hypot(px - item.points[0].x * width, py - item.points[0].y * height) <= threshold;
    }
    for (let i = 0; i < item.points.length - 1; i++) {
      const a = item.points[i];
      const b = item.points[i + 1];
      if (
        distToSegment(px, py, a.x * width, a.y * height, b.x * width, b.y * height) <= threshold
      ) {
        return true;
      }
    }
    return false;
  }

  if (item.kind === 'line' || item.kind === 'arrow') {
    return (
      distToSegment(
        px,
        py,
        item.start.x * width,
        item.start.y * height,
        item.end.x * width,
        item.end.y * height
      ) <=
      tolerance + item.strokeWidth * 0.6
    );
  }

  if (item.kind === 'rect') {
    const x1 = Math.min(item.start.x, item.end.x) * width;
    const x2 = Math.max(item.start.x, item.end.x) * width;
    const y1 = Math.min(item.start.y, item.end.y) * height;
    const y2 = Math.max(item.start.y, item.end.y) * height;
    const t = tolerance + item.strokeWidth * 0.5;
    const nearLeft = Math.abs(px - x1) <= t && py >= y1 - t && py <= y2 + t;
    const nearRight = Math.abs(px - x2) <= t && py >= y1 - t && py <= y2 + t;
    const nearTop = Math.abs(py - y1) <= t && px >= x1 - t && px <= x2 + t;
    const nearBottom = Math.abs(py - y2) <= t && px >= x1 - t && px <= x2 + t;
    return nearLeft || nearRight || nearTop || nearBottom;
  }

  if (item.kind === 'ellipse') {
    const cx = ((item.start.x + item.end.x) / 2) * width;
    const cy = ((item.start.y + item.end.y) / 2) * height;
    const rx = Math.max(8, Math.abs(item.end.x - item.start.x) * width * 0.5);
    const ry = Math.max(8, Math.abs(item.end.y - item.start.y) * height * 0.5);
    const norm = Math.hypot((px - cx) / rx, (py - cy) / ry);
    const edgeDist = Math.abs(norm - 1) * Math.min(rx, ry);
    return edgeDist <= tolerance + item.strokeWidth * 0.6;
  }

  const b = getAnnotationBounds(item, width, height);
  return px >= b.minX && px <= b.maxX && py >= b.minY && py <= b.maxY;
}

export function translateAnnotation(
  item: AnnotationItem,
  dxNorm: number,
  dyNorm: number
): AnnotationItem {
  if (item.kind === 'pen' || item.kind === 'highlighter' || item.kind === 'vanishing') {
    let minX = 1;
    let maxX = 0;
    let minY = 1;
    let maxY = 0;
    for (const p of item.points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const clampedDx = Math.max(-minX, Math.min(1 - maxX, dxNorm));
    const clampedDy = Math.max(-minY, Math.min(1 - maxY, dyNorm));
    return {
      ...item,
      points: item.points.map((p) => ({
        x: clamp01(p.x + clampedDx),
        y: clamp01(p.y + clampedDy),
      })),
    };
  }

  if (item.kind === 'line' || item.kind === 'arrow' || item.kind === 'rect' || item.kind === 'ellipse') {
    const minX = Math.min(item.start.x, item.end.x);
    const maxX = Math.max(item.start.x, item.end.x);
    const minY = Math.min(item.start.y, item.end.y);
    const maxY = Math.max(item.start.y, item.end.y);
    const clampedDx = Math.max(-minX, Math.min(1 - maxX, dxNorm));
    const clampedDy = Math.max(-minY, Math.min(1 - maxY, dyNorm));
    return {
      ...item,
      start: { x: clamp01(item.start.x + clampedDx), y: clamp01(item.start.y + clampedDy) },
      end: { x: clamp01(item.end.x + clampedDx), y: clamp01(item.end.y + clampedDy) },
    };
  }

  if (item.kind === 'text' || item.kind === 'stamp') {
    return {
      ...item,
      x: clamp01(item.x + dxNorm),
      y: clamp01(item.y + dyNorm),
    };
  }

  return item;
}

export function getAnnotationAnchor(item: AnnotationItem): NormalizedPoint {
  if (item.kind === 'pen' || item.kind === 'highlighter' || item.kind === 'vanishing') {
    return item.points[0] ?? { x: 0.5, y: 0.5 };
  }
  if (item.kind === 'line' || item.kind === 'arrow' || item.kind === 'rect' || item.kind === 'ellipse') {
    return {
      x: Math.min(item.start.x, item.end.x),
      y: Math.min(item.start.y, item.end.y),
    };
  }
  if (item.kind === 'text' || item.kind === 'stamp') {
    return { x: item.x, y: item.y };
  }
  return { x: 0.5, y: 0.5 };
}
