import {
  ArrowRight,
  Layers,
  Plus,
  Radio,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import type { SessionSummary } from '../../shared/types';
import { createSession, getAdminKey, listSessions } from '../lib/api';
import { navigate } from '../lib/router';

function extractJoinCode(raw: string): string {
  const trimmed = raw.trim();
  const urlMatch = trimmed.match(/\/join\/([A-Za-z0-9]+)/i);
  if (urlMatch) return urlMatch[1].toUpperCase();
  return trimmed.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6);
}

export function Frontpage() {
  const [joinCode, setJoinCode] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const joinInputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState<'blank' | 'demo' | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);

  useEffect(() => {
    listSessions()
      .then(setSessions)
      .catch(() => {
        // ignore transient fetch errors on initial load
      })
      .finally(() => {
        setSessionsLoading(false);
      });
  }, []);

  const handleJoinSubmit = (e: FormEvent) => {
    e.preventDefault();
    const code = extractJoinCode(joinCode);
    if (code.length < 4) {
      setJoinError('Enter a valid 6-character session code or join link.');
      joinInputRef.current?.focus();
      return;
    }
    setJoinError(null);
    navigate(`/join/${code}`);
  };

  const handleCreate = async (template: 'blank' | 'demo') => {
    setCreating(template);
    setCreateError(null);
    try {
      const { session } = await createSession({
        title: title.trim() || undefined,
        description: description.trim() || undefined,
        template,
      });
      navigate(`/admin/${session.id}`);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create session');
    } finally {
      setCreating(null);
    }
  };

  const liveSessions = sessions.filter((s) => s.isPresenting);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/40 to-amber-50/30 text-slate-900">
      {/* Top Navbar */}
      <header className="max-w-6xl mx-auto px-6 py-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white flex items-center justify-center shadow-md">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">Offsite</span>
            <p className="text-[11px] font-medium text-slate-500 -mt-0.5">
              Live Collaborative Presentations
            </p>
          </div>
        </div>
        <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-600 shadow-2xs">
          <Radio className="w-3.5 h-3.5 text-emerald-500" />
          Real-time Slides, Polls, Feedback &amp; Q&amp;A
        </span>
      </header>

      <main className="max-w-6xl mx-auto px-6 pb-16 pt-4 space-y-12">
        {/* Hero */}
        <section className="text-center max-w-3xl mx-auto space-y-4">
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.12]">
            Run engaging offsites where{' '}
            <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-rose-500 bg-clip-text text-transparent">
              everyone has a voice.
            </span>
          </h1>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
            Build interactive decks with rich content, timelines, and charts — then present live
            with real-time polls, pulse feedback sets, and audience-voted Q&amp;A.
          </p>
        </section>

        {/* Dual Action Cards */}
        <section className="grid md:grid-cols-2 gap-6 items-stretch">
          {/* Join a Session */}
          <div className="rounded-3xl bg-white border border-slate-200/90 shadow-lg shadow-slate-200/40 p-7 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold uppercase tracking-wider">
                <Users className="w-3.5 h-3.5" />
                For Attendees
              </div>
              <div>
                <h2 className="text-2xl font-extrabold text-slate-900">Join a Session</h2>
                <p className="text-sm text-slate-500 mt-1">
                  Enter the 6-character code from your host to pick an avatar and follow along live.
                </p>
              </div>

              <form onSubmit={handleJoinSubmit} className="space-y-3 pt-2" noValidate>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    ref={joinInputRef}
                    id="join-code-input"
                    name="joinCode"
                    aria-label="Session code or join link"
                    aria-invalid={Boolean(joinError)}
                    aria-describedby={joinError ? 'join-code-error' : undefined}
                    type="text"
                    autoCorrect="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    enterKeyHint="go"
                    value={joinCode}
                    onChange={(e) => {
                      setJoinCode(e.target.value);
                      setJoinError(null);
                    }}
                    placeholder="e.g. K7M4XP or paste join URL"
                    className={`flex-1 rounded-2xl border bg-slate-50/70 px-4 py-3.5 text-base font-bold tracking-wider uppercase placeholder:normal-case placeholder:tracking-normal placeholder:font-normal focus:bg-white focus:outline-none focus:ring-2 ${
                      joinError
                        ? 'border-rose-400 focus:ring-rose-500/30 focus:border-rose-500'
                        : 'border-slate-200 focus:ring-indigo-500/30 focus:border-indigo-400'
                    }`}
                  />
                  <button
                    type="submit"
                    className="px-6 py-3.5 min-h-11 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition cursor-pointer shrink-0"
                  >
                    <span>Join Session</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
                {joinError && (
                  <p id="join-code-error" role="alert" className="text-xs font-semibold text-rose-600">
                    {joinError}
                  </p>
                )}
              </form>
            </div>

            {liveSessions.length > 0 && (
              <div className="pt-4 border-t border-slate-100 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Live Right Now
                </p>
                <div className="flex flex-wrap gap-2">
                  {liveSessions.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => navigate(`/join/${s.id}`)}
                      className="inline-flex items-center gap-2 px-3 py-2 min-h-10 sm:min-h-0 sm:py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-semibold transition cursor-pointer"
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="truncate max-w-[160px]">{s.title}</span>
                      <span className="font-mono text-[11px] bg-white px-1.5 py-0.5 rounded border border-emerald-200">
                        {s.id}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Create a Session */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleCreate('blank');
            }}
            className="rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 text-white shadow-xl shadow-indigo-500/20 p-7 sm:p-8 flex flex-col justify-between space-y-6"
          >
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-indigo-100 text-xs font-bold uppercase tracking-wider">
                <Layers className="w-3.5 h-3.5" />
                For Hosts &amp; Organizers
              </div>
              <div>
                <h2 className="text-2xl font-extrabold">Create a Session</h2>
                <p className="text-sm text-indigo-100/90 mt-1">
                  Launch a freeform slide deck with rich text, tables, images, timelines, charts,
                  polls, feedback sets, and Q&amp;A.
                </p>
              </div>

              <div className="space-y-3 pt-1">
                <input
                  id="session-title-input"
                  name="title"
                  aria-label="Offsite title"
                  type="text"
                  enterKeyHint="next"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Offsite title (e.g. Q4 Engineering Offsite)"
                  className="w-full rounded-2xl bg-white/15 border border-white/25 px-4 py-3 text-sm font-semibold text-white placeholder:text-white/80 focus:bg-white/20 focus:outline-none focus:ring-2 focus:ring-white/40"
                />
                <input
                  id="session-description-input"
                  name="description"
                  aria-label="Optional subtitle or agenda summary"
                  type="text"
                  enterKeyHint="done"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Optional subtitle or agenda summary"
                  className="w-full rounded-2xl bg-white/15 border border-white/20 px-4 py-2.5 text-sm text-white placeholder:text-white/75 focus:bg-white/20 focus:outline-none focus:ring-2 focus:ring-white/30"
                />
                {createError && (
                  <p role="alert" className="text-xs font-semibold text-rose-200">
                    {createError}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="submit"
                disabled={creating !== null}
                className="flex-1 py-3.5 px-5 min-h-11 rounded-2xl bg-white hover:bg-indigo-50 text-indigo-700 font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-60"
              >
                <Plus className="w-4 h-4" />
                <span>{creating === 'blank' ? 'Creating...' : 'Create Blank Session'}</span>
              </button>
              <button
                type="button"
                disabled={creating !== null}
                onClick={() => void handleCreate('demo')}
                className="py-3.5 px-5 min-h-11 rounded-2xl bg-amber-300 hover:bg-amber-200 text-slate-900 font-bold text-sm inline-flex items-center justify-center gap-2 shadow-sm transition cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-4 h-4" />
                <span>{creating === 'demo' ? 'Loading...' : 'Try Demo Offsite'}</span>
              </button>
            </div>
          </form>
        </section>

        {/* Recent Sessions */}
        {sessionsLoading ? (
          <section aria-label="Loading recent sessions" className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="h-6 w-36 rounded-lg bg-slate-200/80 animate-pulse" />
              <div className="h-4 w-28 rounded-md bg-slate-200/70 animate-pulse" />
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="rounded-2xl bg-white border border-slate-200 p-5 space-y-4 animate-pulse"
                >
                  <div className="flex items-center justify-between">
                    <div className="h-5 w-16 rounded-md bg-slate-200" />
                    <div className="h-4 w-14 rounded-full bg-slate-100" />
                  </div>
                  <div className="h-5 w-3/4 rounded-md bg-slate-200" />
                  <div className="h-8 w-full rounded-md bg-slate-100" />
                </div>
              ))}
            </div>
          </section>
        ) : (
          sessions.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold text-slate-800">Recent Sessions</h2>
                <span className="text-xs font-medium text-slate-600">
                  {sessions.length} saved on this workspace
                </span>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {sessions.map((s) => {
                  const hasLocalAdmin = Boolean(getAdminKey(s.id));
                  return (
                    <div
                      key={s.id}
                      className="rounded-2xl bg-white border border-slate-200 p-5 flex flex-col justify-between gap-4 hover:border-indigo-300 transition shadow-2xs"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                            {s.id}
                          </span>
                          {s.isPresenting ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                              Presenting
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-slate-500">
                              {s.slideCount} {s.slideCount === 1 ? 'slide' : 'slides'}
                            </span>
                          )}
                        </div>
                        <h3 className="font-bold text-base text-slate-900 truncate">{s.title}</h3>
                        {s.description && (
                          <p className="text-xs text-slate-600 line-clamp-2">{s.description}</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                        <span className="text-xs text-slate-600">
                          {s.onlineCount} online · {s.memberCount} joined
                        </span>
                        <div className="flex items-center gap-1.5">
                          {hasLocalAdmin && (
                            <button
                              type="button"
                              onClick={() => navigate(`/admin/${s.id}`)}
                              className="inline-flex items-center gap-1 px-3 py-2 min-h-10 sm:min-h-9 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold cursor-pointer"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              Admin
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => navigate(`/join/${s.id}`)}
                            className="px-3.5 py-2 min-h-10 sm:min-h-9 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                          >
                            Join
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )
        )}
      </main>
    </div>
  );
}
