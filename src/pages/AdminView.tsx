import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BarChart3,
  BarChart2,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Grid,
  ImagePlus,
  KeyRound,
  Layout,
  LayoutGrid,
  Lock,
  MessageSquare,
  Play,
  Plus,
  Radio,
  Sliders,
  Square,
  Table2,
  Trash2,
  Type,
  Unlock,
  Clock,
} from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
  SLIDE_THEMES,
  type CanvasElement,
  type PublicSession,
  type Slide,
  type SlideThemeId,
} from '../../shared/types';
import { ElementInspector } from '../components/canvas/ElementInspector';
import { RichTextToolbar } from '../components/canvas/RichTextElementView';
import { MembersStrip } from '../components/MembersStrip';
import { QAPanel } from '../components/QAPanel';
import { SlideRenderer } from '../components/slides/SlideRenderer';
import { fetchSession, getAdminKey, saveAdminKey, verifyAdminKey } from '../lib/api';
import { navigate } from '../lib/router';
import { buildLayoutElements, SLIDE_LAYOUT_PRESETS, type SlideLayoutPresetId } from '../lib/slideLayouts';
import { getSocket } from '../lib/socket';

function createDefaultSlide(type: Slide['type'], index: number): Slide {
  const id = crypto.randomUUID();
  if (type === 'content') {
    return {
      id,
      type: 'content',
      title: `Slide ${index + 1}`,
      theme: 'light',
      elements: [
        {
          id: crypto.randomUUID(),
          type: 'text',
          x: 64,
          y: 56,
          width: 720,
          height: 150,
          zIndex: 1,
          html: '<h1>New Content Slide</h1><p>Double-click to edit rich text, or type <strong>/</strong> for macros like Timeline, Chart, Table, and Image.</p>',
          backgroundColor: 'transparent',
          textColor: '#0f172a',
          borderRadius: 12,
          padding: 16,
        },
      ],
    };
  }
  if (type === 'poll') {
    return {
      id,
      type: 'poll',
      title: 'Live Poll',
      theme: 'light',
      question: 'Which topic should we dive into next?',
      description: 'Cast your vote live.',
      options: [
        { id: crypto.randomUUID(), text: 'Option A', color: '#6366f1' },
        { id: crypto.randomUUID(), text: 'Option B', color: '#10b981' },
        { id: crypto.randomUUID(), text: 'Option C', color: '#f59e0b' },
      ],
      allowMultiple: false,
      showResultsLive: true,
      isLocked: false,
      votes: {},
    };
  }
  if (type === 'feedback') {
    return {
      id,
      type: 'feedback',
      title: 'Team Feedback Questions',
      theme: 'warm',
      description: 'Answer each prompt below — the host will reveal responses on screen.',
      questions: [
        {
          id: crypto.randomUUID(),
          prompt: 'What went really well this quarter?',
          kind: 'text',
        },
        {
          id: crypto.randomUUID(),
          prompt: 'What slowed us down or needs clearer ownership?',
          kind: 'text',
        },
        {
          id: crypto.randomUUID(),
          prompt: 'One bold idea or takeaway for next quarter:',
          kind: 'text',
        },
      ],
      showResultsLive: false,
      isLocked: false,
      activeQuestionIndex: 0,
      responses: {},
    };
  }
  return {
    id,
    type: 'qa',
    title: 'Q&A Spotlight',
    theme: 'dark',
    prompt: 'Open Floor Q&A',
    subtitle: 'Upvote questions in the Q&A panel — pinned questions appear here.',
  };
}

