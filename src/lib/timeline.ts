import type { TimelineEvent, TimelineGranularity } from '../../shared/types';

export const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'];

export const GRANULARITY_LABELS: Record<TimelineGranularity, string> = {
  date: 'Exact Date',
  month: 'Month',
  quarter: 'Quarter',
  year: 'Year',
};

/**
 * Formats a raw value (e.g. "2026-03-15", "2026-03", "2026-Q2", "2026")
 * into a human-friendly milestone label for the given granularity.
 */
export function formatTimelinePeriod(
  rawValue: string,
  granularity: TimelineGranularity
): string {
  if (!rawValue) return '';

  if (granularity === 'date') {
    const match = rawValue.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
      const year = Number(match[1]);
      const monthIdx = Number(match[2]) - 1;
      const day = Number(match[3]);
      if (monthIdx >= 0 && monthIdx < 12) {
        return `${MONTHS[monthIdx]} ${day}, ${year}`;
      }
    }
    return rawValue;
  }

  if (granularity === 'month') {
    const match = rawValue.match(/^(\d{4})-(\d{2})/);
    if (match) {
      const year = match[1];
      const monthIdx = Number(match[2]) - 1;
      if (monthIdx >= 0 && monthIdx < 12) {
        return `${MONTHS[monthIdx]} ${year}`;
      }
    }
    return rawValue;
  }

  if (granularity === 'quarter') {
    const match = rawValue.match(/^(\d{4})-Q([1-4])$/);
    if (match) {
      return `Q${match[2]} ${match[1]}`;
    }
    return rawValue;
  }

  const yearMatch = rawValue.match(/(\d{4})/);
  return yearMatch ? yearMatch[1] : rawValue;
}

/**
 * Infers a structured rawValue from an existing event's date/rawValue
 * so switching granularities or editing older events stays smooth.
 */
export function inferRawValue(
  ev: TimelineEvent,
  granularity: TimelineGranularity
): string {
  const src = (ev.rawValue || ev.date || '').trim();
  const currentYear = new Date().getFullYear();

  if (granularity === 'date') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(src)) return src;
    if (/^\d{4}-\d{2}$/.test(src)) return `${src}-01`;
    const qMatch = src.match(/Q([1-4])\s*(\d{4})?/i) || src.match(/(\d{4})-Q([1-4])/i);
    if (qMatch) {
      const isPrefixQ = src.toUpperCase().startsWith('Q');
      const q = Number(isPrefixQ ? qMatch[1] : qMatch[2]);
      const y = (isPrefixQ ? qMatch[2] : qMatch[1]) || String(currentYear);
      const month = String((q - 1) * 3 + 1).padStart(2, '0');
      return `${y}-${month}-01`;
    }
    const yMatch = src.match(/(\d{4})/);
    return `${yMatch ? yMatch[1] : currentYear}-01-15`;
  }

  if (granularity === 'month') {
    if (/^\d{4}-\d{2}$/.test(src)) return src;
    if (/^\d{4}-\d{2}-\d{2}$/.test(src)) return src.slice(0, 7);
    const mNameMatch = src.match(/([A-Za-z]{3})\w*\s*(?:\d{1,2},?\s*)?(\d{4})?/);
    if (mNameMatch) {
      const idx = MONTHS.findIndex((m) => m.toLowerCase() === mNameMatch[1].toLowerCase());
      if (idx >= 0) {
        return `${mNameMatch[2] || currentYear}-${String(idx + 1).padStart(2, '0')}`;
      }
    }
    const qMatch = src.match(/Q([1-4])\s*(\d{4})?/i);
    if (qMatch) {
      const q = Number(qMatch[1]);
      return `${qMatch[2] || currentYear}-${String((q - 1) * 3 + 1).padStart(2, '0')}`;
    }
    const yMatch = src.match(/(\d{4})/);
    return `${yMatch ? yMatch[1] : currentYear}-01`;
  }

  if (granularity === 'quarter') {
    if (/^\d{4}-Q[1-4]$/.test(src)) return src;
    const qMatch = src.match(/Q([1-4])\s*(\d{4})?/i);
    if (qMatch) {
      return `${qMatch[2] || currentYear}-Q${qMatch[1]}`;
    }
    const mMatch = src.match(/^(\d{4})-(\d{2})/);
    if (mMatch) {
      const q = Math.floor((Number(mMatch[2]) - 1) / 3) + 1;
      return `${mMatch[1]}-Q${q}`;
    }
    const yMatch = src.match(/(\d{4})/);
    return `${yMatch ? yMatch[1] : currentYear}-Q1`;
  }

  // year
  const yMatch = src.match(/(\d{4})/);
  return yMatch ? yMatch[1] : String(currentYear);
}

/**
 * Computes a numeric sort key so milestones can be sorted chronologically.
 */
export function getTimelineSortKey(ev: TimelineEvent, granularity: TimelineGranularity): number {
  const raw = inferRawValue(ev, granularity);
  if (granularity === 'date') {
    const t = Date.parse(raw);
    return Number.isNaN(t) ? 0 : t;
  }
  if (granularity === 'month') {
    const m = raw.match(/^(\d{4})-(\d{2})$/);
    return m ? Number(m[1]) * 100 + Number(m[2]) : 0;
  }
  if (granularity === 'quarter') {
    const m = raw.match(/^(\d{4})-Q([1-4])$/);
    return m ? Number(m[1]) * 10 + Number(m[2]) : 0;
  }
  return Number(raw) || 0;
}

export function createDefaultPeriodForIndex(
  index: number,
  granularity: TimelineGranularity
): { rawValue: string; date: string } {
  const year = new Date().getFullYear();
  let rawValue = '';
  if (granularity === 'date') {
    const month = String((index % 12) + 1).padStart(2, '0');
    rawValue = `${year}-${month}-15`;
  } else if (granularity === 'month') {
    const month = String((index % 12) + 1).padStart(2, '0');
    rawValue = `${year}-${month}`;
  } else if (granularity === 'quarter') {
    const q = (index % 4) + 1;
    const yr = year + Math.floor(index / 4);
    rawValue = `${yr}-Q${q}`;
  } else {
    rawValue = String(year + index);
  }
  return {
    rawValue,
    date: formatTimelinePeriod(rawValue, granularity),
  };
}
