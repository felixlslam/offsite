import {
  ArrowLeft,
  Check,
  MessageSquare,
  Radio,
  Sparkles,
  UserCog,
  X,
} from 'lucide-react';
import { type FormEvent, useEffect, useState } from 'react';
import { AVATARS, type PublicSession } from '../../shared/types';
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
  const [avatarInput, setAvatarInput] = useState(() => savedProfile?.avatarId ?? AVATARS[0].id);
  const [joining, setJoining] = useState(false);

  // Persistent Q&A drawer state
  const [qaOpen, setQaOpen] = useState(true);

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

    const onState = (next: PublicSession) => {
      if (next.id === code) {
        setSession(next);
      }
    };

    const onDeleted = () => {
      setError('This offsite session was ended and removed by the host.');
    };

    socket.on('connect', joinRoom);
    socket.on('session:state', onState);
    socket.on('session:deleted', onDeleted);

    if (socket.connected) {
      joinRoom();
    }

    return () => {
      socket.off('connect', joinRoom);
      socket.off('session:state', onState);
      socket.off('session:deleted', onDeleted);
    };
  }, [code, savedProfile, isEditingProfile]);

  const handleLoginSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    if (!cleanName) return;

    const profile: SavedMemberProfile = {
      id: savedProfile?.id ?? getOrCreateMemberId(),
      name: cleanName.slice(0, 40),
      avatarId: avatarInput,
    };
    setJoining(true);
    saveMember(code, profile);
    setSavedProfile(profile);
    setIsEditingProfile(false);
    setJoining(false);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500 text-sm font-medium">
        Loading session {code}...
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
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-indigo-50/40 to-amber-50/30 flex flex-col">
        <header className="max-w-4xl w-full mx-auto px-6 py-5 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              if (isEditingProfile && savedProfile) setIsEditingProfile(false);
              else navigate('/');
            }}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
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
                <p className="text-sm text-slate-500">{session.description}</p>
              )}
            </div>

            {onlineMembers.length > 0 && (
              <div className="flex items-center justify-center gap-2 flex-wrap py-2 px-3 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-xs font-semibold text-slate-500">In the room:</span>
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
                  <span className="text-xs font-semibold text-slate-500">
                    +{onlineMembers.length - 5} more
                  </span>
                )}
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-6">
              {/* Live Badge Preview + Name */}
              <div className="flex flex-col sm:flex-row items-center gap-4">
                <AvatarBadge avatarId={avatarInput} size="xl" online />
                <div className="flex-1 w-full">
                  <label
                    htmlFor="member-display-name"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5"
                  >
                    Your Display Name
                  </label>
                  <input
                    id="member-display-name"
                    name="displayName"
                    type="text"
                    required
                    maxLength={40}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Type your name..."
                    autoFocus
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-base font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
                  />
                </div>
              </div>

              {/* 16-Avatar Picker Grid */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                  Choose Your Avatar
                </label>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
                  {AVATARS.map((av) => {
                    const selected = avatarInput === av.id;
                    return (
                      <button
                        key={av.id}
                        type="button"
                        onClick={() => setAvatarInput(av.id)}
                        title={av.label}
                        aria-label={`Select ${av.label} avatar`}
                        className={`relative p-2 rounded-2xl border flex items-center justify-center transition cursor-pointer ${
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
              </div>

              <button
                type="submit"
                disabled={!nameInput.trim() || joining}
                className="w-full py-3.5 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold text-base shadow-lg shadow-indigo-500/25 transition cursor-pointer"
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

  return (
    <div className="h-screen flex flex-col bg-slate-100 overflow-hidden">
      {/* Top Bar with Joined Members on Top-Right Corner */}
      <header className="h-14 px-3 sm:px-5 bg-white border-b border-slate-200 flex items-center justify-between gap-2 sm:gap-3 shrink-0 z-30">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => navigate('/')}
            title="Leave session"
            aria-label="Leave session"
            className="p-2 min-w-9 min-h-9 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer shrink-0 inline-flex items-center justify-center"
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
                  <Radio className="w-3 h-3 animate-pulse" />
                  <span className="hidden sm:inline">Live · </span>Slide {session.currentSlideIndex + 1}/{session.slides.length}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[11px] font-bold shrink-0">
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
              setIsEditingProfile(true);
            }}
            title="Switch Name or Avatar"
            aria-label="Switch Name or Avatar"
            className="inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 min-h-9 rounded-full border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <AvatarBadge avatarId={savedProfile.avatarId} size="xs" />
            <UserCog className="w-3.5 h-3.5 text-slate-500" />
          </button>

          <button
            type="button"
            onClick={() => setQaOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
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
                <p className="text-sm text-slate-500 leading-relaxed">
                  Waiting for the host to start presenting. Slides, live polls, and check-ins will
                  appear here automatically in real time.
                </p>
              </div>
              <div className="pt-2 text-xs font-medium text-slate-400">
                Meanwhile, feel free to drop early questions or upvote teammates in the Q&amp;A
                panel.
              </div>
            </div>
          ) : currentSlide ? (
            <div className="w-full h-full flex items-center justify-center">
              {currentSlide.type === 'content' ? (
                <SlideRenderer slide={currentSlide} mode="member" />
              ) : (
                <div className="w-full h-full max-w-5xl rounded-3xl overflow-hidden shadow-xl border border-slate-200/80 bg-white">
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
                </div>
              )}
            </div>
          ) : null}
        </main>

        {/* Persistent Q&A Panel */}
        {qaOpen && (
          <aside className="w-full sm:w-80 lg:w-96 border-l border-slate-200 bg-white shrink-0 flex flex-col absolute sm:static inset-y-0 right-0 z-20 shadow-2xl sm:shadow-none">
            <div className="sm:hidden flex items-center justify-between px-4 py-2 border-b border-slate-100 bg-slate-50">
              <span className="text-xs font-bold text-slate-500">Close Q&amp;A</span>
              <button
                type="button"
                onClick={() => setQaOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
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
        )}
      </div>
    </div>
  );
}