function createCanvasElement(
  kind: CanvasElement['type'],
  existing: CanvasElement[],
  isDarkTheme: boolean
): CanvasElement {
  const maxZ = existing.reduce((max, el) => Math.max(max, el.zIndex), 0) + 1;
  const offset = (existing.length % 5) * 24;
  const id = crypto.randomUUID();

  if (kind === 'text') {
    return {
      id,
      type: 'text',
      x: 80 + offset,
      y: 80 + offset,
      width: 520,
      height: 220,
      zIndex: maxZ,
      html: '<h2>Rich Text Box</h2><p>Double-click to edit text, formatting, lists, or insert an inline table.</p>',
      backgroundColor: isDarkTheme ? 'rgba(255,255,255,0.1)' : '#f8fafc',
      textColor: isDarkTheme ? '#f8fafc' : '#0f172a',
      borderRadius: 16,
      padding: 20,
    };
  }
  if (kind === 'table') {
    return {
      id,
      type: 'table',
      x: 100 + offset,
      y: 120 + offset,
      width: 600,
      height: 280,
      zIndex: maxZ,
      headers: ['Topic', 'Owner', 'Status'],
      rows: [
        ['Onboarding Flow', 'Maya', 'In Progress'],
        ['API Latency', 'Devon', 'Planned'],
        ['Customer Portal', 'Priya', 'Ready'],
      ],
      showHeader: true,
      striped: true,
      accentColor: '#4f46e5',
    };
  }
  if (kind === 'image') {
    return {
      id,
      type: 'image',
      x: 120 + offset,
      y: 100 + offset,
      width: 480,
      height: 300,
      zIndex: maxZ,
      src: '',
      alt: 'Slide image',
      fit: 'cover',
      borderRadius: 16,
      caption: '',
      lockAspectRatio: false,
    };
  }
  if (kind === 'timeline') {
    return {
      id,
      type: 'timeline',
      x: 64,
      y: 180 + offset,
      width: 1120,
      height: 220,
      zIndex: maxZ,
      orientation: 'horizontal',
      granularity: 'quarter',
      title: 'Offsite Milestones',
      events: [
        {
          id: crypto.randomUUID(),
          date: 'Q1 2026',
          rawValue: '2026-Q1',
          title: 'Discovery',
          description: 'User interviews & goals',
          status: 'done',
          color: '#10b981',
        },
        {
          id: crypto.randomUUID(),
          date: 'Q2 2026',
          rawValue: '2026-Q2',
          title: 'Build Beta',
          description: 'Core feature launch',
          status: 'current',
          color: '#6366f1',
        },
        {
          id: crypto.randomUUID(),
          date: 'Q3 2026',
          rawValue: '2026-Q3',
          title: 'General Availability',
          description: 'Scale to all teams',
          status: 'upcoming',
          color: '#f59e0b',
        },
      ],
    };
  }
  return {
    id,
    type: 'chart',
    x: 120 + offset,
    y: 120 + offset,
    width: 640,
    height: 340,
    zIndex: maxZ,
    chartType: 'bar',
    title: 'Quarterly Metrics',
    data: [
      { name: 'Q1', Target: 120, Actual: 135 },
      { name: 'Q2', Target: 180, Actual: 195 },
      { name: 'Q3', Target: 240, Actual: 270 },
      { name: 'Q4', Target: 310, Actual: 350 },
    ],
    seriesKeys: ['Target', 'Actual'],
    colors: ['#6366f1', '#10b981'],
    showLegend: true,
    showGrid: true,
  };
}

function SlideTypeIcon({ type }: { type: Slide['type'] }) {
  if (type === 'content') return <Layout className="w-3.5 h-3.5 text-indigo-500" />;
  if (type === 'poll') return <BarChart3 className="w-3.5 h-3.5 text-emerald-500" />;
  if (type === 'feedback') return <ClipboardList className="w-3.5 h-3.5 text-amber-500" />;
  return <MessageSquare className="w-3.5 h-3.5 text-violet-500" />;
}

