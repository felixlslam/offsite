import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ClipboardList,
  Eye,
  EyeOff,
  Lock,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  SLIDE_THEMES,
  type FeedbackQuestion,
  type FeedbackQuestionKind,
  type FeedbackSlide,
} from '../../../shared/types';
import { AvatarBadge } from '../AvatarBadge';

export function FeedbackSlideView({
  slide,
  mode,
  currentMemberId,
  onChangeSlide,
  onSubmitFeedback,
  onFeedbackControl,
}: {
  slide: FeedbackSlide;
  mode: 'edit' | 'present' | 'member';
  currentMemberId?: string;
  onChangeSlide?: (next: FeedbackSlide) => void;
  onSubmitFeedback?: (answers: Record<string, string | number>) => void;
  onFeedbackControl?: (opts: {
    showResultsLive?: boolean;
    isLocked?: boolean;
    resetResponses?: boolean;
  }) => void;
}) {
  const theme = SLIDE_THEMES[slide.theme] ?? SLIDE_THEMES.light;
  const existingSubmission = currentMemberId ? slide.responses[currentMemberId] : undefined;

  const [draftAnswers, setDraftAnswers] = useState<Record<string, string | number>>(
    existingSubmission?.answers ?? {}
  );
  const [justSaved, setJustSaved] = useState(false);
  const [memberTab, setMemberTab] = useState<'form' | 'results'>('form');

  useEffect(() => {
    setDraftAnswers(existingSubmission?.answers ?? {});
  }, [slide.id, existingSubmission]);

  const submissions = Object.values(slide.responses);

  if (mode === 'edit' && onChangeSlide) {
    const addQuestion = (kind: FeedbackQuestionKind) => {
      const nextQ: FeedbackQuestion = {
        id: crypto.randomUUID(),
        prompt:
          kind === 'rating'
            ? 'Rate your experience (1–5)'
            : kind === 'choice'
              ? 'Which option resonates most?'
              : 'Share your thoughts or suggestions',
        kind,
        maxRating: kind === 'rating' ? 5 : undefined,
        options: kind === 'choice' ? ['Option A', 'Option B', 'Option C'] : undefined,
      };
      onChangeSlide({ ...slide, questions: [...slide.questions, nextQ] });
    };

    return (
      <div className="w-full h-full overflow-y-auto p-6 md:p-8 flex justify-center">
        <div className="w-full max-w-3xl bg-white rounded-3xl border border-slate-200 shadow-sm p-6 md:p-8 space-y-6 my-auto text-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <ClipboardList className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold">Feedback Question Set Editor</h2>
                <p className="text-xs text-slate-500">
                  {submissions.length} response{submissions.length === 1 ? '' : 's'} collected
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
                {slide.isLocked ? 'Locked' : 'Open'}
              </button>

              {onFeedbackControl && submissions.length > 0 && (
                <button
                  type="button"
                  onClick={() => onFeedbackControl({ resetResponses: true })}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Clear Responses
                </button>
              )}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">
                Slide Title
              </label>
              <input
                type="text"
                value={slide.title}
                onChange={(e) => onChangeSlide({ ...slide, title: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1">
                Description
              </label>
              <input
                type="text"
                value={slide.description ?? ''}
                onChange={(e) => onChangeSlide({ ...slide, description: e.target.value })}
                placeholder="Instructions for attendees..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-3">
            {slide.questions.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-400">Q{idx + 1}</span>
                    <select
                      value={q.kind}
                      onChange={(e) => {
                        const kind = e.target.value as FeedbackQuestionKind;
                        const questions = slide.questions.map((item) =>
                          item.id === q.id
                            ? {
                                ...item,
                                kind,
                                maxRating: kind === 'rating' ? 5 : undefined,
                                options:
                                  kind === 'choice'
                                    ? item.options?.length
                                      ? item.options
                                      : ['Option A', 'Option B']
                                    : undefined,
                              }
                            : item
                        );
                        onChangeSlide({ ...slide, questions });
                      }}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold"
                    >
                      <option value="rating">1–5 Star Rating</option>
                      <option value="choice">Multiple Choice</option>
                      <option value="text">Open Text</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => {
                        const questions = [...slide.questions];
                        [questions[idx - 1], questions[idx]] = [
                          questions[idx],
                          questions[idx - 1],
                        ];
                        onChangeSlide({ ...slide, questions });
                      }}
                      className="p-1.5 rounded-lg hover:bg-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === slide.questions.length - 1}
                      onClick={() => {
                        const questions = [...slide.questions];
                        [questions[idx + 1], questions[idx]] = [
                          questions[idx],
                          questions[idx + 1],
                        ];
                        onChangeSlide({ ...slide, questions });
                      }}
                      className="p-1.5 rounded-lg hover:bg-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={slide.questions.length <= 1}
                      onClick={() =>
                        onChangeSlide({
                          ...slide,
                          questions: slide.questions.filter((item) => item.id !== q.id),
                        })
                      }
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={q.prompt}
                  onChange={(e) => {
                    const questions = slide.questions.map((item) =>
                      item.id === q.id ? { ...item, prompt: e.target.value } : item
                    );
                    onChangeSlide({ ...slide, questions });
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium"
                />

                {q.kind === 'choice' && (
                  <div className="space-y-1.5 pl-2">
                    {(q.options ?? []).map((opt, oIdx) => (
                      <div key={oIdx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => {
                            const nextOpts = (q.options ?? []).map((o, i) =>
                              i === oIdx ? e.target.value : o
                            );
                            const questions = slide.questions.map((item) =>
                              item.id === q.id ? { ...item, options: nextOpts } : item
                            );
                            onChangeSlide({ ...slide, questions });
                          }}
                          className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          disabled={(q.options?.length ?? 0) <= 2}
                          onClick={() => {
                            const nextOpts = (q.options ?? []).filter((_, i) => i !== oIdx);
                            const questions = slide.questions.map((item) =>
                              item.id === q.id ? { ...item, options: nextOpts } : item
                            );
                            onChangeSlide({ ...slide, questions });
                          }}
                          className="p-1 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        const nextOpts = [
                          ...(q.options ?? []),
                          `Option ${(q.options?.length ?? 0) + 1}`,
                        ];
                        const questions = slide.questions.map((item) =>
                          item.id === q.id ? { ...item, options: nextOpts } : item
                        );
                        onChangeSlide({ ...slide, questions });
                      }}
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                    >
                      + Add Choice
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => addQuestion('rating')}
              className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add 1–5 Rating
            </button>
            <button
              type="button"
              onClick={() => addQuestion('choice')}
              className="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Multiple Choice
            </button>
            <button
              type="button"
              onClick={() => addQuestion('text')}
              className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Open Text
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Member & Presenter Views
  const showResultsDashboard = mode === 'present' || (mode === 'member' && memberTab === 'results');

  return (
    <div
      className={`w-full h-full overflow-y-auto p-6 md:p-10 ${theme.bgClass} ${theme.textClass}`}
    >
      <div className="w-full max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 text-amber-500 border border-amber-500/25 text-xs font-bold uppercase tracking-wider">
            <ClipboardList className="w-3.5 h-3.5" />
            Feedback Check-In
          </div>

          <div className="flex items-center gap-2">
            {slide.isLocked && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-500 text-xs font-semibold">
                <Lock className="w-3.5 h-3.5" />
                Submissions Locked
              </span>
            )}
            <span
              className={`px-3 py-1 rounded-full text-xs font-semibold border ${theme.surfaceClass} ${theme.borderClass}`}
            >
              {submissions.length} {submissions.length === 1 ? 'response' : 'responses'}
            </span>

            {mode === 'member' && slide.showResultsLive && (
              <div className="inline-flex rounded-xl bg-black/10 p-0.5">
                <button
                  type="button"
                  onClick={() => setMemberTab('form')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    memberTab === 'form' ? 'bg-white text-slate-900 shadow-2xs' : ''
                  }`}
                >
                  My Answers
                </button>
                <button
                  type="button"
                  onClick={() => setMemberTab('results')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    memberTab === 'results' ? 'bg-white text-slate-900 shadow-2xs' : ''
                  }`}
                >
                  Live Results
                </button>
              </div>
            )}
          </div>
        </div>

        <div>
          <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight">{slide.title}</h2>
          {slide.description && (
            <p className={`mt-1.5 text-sm md:text-base ${theme.mutedTextClass}`}>
              {slide.description}
            </p>
          )}
        </div>

        {!showResultsDashboard && mode === 'member' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (slide.isLocked || !onSubmitFeedback) return;
              onSubmitFeedback(draftAnswers);
              setJustSaved(true);
              setTimeout(() => setJustSaved(false), 2500);
            }}
            className="space-y-4"
          >
            {slide.questions.map((q, idx) => (
              <div
                key={q.id}
                className={`rounded-2xl border p-5 space-y-3 ${theme.surfaceClass} ${theme.borderClass}`}
              >
                <p className="font-bold text-base">
                  <span className="opacity-50 mr-2">{idx + 1}.</span>
                  {q.prompt}
                </p>

                {q.kind === 'rating' && (
                  <div className="flex items-center gap-2 pt-1">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const active = Number(draftAnswers[q.id] ?? 0) >= star;
                      return (
                        <button
                          key={star}
                          type="button"
                          disabled={slide.isLocked}
                          onClick={() =>
                            setDraftAnswers((prev) => ({ ...prev, [q.id]: star }))
                          }
                          className={`p-2 rounded-xl border transition cursor-pointer disabled:cursor-default ${
                            active
                              ? 'bg-amber-400/20 border-amber-400 text-amber-500 scale-105'
                              : `${theme.borderClass} opacity-60 hover:opacity-100`
                          }`}
                        >
                          <Star className={`w-6 h-6 ${active ? 'fill-amber-400' : ''}`} />
                        </button>
                      );
                    })}
                    {draftAnswers[q.id] && (
                      <span className="ml-2 text-sm font-bold text-amber-500">
                        {draftAnswers[q.id]} / 5
                      </span>
                    )}
                  </div>
                )}

                {q.kind === 'choice' && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(q.options ?? []).map((opt) => {
                      const selected = draftAnswers[q.id] === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={slide.isLocked}
                          onClick={() =>
                            setDraftAnswers((prev) => ({ ...prev, [q.id]: opt }))
                          }
                          className={`px-4 py-2 rounded-xl text-sm font-semibold border transition cursor-pointer disabled:cursor-default ${
                            selected
                              ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                              : `${theme.borderClass} hover:border-indigo-400`
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}

                {q.kind === 'text' && (
                  <textarea
                    rows={3}
                    disabled={slide.isLocked}
                    value={String(draftAnswers[q.id] ?? '')}
                    onChange={(e) =>
                      setDraftAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder="Type your response..."
                    className={`w-full rounded-xl border p-3 text-sm bg-white/80 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 ${theme.borderClass}`}
                  />
                )}
              </div>
            ))}

            <div className="flex items-center justify-between gap-3 pt-2">
              {existingSubmission || justSaved ? (
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-500">
                  <CheckCircle2 className="w-4 h-4" />
                  {justSaved ? 'Feedback saved!' : 'Submitted (you can update anytime)'}
                </span>
              ) : (
                <span />
              )}

              <button
                type="submit"
                disabled={slide.isLocked}
                className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold text-sm shadow-md transition cursor-pointer"
              >
                {existingSubmission ? 'Update Feedback' : 'Submit Feedback'}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            {slide.questions.map((q, idx) => {
              if (q.kind === 'rating') {
                const values = submissions
                  .map((s) => Number(s.answers[q.id]))
                  .filter((n) => n >= 1 && n <= 5);
                const avg =
                  values.length > 0
                    ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1)
                    : '—';

                return (
                  <div
                    key={q.id}
                    className={`rounded-2xl border p-5 space-y-3 ${theme.surfaceClass} ${theme.borderClass}`}
                  >
                    <div className="flex items-center justify-between gap-4">
                      <p className="font-bold text-base">
                        <span className="opacity-50 mr-2">{idx + 1}.</span>
                        {q.prompt}
                      </p>
                      <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 text-amber-500 font-extrabold text-sm shrink-0">
                        <Star className="w-4 h-4 fill-amber-400" />
                        <span>{avg}</span>
                        <span className="text-xs font-medium opacity-75">({values.length})</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-5 gap-2">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const count = values.filter((v) => v === star).length;
                        const pct =
                          values.length > 0 ? Math.round((count / values.length) * 100) : 0;
                        return (
                          <div key={star} className="space-y-1 text-center">
                            <div className="h-16 rounded-lg bg-black/10 flex items-end overflow-hidden p-1">
                              <div
                                className="w-full rounded bg-amber-400 transition-all duration-500"
                                style={{ height: `${Math.max(pct, count > 0 ? 12 : 0)}%` }}
                              />
                            </div>
                            <p className="text-xs font-bold">
                              {star}★ <span className="opacity-60">({count})</span>
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              if (q.kind === 'choice') {
                const chosen = submissions
                  .map((s) => s.answers[q.id])
                  .filter((v): v is string => typeof v === 'string' && v.length > 0);

                return (
                  <div
                    key={q.id}
                    className={`rounded-2xl border p-5 space-y-3 ${theme.surfaceClass} ${theme.borderClass}`}
                  >
                    <p className="font-bold text-base">
                      <span className="opacity-50 mr-2">{idx + 1}.</span>
                      {q.prompt}
                    </p>
                    <div className="space-y-2">
                      {(q.options ?? []).map((opt) => {
                        const count = chosen.filter((c) => c === opt).length;
                        const pct =
                          chosen.length > 0 ? Math.round((count / chosen.length) * 100) : 0;
                        return (
                          <div key={opt} className="space-y-1">
                            <div className="flex justify-between text-xs font-semibold">
                              <span>{opt}</span>
                              <span>
                                {count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2.5 rounded-full bg-black/10 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-indigo-500 transition-all duration-500"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              // Open text wall
              const textAnswers = submissions
                .map((s) => ({
                  memberId: s.memberId,
                  memberName: s.memberName,
                  avatarId: s.avatarId,
                  text: String(s.answers[q.id] ?? '').trim(),
                }))
                .filter((item) => item.text.length > 0);

              return (
                <div
                  key={q.id}
                  className={`rounded-2xl border p-5 space-y-3 ${theme.surfaceClass} ${theme.borderClass}`}
                >
                  <p className="font-bold text-base">
                    <span className="opacity-50 mr-2">{idx + 1}.</span>
                    {q.prompt}
                  </p>
                  {textAnswers.length === 0 ? (
                    <p className={`text-sm ${theme.mutedTextClass}`}>No written responses yet.</p>
                  ) : (
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {textAnswers.map((ans) => (
                        <div
                          key={ans.memberId}
                          className={`rounded-xl border p-3.5 ${theme.borderClass} bg-black/5`}
                        >
                          <div className="flex items-center gap-2 mb-1.5">
                            <AvatarBadge avatarId={ans.avatarId} size="xs" />
                            <span className="text-xs font-bold">{ans.memberName}</span>
                          </div>
                          <p className="text-sm leading-relaxed">{ans.text}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
