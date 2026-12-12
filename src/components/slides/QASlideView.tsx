import { CheckCircle2, MessageSquare, Pin, ThumbsUp } from 'lucide-react';
import { SLIDE_THEMES, type QAQuestion, type QASlide } from '../../../shared/types';
import { AvatarBadge } from '../AvatarBadge';

export function QASlideView({
  slide,
  questions,
  mode,
  currentMemberId,
  onChangeSlide,
  onToggleVote,
  onAdminAction,
}: {
  slide: QASlide;
  questions: QAQuestion[];
  mode: 'edit' | 'present' | 'member';
  currentMemberId?: string;
  onChangeSlide?: (next: QASlide) => void;
  onToggleVote?: (questionId: string) => void;
  onAdminAction?: (
    questionId: string,
    action: 'pin' | 'unpin' | 'toggleAnswered' | 'delete'
  ) => void;
}) {
  const theme = SLIDE_THEMES[slide.theme] ?? SLIDE_THEMES.dark;

  const pinned = questions.find((q) => q.pinned) ?? null;
  const others = [...questions]
    .filter((q) => q.id !== pinned?.id)
    .sort((a, b) => b.upvotes.length - a.upvotes.length || b.createdAt - a.createdAt);

  if (mode === 'edit' && onChangeSlide) {
    return (
      <div className="w-full h-full overflow-y-auto p-6 md:p-8 flex justify-center">
        <div className="w-full max-w-2xl bg-white rounded-3xl border border-slate-200 shadow-sm p-6 md:p-8 space-y-5 my-auto text-slate-900">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">Q&amp;A Spotlight Slide</h2>
              <p className="text-xs text-slate-500">
                Displays the pinned question and top audience questions on the main stage.
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="qa-slide-title" className="block text-xs font-semibold text-slate-500 mb-1">Slide Title</label>
            <input
              id="qa-slide-title"
              type="text"
              value={slide.title}
              onChange={(e) => onChangeSlide({ ...slide, title: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold"
            />
          </div>

          <div>
            <label htmlFor="qa-slide-prompt" className="block text-xs font-semibold text-slate-500 mb-1">
              Main Stage Prompt
            </label>
            <input
              id="qa-slide-prompt"
              type="text"
              value={slide.prompt}
              onChange={(e) => onChangeSlide({ ...slide, prompt: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base font-semibold"
            />
          </div>

          <div>
            <label htmlFor="qa-slide-subtitle" className="block text-xs font-semibold text-slate-500 mb-1">
              Subtitle (optional)
            </label>
            <input
              id="qa-slide-subtitle"
              type="text"
              value={slide.subtitle ?? ''}
              onChange={(e) => onChangeSlide({ ...slide, subtitle: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600">
            <strong>Tip:</strong> Use the Q&amp;A tab in the right sidebar to pin any audience
            question onto this spotlight slide during your presentation.
          </div>
        </div>
      </div>
    );
  }

  const badgeClass = theme.isDark
    ? 'bg-indigo-500/20 text-indigo-300 border-indigo-400/30'
    : 'bg-indigo-50 text-indigo-700 border-indigo-200';
  const answeredBadgeClass = theme.isDark
    ? 'bg-emerald-500/20 text-emerald-300'
    : 'bg-emerald-100 text-emerald-800';

  return (
    <div
      className={`w-full h-full overflow-y-auto p-6 md:p-10 ${theme.bgClass} ${theme.textClass}`}
    >
      <div className="w-full max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-bold uppercase tracking-wider ${badgeClass}`}
          >
            <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
            Q&amp;A Spotlight
          </div>
          <span
            className={`px-3 py-1 rounded-full text-xs font-semibold border ${theme.surfaceClass} ${theme.borderClass}`}
          >
            {questions.length} {questions.length === 1 ? 'question' : 'questions'}
          </span>
        </div>

        <div>
          <h2 className="text-2xl md:text-4xl font-extrabold tracking-tight">{slide.prompt}</h2>
          {slide.subtitle && (
            <p className={`mt-1.5 text-sm md:text-base ${theme.mutedTextClass}`}>
              {slide.subtitle}
            </p>
          )}
        </div>

        {/* Pinned Hero Question */}
        {pinned ? (
          <div className="rounded-3xl border-2 border-indigo-400/70 bg-indigo-600/15 p-6 md:p-8 shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <AvatarBadge avatarId={pinned.avatarId} size="md" />
                <div>
                  <p className="font-bold text-base">{pinned.memberName}</p>
                  <p className={`text-xs ${theme.mutedTextClass}`}>Spotlight Question</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-500 text-white text-xs font-bold">
                  <Pin className="w-3 h-3" />
                  Pinned
                </span>
                {pinned.answered && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500 text-white text-xs font-bold">
                    <CheckCircle2 className="w-3 h-3" />
                    Answered
                  </span>
                )}
              </div>
            </div>

            <p className="text-xl md:text-3xl font-bold leading-snug">{pinned.text}</p>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <button
                type="button"
                disabled={!onToggleVote || !currentMemberId}
                onClick={() => onToggleVote?.(pinned.id)}
                className={`inline-flex items-center gap-2 px-4 py-1.5 min-h-9 whitespace-nowrap shrink-0 rounded-full text-sm font-bold border transition ${
                  currentMemberId && pinned.upvotes.includes(currentMemberId)
                    ? 'bg-indigo-500 border-indigo-400 text-white cursor-pointer'
                    : `${theme.surfaceClass} ${theme.borderClass} ${
                        onToggleVote && currentMemberId ? 'cursor-pointer hover:border-indigo-400' : ''
                      }`
                }`}
              >
                <ThumbsUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{pinned.upvotes.length} {pinned.upvotes.length === 1 ? 'vote' : 'votes'}</span>
              </button>

              {mode === 'present' && onAdminAction && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onAdminAction(pinned.id, 'toggleAnswered')}
                    className="px-3 py-1.5 min-h-9 whitespace-nowrap rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-semibold cursor-pointer"
                  >
                    {pinned.answered ? 'Mark Unanswered' : 'Mark Answered'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onAdminAction(pinned.id, 'unpin')}
                    className="px-3 py-1.5 min-h-9 whitespace-nowrap rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
                  >
                    Unpin
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div
            className={`rounded-2xl border border-dashed p-6 text-center ${theme.borderClass} ${theme.surfaceClass}`}
          >
            <p className={`text-sm font-medium ${theme.mutedTextClass}`}>
              No question pinned yet — top audience questions appear below.
            </p>
          </div>
        )}

        {/* Top Audience Questions Grid */}
        {others.length > 0 && (
          <div className="grid sm:grid-cols-2 gap-3.5">
            {others.slice(0, 6).map((q) => {
              const voted = currentMemberId ? q.upvotes.includes(currentMemberId) : false;
              return (
                <div
                  key={q.id}
                  className={`rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
                    theme.surfaceClass
                  } ${theme.borderClass} ${q.answered ? 'opacity-65' : ''}`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <AvatarBadge avatarId={q.avatarId} size="xs" />
                        <span className="text-xs font-bold truncate">{q.memberName}</span>
                      </div>
                      {q.answered && (
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${answeredBadgeClass}`}>
                          Answered
                        </span>
                      )}
                    </div>
                    <p className="text-sm md:text-base font-medium leading-relaxed">{q.text}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={!onToggleVote || !currentMemberId}
                      aria-pressed={voted}
                      aria-label={`Upvote question (${q.upvotes.length} ${q.upvotes.length === 1 ? 'vote' : 'votes'})`}
                      onClick={() => onToggleVote?.(q.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 min-h-10 sm:min-h-9 min-w-[52px] justify-center whitespace-nowrap rounded-full text-xs font-bold border transition ${
                        voted
                          ? 'bg-indigo-500 border-indigo-400 text-white cursor-pointer'
                          : `${theme.borderClass} ${
                              onToggleVote && currentMemberId
                                ? 'cursor-pointer hover:border-indigo-400'
                                : ''
                            }`
                      }`}
                    >
                      <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{q.upvotes.length}</span>
                    </button>

                    {mode === 'present' && onAdminAction && (
                      <button
                        type="button"
                        onClick={() => onAdminAction(q.id, 'pin')}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-10 sm:min-h-9 whitespace-nowrap rounded-lg text-xs font-semibold cursor-pointer ${
                          theme.isDark
                            ? 'bg-indigo-500/20 hover:bg-indigo-500/35 text-indigo-300'
                            : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700'
                        }`}
                      >
                        <Pin className="w-3 h-3" aria-hidden="true" />
                        Spotlight
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