export function AdminView({ code, keyFromUrl }: { code: string; keyFromUrl?: string }) {
  const [adminKey, setAdminKey] = useState<string | null>(() => {
    if (keyFromUrl) {
      saveAdminKey(code, keyFromUrl);
      return keyFromUrl;
    }
    return getAdminKey(code);
  });

  const [session, setSession] = useState<PublicSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authValid, setAuthValid] = useState(false);

  // Unlock form state when opening admin link without stored key
  const [keyInput, setKeyInput] = useState('');
  const [keyError, setKeyError] = useState<string | null>(null);

  // Studio UI states
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [selectedElementId, setSelectedElementId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const activeEditorRef = useRef<HTMLDivElement | null>(null);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [rightTab, setRightTab] = useState<'inspector' | 'qa'>('inspector');
  const [mobilePane, setMobilePane] = useState<'slides' | 'canvas' | 'inspector'>('canvas');
  const [addSlideOpen, setAddSlideOpen] = useState(false);
  const [layoutMenuOpen, setLayoutMenuOpen] = useState(false);
  const [copiedType, setCopiedType] = useState<'join' | 'admin' | null>(null);
  const [presentStageMode, setPresentStageMode] = useState(false);
  const [presentQaOpen, setPresentQaOpen] = useState(false);

  // Debounced slide sync + dirty protection to prevent drag snap-back
  const slideSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasPendingLocalSlidesRef = useRef(false);

  // Initial load & auth verification
  useEffect(() => {
    setLoading(true);
    setError(null);
    fetchSession(code, adminKey)
      .then(({ session: s, isAdminValid }) => {
        setSession(s);
        setAuthValid(isAdminValid);
        setActiveSlideIndex(Math.min(s.currentSlideIndex, Math.max(0, s.slides.length - 1)));
        setPresentStageMode(s.isPresenting);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Session not found');
        setLoading(false);
      });
  }, [code, adminKey]);

  // Socket.IO connection for verified admin
  useEffect(() => {
    if (!authValid || !adminKey) return;
    const socket = getSocket();

    const joinAsAdmin = () => {
      socket.emit(
        'session:join',
        { code, role: 'admin', adminKey },
        (resp: { ok: boolean; session?: PublicSession; error?: string }) => {
          if (resp.ok && resp.session) {
            setSession(resp.session);
          }
        }
      );
    };

    const onState = (next: PublicSession) => {
      if (next.id !== code) return;
      setSession((prev) => {
        if (!prev || !hasPendingLocalSlidesRef.current) {
          return next;
        }
        // Keep local in-flight slides while merging live members, questions, and poll/feedback responses
        const nextById = new Map(next.slides.map((s) => [s.id, s]));
        const mergedSlides = prev.slides.map((localSlide) => {
          const remote = nextById.get(localSlide.id);
          if (localSlide.type === 'poll' && remote?.type === 'poll') {
            return { ...localSlide, votes: remote.votes };
          }
          if (localSlide.type === 'feedback' && remote?.type === 'feedback') {
            return { ...localSlide, responses: remote.responses };
          }
          return localSlide;
        });
        return {
          ...next,
          slides: mergedSlides,
        };
      });
    };

    socket.on('connect', joinAsAdmin);
    socket.on('session:state', onState);

    if (socket.connected) {
      joinAsAdmin();
    }

    return () => {
      socket.off('connect', joinAsAdmin);
      socket.off('session:state', onState);
    };
  }, [code, adminKey, authValid]);

  // Keyboard shortcuts during Presentation Mode
  useEffect(() => {
    if (!presentStageMode || !session || !adminKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        const nextIdx = Math.min(session.slides.length - 1, session.currentSlideIndex + 1);
        if (nextIdx !== session.currentSlideIndex) {
          getSocket().emit('admin:navigate', { code, adminKey, slideIndex: nextIdx });
          setActiveSlideIndex(nextIdx);
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prevIdx = Math.max(0, session.currentSlideIndex - 1);
        if (prevIdx !== session.currentSlideIndex) {
          getSocket().emit('admin:navigate', { code, adminKey, slideIndex: prevIdx });
          setActiveSlideIndex(prevIdx);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [presentStageMode, session, adminKey, code]);

  const flushSlidesToServer = (slidesToSave: Slide[], slideIdx?: number) => {
    if (!adminKey) return;
    hasPendingLocalSlidesRef.current = true;
    if (slideSaveTimerRef.current) {
      clearTimeout(slideSaveTimerRef.current);
    }
    slideSaveTimerRef.current = setTimeout(() => {
      getSocket().emit(
        'admin:updateSlides',
        { code, adminKey, slides: slidesToSave, currentSlideIndex: slideIdx },
        () => {
          hasPendingLocalSlidesRef.current = false;
        }
      );
    }, 180);
  };

  const updateSlides = (nextSlides: Slide[], nextActiveIdx?: number) => {
    setSession((prev) => (prev ? { ...prev, slides: nextSlides } : prev));
    if (typeof nextActiveIdx === 'number') {
      setActiveSlideIndex(nextActiveIdx);
    }
    flushSlidesToServer(nextSlides, nextActiveIdx);
  };

  const handleUnlock = async (e: FormEvent) => {
    e.preventDefault();
    const candidate = keyInput.trim();
    if (!candidate) return;
    const valid = await verifyAdminKey(code, candidate);
    if (valid) {
      saveAdminKey(code, candidate);
      setAdminKey(candidate);
      setKeyError(null);
    } else {
      setKeyError('Invalid admin host key for this session.');
    }
  };

  const copyToClipboard = (text: string, which: 'join' | 'admin') => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedType(which);
    setTimeout(() => setCopiedType(null), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm font-medium text-slate-500">
        Loading Admin Studio...
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-4">
          <p className="text-lg font-extrabold text-slate-900">Session {code} not found</p>
          <p className="text-sm text-slate-500">{error}</p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Frontpage
          </button>
        </div>
      </div>
    );
  }

  if (!authValid || !adminKey) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-lg p-8 space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <KeyRound className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">Host Access Required</h1>
            <p className="text-sm text-slate-500 mt-1">
              Enter the Admin Host Key for <strong>{session.title}</strong> ({session.id}) or ask
              the creator for the shareable admin link.
            </p>
          </div>

          <form onSubmit={handleUnlock} className="space-y-3">
            <input
              id="host-admin-key"
              name="adminKey"
              aria-label="Admin host key"
              type="password"
              value={keyInput}
              onChange={(e) => {
                setKeyInput(e.target.value);
                setKeyError(null);
              }}
              placeholder="Paste admin host key..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
            />
            {keyError && <p className="text-xs font-semibold text-rose-600">{keyError}</p>}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm cursor-pointer"
            >
              Unlock Admin Studio
            </button>
          </form>

          <div className="pt-2 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="text-slate-500 hover:text-slate-900 font-semibold cursor-pointer"
            >
              ← Frontpage
            </button>
            <button
              type="button"
              onClick={() => navigate(`/join/${session.id}`)}
              className="text-indigo-600 hover:text-indigo-800 font-semibold cursor-pointer"
            >
              Join as Member instead →
            </button>
          </div>
        </div>
      </div>
    );
  }

  const socket = getSocket();
  const joinUrl = `${window.location.origin}/join/${session.id}`;
  const adminShareUrl = `${window.location.origin}/admin/${session.id}?key=${adminKey}`;

  // ---------------------------------------------------------------------------
  // PRESENT MODE (Live Stage + Floating Presenter Dock)
  // ---------------------------------------------------------------------------
  if (presentStageMode) {
    const liveIdx = Math.max(0, Math.min(session.slides.length - 1, session.currentSlideIndex));
    const liveSlide = session.slides[liveIdx];

    const goToSlide = (idx: number) => {
      const clamped = Math.max(0, Math.min(session.slides.length - 1, idx));
      socket.emit('admin:navigate', { code, adminKey, slideIndex: clamped });
      setActiveSlideIndex(clamped);
    };

    return (
      <div className="h-screen flex flex-col bg-slate-950 text-white overflow-hidden">
        {/* Presenter Top Bar */}
        <header className="h-14 px-4 sm:px-6 bg-slate-900/90 border-b border-white/10 flex items-center justify-between gap-3 shrink-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              PRESENTING
            </span>
            <h1 className="text-sm font-bold truncate text-slate-100">{session.title}</h1>
            <button
              type="button"
              onClick={() => copyToClipboard(joinUrl, 'join')}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-mono text-slate-200 cursor-pointer"
              title="Copy member join URL"
            >
              {copiedType === 'join' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>Join: {session.id}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <MembersStrip members={session.members} dark />

            <button
              type="button"
              onClick={() => setPresentQaOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                presentQaOpen
                  ? 'bg-indigo-600 border-indigo-500 text-white'
                  : 'bg-white/10 border-white/15 text-slate-100 hover:bg-white/20'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Q&amp;A ({session.questions.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setPresentStageMode(false)}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
            >
              Edit Slides
            </button>

            <button
              type="button"
              onClick={() => {
                socket.emit('admin:setPresent', { code, adminKey, isPresenting: false });
                setPresentStageMode(false);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-xs font-bold cursor-pointer"
            >
              <Square className="w-3 h-3 fill-white" />
              <span>End</span>
            </button>
          </div>
        </header>

        {/* Main Presenter Stage + Optional Q&A Drawer */}
        <div className="flex-1 flex min-h-0 relative">
          <main className="flex-1 min-w-0 p-4 sm:p-6 flex items-center justify-center overflow-hidden">
            {liveSlide && (
              <div className="w-full h-full flex items-center justify-center">
                {liveSlide.type === 'content' ? (
                  <SlideRenderer slide={liveSlide} mode="present" />
                ) : (
                  <div className="w-full h-full max-w-5xl rounded-3xl overflow-hidden shadow-2xl border border-white/10">
                    <SlideRenderer
                      slide={liveSlide}
                      mode="present"
                      questions={session.questions}
                      members={session.members}
                      onPollControl={(slideId, opts) =>
                        socket.emit('admin:pollControl', { code, adminKey, slideId, ...opts })
                      }
                      onFeedbackControl={(slideId, opts) =>
                        socket.emit('admin:feedbackControl', { code, adminKey, slideId, ...opts })
                      }
                      onAdminQAAction={(questionId, action) =>
                        socket.emit('admin:qaAction', {
                          code,
                          adminKey,
                          questionId,
                          action,
                        })
                      }
                    />
                  </div>
                )}
              </div>
            )}
          </main>

          {presentQaOpen && (
            <aside className="w-80 lg:w-96 border-l border-white/10 shrink-0 text-slate-900">
              <QAPanel
                questions={session.questions}
                isAdmin
                onAdminAction={(questionId, action) =>
                  socket.emit('admin:qaAction', { code, adminKey, questionId, action })
                }
              />
            </aside>
          )}
        </div>

        {/* Bottom Floating Presenter Dock */}
        <footer className="h-16 px-4 bg-slate-900/95 border-t border-white/10 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={liveIdx === 0}
              onClick={() => goToSlide(liveIdx - 1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 text-sm font-bold cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              disabled={liveIdx >= session.slides.length - 1}
              onClick={() => goToSlide(liveIdx + 1)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-30 text-sm font-bold cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Slide Jump Pills */}
          <div className="hidden md:flex items-center gap-1.5 overflow-x-auto max-w-xl py-1">
            {session.slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => goToSlide(idx)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  idx === liveIdx
                    ? 'bg-white text-slate-900 shadow'
                    : 'bg-white/10 text-slate-300 hover:bg-white/20'
                }`}
              >
                {idx + 1}. {s.title}
              </button>
            ))}
          </div>

          {/* Contextual Live Controls for Poll / Feedback */}
          <div className="flex items-center gap-2">
            {liveSlide?.type === 'poll' && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    socket.emit('admin:pollControl', {
                      code,
                      adminKey,
                      slideId: liveSlide.id,
                      showResultsLive: !liveSlide.showResultsLive,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
                >
                  {liveSlide.showResultsLive ? (
                    <Eye className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span>{liveSlide.showResultsLive ? 'Results Shown' : 'Results Hidden'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    socket.emit('admin:pollControl', {
                      code,
                      adminKey,
                      slideId: liveSlide.id,
                      isLocked: !liveSlide.isLocked,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
                >
                  {liveSlide.isLocked ? (
                    <Lock className="w-3.5 h-3.5 text-amber-400" />
                  ) : (
                    <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  <span>{liveSlide.isLocked ? 'Locked' : 'Open'}</span>
                </button>
              </>
            )}

            {liveSlide?.type === 'feedback' && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    socket.emit('admin:feedbackControl', {
                      code,
                      adminKey,
                      slideId: liveSlide.id,
                      showResultsLive: !liveSlide.showResultsLive,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
                >
                  {liveSlide.showResultsLive ? (
                    <Eye className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span>{liveSlide.showResultsLive ? 'Results Shown' : 'Results Hidden'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    socket.emit('admin:feedbackControl', {
                      code,
                      adminKey,
                      slideId: liveSlide.id,
                      isLocked: !liveSlide.isLocked,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
                >
                  {liveSlide.isLocked ? (
                    <Lock className="w-3.5 h-3.5 text-amber-400" />
                  ) : (
                    <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  <span>{liveSlide.isLocked ? 'Locked' : 'Open'}</span>
                </button>
              </>
            )}

            <span className="text-xs font-mono text-slate-400 md:hidden">
              {liveIdx + 1} / {session.slides.length}
            </span>
          </div>
        </footer>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // EDIT STUDIO MODE
  // ---------------------------------------------------------------------------
  const safeSlideIndex = Math.max(0, Math.min(session.slides.length - 1, activeSlideIndex));
  const activeSlide = session.slides[safeSlideIndex];
  const selectedElement =
    activeSlide?.type === 'content'
      ? activeSlide.elements.find((el) => el.id === selectedElementId) ?? null
      : null;

  const replaceActiveSlide = (nextSlide: Slide) => {
    const nextSlides = session.slides.map((s, idx) => (idx === safeSlideIndex ? nextSlide : s));
    updateSlides(nextSlides);
  };

  const addCanvasElement = (kind: CanvasElement['type']) => {
    if (!activeSlide || activeSlide.type !== 'content') return;
    const isDarkTheme = SLIDE_THEMES[activeSlide.theme]?.isDark ?? false;
    const el = createCanvasElement(kind, activeSlide.elements, isDarkTheme);
    replaceActiveSlide({
      ...activeSlide,
      elements: [...activeSlide.elements, el],
    });
    setSelectedElementId(el.id);
    setEditingTextId(null);
    setRightTab('inspector');
  };

  const applyLayoutPreset = (presetId: SlideLayoutPresetId) => {
    if (!activeSlide || activeSlide.type !== 'content') return;
    const isDarkTheme = SLIDE_THEMES[activeSlide.theme]?.isDark ?? false;
    replaceActiveSlide({
      ...activeSlide,
      elements: buildLayoutElements(presetId, isDarkTheme),
    });
    setSelectedElementId(null);
    setEditingTextId(null);
    setLayoutMenuOpen(false);
  };

  const addNewSlide = (type: Slide['type']) => {
    const created = createDefaultSlide(type, session.slides.length);
    const nextSlides = [...session.slides, created];
    updateSlides(nextSlides, nextSlides.length - 1);
    setSelectedElementId(null);
    setEditingTextId(null);
    setAddSlideOpen(false);
  };

  const startPresenting = () => {
    socket.emit('admin:setPresent', {
      code,
      adminKey,
      isPresenting: true,
      currentSlideIndex: safeSlideIndex,
    });
    setPresentStageMode(true);
  };

  return (
    <div className="h-screen flex flex-col bg-slate-100 text-slate-900 overflow-hidden">
      {/* Studio Top Bar */}
      <header className="h-14 px-2.5 sm:px-4 bg-white border-b border-slate-200 flex items-center justify-between gap-2 sm:gap-3 shrink-0 z-30">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => navigate('/')}
            title="Back to Frontpage"
            aria-label="Back to Frontpage"
            className="p-2 min-w-9 min-h-9 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer shrink-0 inline-flex items-center justify-center"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <input
            id="admin-session-title"
            name="sessionTitle"
            aria-label="Session title"
            type="text"
            value={session.title}
            onChange={(e) => {
              const title = e.target.value;
              setSession((prev) => (prev ? { ...prev, title } : prev));
            }}
            onBlur={(e) => {
              socket.emit('admin:updateMeta', {
                code,
                adminKey,
                title: e.target.value,
              });
            }}
            className="font-extrabold text-sm sm:text-base text-slate-900 bg-transparent hover:bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 rounded-lg px-2 py-1 min-w-[110px] w-full max-w-[220px] sm:max-w-xs truncate"
          />

          {/* Join Code & Share Links */}
          <div className="hidden lg:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => copyToClipboard(joinUrl, 'join')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
              title="Copy attendee join URL"
            >
              {copiedType === 'join' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>Join:</span>
              <span className="font-mono font-bold text-indigo-700">{session.id}</span>
            </button>

            <button
              type="button"
              onClick={() => copyToClipboard(adminShareUrl, 'admin')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
              title="Copy secret Admin Host link"
            >
              {copiedType === 'admin' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <KeyRound className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>{copiedType === 'admin' ? 'Copied' : 'Admin Link'}</span>
            </button>

            <a
              href={`/join/${session.id}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-600"
              title="Open Member View in a new tab"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Member View</span>
            </a>
          </div>
        </div>

        {/* Right Side: Joined Members + Present CTA */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <MembersStrip members={session.members} />

          <button
            type="button"
            onClick={startPresenting}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 min-h-9 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold shadow-sm shadow-indigo-500/20 transition cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-white" />
            <span>{session.isPresenting ? 'Resume' : 'Present'}</span>
          </button>
        </div>
      </header>

      {/* Mobile Pane Switcher */}
      <nav
        aria-label="Studio workspace panes"
        className="md:hidden grid grid-cols-3 gap-1 p-1.5 bg-slate-100 border-b border-slate-200 shrink-0"
      >
        <button
          type="button"
          onClick={() => setMobilePane('slides')}
          className={`min-h-9 rounded-lg text-xs font-bold cursor-pointer transition ${
            mobilePane === 'slides'
              ? 'bg-white text-indigo-700 shadow-2xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Slides ({session.slides.length})
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('canvas')}
          className={`min-h-9 rounded-lg text-xs font-bold cursor-pointer transition ${
            mobilePane === 'canvas'
              ? 'bg-white text-indigo-700 shadow-2xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Canvas
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('inspector')}
          className={`min-h-9 rounded-lg text-xs font-bold cursor-pointer transition ${
            mobilePane === 'inspector'
              ? 'bg-white text-indigo-700 shadow-2xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Inspector
        </button>
      </nav>

      {/* Main 3-Pane Studio Workspace */}
      <div className="flex-1 flex min-h-0">
        {/* Left Slide Deck Rail */}
        <aside
          className={`${
            mobilePane === 'slides' ? 'flex w-full' : 'hidden'
          } md:flex md:w-60 bg-white border-r border-slate-200 flex-col shrink-0`}
        >
          <div className="p-3 border-b border-slate-100 flex items-center justify-between relative">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Slides ({session.slides.length})
            </span>
            <button
              type="button"
              onClick={() => setAddSlideOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-9 md:min-h-0 md:py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Slide</span>
            </button>

            {addSlideOpen && (
              <div className="absolute left-3 right-3 top-full mt-1 bg-white rounded-2xl border border-slate-200 shadow-xl p-1.5 z-40 space-y-1 animate-slide-in">
                <button
                  type="button"
                  onClick={() => addNewSlide('content')}
                  className="w-full px-3 py-2 rounded-xl hover:bg-indigo-50 text-left flex items-center gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer"
                >
                  <Layout className="w-4 h-4 text-indigo-600" />
                  <div>
                    <p>Content Slide</p>
                    <p className="text-[10px] font-normal text-slate-500">
                      Text, tables, images, timeline, charts
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => addNewSlide('poll')}
                  className="w-full px-3 py-2 rounded-xl hover:bg-emerald-50 text-left flex items-center gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer"
                >
                  <BarChart3 className="w-4 h-4 text-emerald-600" />
                  <div>
                    <p>Live Poll</p>
                    <p className="text-[10px] font-normal text-slate-500">
                      Real-time voting &amp; bar results
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => addNewSlide('feedback')}
                  className="w-full px-3 py-2 rounded-xl hover:bg-amber-50 text-left flex items-center gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer"
                >
                  <ClipboardList className="w-4 h-4 text-amber-600" />
                  <div>
                    <p>Feedback Questions</p>
                    <p className="text-[10px] font-normal text-slate-500">
                      Rating, choices &amp; open text set
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => addNewSlide('qa')}
                  className="w-full px-3 py-2 rounded-xl hover:bg-violet-50 text-left flex items-center gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4 text-violet-600" />
                  <div>
                    <p>Q&amp;A Spotlight</p>
                    <p className="text-[10px] font-normal text-slate-500">
                      Pin &amp; feature audience questions
                    </p>
                  </div>
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
            {session.slides.map((s, idx) => {
              const isActive = idx === safeSlideIndex;
              const theme = SLIDE_THEMES[s.theme] ?? SLIDE_THEMES.light;
              return (
                <div
                  key={s.id}
                  onClick={() => {
                    setActiveSlideIndex(idx);
                    setSelectedElementId(null);
                    setEditingTextId(null);
                    if (session.isPresenting) {
                      socket.emit('admin:navigate', { code, adminKey, slideIndex: idx });
                    }
                  }}
                  className={`group rounded-2xl border p-2.5 transition cursor-pointer ${
                    isActive
                      ? 'border-indigo-500 bg-indigo-50/70 ring-1 ring-indigo-300'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[11px] font-bold text-slate-400 w-4">{idx + 1}</span>
                      <SlideTypeIcon type={s.type} />
                      <span className="text-xs font-bold text-slate-800 truncate">{s.title}</span>
                    </div>
                  </div>

                  <div
                    className="h-14 rounded-xl border border-black/10 px-2.5 py-2 flex items-end justify-between text-[10px] font-semibold"
                    style={{
                      backgroundColor: theme.previewHex,
                      color: theme.isDark ? '#e2e8f0' : '#475569',
                    }}
                  >
                    <span className="capitalize">{s.type}</span>
                    {s.type === 'content' && <span>{s.elements.length} items</span>}
                    {s.type === 'poll' && <span>{Object.keys(s.votes).length} votes</span>}
                    {s.type === 'feedback' && (
                      <span>{Object.keys(s.responses).length} replies</span>
                    )}
                    {s.type === 'qa' && <span>{session.questions.length} Qs</span>}
                  </div>

                  <div className="mt-1.5 flex items-center justify-end gap-0.5 md:opacity-0 md:group-hover:opacity-100 transition">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        const slides = [...session.slides];
                        [slides[idx - 1], slides[idx]] = [slides[idx], slides[idx - 1]];
                        updateSlides(slides, idx - 1);
                      }}
                      className="p-2 md:p-1 min-w-9 min-h-9 md:min-w-0 md:min-h-0 rounded hover:bg-white disabled:opacity-30 cursor-pointer inline-flex items-center justify-center"
                      title="Move up"
                      aria-label="Move slide up"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === session.slides.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        const slides = [...session.slides];
                        [slides[idx + 1], slides[idx]] = [slides[idx], slides[idx + 1]];
                        updateSlides(slides, idx + 1);
                      }}
                      className="p-2 md:p-1 min-w-9 min-h-9 md:min-w-0 md:min-h-0 rounded hover:bg-white disabled:opacity-30 cursor-pointer inline-flex items-center justify-center"
                      title="Move down"
                      aria-label="Move slide down"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        const cloned: Slide = {
                          ...structuredClone(s),
                          id: crypto.randomUUID(),
                          title: `${s.title} (Copy)`,
                        };
                        const slides = [
                          ...session.slides.slice(0, idx + 1),
                          cloned,
                          ...session.slides.slice(idx + 1),
                        ];
                        updateSlides(slides, idx + 1);
                      }}
                      className="p-2 md:p-1 min-w-9 min-h-9 md:min-w-0 md:min-h-0 rounded hover:bg-white cursor-pointer inline-flex items-center justify-center"
                      title="Duplicate slide"
                      aria-label="Duplicate slide"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={session.slides.length <= 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        const slides = session.slides.filter((_, i) => i !== idx);
                        const nextIdx = Math.min(safeSlideIndex, slides.length - 1);
                        updateSlides(slides, nextIdx);
                        setSelectedElementId(null);
                      }}
                      className="p-2 md:p-1 min-w-9 min-h-9 md:min-w-0 md:min-h-0 rounded text-rose-500 hover:bg-rose-50 disabled:opacity-30 cursor-pointer inline-flex items-center justify-center"
                      title="Delete slide"
                      aria-label="Delete slide"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Center Canvas / Slide Editor */}
        <div
          className={`${
            mobilePane === 'canvas' ? 'flex' : 'hidden'
          } md:flex flex-1 min-w-0 flex-col overflow-hidden`}
        >
          {/* Contextual Slide Toolbar */}
          {activeSlide && (
            <div className="px-4 py-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
              {activeSlide.type === 'content' ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <ToolPill icon={<Type className="w-3.5 h-3.5" />} label="Text Box" onClick={() => addCanvasElement('text')} />
                  <ToolPill icon={<Table2 className="w-3.5 h-3.5" />} label="Table" onClick={() => addCanvasElement('table')} />
                  <ToolPill icon={<ImagePlus className="w-3.5 h-3.5" />} label="Image" onClick={() => addCanvasElement('image')} />
                  <ToolPill icon={<Clock className="w-3.5 h-3.5" />} label="Timeline" onClick={() => addCanvasElement('timeline')} />
                  <ToolPill icon={<BarChart2 className="w-3.5 h-3.5" />} label="Chart" onClick={() => addCanvasElement('chart')} />

                  <div className="w-px h-5 bg-slate-200 mx-1" />

                  <button
                    type="button"
                    onClick={() => setSnapToGrid((prev) => !prev)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                      snapToGrid
                        ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                    title="Toggle 16px grid snap"
                  >
                    <Grid className="w-3.5 h-3.5" />
                    <span>Snap</span>
                  </button>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setLayoutMenuOpen((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                      title="Apply a slide layout preset"
                    >
                      <LayoutGrid className="w-3.5 h-3.5 text-indigo-600" />
                      <span>Layout</span>
                    </button>
                    {layoutMenuOpen && (
                      <div className="absolute left-0 top-full mt-1.5 w-64 bg-white rounded-2xl border border-slate-200 shadow-xl p-1.5 z-50 space-y-0.5 animate-slide-in">
                        <p className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Apply Slide Layout
                        </p>
                        {SLIDE_LAYOUT_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => applyLayoutPreset(preset.id)}
                            className="w-full px-2.5 py-2 rounded-xl hover:bg-indigo-50 text-left transition cursor-pointer"
                          >
                            <p className="text-xs font-bold text-slate-800">{preset.label}</p>
                            <p className="text-[11px] text-slate-500">{preset.description}</p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Slide Title
                  </span>
                  <input
                    id="slide-title-toolbar"
                    name="slideTitle"
                    aria-label="Slide title"
                    type="text"
                    value={activeSlide.title}
                    onChange={(e) => replaceActiveSlide({ ...activeSlide, title: e.target.value })}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold"
                  />
                </div>
              )}

              {/* Theme Picker */}
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-400 mr-1">Theme</span>
                {(Object.keys(SLIDE_THEMES) as SlideThemeId[]).map((tId) => {
                  const t = SLIDE_THEMES[tId];
                  const active = activeSlide.theme === tId;
                  return (
                    <button
                      key={tId}
                      type="button"
                      title={t.label}
                      aria-label={`Theme: ${t.label}`}
                      onClick={() => replaceActiveSlide({ ...activeSlide, theme: tId })}
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer transition ${
                        active ? 'border-indigo-600 scale-110' : 'border-slate-300'
                      }`}
                      style={{ backgroundColor: t.previewHex }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Active Rich Text Formatting Bar */}
          {activeSlide?.type === 'content' && editingTextId && (
            <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
              <RichTextToolbar
                editorRef={activeEditorRef}
                onSyncHtml={(html) => {
                  const nextElements = activeSlide.elements.map((el) =>
                    el.id === editingTextId && el.type === 'text' ? { ...el, html } : el
                  );
                  replaceActiveSlide({ ...activeSlide, elements: nextElements });
                }}
              />
              <button
                type="button"
                onClick={() => setEditingTextId(null)}
                className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                Done Editing
              </button>
            </div>
          )}

          {/* Stage */}
          <main className="flex-1 min-h-0 p-4 sm:p-6 overflow-hidden flex items-center justify-center">
            {activeSlide && (
              <SlideRenderer
                slide={activeSlide}
                mode="edit"
                questions={session.questions}
                members={session.members}
                snapToGrid={snapToGrid}
                selectedElementId={selectedElementId}
                editingTextId={editingTextId}
                activeEditorRef={activeEditorRef}
                onSelectElement={(id) => {
                  setSelectedElementId(id);
                  if (id) setRightTab('inspector');
                }}
                onChangeEditingTextId={setEditingTextId}
                onChangeSlide={replaceActiveSlide}
                onInsertCanvasElement={addCanvasElement}
                onPollControl={(slideId, opts) =>
                  socket.emit('admin:pollControl', { code, adminKey, slideId, ...opts })
                }
                onFeedbackControl={(slideId, opts) =>
                  socket.emit('admin:feedbackControl', { code, adminKey, slideId, ...opts })
                }
              />
            )}
          </main>
        </div>

        {/* Right Sidebar: Inspector + Q&A Moderation */}
        <aside
          className={`${
            mobilePane === 'inspector' ? 'flex w-full' : 'hidden'
          } md:flex md:w-80 bg-white border-l border-slate-200 flex-col shrink-0`}
        >
          <div className="p-2 border-b border-slate-200 grid grid-cols-2 gap-1 bg-slate-50/70">
            <button
              type="button"
              onClick={() => setRightTab('inspector')}
              className={`py-1.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                rightTab === 'inspector'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Inspector</span>
            </button>
            <button
              type="button"
              onClick={() => setRightTab('qa')}
              className={`py-1.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                rightTab === 'qa'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Q&amp;A ({session.questions.length})</span>
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto">
            {rightTab === 'inspector' ? (
              activeSlide?.type === 'content' ? (
                selectedElement ? (
                  <ElementInspector
                    element={selectedElement}
                    allElements={activeSlide.elements}
                    onChangeElement={(nextEl) =>
                      replaceActiveSlide({
                        ...activeSlide,
                        elements: activeSlide.elements.map((e) =>
                          e.id === nextEl.id ? nextEl : e
                        ),
                      })
                    }
                    onChangeAllElements={(nextEls) =>
                      replaceActiveSlide({ ...activeSlide, elements: nextEls })
                    }
                    onStartEditText={(id) => {
                      setSelectedElementId(id);
                      setEditingTextId(id);
                    }}
                  />
                ) : (
                  <div className="p-5 space-y-5">
                    <div>
                      <label
                        htmlFor="slide-title-inspector"
                        className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5"
                      >
                        Slide Title
                      </label>
                      <input
                        id="slide-title-inspector"
                        name="slideTitle"
                        type="text"
                        value={activeSlide.title}
                        onChange={(e) =>
                          replaceActiveSlide({ ...activeSlide, title: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
                      />
                    </div>

                    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600 space-y-2">
                      <p className="font-bold text-slate-800">Canvas Tips</p>
                      <ul className="list-disc pl-4 space-y-1">
                        <li>Click any widget to drag or resize it with the 8 handles.</li>
                        <li>Double-click a text box for rich formatting, or type <strong>/</strong> for Timeline, Chart, Table &amp; Image macros.</li>
                        <li>Use <strong>Layout</strong> in the toolbar to apply multi-column or grid templates.</li>
                        <li>Press Delete/Backspace to remove a selected widget.</li>
                      </ul>
                    </div>
                  </div>
                )
              ) : (
                <div className="p-5 space-y-4">
                  <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200 p-4 text-xs text-indigo-900 space-y-1.5">
                    <p className="font-bold">Interactive Slide Active</p>
                    <p>
                      Use the editor in the center canvas to configure questions, options, and live
                      result visibility for{' '}
                      <strong>
                        {activeSlide?.type === 'poll'
                          ? 'Live Poll'
                          : activeSlide?.type === 'feedback'
                            ? 'Feedback Check-In'
                            : 'Q&A Spotlight'}
                      </strong>
                      .
                    </p>
                  </div>
                </div>
              )
            ) : (
              <QAPanel
                questions={session.questions}
                isAdmin
                onAdminAction={(questionId, action) =>
                  socket.emit('admin:qaAction', { code, adminKey, questionId, action })
                }
              />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function ToolPill({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-xs font-semibold text-slate-700 transition cursor-pointer"
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
