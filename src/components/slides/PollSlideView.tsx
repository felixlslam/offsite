import { BarChart3, Check, Eye, EyeOff, Lock, Plus, RotateCcw, Trash2, Unlock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { SLIDE_THEMES, type PollSlide } from '../../../shared/types';
import { ConfirmDialog } from '../ConfirmDialog';

const OPTION_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ec4899', '#0ea5e9', '#8b5cf6'];

export function PollSlideView({
  slide,
  mode,
  currentMemberId,
  onChangeSlide,
  onVote,
  onPollControl,
}: {
  slide: PollSlide;
  mode: 'edit' | 'present' | 'member';
  currentMemberId?: string;
  onChangeSlide?: (next: PollSlide) => void;
  onVote?: (optionIds: string[]) => void;
  onPollControl?: (opts: {
    showResultsLive?: boolean;
    isLocked?: boolean;
    resetVotes?: boolean;
  }) => void;
}) {
  const theme = SLIDE_THEMES[slide.theme] ?? SLIDE_THEMES.light;
  const [confirmReset, setConfirmReset] = useState(false);
  const [voteFeedback, setVoteFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!voteFeedback) return;
    const t = setTimeout(() => setVoteFeedback(null), 2500);
    return () => clearTimeout(t);
  }, [voteFeedback]);

  // Compute vote counts
  const counts: Record<string, number> = {};
  for (const opt of slide.options) counts[opt.id] = 0;
  const totalVoters = Object.keys(slide.votes).length;
  let totalSelections = 0;
  for (const chosen of Object.values(slide.votes)) {
    for (const id of chosen) {
      if (counts[id] !== undefined) {
        counts[id] += 1;
        totalSelections += 1;
      }
    }
  }

  const myVotes = currentMemberId ? slide.votes[currentMemberId] ?? [] : [];

  const handleToggleOption = (optionId: string) => {
    if (mode !== 'member' || slide.isLocked || !onVote) return;
    const hadPriorVote = myVotes.length > 0;
    if (slide.allowMultiple) {
      const next = myVotes.includes(optionId)
        ? myVotes.filter((id) => id !== optionId)
        : [...myVotes, optionId];
      onVote(next);
    } else {
      onVote([optionId]);
    }
    setVoteFeedback(hadPriorVote ? 'Selection updated' : 'Vote recorded');
  };

  if (mode === 'edit' && onChangeSlide) {
    return (
      <div className="w-full h-full overflow-y-auto p-6 md:p-8 flex justify-center">
        <div className="w-full max-w-3xl bg-white rounded-3xl border border-slate-200 shadow-sm p-6 md:p-8 space-y-6 my-auto text-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold">Live Poll Editor</h2>
                <p className="text-xs text-slate-500">
                  {totalVoters} participant{totalVoters === 1 ? '' : 's'} voted
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onChangeSlide({ ...slide, showResultsLive: !slide.showResultsLive })
                }
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer ${
                  slide.showResultsLive
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                {slide.showResultsLive ? (
                  <Eye className="w-3.5 h-3.5" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5" />
                )}
                {slide.showResultsLive ? 'Results Visible' : 'Results Hidden'}
              </button>

              <button
                type="button"
                onClick={() => onChangeSlide({ ...slide, isLocked: !slide.isLocked })}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer ${
                  slide.isLocked
                    ? 'bg-amber-50 border-amber-200 text-amber-700'
                    : 'bg-slate-50 border-slate-200 text-slate-600'
                }`}
              >
                {slide.isLocked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                {slide.isLocked ? 'Voting Locked' : 'Voting Open'}
              </button>

              {onPollControl && totalVoters > 0 && (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Votes
                </button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="poll-question-input" className="block text-xs font-semibold text-slate-500 mb-1">
                Poll Question
              </label>
              <input
                id="poll-question-input"
                type="text"
                value={slide.question}
                onChange={(e) => onChangeSlide({ ...slide, question: e.target.value })}
                placeholder="Ask your audience a question..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>

            <div>
              <label htmlFor="poll-subtitle-input" className="block text-xs font-semibold text-slate-500 mb-1">
                Subtitle / Instructions (optional)
              </label>
              <input
                id="poll-subtitle-input"
                type="text"
                value={slide.description ?? ''}
                onChange={(e) => onChangeSlide({ ...slide, description: e.target.value })}
                placeholder="Helpful context for voters..."
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
              />
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-500">
                Poll Options ({slide.options.length})
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={slide.allowMultiple}
                  onChange={(e) =>
                    onChangeSlide({ ...slide, allowMultiple: e.target.checked })
                  }
                />
                Allow multiple selections
              </label>
            </div>

            {slide.options.map((opt, idx) => (
              <div key={opt.id} className="flex items-center gap-2.5">
                <input
                  type="color"
                  aria-label={`Option ${idx + 1} color`}
                  value={opt.color}
                  onChange={(e) => {
                    const options = slide.options.map((o) =>
                      o.id === opt.id ? { ...o, color: e.target.value } : o
                    );
                    onChangeSlide({ ...slide, options });
                  }}
                  className="w-9 h-9 rounded-lg border border-slate-200 cursor-pointer shrink-0"
                />
                <input
                  type="text"
                  aria-label={`Option ${idx + 1} text`}
                  value={opt.text}
                  onChange={(e) => {
                    const options = slide.options.map((o) =>
                      o.id === opt.id ? { ...o, text: e.target.value } : o
                    );
                    onChangeSlide({ ...slide, options });
                  }}
                  placeholder={`Option ${idx + 1}`}
                  className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                />
                <button
                  type="button"
                  disabled={slide.options.length <= 2}
                  aria-label={`Remove option ${idx + 1}`}
                  title="Remove option"
                  onClick={() =>
                    onChangeSlide({
                      ...slide,
                      options: slide.options.filter((o) => o.id !== opt.id),
                    })
                  }
                  className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                onChangeSlide({
                  ...slide,
                  options: [
                    ...slide.options,
                    {
                      id: crypto.randomUUID(),
                      text: `Option ${slide.options.length + 1}`,
                      color: OPTION_COLORS[slide.options.length % OPTION_COLORS.length],
                    },
                  ],
                })
              }
              className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Option
            </button>
          </div>
        </div>

        <ConfirmDialog
          open={confirmReset}
          title="Reset all poll votes?"
          description="All attendee votes on this poll will be cleared. This cannot be undone."
          confirmLabel="Reset Votes"
          tone="danger"
          onConfirm={() => {
            setConfirmReset(false);
            onPollControl?.({ resetVotes: true });
          }}
          onCancel={() => setConfirmReset(false)}
        />
      </div>
    );
  }

  // Member or Presenter Live View
  const showBars = mode === 'present' || slide.showResultsLive;
  const badgeAccent = theme.isDark
    ? 'bg-indigo-500/20 text-indigo-300 border-indigo-400/35'
    : 'bg-indigo-50 text-indigo-700 border-indigo-200';
  const lockBadgeAccent = theme.isDark
    ? 'bg-amber-500/20 text-amber-300'
    : 'bg-amber-100 text-amber-800';

  return (
    <div
      className={`w-full h-full overflow-y-auto p-6 md:p-10 flex flex-col justify-center ${theme.bgClass} ${theme.textClass}`}
    >
      <div className="w-full max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-bold uppercase tracking-wider ${badgeAccent}`}
          >
            <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
            Live Poll
          </div>
          <div className="flex items-center gap-2">
            {slide.isLocked && (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${lockBadgeAccent}`}
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                Voting Locked
              </span>
            )}
            <span
              className={`px-3 py-1 rounded-full text-xs font-semibold border ${theme.surfaceClass} ${theme.borderClass}`}
            >
              {totalVoters} {totalVoters === 1 ? 'vote' : 'votes'}
            </span>
          </div>
        </div>

        <div>
          <h2 className="text-2xl md:text-4xl font-extrabold tracking-tight leading-tight">
            {slide.question}
          </h2>
          {slide.description && (
            <p className={`mt-2 text-sm md:text-base ${theme.mutedTextClass}`}>
              {slide.description}
            </p>
          )}
          {mode === 'member' && !slide.isLocked && (
            <div className="mt-1.5 flex flex-wrap items-center gap-3">
              <p className={`text-xs font-medium ${theme.mutedTextClass}`}>
                {slide.allowMultiple
                  ? 'Select one or more options below.'
                  : 'Click an option to cast or change your vote.'}
              </p>
              {voteFeedback && (
                <span
                  role="status"
                  aria-live="polite"
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold animate-slide-in ${
                    theme.isDark
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  <Check className="w-3 h-3" aria-hidden="true" />
                  {voteFeedback}
                </span>
              )}
            </div>
          )}
        </div>

        {!showBars && mode === 'member' && (
          <div className="px-4 py-2.5 rounded-xl bg-slate-500/10 border border-slate-500/20 text-xs font-medium flex items-center gap-2">
            <EyeOff className="w-4 h-4 shrink-0" />
            <span>Results are hidden by the host until voting closes.</span>
          </div>
        )}

        <div className="space-y-3">
          {slide.options.map((opt) => {
            const count = counts[opt.id] ?? 0;
            const pct =
              totalSelections > 0 ? Math.round((count / totalSelections) * 100) : 0;
            const isSelected = myVotes.includes(opt.id);

            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={isSelected}
                disabled={mode !== 'member' || slide.isLocked}
                onClick={() => handleToggleOption(opt.id)}
                className={`relative w-full text-left rounded-2xl border p-4 md:p-5 overflow-hidden transition ${
                  theme.surfaceClass
                } ${
                  isSelected
                    ? 'border-indigo-500 ring-2 ring-indigo-500/40'
                    : theme.borderClass
                } ${
                  mode === 'member' && !slide.isLocked
                    ? 'hover:scale-[1.01] hover:border-indigo-400 cursor-pointer'
                    : 'cursor-default'
                }`}
              >
                {showBars && (
                  <div
                    className="absolute inset-y-0 left-0 transition-all duration-500 ease-out opacity-20"
                    style={{
                      width: `${pct}%`,
                      backgroundColor: opt.color,
                    }}
                  />
                )}

                <div className="relative z-10 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-4 h-4 rounded-full shrink-0 flex items-center justify-center"
                      style={{ backgroundColor: opt.color }}
                    >
                      {isSelected && <Check className="w-3 h-3 text-white stroke-[3]" />}
                    </span>
                    <span className="text-base md:text-lg font-bold break-words leading-snug">
                      {opt.text}
                    </span>
                  </div>

                  {showBars && (
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className={`text-xs font-medium ${theme.mutedTextClass}`}>
                        {count} {count === 1 ? 'vote' : 'votes'}
                      </span>
                      <span className="text-base md:text-lg font-extrabold tabular-nums">
                        {pct}%
                      </span>
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
