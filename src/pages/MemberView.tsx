import {
  ArrowLeft,
  Check,
  Loader2,
  MessageSquare,
  PenLine,
  Radio,
  Sparkles,
  UserCog,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
  AVATARS,
  type AnnotationStampKind,
  type AnnotationTool,
  type PublicSession,
} from '../../shared/types';
import { AnnotationOverlay } from '../components/annotations/AnnotationOverlay';
import { AnnotationToolbar } from '../components/annotations/AnnotationToolbar';
import { useAnnotations } from '../components/annotations/useAnnotations';
import { AvatarBadge } from '../components/AvatarBadge';
import { MembersStrip } from '../components/MembersStrip';
import { QAPanel } from '../components/QAPanel';
import { SlideRenderer } from '../components/slides/SlideRenderer';
import {
  fetchSession,
  getOrCreateMemberId,
  getSavedMember,
  saveMember,
  type SavedMemberProfile,
} from '../lib/api';
import { navigate } from '../lib/router';
import { getSocket } from '../lib/socket';

export function MemberView({ code }: { code: string }) {
  const [session, setSession] = useState<PublicSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [savedProfile, setSavedProfile] = useState<SavedMemberProfile | null>(() =>
    getSavedMember(code)
  );
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  // Login form state
  const [nameInput, setNameInput] = useState(() => savedProfile?.name ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [avatarInput, setAvatarInput] = useState(() => savedProfile?.avatarId ?? AVATARS[0].id);
  const [joining, setJoining] = useState(false);
  const [profileToast, setProfileToast] = useState(false);
  const [connStatus, setConnStatus] = useState<'connected' | 'reconnecting' | 'reconnected'>(
    'connected'
  );
  const wasDisconnectedRef = useRef(false);

  // Persistent Q&A drawer state (open by default on desktop/tablet, closed on mobile so lobby/slides stay visible)
  const [qaOpen, setQaOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 640 : true
  );
  const qaToggleRef = useRef<HTMLButtonElement>(null);
  const [annotateOpen, setAnnotateOpen] = useState(false);
  const [annotationTool, setAnnotationTool] = useState<AnnotationTool>('pen');
  const [annotationColor, setAnnotationColor] = useState('#0ea5e9');
  const [annotationWidth, setAnnotationWidth] = useState(6);
  const [annotationStamp, setAnnotationStamp] = useState<AnnotationStampKind>('check');
  const [annotationsVisible, setAnnotationsVisible] = useState(true);

  const liveSlideForHook = session
    ? session.slides[session.currentSlideIndex] ?? session.slides[0]
    : undefined;

  const annotations = useAnnotations({
    code,
    slideId: liveSlideForHook?.id ?? '',
    isPresenting: Boolean(session?.isPresenting && savedProfile && !isEditingProfile),
    role: 'member',
    currentMember: savedProfile ? { id: savedProfile.id, name: savedProfile.name } : undefined,
    initialAnnotations: session?.annotations,
    initialSettings: session?.annotationSettings,
  });

  useEffect(() => {
    if (!session?.isPresenting) {
      setAnnotateOpen(false);
      setAnnotationTool('mouse');
    }
  }, [session?.isPresenting]);

  useEffect(() => {
    if (!session?.isPresenting || !annotateOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const key = e.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      const target = e.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      if (key === 'y' || e.shiftKey) {
        annotations.redo();
      } else {
        annotations.undo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [session?.isPresenting, annotateOpen, annotations]);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetchSession(code)
      .then(({ session: s }) => {
        setSession(s);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Session not found');
        setLoading(false);
      });
  }, [code]);

  // Connect Socket.IO once profile is confirmed
  useEffect(() => {
    if (!savedProfile || isEditingProfile) return;
    const socket = getSocket();

    const joinRoom = () => {
      if (wasDisconnectedRef.current) {
        wasDisconnectedRef.current = false;
        setConnStatus('reconnected');
      } else {
        setConnStatus('connected');
      }
      socket.emit(
        'session:join',
        {
          code,
          role: 'member',
          member: savedProfile,
        },
        (resp: { ok: boolean; session?: PublicSession; error?: string }) => {
          if (resp.ok && resp.session) {
            setSession(resp.session);
            setError(null);
          } else if (resp.error) {
            setError(resp.error);
          }
        }
      );
    };

    const onDisconnect = () => {
      wasDisconnectedRef.current = true;
      setConnStatus('reconnecting');
    };

    const onReconnectAttempt = () => {
      wasDisconnectedRef.current = true;
      setConnStatus('reconnecting');
    };

    const onState = (next: PublicSession) => {
      if (next.id === code) {
        setSession(next);
      }
    };

    const onDeleted = () => {
      setError('This offsite session was ended and removed by the host.');
    };

    socket.on('connect', joinRoom);
    socket.on('disconnect', onDisconnect);
    socket.io.on('reconnect_attempt', onReconnectAttempt);
    socket.on('session:state', onState);
    socket.on('session:deleted', onDeleted);

    if (socket.connected) {
      joinRoom();
    }

    return () => {
      socket.off('connect', joinRoom);
      socket.off('disconnect', onDisconnect);
      socket.io.off('reconnect_attempt', onReconnectAttempt);
      socket.off('session:state', onState);
      socket.off('session:deleted', onDeleted);
    };
  }, [code, savedProfile, isEditingProfile]);

  useEffect(() => {
    if (connStatus !== 'reconnected') return;
    const t = setTimeout(() => setConnStatus('connected'), 2500);
    return () => clearTimeout(t);
  }, [connStatus]);

  useEffect(() => {
    if (!profileToast) return;
    const t = setTimeout(() => setProfileToast(false), 3000);
    return () => clearTimeout(t);
  }, [profileToast]);

  // Close mobile Q&A drawer on Escape and restore focus to trigger
  useEffect(() => {
    if (!qaOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && window.innerWidth < 640) {
        e.preventDefault();
        setQaOpen(false);
        qaToggleRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [qaOpen]);

  const handleLoginSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    if (!cleanName) {
      setNameError('Please enter your display name to join.');
      nameInputRef.current?.focus();
      return;
    }

    const wasEditing = isEditingProfile;
    const profile: SavedMemberProfile = {
      id: savedProfile?.id ?? getOrCreateMemberId(),
      name: cleanName.slice(0, 40),
      avatarId: avatarInput,
    };
    setNameError(null);
    setJoining(true);
    saveMember(code, profile);
    setSavedProfile(profile);
    setIsEditingProfile(false);
    setJoining(false);
    if (wasEditing) {
      setProfileToast(true);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div
          role="status"
          className="bg-white rounded-3xl border border-slate-200 shadow-sm px-8 py-7 flex flex-col items-center gap-3 text-center"
        >
          <Loader2 className="w-6 h-6 text-indigo-600 motion-safe:animate-spin" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-700">Loading session {code}…</p>
          <p className="text-xs text-slate-500">Connecting to the offsite room</p>
        </div>
      </div>
    );
  }

  if (error || !session) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-4 shadow-sm">
          <p className="text-lg font-extrabold text-slate-900">Unable to join {code}</p>
          <p className="text-sm text-slate-500">{error ?? 'Session could not be loaded.'}</p>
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

  // Member Login / Avatar Picker Page
  if (!savedProfile || isEditingProfile) {
    const onlineMembers = session.members.filter((m) => m.online);
    const selectedAvatarLabel = AVATARS.find((a) => a.id === avatarInput)?.label ?? 'Avatar';
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/40 to-amber-50/30 flex flex-col">
        <header className="max-w-4xl w-full mx-auto px-6 py-5 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setNameError(null);
              if (isEditingProfile && savedProfile) setIsEditingProfile(false);
              else navigate('/');
            }}
            className="inline-flex items-center gap-1.5 px-2.5 -ml-2 min-h-10 sm:min-h-9 rounded-lg text-sm font-semibold text-slate-600 hover:text-slate-900 hover:bg-white/60 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {isEditingProfile && savedProfile ? 'Back to Session' : 'Frontpage'}
          </button>
          <span className="font-mono text-xs font-bold px-3 py-1 rounded-full bg-white border border-slate-200 text-slate-700">
            Code: {session.id}
          </span>
        </header>

        <main className="flex-1 flex items-center justify-center px-6 pb-12">
          <div className="w-full max-w-xl bg-white rounded-3xl border border-slate-200 shadow-xl shadow-slate-200/50 p-7 sm:p-9 space-y-6">
            <div className="space-y-2 text-center">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold">
                <Sparkles className="w-3.5 h-3.5" />
                {session.isPresenting ? 'Session is Live' : 'Joining Offsite'}
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                {session.title}
              </h1>
              {session.description && (
                <p className="text-sm text-slate-600">{session.description}</p>
              )}
            </div>

            {onlineMembers.length > 0 && (
              <div className="flex items-center justify-center gap-2 flex-wrap py-2 px-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-xs font-semibold text-slate-600">In the room:</span>
                {onlineMembers.slice(0, 5).map((m) => (
                  <div
                    key={m.id}
                    className="inline-flex items-center gap-1.5 bg-white border border-slate-200 rounded-full pl-1 pr-2.5 py-0.5 text-xs font-medium text-slate-700"
                  >
                    <AvatarBadge avatarId={m.avatarId} size="xs" />
                    <span className="max-w-[90px] truncate">{m.name}</span>
                  </div>
                ))}
                {onlineMembers.length > 5 && (
                  <span className="text-xs font-semibold text-slate-600">
                    +{onlineMembers.length - 5} more
                  </span>
                )}
              </div>
            )}

            <form onSubmit={handleLoginSubmit} noValidate className="space-y-6">
              {/* Live Badge Preview + Name */}
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <AvatarBadge avatarId={avatarInput} size="xl" online />
                  <span className="text-[11px] font-semibold text-slate-600">
                    {selectedAvatarLabel}
                  </span>
                </div>
                <div className="flex-1 w-full">
                  <label
                    htmlFor="member-display-name"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5"
                  >
                    Your Display Name
                  </label>
                  <input
                    ref={nameInputRef}
                    id="member-display-name"
                    name="displayName"
                    type="text"
                    required
                    maxLength={40}
                    autoComplete="name"
                    enterKeyHint="done"
                    aria-invalid={Boolean(nameError)}
                    aria-describedby={nameError ? 'member-name-error' : undefined}
                    value={nameInput}
                    onChange={(e) => {
                      setNameInput(e.target.value);
                      if (nameError) setNameError(null);
                    }}
                    placeholder="Type your name..."
                    autoFocus
                    className={`w-full rounded-2xl border bg-slate-50/70 px-4 py-3 text-base font-semibold focus:bg-white focus:outline-none focus:ring-2 ${
                      nameError
                        ? 'border-rose-400 focus:ring-rose-500/30 focus:border-rose-500'
                        : 'border-slate-200 focus:ring-indigo-500/30 focus:border-indigo-400'
                    }`}
                  />
                  {nameError && (
                    <p id="member-name-error" role="alert" className="mt-1.5 text-xs font-semibold text-rose-600">
                      {nameError}
                    </p>
                  )}
                </div>
              </div>

              {/* 16-Avatar Picker Grid */}
              <fieldset>
                <legend className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2.5">
                  Choose Your Avatar
                </legend>
                <div role="radiogroup" aria-label="Avatar choices" className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
                  {AVATARS.map((av) => {
                    const selected = avatarInput === av.id;
                    return (
                      <button
                        key={av.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => setAvatarInput(av.id)}
                        title={av.label}
                        aria-label={`Select ${av.label} avatar`}
                        className={`relative p-2 min-h-11 rounded-2xl border flex items-center justify-center transition cursor-pointer ${
                          selected
                            ? 'border-indigo-600 bg-indigo-50 ring-2 ring-indigo-500/30 scale-105'
                            : 'border-slate-200 hover:border-indigo-300 bg-white'
                        }`}
                      >
                        <AvatarBadge avatarId={av.id} size="md" />
                        {selected && (
                          <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <button
                type="submit"
                disabled={joining}
                className="w-full py-3.5 min-h-11 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold text-base shadow-lg shadow-indigo-500/25 transition cursor-pointer"
              >
                {isEditingProfile ? 'Save Profile & Return' : 'Join Offsite Room'}
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  // Live Member Screen
  const socket = getSocket();
  const currentSlide = session.slides[session.currentSlideIndex] ?? session.slides[0];
  const progressPct =
    session.isPresenting && session.slides.length > 0
      ? ((session.currentSlideIndex + 1) / session.slides.length) * 100
      : 0;

  return (
    <div className="h-screen flex flex-col bg-slate-100 overflow-hidden">
      {/* Top Bar with Joined Members on Top-Right Corner */}
      <header className="relative h-14 px-3 sm:px-5 bg-white border-b border-slate-200 flex items-center justify-between gap-2 sm:gap-3 shrink-0 z-30">
        {session.isPresenting && (
          <div
            aria-hidden="true"
            className="absolute bottom-0 left-0 h-0.5 bg-indigo-600 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        )}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => navigate('/')}
            title="Leave session"
            aria-label="Leave session"
            className="p-2 min-w-11 min-h-11 sm:min-w-9 sm:min-h-9 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer shrink-0 inline-flex items-center justify-center"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <h1 className="text-sm font-extrabold text-slate-900 truncate min-w-0">
                {session.title}
              </h1>
              {session.isPresenting ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold shrink-0 whitespace-nowrap">
                  <Radio className="w-3 h-3 animate-pulse" aria-hidden="true" />
                  <span className="hidden sm:inline">Live · Slide </span>
                  <span>
                    {session.currentSlideIndex + 1}/{session.slides.length}
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[11px] font-bold shrink-0">
                  Lobby
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Top-Right Hand Corner: Joined Members + Profile + Q&A Toggle */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <MembersStrip members={session.members} currentMemberId={savedProfile.id} />

          <button
            type="button"
            onClick={() => {
              setNameInput(savedProfile.name);
              setAvatarInput(savedProfile.avatarId);
              setNameError(null);
              setIsEditingProfile(true);
            }}
            title="Switch Name or Avatar"
            aria-label="Switch Name or Avatar"
            className="inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 min-h-10 sm:min-h-9 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <AvatarBadge avatarId={savedProfile.avatarId} size="xs" />
            <UserCog className="w-3.5 h-3.5 text-slate-500" />
          </button>

          {session.isPresenting && (
            <button
              type="button"
              aria-label="Toggle annotation tools"
              aria-pressed={annotateOpen}
              onClick={() => {
                setAnnotateOpen((prev) => {
                  const next = !prev;
                  if (next) {
                    setAnnotationTool(
                      annotations.settings.allowMemberAnnotations ? 'pen' : 'mouse'
                    );
                  } else {
                    setAnnotationTool('mouse');
                  }
                  return next;
                });
              }}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-w-11 min-h-11 sm:min-w-0 sm:min-h-9 rounded-xl text-xs font-bold border transition cursor-pointer shrink-0 ${
                annotateOpen
                  ? 'bg-indigo-600 border-indigo-600 text-white'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Annotate</span>
              {annotations.items.length > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[11px] ${
                    annotateOpen ? 'bg-white/20 text-white' : 'bg-indigo-50 text-indigo-700'
                  }`}
                >
                  {annotations.items.length}
                </span>
              )}
            </button>
          )}

          <button
            ref={qaToggleRef}
            type="button"
            aria-expanded={qaOpen}
            aria-label={`Toggle Q&A panel (${session.questions.length} questions)`}
            onClick={() => setQaOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-10 sm:min-h-9 rounded-xl text-xs font-bold border transition cursor-pointer ${
              qaOpen
                ? 'bg-indigo-600 border-indigo-600 text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Q&amp;A</span>
            <span
              className={`px-1.5 py-0.2 rounded-full text-[11px] ${
                qaOpen ? 'bg-white/20 text-white' : 'bg-indigo-50 text-indigo-700'
              }`}
            >
              {session.questions.length}
            </span>
          </button>
        </div>
      </header>

      {/* Live Socket Connection Status Banner */}
      {connStatus !== 'connected' && (
        <div
          role="status"
          aria-live="polite"
          className={`px-4 py-1.5 text-xs font-semibold flex items-center justify-center gap-2 shrink-0 ${
            connStatus === 'reconnecting'
              ? 'bg-amber-100 text-amber-900 border-b border-amber-200'
              : 'bg-emerald-100 text-emerald-900 border-b border-emerald-200'
          }`}
        >
          {connStatus === 'reconnecting' ? (
            <>
              <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Connection lost — reconnecting…</span>
            </>
          ) : (
            <>
              <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Back online — synced</span>
            </>
          )}
        </div>
      )}

      {/* Main Stage + Persistent Q&A Side Panel */}
      <div className="flex-1 flex min-h-0 relative">
        <main className="flex-1 min-w-0 p-3 sm:p-6 flex items-center justify-center overflow-hidden">
          {!session.isPresenting ? (
            <div className="max-w-lg w-full bg-white rounded-3xl border border-slate-200 shadow-lg p-8 text-center space-y-5 animate-slide-in">
              <div className="w-16 h-16 rounded-3xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto">
                <Sparkles className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-extrabold text-slate-900">
                  You&apos;re in, {savedProfile.name}!
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Waiting for the host to start presenting. Slides, live polls, and check-ins will
                  appear here automatically in real time.
                </p>
              </div>
              <div className="pt-2 space-y-3">
                <p className="text-xs font-medium text-slate-500">
                  Meanwhile, feel free to drop early questions or upvote teammates in the Q&amp;A
                  panel.
                </p>
                {!qaOpen && (
                  <button
                    type="button"
                    onClick={() => setQaOpen(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 min-h-10 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold transition cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                    Open Q&amp;A Panel
                  </button>
                )}
              </div>
            </div>
          ) : currentSlide ? (
            <div className="w-full h-full flex items-center justify-center">
              {currentSlide.type === 'content' ? (
                <SlideRenderer
                  slide={currentSlide}
                  mode="member"
                  annotationOverlay={
                    <AnnotationOverlay
                      slideId={currentSlide.id}
                      items={annotations.items}
                      drafts={annotations.drafts}
                      lasers={annotations.lasers}
                      recentBadges={annotations.recentBadges}
                      visible={annotationsVisible}
                      active={annotateOpen && annotationTool !== 'mouse' && annotations.canAnnotate}
                      tool={annotationTool}
                      color={annotationColor}
                      strokeWidth={annotationWidth}
                      stamp={annotationStamp}
                      role="member"
                      myAuthorId={annotations.myAuthorId}
                      myAuthorName={annotations.myAuthorName}
                      showAnnotatorNames={annotations.settings.showAnnotatorNames}
                      logicalSize={{ width: 1280, height: 720 }}
                      onAdd={annotations.addAnnotation}
                      onUpdate={annotations.updateAnnotation}
                      onDelete={annotations.deleteAnnotation}
                      onDraft={annotations.emitDraft}
                      onLaser={annotations.emitLaser}
                    />
                  }
                />
              ) : (
                <div className="relative w-full h-full max-w-5xl rounded-3xl overflow-hidden shadow-xl border border-slate-200/80 bg-white">
                  <SlideRenderer
                    slide={currentSlide}
                    mode="member"
                    questions={session.questions}
                    members={session.members}
                    currentMemberId={savedProfile.id}
                    onVotePoll={(slideId, optionIds) =>
                      socket.emit('member:votePoll', {
                        code,
                        slideId,
                        memberId: savedProfile.id,
                        optionIds,
                      })
                    }
                    onSubmitFeedback={(slideId, answers) =>
                      socket.emit('member:submitFeedback', {
                        code,
                        slideId,
                        memberId: savedProfile.id,
                        memberName: savedProfile.name,
                        avatarId: savedProfile.avatarId,
                        answers,
                      })
                    }
                    onToggleQAVote={(questionId) =>
                      socket.emit('qa:toggleVote', {
                        code,
                        questionId,
                        memberId: savedProfile.id,
                      })
                    }
                  />
                  <AnnotationOverlay
                    slideId={currentSlide.id}
                    items={annotations.items}
                    drafts={annotations.drafts}
                    lasers={annotations.lasers}
                    recentBadges={annotations.recentBadges}
                    visible={annotationsVisible}
                    active={annotateOpen && annotationTool !== 'mouse' && annotations.canAnnotate}
                    tool={annotationTool}
                    color={annotationColor}
                    strokeWidth={annotationWidth}
                    stamp={annotationStamp}
                    role="member"
                    myAuthorId={annotations.myAuthorId}
                    myAuthorName={annotations.myAuthorName}
                    showAnnotatorNames={annotations.settings.showAnnotatorNames}
                    onAdd={annotations.addAnnotation}
                    onUpdate={annotations.updateAnnotation}
                    onDelete={annotations.deleteAnnotation}
                    onDraft={annotations.emitDraft}
                    onLaser={annotations.emitLaser}
                  />
                </div>
              )}
            </div>
          ) : null}
        </main>

        {/* Persistent Q&A Panel */}
        {qaOpen && (
          <>
            <div
              aria-hidden="true"
              onClick={() => setQaOpen(false)}
              className="sm:hidden fixed inset-0 bg-slate-900/40 backdrop-blur-[1px] z-10"
            />
            <aside className="w-full sm:w-80 lg:w-96 border-l border-slate-200 bg-white shrink-0 flex flex-col absolute sm:static inset-y-0 right-0 z-20 shadow-2xl sm:shadow-none">
              <div className="sm:hidden flex items-center justify-between px-4 py-2 border-b border-slate-100 bg-slate-50">
                <span className="text-xs font-bold text-slate-600">Close Q&amp;A</span>
                <button
                  type="button"
                  aria-label="Close Q&A panel"
                  title="Close Q&A panel"
                  onClick={() => {
                    setQaOpen(false);
                    qaToggleRef.current?.focus();
                  }}
                  className="p-2 min-w-11 min-h-11 rounded-lg hover:bg-slate-200 cursor-pointer inline-flex items-center justify-center"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <QAPanel
                questions={session.questions}
                currentMemberId={savedProfile.id}
                onAsk={(text) =>
                  socket.emit('qa:ask', {
                    code,
                    memberId: savedProfile.id,
                    memberName: savedProfile.name,
                    avatarId: savedProfile.avatarId,
                    text,
                  })
                }
                onToggleVote={(questionId) =>
                  socket.emit('qa:toggleVote', {
                    code,
                    questionId,
                    memberId: savedProfile.id,
                  })
                }
              />
            </aside>
          </>
        )}

        {profileToast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-slate-900/95 text-white text-xs font-semibold shadow-xl border border-white/15 animate-slide-in"
          >
            <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            <span>Profile updated</span>
          </div>
        )}

        {session.isPresenting && annotateOpen && (
          <AnnotationToolbar
            role="member"
            tool={annotationTool}
            color={annotationColor}
            strokeWidth={annotationWidth}
            stamp={annotationStamp}
            visible={annotationsVisible}
            canAnnotate={annotations.canAnnotate}
            canUndo={annotations.canUndo}
            canRedo={annotations.canRedo}
            settings={annotations.settings}
            announcement={annotations.announcement}
            onSelectTool={setAnnotationTool}
            onSelectColor={setAnnotationColor}
            onSelectStrokeWidth={setAnnotationWidth}
            onSelectStamp={setAnnotationStamp}
            onToggleVisible={() => setAnnotationsVisible((v) => !v)}
            onUndo={annotations.undo}
            onRedo={annotations.redo}
            onClear={annotations.clearAnnotations}
            onUpdateSettings={annotations.updateSettings}
            onClose={() => {
              setAnnotateOpen(false);
              setAnnotationTool('mouse');
            }}
          />
        )}
      </div>
    </div>
  );
}
