import type { CanvasElement } from '../../shared/types';

export type SlideLayoutPresetId =
  | 'title-body'
  | 'two-column'
  | 'sidebar-main'
  | 'grid-2x2'
  | 'roadmap-chart'
  | 'kpi-metrics'
  | 'media-story'
  | 'agenda-timeline';

export interface SlideLayoutPreset {
  id: SlideLayoutPresetId;
  label: string;
  description: string;
}

export const SLIDE_LAYOUT_PRESETS: SlideLayoutPreset[] = [
  { id: 'title-body', label: 'Title & Body', description: 'Header banner + full-width text' },
  { id: 'two-column', label: 'Two Columns', description: 'Balanced side-by-side cards' },
  { id: 'sidebar-main', label: 'Sidebar + Main', description: 'Key points + large right panel' },
  { id: 'grid-2x2', label: '2×2 Grid', description: 'Four equal quadrant cards' },
  {
    id: 'roadmap-chart',
    label: 'Roadmap + Chart',
    description: 'Timeline macro paired with chart',
  },
  {
    id: 'kpi-metrics',
    label: 'KPI Metrics',
    description: '3 bold stat cards + takeaway banner',
  },
  {
    id: 'media-story',
    label: 'Media + Story',
    description: 'Narrative panel + full-height image',
  },
  {
    id: 'agenda-timeline',
    label: 'Agenda + Timeline',
    description: 'Session agenda + vertical milestones',
  },
];

