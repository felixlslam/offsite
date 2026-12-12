import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';
import path from 'node:path';
import type {
  AnnotationItem,
  AnnotationSettings,
  PublicSession,
  Session,
  SessionSummary,
  Slide,
} from '../shared/types.js';

export const DEFAULT_ANNOTATION_SETTINGS: AnnotationSettings = {
  allowMemberAnnotations: true,
  showAnnotatorNames: true,
};

export function pruneExpiredAnnotations(
  annotations: Record<string, AnnotationItem[]>,
  now = Date.now()
): Record<string, AnnotationItem[]> {
  const result: Record<string, AnnotationItem[]> = {};
  for (const [slideId, list] of Object.entries(annotations ?? {})) {
    if (!Array.isArray(list)) continue;
    const active = list.filter(
      (item) => !(item.kind === 'vanishing' && item.expiresAt && item.expiresAt <= now)
    );
    if (active.length > 0) {
      result[slideId] = active;
    }
  }
  return result;
}

function normalizeAnnotationSettings(
  settings?: Partial<AnnotationSettings>
): AnnotationSettings {
  return {
    allowMemberAnnotations:
      settings?.allowMemberAnnotations ?? DEFAULT_ANNOTATION_SETTINGS.allowMemberAnnotations,
    showAnnotatorNames:
      settings?.showAnnotatorNames ?? DEFAULT_ANNOTATION_SETTINGS.showAnnotatorNames,
  };
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
const SESSIONS_TMP_FILE = path.join(DATA_DIR, 'sessions.json.tmp');

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const DEMO_HERO_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#4f46e5"/>
        <stop offset="55%" stop-color="#7c3aed"/>
        <stop offset="100%" stop-color="#ec4899"/>
      </linearGradient>
    </defs>
    <rect width="640" height="360" rx="24" fill="url(#g)"/>
    <circle cx="510" cy="90" r="95" fill="rgba(255,255,255,0.12)"/>
    <circle cx="110" cy="290" r="120" fill="rgba(255,255,255,0.08)"/>
    <rect x="44" y="48" width="126" height="30" rx="15" fill="rgba(255,255,255,0.2)"/>
    <text x="107" y="68" text-anchor="middle" font-family="Inter, sans-serif" font-size="13" font-weight="700" fill="#ffffff">LAKE TAHOE 2026</text>
    <text x="44" y="148" font-family="Inter, sans-serif" font-size="38" font-weight="800" fill="#ffffff">Build Boldly</text>
    <text x="44" y="196" font-family="Inter, sans-serif" font-size="38" font-weight="800" fill="#fde68a">Together.</text>
    <text x="44" y="246" font-family="Inter, sans-serif" font-size="16" fill="rgba(255,255,255,0.9)">2 Days · 4 Workshops · 1 Shared Vision</text>
    <g transform="translate(44, 282)">
      <rect width="150" height="38" rx="10" fill="#ffffff"/>
      <text x="75" y="24" text-anchor="middle" font-family="Inter, sans-serif" font-size="13" font-weight="700" fill="#4f46e5">Live Interactive Deck</text>
    </g>
  </svg>`
)}`;

export class SessionStore {
  private sessions = new Map<string, Session>();
  private persistTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    mkdirSync(DATA_DIR, { recursive: true });
    mkdirSync(UPLOADS_DIR, { recursive: true });
    this.loadFromDisk();
  }

  private loadFromDisk(): void {
    if (!existsSync(SESSIONS_FILE)) return;
    try {
      const raw = readFileSync(SESSIONS_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Session[];
      if (Array.isArray(parsed)) {
        for (const session of parsed) {
          if (session && session.id) {
            session.members = (session.members ?? []).map((m) => ({
              ...m,
              online: false,
            }));
            session.annotations = pruneExpiredAnnotations(session.annotations ?? {});
            session.annotationSettings = normalizeAnnotationSettings(session.annotationSettings);
            this.sessions.set(session.id.toUpperCase(), session);
          }
        }
      }
    } catch (err) {
      console.error('Failed to load sessions.json:', err);
    }
  }

  public persistNow(): void {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    try {
      const payload = JSON.stringify(Array.from(this.sessions.values()), null, 2);
      writeFileSync(SESSIONS_TMP_FILE, payload, 'utf-8');
      renameSync(SESSIONS_TMP_FILE, SESSIONS_FILE);
    } catch (err) {
      console.error('Failed to persist sessions.json:', err);
    }
  }

  public schedulePersist(): void {
    if (this.persistTimer) {
      clearTimeout(this.persistTimer);
    }
    this.persistTimer = setTimeout(() => {
      this.persistNow();
    }, 120);
  }

  public generateSessionCode(): string {
    for (let attempt = 0; attempt < 100; attempt++) {
      let code = '';
      const bytes = randomBytes(6);
      for (let i = 0; i < 6; i++) {
        code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
      }
      if (!this.sessions.has(code)) {
        return code;
      }
    }
    return randomUUID().slice(0, 6).toUpperCase();
  }

  public generateAdminKey(): string {
    return randomBytes(12).toString('hex');
  }

  public get(code: string): Session | undefined {
    return this.sessions.get(code.trim().toUpperCase());
  }

  public listSummaries(): SessionSummary[] {
    return Array.from(this.sessions.values())
      .map((s) => this.toSummary(s))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }

  public delete(code: string): boolean {
    const key = code.trim().toUpperCase();
    const removed = this.sessions.delete(key);
    if (removed) {
      this.persistNow();
    }
    return removed;
  }

  public toPublicSession(session: Session): PublicSession {
    const { adminKey: _adminKey, ...pub } = session;
    return {
      ...pub,
      annotations: pruneExpiredAnnotations(pub.annotations ?? {}),
      annotationSettings: normalizeAnnotationSettings(pub.annotationSettings),
    };
  }

  public toPublicSessionForViewer(
    session: Session,
    viewer: { role: 'admin' } | { role: 'member'; memberId?: string }
  ): PublicSession {
    const { adminKey: _adminKey, ...pub } = session;
    const prunedAnnotations = pruneExpiredAnnotations(pub.annotations ?? {});
    const ensuredSettings = normalizeAnnotationSettings(pub.annotationSettings);
    if (viewer.role === 'admin') {
      return {
        ...pub,
        annotations: prunedAnnotations,
        annotationSettings: ensuredSettings,
      };
    }
    return {
      ...pub,
      annotations: prunedAnnotations,
      annotationSettings: ensuredSettings,
      slides: pub.slides.map((slide) => {
        if (slide.type !== 'feedback' || slide.showResultsLive) {
          return slide;
        }
        const redactedResponses: typeof slide.responses = {};
        for (const [mId, sub] of Object.entries(slide.responses)) {
          redactedResponses[mId] =
            viewer.memberId && mId === viewer.memberId
              ? sub
              : { ...sub, answers: {} };
        }
        return { ...slide, responses: redactedResponses };
      }),
    };
  }

  public toSummary(session: Session): SessionSummary {
    return {
      id: session.id,
      title: session.title,
      description: session.description,
      slideCount: session.slides.length,
      onlineCount: session.members.filter((m) => m.online).length,
      memberCount: session.members.length,
      isPresenting: session.isPresenting,
      updatedAt: session.updatedAt,
    };
  }

  public createBlankSession(title: string, description = ''): Session {
    const now = Date.now();
    const code = this.generateSessionCode();
    const cleanTitle = title.trim() || 'Team Offsite Session';

    const starterSlide: Slide = {
      id: randomUUID(),
      type: 'content',
      title: 'Welcome',
      theme: 'light',
      elements: [
        {
          id: randomUUID(),
          type: 'text',
          x: 96,
          y: 180,
          width: 1088,
          height: 240,
          zIndex: 1,
          html: `<h1>${escapeHtml(cleanTitle)}</h1><p>${escapeHtml(
            description.trim() ||
              'Double-click this text box to edit, or use the toolbar above to add tables, images, timelines, and charts.'
          )}</p>`,
          backgroundColor: 'transparent',
          textColor: '#0f172a',
          borderRadius: 12,
          padding: 20,
        },
      ],
    };

    const session: Session = {
      id: code,
      title: cleanTitle,
      description: description.trim(),
      adminKey: this.generateAdminKey(),
      createdAt: now,
      updatedAt: now,
      slidesVersion: 1,
      slides: [starterSlide],
      currentSlideIndex: 0,
      isPresenting: false,
      members: [],
      questions: [],
      annotations: {},
      annotationSettings: { ...DEFAULT_ANNOTATION_SETTINGS },
    };

    this.sessions.set(code, session);
    this.persistNow();
    return session;
  }

  public createDemoSession(title?: string, description?: string): Session {
    const now = Date.now();
    const code = this.generateSessionCode();
    const cleanTitle = title?.trim() || 'Q4 Product & Engineering Offsite';
    const cleanDesc =
      description?.trim() ||
      'Interactive kickoff deck with agenda, roadmap timeline, growth metrics, live polls, pulse check, and AMA.';

    const slides: Slide[] = [
      {
        id: randomUUID(),
        type: 'content',
        title: 'Q4 Product Offsite Kickoff',
        theme: 'light',
        elements: [
          {
            id: randomUUID(),
            type: 'text',
            x: 48,
            y: 44,
            width: 590,
            height: 220,
            zIndex: 1,
            html: '<h1>Welcome to the Offsite!</h1><p>We are aligning on our <strong>2026 product bets</strong>, reviewing customer growth, and picking tomorrow&apos;s deep-dive workshops together.</p><ul><li>Drop questions anytime in the Q&amp;A panel</li><li>Vote on polls &amp; pulse checks live</li></ul>',
            backgroundColor: '#f8fafc',
            textColor: '#0f172a',
            borderRadius: 16,
            padding: 20,
          },
          {
            id: randomUUID(),
            type: 'image',
            x: 664,
            y: 44,
            width: 568,
            height: 318,
            zIndex: 2,
            src: DEMO_HERO_SVG,
            alt: 'Lake Tahoe 2026 Offsite Banner',
            fit: 'cover',
            borderRadius: 18,
            caption: 'Lake Tahoe Offsite · All-Hands Deck',
            lockAspectRatio: true,
          },
          {
            id: randomUUID(),
            type: 'table',
            x: 48,
            y: 288,
            width: 590,
            height: 380,
            zIndex: 3,
            headers: ['Time', 'Session', 'Lead'],
            rows: [
              ['09:30 AM', 'Opening Keynote & Wins', 'Maya Lin'],
              ['10:30 AM', '2026 Roadmap & Metrics', 'Devon Brooks'],
              ['11:30 AM', 'Live Breakout Vote', 'All Hands'],
              ['02:00 PM', 'Architecture Workshop', 'Priya Patel'],
              ['04:00 PM', 'Open AMA & Wrap-up', 'Leadership'],
            ],
            showHeader: true,
            striped: true,
            accentColor: '#4f46e5',
          },
          {
            id: randomUUID(),
            type: 'text',
            x: 664,
            y: 392,
            width: 568,
            height: 276,
            zIndex: 4,
            html: '<h2>House Rules</h2><blockquote>Be present, challenge ideas kindly, and ship one bold prototype before Friday.</blockquote><p>Use the <strong>Q&amp;A side panel</strong> at any point to queue questions for the closing AMA.</p>',
            backgroundColor: '#eef2ff',
            textColor: '#1e1b4b',
            borderRadius: 16,
            padding: 22,
          },
        ],
      },
      {
        id: randomUUID(),
        type: 'content',
        title: '2026 Roadmap & Growth Metrics',
        theme: 'indigo',
        elements: [
          {
            id: randomUUID(),
            type: 'text',
            x: 48,
            y: 36,
            width: 1184,
            height: 92,
            zIndex: 1,
            html: '<h1>2026 Roadmap &amp; Traction</h1><p>Where we shipped last year and the milestones unlocking enterprise scale next.</p>',
            backgroundColor: 'transparent',
            textColor: '#ffffff',
            borderRadius: 12,
            padding: 8,
          },
          {
            id: randomUUID(),
            type: 'timeline',
            x: 48,
            y: 148,
            width: 1184,
            height: 210,
            zIndex: 2,
            orientation: 'horizontal',
            granularity: 'quarter',
            title: 'Key Delivery Milestones',
            events: [
              {
                id: randomUUID(),
                date: 'Q4 2025',
                rawValue: '2025-Q4',
                title: 'Core v2 Launch',
                description: 'Real-time sync engine & 99.95% uptime',
                status: 'done',
                color: '#10b981',
              },
              {
                id: randomUUID(),
                date: 'Q1 2026',
                rawValue: '2026-Q1',
                title: 'AI Co-Pilot',
                description: 'Automated summaries & workflow templates',
                status: 'current',
                color: '#6366f1',
              },
              {
                id: randomUUID(),
                date: 'Q2 2026',
                rawValue: '2026-Q2',
                title: 'Enterprise SSO',
                description: 'SAML, SCIM & audit trail controls',
                status: 'upcoming',
                color: '#f59e0b',
              },
              {
                id: randomUUID(),
                date: 'Q3 2026',
                rawValue: '2026-Q3',
                title: 'Global Edge',
                description: 'Multi-region EU/APAC low-latency pods',
                status: 'upcoming',
                color: '#ec4899',
              },
            ],
          },
          {
            id: randomUUID(),
            type: 'chart',
            x: 48,
            y: 378,
            width: 740,
            height: 300,
            zIndex: 3,
            chartType: 'bar',
            title: 'Quarterly Active Teams & ARR ($k)',
            data: [
              { name: 'Q1', Teams: 140, ARR: 210 },
              { name: 'Q2', Teams: 225, ARR: 340 },
              { name: 'Q3', Teams: 310, ARR: 490 },
              { name: 'Q4', Teams: 440, ARR: 680 },
            ],
            seriesKeys: ['Teams', 'ARR'],
            colors: ['#818cf8', '#34d399'],
            showLegend: true,
            showGrid: true,
          },
          {
            id: randomUUID(),
            type: 'text',
            x: 812,
            y: 378,
            width: 420,
            height: 300,
            zIndex: 4,
            html: '<h2>Key Takeaways</h2><ul><li><strong>3.1x</strong> YoY team growth</li><li>Net dollar retention at <strong>128%</strong></li><li>Onboarding time dropped from 14 days to <strong>2 days</strong></li></ul><p>Next priority: self-serve enterprise workspace setup.</p>',
            backgroundColor: 'rgba(255,255,255,0.1)',
            textColor: '#f8fafc',
            borderRadius: 16,
            padding: 22,
          },
        ],
      },
      {
        id: randomUUID(),
        type: 'poll',
        title: 'Breakout Workshop Vote',
        theme: 'light',
        question: 'Which deep-dive workshop should we prioritize tomorrow afternoon?',
        description: 'Pick your top choice — live results update for everyone in the room.',
        options: [
          { id: randomUUID(), text: 'AI Agent Reliability & Evals', color: '#6366f1' },
          { id: randomUUID(), text: 'Zero-Friction Onboarding Flow', color: '#10b981' },
          { id: randomUUID(), text: 'Performance & Edge Caching', color: '#f59e0b' },
          { id: randomUUID(), text: 'Customer Discovery Synthesis', color: '#ec4899' },
        ],
        allowMultiple: false,
        showResultsLive: true,
        isLocked: false,
        votes: {},
      },
      {
        id: randomUUID(),
        type: 'feedback',
        title: 'Mid-Offsite Pulse Check',
        theme: 'warm',
        description: 'Quick 3-question check-in so we can tune the rest of our offsite.',
        questions: [
          {
            id: randomUUID(),
            prompt: 'How energized and aligned do you feel about our 2026 strategy?',
            kind: 'rating',
            maxRating: 5,
          },
          {
            id: randomUUID(),
            prompt: 'Which area needs the clearest ownership coming out of this offsite?',
            kind: 'choice',
            options: [
              'Cross-team handoffs',
              'Customer feedback loop',
              'Tech debt & reliability',
              'Launch marketing',
            ],
          },
          {
            id: randomUUID(),
            prompt: 'One bold idea or question we have not talked about yet:',
            kind: 'text',
          },
        ],
        showResultsLive: false,
        isLocked: false,
        activeQuestionIndex: 0,
        responses: {},
      },
      {
        id: randomUUID(),
        type: 'qa',
        title: 'Open Floor & AMA',
        theme: 'dark',
        prompt: 'Ask anything about 2026 strategy, team structure, or upcoming launches.',
        subtitle: 'Upvote questions in the Q&A panel — the host will spotlight top items here.',
      },
    ];

    const session: Session = {
      id: code,
      title: cleanTitle,
      description: cleanDesc,
      adminKey: this.generateAdminKey(),
      createdAt: now,
      updatedAt: now,
      slidesVersion: 1,
      slides,
      currentSlideIndex: 0,
      isPresenting: false,
      members: [],
      questions: [
        {
          id: randomUUID(),
          memberId: 'seed-member-1',
          memberName: 'Alex Rivera',
          avatarId: 'owl',
          text: 'How will we balance AI Co-Pilot R&D with core reliability SLAs in Q1?',
          createdAt: now - 120_000,
          upvotes: ['seed-member-1', 'seed-member-2'],
          answered: false,
          pinned: true,
        },
        {
          id: randomUUID(),
          memberId: 'seed-member-2',
          memberName: 'Samira Chen',
          avatarId: 'fox',
          text: 'Are we planning dedicated customer advisory sessions before the Enterprise SSO launch?',
          createdAt: now - 60_000,
          upvotes: ['seed-member-2'],
          answered: false,
          pinned: false,
        },
      ],
      annotations: {},
      annotationSettings: { ...DEFAULT_ANNOTATION_SETTINGS },
    };

    this.sessions.set(code, session);
    this.persistNow();
    return session;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