export function buildLayoutElements(
  preset: SlideLayoutPresetId,
  isDarkTheme: boolean
): CanvasElement[] {
  const cardBg = isDarkTheme ? 'rgba(255,255,255,0.1)' : '#f8fafc';
  const textColor = isDarkTheme ? '#f8fafc' : '#0f172a';
  const borderColor = isDarkTheme ? 'rgba(255,255,255,0.18)' : '#e2e8f0';

  if (preset === 'title-body') {
    return [
      {
        id: crypto.randomUUID(),
        type: 'text',
        x: 64,
        y: 56,
        width: 1152,
        height: 128,
        zIndex: 1,
        html: '<h1>Slide Headline</h1><p>Add a concise takeaway or framing question here.</p>',
        backgroundColor: 'transparent',
        textColor,
        borderRadius: 12,
        padding: 12,
      },
      {
        id: crypto.randomUUID(),
        type: 'text',
        x: 64,
        y: 204,
        width: 1152,
        height: 452,
        zIndex: 2,
        html: '<h2>Key Details</h2><ul><li>First discussion point</li><li>Second discussion point</li><li>Next steps &amp; owners</li></ul><p>Double-click to edit or type <strong>/</strong> for macros.</p>',
        backgroundColor: cardBg,
        textColor,
        borderRadius: 18,
        padding: 24,
      },
    ];
  }

  if (preset === 'two-column') {
    return [
      {
        id: crypto.randomUUID(),
        type: 'text',
        x: 48,
        y: 44,
        width: 1184,
        height: 100,
        zIndex: 1,
        html: '<h1>Two-Column Comparison</h1>',
        backgroundColor: 'transparent',
        textColor,
        borderRadius: 12,
        padding: 12,
      },
      {
        id: crypto.randomUUID(),
        type: 'text',
        x: 48,
        y: 164,
        width: 576,
        height: 500,
        zIndex: 2,
        html: '<h2>Left Column</h2><ul><li>Current state &amp; context</li><li>What is working well</li></ul>',
        backgroundColor: cardBg,
        textColor,
        borderRadius: 18,
        padding: 24,
      },
      {
        id: crypto.randomUUID(),
        type: 'text',
        x: 656,
        y: 164,
        width: 576,
        height: 500,
        zIndex: 3,
        html: '<h2>Right Column</h2><ul><li>Target vision &amp; goals</li><li>Key experiments to run</li></ul>',
        backgroundColor: cardBg,
        textColor,
        borderRadius: 18,
        padding: 24,
      },
    ];
  }

  if (preset === 'sidebar-main') {
    return [
      {
        id: crypto.randomUUID(),
        type: 'text',
        x: 48,
        y: 48,
        width: 368,
        height: 624,
        zIndex: 1,
        html: '<h2>Overview</h2><p>Use this sidebar for framing goals, owners, or open questions.</p><ul><li>Goal 1</li><li>Goal 2</li></ul>',
        backgroundColor: isDarkTheme ? 'rgba(99,102,241,0.22)' : '#eef2ff',
        textColor: isDarkTheme ? '#ffffff' : '#1e1b4b',
        borderRadius: 18,
        padding: 24,
      },
      {
        id: crypto.randomUUID(),
        type: 'table',
        x: 440,
        y: 48,
        width: 792,
        height: 624,
        zIndex: 2,
        headers: ['Workstream', 'Owner', 'Target', 'Status'],
        rows: [
          ['Platform Reliability', 'Maya', 'Q1', 'On Track'],
          ['Customer Portal', 'Devon', 'Q2', 'In Progress'],
          ['Enterprise SSO', 'Priya', 'Q2', 'Planned'],
        ],
        showHeader: true,
        striped: true,
        accentColor: '#4f46e5',
      },
    ];
  }

  if (preset === 'grid-2x2') {
    return [
      {
        id: crypto.randomUUID(),
        type: 'text',
        x: 48,
        y: 36,
        width: 1184,
        height: 80,
        zIndex: 1,
        html: '<h1>2×2 Strategic Pillars</h1>',
        backgroundColor: 'transparent',
        textColor,
        borderRadius: 12,
        padding: 8,
      },
      {
        id: crypto.randomUUID(),
        type: 'text',
        x: 48,
        y: 132,
        width: 576,
        height: 258,
        zIndex: 2,
        html: '<h2>1. Product Velocity</h2><p>Shorten concept-to-customer cycles.</p>',
        backgroundColor: cardBg,
        textColor,
        borderRadius: 16,
        padding: 20,
      },
      {
        id: crypto.randomUUID(),
        type: 'text',
        x: 656,
        y: 132,
        width: 576,
        height: 258,
        zIndex: 3,
        html: '<h2>2. Customer Love</h2><p>Raise NPS and self-serve activation.</p>',
        backgroundColor: cardBg,
        textColor,
        borderRadius: 16,
        padding: 20,
      },
      {
        id: crypto.randomUUID(),
        type: 'text',
        x: 48,
        y: 414,
        width: 576,
        height: 258,
        zIndex: 4,
        html: '<h2>3. Enterprise Trust</h2><p>Ship SSO, SOC2, and audit logs.</p>',
        backgroundColor: cardBg,
        textColor,
        borderRadius: 16,
        padding: 20,
      },
      {
        id: crypto.randomUUID(),
        type: 'text',
        x: 656,
        y: 414,
        width: 576,
        height: 258,
        zIndex: 5,
        html: '<h2>4. Team Health</h2><p>Sustainable cadence and clear ownership.</p>',
        backgroundColor: cardBg,
        textColor,
        borderRadius: 16,
        padding: 20,
      },
    ];
  }

  if (preset === 'kpi-metrics') {
    return [
      {
        id: crypto.randomUUID(),
        type: 'text',
        x: 48,
        y: 36,
        width: 1184,
        height: 88,
        zIndex: 1,
        html: '<h1>Key Metrics &amp; Outcomes</h1><p>Snapshot of quarter-to-date progress across core goals.</p>',
        backgroundColor: 'transparent',
        textColor,
        borderRadius: 12,
        padding: 8,
      },
      {
        id: crypto.randomUUID(),
        type: 'text',
        x: 48,
        y: 144,
        width: 378,
        height: 312,
        zIndex: 2,
        html: '<h1 style="color: #4f46e5">98.4%</h1><h3>Platform Uptime</h3><p>Exceeding SLA target by +0.4 pts with zero Sev-1 incidents.</p>',
        backgroundColor: cardBg,
        textColor,
        borderRadius: 18,
        padding: 24,
        borderWidth: 1,
        borderColor,
        shadow: 'sm',
      },
      {
        id: crypto.randomUUID(),
        type: 'text',
        x: 451,
        y: 144,
        width: 378,
        height: 312,
        zIndex: 3,
        html: '<h1 style="color: #059669">+42%</h1><h3>Weekly Active Teams</h3><p>Driven by self-serve onboarding and live templates.</p>',
        backgroundColor: cardBg,
        textColor,
        borderRadius: 18,
        padding: 24,
        borderWidth: 1,
        borderColor,
        shadow: 'sm',
      },
      {
        id: crypto.randomUUID(),
        type: 'text',
        x: 854,
        y: 144,
        width: 378,
        height: 312,
        zIndex: 4,
        html: '<h1 style="color: #d97706">14d</h1><h3>Median Cycle Time</h3><p>Down from 23 days after Q1 workflow automation.</p>',
        backgroundColor: cardBg,
        textColor,
        borderRadius: 18,
        padding: 24,
        borderWidth: 1,
        borderColor,
        shadow: 'sm',
      },
      {
        id: crypto.randomUUID(),
        type: 'text',
        x: 48,
        y: 480,
        width: 1184,
        height: 188,
        zIndex: 5,
        html: '<blockquote><strong>Key Takeaway:</strong> Double down on activation speed while preserving enterprise reliability in H2.</blockquote>',
        backgroundColor: isDarkTheme ? 'rgba(99,102,241,0.22)' : '#eef2ff',
        textColor: isDarkTheme ? '#ffffff' : '#1e1b4b',
        borderRadius: 18,
        padding: 24,
      },
    ];
  }

  if (preset === 'media-story') {
    return [
      {
        id: crypto.randomUUID(),
        type: 'text',
        x: 48,
        y: 48,
        width: 576,
        height: 624,
        zIndex: 1,
        html: '<h1>Customer Story</h1><p>How distributed teams run alignment workshops in half the time.</p><ul><li>Interactive polls &amp; instant sentiment</li><li>Shared visual roadmaps in one deck</li><li>Zero context switching between tools</li></ul><blockquote>&ldquo;Our quarterly offsite felt energized from the very first slide.&rdquo;</blockquote>',
        backgroundColor: cardBg,
        textColor,
        borderRadius: 18,
        padding: 28,
        borderWidth: 1,
        borderColor,
        shadow: 'sm',
      },
      {
        id: crypto.randomUUID(),
        type: 'image',
        x: 648,
        y: 48,
        width: 584,
        height: 624,
        zIndex: 2,
        src: '',
        alt: 'Featured story visual',
        fit: 'cover',
        borderRadius: 18,
        caption: 'Select frame to upload an image or paste a URL',
        lockAspectRatio: false,
      },
    ];
  }

  if (preset === 'agenda-timeline') {
    return [
      {
        id: crypto.randomUUID(),
        type: 'text',
        x: 48,
        y: 48,
        width: 420,
        height: 624,
        zIndex: 1,
        html: '<h1>Offsite Agenda</h1><p>Focus areas and owners for our working session.</p><ol><li><strong>Context &amp; Wins</strong> — 20 min</li><li><strong>Architecture Deep Dive</strong> — 40 min</li><li><strong>Q3 Commitments</strong> — 30 min</li></ol>',
        backgroundColor: isDarkTheme ? 'rgba(99,102,241,0.22)' : '#eef2ff',
        textColor: isDarkTheme ? '#ffffff' : '#1e1b4b',
        borderRadius: 18,
        padding: 24,
      },
      {
        id: crypto.randomUUID(),
        type: 'timeline',
        x: 492,
        y: 48,
        width: 740,
        height: 624,
        zIndex: 2,
        orientation: 'vertical',
        granularity: 'date',
        title: 'Session Schedule & Milestones',
        events: [
          {
            id: crypto.randomUUID(),
            date: 'Dec 5, 2026',
            rawValue: '2026-12-05',
            title: 'Kickoff & Alignment',
            description: 'Review goals, metrics, and customer feedback',
            status: 'done',
            color: '#10b981',
          },
          {
            id: crypto.randomUUID(),
            date: 'Dec 6, 2026',
            rawValue: '2026-12-06',
            title: 'Breakout Workshops',
            description: 'Small-group design & roadmap prioritization',
            status: 'current',
            color: '#6366f1',
          },
          {
            id: crypto.randomUUID(),
            date: 'Dec 7, 2026',
            rawValue: '2026-12-07',
            title: 'Commitments & Next Steps',
            description: 'Assign owners and lock Q1 deliverables',
            status: 'upcoming',
            color: '#f59e0b',
          },
        ],
      },
    ];
  }

  // roadmap-chart
  return [
    {
      id: crypto.randomUUID(),
      type: 'timeline',
      x: 48,
      y: 40,
      width: 1184,
      height: 224,
      zIndex: 1,
      orientation: 'horizontal',
      granularity: 'quarter',
      title: '2026 Delivery Roadmap',
      events: [
        {
          id: crypto.randomUUID(),
          date: 'Q1 2026',
          rawValue: '2026-Q1',
          title: 'Foundation',
          description: 'Architecture & core flows',
          status: 'done',
          color: '#10b981',
        },
        {
          id: crypto.randomUUID(),
          date: 'Q2 2026',
          rawValue: '2026-Q2',
          title: 'Public Beta',
          description: 'Design partner rollout',
          status: 'current',
          color: '#6366f1',
        },
        {
          id: crypto.randomUUID(),
          date: 'Q3 2026',
          rawValue: '2026-Q3',
          title: 'GA Launch',
          description: 'General availability',
          status: 'upcoming',
          color: '#f59e0b',
        },
      ],
    },
    {
      id: crypto.randomUUID(),
      type: 'chart',
      x: 48,
      y: 288,
      width: 1184,
      height: 392,
      zIndex: 2,
      chartType: 'bar',
      title: 'Projected Impact',
      data: [
        { name: 'Q1', Target: 100, Actual: 115 },
        { name: 'Q2', Target: 160, Actual: 185 },
        { name: 'Q3', Target: 230, Actual: 260 },
        { name: 'Q4', Target: 310, Actual: 340 },
      ],
      seriesKeys: ['Target', 'Actual'],
      colors: ['#6366f1', '#10b981'],
      showLegend: true,
      showGrid: true,
    },
  ];
}
