import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Eye,
  EyeOff,
  Lock,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  SLIDE_THEMES,
  type FeedbackQuestion,
  type FeedbackQuestionKind,
  type FeedbackSlide,
  type FeedbackSubmission,
  type Member,
  type SlideThemeConfig,
} from '../../../shared/types';
import { AvatarBadge } from '../AvatarBadge';
import { ConfirmDialog } from '../ConfirmDialog';

function QuestionResultsCard({
  question,
  index,
  submissions,
  theme,
}: {
  question: FeedbackQuestion;
  index: number;
  submissions: FeedbackSubmission[];
  theme: SlideThemeConfig;
}) {
  if (question.kind === 'rating') {
    const values = submissions
      .map((s) => Number(s.answers[question.id]))
      .filter((n) => n >= 1 && n <= 5);
    const avg =
      values.length > 0 ? (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1) : '—';

    return (
      <div
        className={`rounded-2xl border p-5 md:p-6 space-y-4 ${theme.surfaceClass} ${theme.borderClass}`}
      >
        <div className="flex items-center justify-between gap-4">
          <p className="font-bold text-lg md:text-xl">
            <span className="opacity-50 mr-2">Q{index + 1}.</span>
            {question.prompt}
          </p>
          <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-400/20 text-amber-500 font-extrabold text-base shrink-0">
            <Star className="w-4 h-4 fill-amber-400" />
            <span className={theme.isDark ? 'text-amber-300' : 'text-amber-700'}>{avg}</span>
            <span className={`text-xs font-medium ${theme.isDark ? 'text-amber-200/80' : 'text-amber-800/80'}`}>({values.length})</span>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-2.5">
          {[1, 2, 3, 4, 5].map((star) => {
            const count = values.filter((v) => v === star).length;
            const pct = values.length > 0 ? Math.round((count / values.length) * 100) : 0;
            return (
              <div key={star} className="space-y-1 text-center">
                <div className="h-20 rounded-xl bg-black/10 flex items-end overflow-hidden p-1.5">
                  <div
                    className="w-full rounded-lg bg-amber-400 transition-all duration-500"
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

  if (question.kind === 'choice') {
    const chosen = submissions
      .map((s) => s.answers[question.id])
      .filter((v): v is string => typeof v === 'string' && v.length > 0);

    return (
      <div
        className={`rounded-2xl border p-5 md:p-6 space-y-4 ${theme.surfaceClass} ${theme.borderClass}`}
      >
        <p className="font-bold text-lg md:text-xl">
          <span className="opacity-50 mr-2">Q{index + 1}.</span>
          {question.prompt}
        </p>
        <div className="space-y-2.5">
          {(question.options ?? []).map((opt) => {
            const count = chosen.filter((c) => c === opt).length;
            const pct = chosen.length > 0 ? Math.round((count / chosen.length) * 100) : 0;
            return (
              <div key={opt} className="space-y-1">
                <div className="flex justify-between text-sm font-semibold">
                  <span>{opt}</span>
                  <span>
                    {count} ({pct}%)
                  </span>
                </div>
                <div className="h-3 rounded-full bg-black/10 overflow-hidden">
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

  const textAnswers = submissions
    .map((s) => ({
      memberId: s.memberId,
      memberName: s.memberName,
      avatarId: s.avatarId,
      text: String(s.answers[question.id] ?? '').trim(),
    }))
    .filter((item) => item.text.length > 0);

  return (
    <div
      className={`rounded-2xl border p-5 md:p-6 space-y-4 ${theme.surfaceClass} ${theme.borderClass}`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="font-bold text-lg md:text-xl">
          <span className="opacity-50 mr-2">Q{index + 1}.</span>
          {question.prompt}
        </p>
        <span className={`text-xs font-semibold shrink-0 ${theme.mutedTextClass}`}>
          {textAnswers.length} {textAnswers.length === 1 ? 'answer' : 'answers'}
        </span>
      </div>
      {textAnswers.length === 0 ? (
        <p className={`text-sm ${theme.mutedTextClass}`}>No written responses yet.</p>
      ) : (
        <div className="grid sm:grid-cols-2 gap-3">
          {textAnswers.map((ans) => (
            <div
              key={ans.memberId}
              className={`rounded-xl border p-4 ${theme.borderClass} bg-black/5 animate-slide-in`}
            >
              <div className="flex items-center gap-2 mb-2">
                <AvatarBadge avatarId={ans.avatarId} size="xs" />
                <span className="text-xs font-bold">{ans.memberName}</span>
              </div>
              <p className="text-sm md:text-base leading-relaxed whitespace-pre-wrap break-words">
                {ans.text}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function FeedbackSlideView({
  slide,
  mode,
  members = [],
  currentMemberId,
  onChangeSlide,
  onSubmitFeedback,
  onFeedbackControl,
}: {
  slide: FeedbackSlide;
  mode: 'edit' | 'present' | 'member';
  members?: Member[];
  currentMemberId?: string;
  onChangeSlide?: (next: FeedbackSlide) => void;
  onSubmitFeedback?: (answers: Record<string, string | number>) => void;
  onFeedbackControl?: (opts: {
    showResultsLive?: boolean;
    isLocked?: boolean;
    resetResponses?: boolean;
    activeQuestionIndex?: number;
  }) => void;
}) {
  const theme = SLIDE_THEMES[slide.theme] ?? SLIDE_THEMES.light;
  const existingSubmission = currentMemberId ? slide.responses[currentMemberId] : undefined;

  const [draftAnswers, setDraftAnswers] = useState<Record<string, string | number>>(
    existingSubmission?.answers ?? {}
  );
  const [hoveredRating, setHoveredRating] = useState<Record<string, number>>({});
  const [justSaved, setJustSaved] = useState(false);
  const [emptySubmitNotice, setEmptySubmitNotice] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [memberTab, setMemberTab] = useState<'form' | 'results'>(
    slide.showResultsLive ? 'results' : 'form'
  );
  const [presenterViewMode, setPresenterViewMode] = useState<'per-question' | 'all'>('per-question');
  const prevRevealedRef = useRef(slide.showResultsLive);

  useEffect(() => {
    setDraftAnswers(existingSubmission?.answers ?? {});
    setEmptySubmitNotice(false);
  }, [slide.id, existingSubmission]);

  // Automatically bring everyone onto the revealed feedback screen when Admin clicks Show Feedback
  useEffect(() => {
    if (slide.showResultsLive && !prevRevealedRef.current) {
      setMemberTab('results');
    } else if (!slide.showResultsLive && prevRevealedRef.current) {
      setMemberTab('form');
    }
    prevRevealedRef.current = slide.showResultsLive;
  }, [slide.showResultsLive]);

  const submissions = Object.values(slide.responses);
  const onlineMembersCount = members.filter((m) => m.online).length;
  const safeQuestionIdx = Math.max(
    0,
    Math.min(Math.max(0, slide.questions.length - 1), slide.activeQuestionIndex ?? 0)
  );

  const answeredCount = slide.questions.filter((q) => {
    const val = draftAnswers[q.id];
    if (typeof val === 'number') return val > 0;
    if (typeof val === 'string') return val.trim().length > 0;
    return false;
  }).length;

  const hasUnsavedChanges = existingSubmission
    ? slide.questions.some(
        (q) => (draftAnswers[q.id] ?? '') !== (existingSubmission.answers[q.id] ?? '')
      )
    : false;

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
                  onClick={() => setConfirmClear(true)}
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
              <label htmlFor="feedback-slide-title" className="block text-xs font-semibold text-slate-500 mb-1">
                Slide Title
              </label>
              <input
                id="feedback-slide-title"
                type="text"
                value={slide.title}
                onChange={(e) => onChangeSlide({ ...slide, title: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold"
              />
            </div>
            <div>
              <label htmlFor="feedback-slide-description" className="block text-xs font-semibold text-slate-500 mb-1">
                Description
              </label>
              <input
                id="feedback-slide-description"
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
                      aria-label={`Question ${idx + 1} type`}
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
                      aria-label={`Move question ${idx + 1} up`}
                      title="Move question up"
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
                      <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === slide.questions.length - 1}
                      aria-label={`Move question ${idx + 1} down`}
                      title="Move question down"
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
                      <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={slide.questions.length <= 1}
                      aria-label={`Delete question ${idx + 1}`}
                      title="Delete question"
                      onClick={() =>
                        onChangeSlide({
                          ...slide,
                          questions: slide.questions.filter((item) => item.id !== q.id),
                        })
                      }
                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  aria-label={`Question ${idx + 1} prompt`}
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
                          aria-label={`Question ${idx + 1} choice ${oIdx + 1}`}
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
                          aria-label={`Remove question ${idx + 1} choice ${oIdx + 1}`}
                          title="Remove choice"
                          onClick={() => {
                            const nextOpts = (q.options ?? []).filter((_, i) => i !== oIdx);
                            const questions = slide.questions.map((item) =>
                              item.id === q.id ? { ...item, options: nextOpts } : item
                            );
                            onChangeSlide({ ...slide, questions });
                          }}
                          className="p-1 text-slate-400 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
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

        <ConfirmDialog
          open={confirmClear}
          title="Clear all feedback responses?"
          description="All attendee answers for this feedback set will be removed. This cannot be undone."
          confirmLabel="Clear Responses"
          tone="danger"
          onConfirm={() => {
            setConfirmClear(false);
            onFeedbackControl?.({ resetResponses: true });
          }}
          onCancel={() => setConfirmClear(false)}
        />
      </div>
    );
  }

  // Member & Presenter Views
  const showResultsDashboard =
    (mode === 'present' && slide.showResultsLive) ||
    (mode === 'member' && slide.showResultsLive && memberTab === 'results');

  const activeQuestion = slide.questions[safeQuestionIdx];
  const amberBadgeClass = theme.isDark
    ? 'bg-amber-500/20 text-amber-300 border-amber-400/35'
    : 'bg-amber-50 text-amber-800 border-amber-200';
  const amberLockClass = theme.isDark
    ? 'bg-amber-500/20 text-amber-300'
    : 'bg-amber-100 text-amber-800';
  const indigoTextClass = theme.isDark ? 'text-indigo-300' : 'text-indigo-700';
  const emeraldTextClass = theme.isDark ? 'text-emerald-300' : 'text-emerald-700';

  return (
    <div
      className={`w-full h-full overflow-y-auto p-6 md:p-10 ${theme.bgClass} ${theme.textClass}`}
    >
      <div className="w-full max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-bold uppercase tracking-wider ${amberBadgeClass}`}
          >
            <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
            Feedback Session
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {slide.isLocked && (
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${amberLockClass}`}
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                Submissions Locked
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${theme.surfaceClass} ${theme.borderClass}`}
            >
              <Users className="w-3.5 h-3.5 opacity-70" />
              {submissions.length}
              {onlineMembersCount > 0 ? ` / ${onlineMembersCount} answered` : ' answered'}
            </span>

            {mode === 'present' && slide.showResultsLive && (
              <div className="inline-flex rounded-xl bg-black/10 p-0.5">
                <button
                  type="button"
                  onClick={() => setPresenterViewMode('per-question')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    presenterViewMode === 'per-question' ? 'bg-white text-slate-900 shadow-2xs' : ''
                  }`}
                >
                  Per Question
                </button>
                <button
                  type="button"
                  onClick={() => setPresenterViewMode('all')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    presenterViewMode === 'all' ? 'bg-white text-slate-900 shadow-2xs' : ''
                  }`}
                >
                  All Questions
                </button>
              </div>
            )}

            {mode === 'member' && slide.showResultsLive && (
              <div className="inline-flex rounded-xl bg-black/10 p-0.5">
                <button
                  type="button"
                  onClick={() => setMemberTab('results')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    memberTab === 'results' ? 'bg-white text-slate-900 shadow-2xs' : ''
                  }`}
                >
                  Screen Results
                </button>
                <button
                  type="button"
                  onClick={() => setMemberTab('form')}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    memberTab === 'form' ? 'bg-white text-slate-900 shadow-2xs' : ''
                  }`}
                >
                  My Answers
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight">{slide.title}</h2>
            {slide.description && (
              <p className={`mt-1.5 text-sm md:text-base ${theme.mutedTextClass}`}>
                {slide.description}
              </p>
            )}
          </div>

          {mode === 'present' && onFeedbackControl && (
            <button
              type="button"
              onClick={() =>
                onFeedbackControl({
                  showResultsLive: !slide.showResultsLive,
                  activeQuestionIndex: slide.showResultsLive ? slide.activeQuestionIndex : 0,
                })
              }
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold shadow-md transition cursor-pointer shrink-0 ${
                slide.showResultsLive
                  ? 'bg-slate-800 hover:bg-slate-700 text-white'
                  : 'bg-indigo-600 hover:bg-indigo-500 text-white'
              }`}
            >
              {slide.showResultsLive ? (
                <>
                  <EyeOff className="w-4 h-4" />
                  <span>Hide Feedback</span>
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4" />
                  <span>Show Feedback on Screen</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Admin Collecting View (before clicking Show Feedback on Screen) */}
        {mode === 'present' && !slide.showResultsLive ? (
          <div className="space-y-5">
            <div
              className={`rounded-2xl border p-6 space-y-4 ${theme.surfaceClass} ${theme.borderClass}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-bold">Collecting Member Answers</h3>
                  <p className={`text-sm ${theme.mutedTextClass}`}>
                    Members are typing their responses on their laptops. Click{' '}
                    <strong>Show Feedback on Screen</strong> when everyone is ready.
                  </p>
                </div>
                <div className="text-right">
                  <span className={`text-3xl font-extrabold tabular-nums ${indigoTextClass}`}>
                    {submissions.length}
                  </span>
                  {onlineMembersCount > 0 && (
                    <span className={`text-sm font-semibold ml-1 ${theme.mutedTextClass}`}>
                      / {onlineMembersCount} online
                    </span>
                  )}
                </div>
              </div>

              {submissions.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-black/10">
                  <span className={`text-xs font-semibold ${theme.mutedTextClass}`}>
                    Submitted:
                  </span>
                  {submissions.map((sub) => (
                    <div
                      key={sub.memberId}
                      className={`inline-flex items-center gap-1.5 rounded-full pl-1 pr-2.5 py-0.5 text-xs font-semibold border ${theme.borderClass} bg-black/5`}
                    >
                      <AvatarBadge avatarId={sub.avatarId} size="xs" />
                      <span>{sub.memberName}</span>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <p className={`text-xs font-bold uppercase tracking-wider ${theme.mutedTextClass}`}>
                Questions in this Set ({slide.questions.length})
              </p>
              {slide.questions.map((q, idx) => (
                <div
                  key={q.id}
                  className={`rounded-2xl border px-5 py-3.5 flex items-center gap-3 ${theme.surfaceClass} ${theme.borderClass}`}
                >
                  <span
                    className={`w-7 h-7 rounded-lg text-xs font-extrabold flex items-center justify-center shrink-0 ${
                      theme.isDark ? 'bg-indigo-500/20 text-indigo-300' : 'bg-indigo-50 text-indigo-700'
                    }`}
                  >
                    Q{idx + 1}
                  </span>
                  <span className="font-semibold text-sm md:text-base">{q.prompt}</span>
                </div>
              ))}
            </div>
          </div>
        ) : !showResultsDashboard && mode === 'member' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (slide.isLocked || !onSubmitFeedback) return;
              if (answeredCount === 0) {
                setEmptySubmitNotice(true);
                return;
              }
              setEmptySubmitNotice(false);
              onSubmitFeedback(draftAnswers);
              setJustSaved(true);
              setTimeout(() => setJustSaved(false), 3000);
            }}
            className="space-y-4"
          >
            {slide.questions.map((q, idx) => (
              <div
                key={q.id}
                className={`rounded-2xl border p-5 space-y-3 ${theme.surfaceClass} ${theme.borderClass}`}
              >
                <p className="font-bold text-base">
                  <span className="opacity-65 mr-2">{idx + 1}.</span>
                  {q.prompt}
                </p>

                {q.kind === 'rating' && (
                  <div
                    className="flex flex-wrap items-center gap-2 pt-1"
                    onMouseLeave={() =>
                      setHoveredRating((prev) => ({ ...prev, [q.id]: 0 }))
                    }
                  >
                    {[1, 2, 3, 4, 5].map((star) => {
                      const selectedVal = Number(draftAnswers[q.id] ?? 0);
                      const hoverVal = hoveredRating[q.id] ?? 0;
                      const active = (hoverVal > 0 ? hoverVal : selectedVal) >= star;
                      const isPressed = selectedVal === star;
                      return (
                        <button
                          key={star}
                          type="button"
                          disabled={slide.isLocked}
                          aria-pressed={isPressed}
                          aria-label={`Rate ${star} out of 5 stars`}
                          onMouseEnter={() => {
                            if (!slide.isLocked) {
                              setHoveredRating((prev) => ({ ...prev, [q.id]: star }));
                            }
                          }}
                          onClick={() => {
                            setEmptySubmitNotice(false);
                            setDraftAnswers((prev) => ({ ...prev, [q.id]: star }));
                          }}
                          className={`min-w-11 min-h-11 px-2.5 py-2 rounded-xl border transition cursor-pointer disabled:cursor-default inline-flex flex-col items-center justify-center gap-0.5 ${
                            active
                              ? theme.isDark
                                ? 'bg-amber-400/20 border-amber-400 text-amber-300 scale-105'
                                : 'bg-amber-50 border-amber-400 text-amber-700 scale-105'
                              : `${theme.borderClass} opacity-75 hover:opacity-100`
                          }`}
                        >
                          <Star
                            className={`w-5 h-5 ${active ? 'fill-amber-400 text-amber-500' : ''}`}
                            aria-hidden="true"
                          />
                          <span className="text-[10px] font-bold leading-none">{star}</span>
                        </button>
                      );
                    })}
                    {draftAnswers[q.id] && (
                      <span
                        className={`ml-2 text-sm font-bold ${
                          theme.isDark ? 'text-amber-300' : 'text-amber-700'
                        }`}
                      >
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
                          aria-pressed={selected}
                          disabled={slide.isLocked}
                          onClick={() => {
                            setEmptySubmitNotice(false);
                            setDraftAnswers((prev) => ({ ...prev, [q.id]: opt }));
                          }}
                          className={`px-4 py-2 min-h-10 rounded-xl text-sm font-semibold border transition cursor-pointer disabled:cursor-default ${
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
                    id={`feedback-text-${q.id}`}
                    name={`feedback-${q.id}`}
                    aria-label={q.prompt}
                    rows={3}
                    disabled={slide.isLocked}
                    value={String(draftAnswers[q.id] ?? '')}
                    onChange={(e) => {
                      setEmptySubmitNotice(false);
                      setDraftAnswers((prev) => ({ ...prev, [q.id]: e.target.value }));
                    }}
                    placeholder="Type your response..."
                    className={`w-full rounded-xl border p-3 text-sm bg-white/90 text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 ${theme.borderClass}`}
                  />
                )}
              </div>
            ))}

            {emptySubmitNotice && (
              <p role="alert" className="text-xs font-semibold text-rose-600">
                Please answer at least one question before submitting.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <div className="space-y-0.5">
                <p className={`text-xs font-bold ${theme.mutedTextClass}`}>
                  {answeredCount} of {slide.questions.length} answered
                  {existingSubmission && (
                    <span className="ml-2">
                      · {hasUnsavedChanges ? 'Unsaved changes' : 'Up to date'}
                    </span>
                  )}
                </p>
                {existingSubmission || justSaved ? (
                  <span
                    role="status"
                    aria-live="polite"
                    className={`inline-flex items-center gap-1.5 text-sm font-semibold ${emeraldTextClass}`}
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    {justSaved
                      ? 'Feedback saved! Waiting for host to show responses.'
                      : 'Submitted! Waiting for host to show responses (you can still update).'}
                  </span>
                ) : (
                  <span className={`text-xs font-medium ${theme.mutedTextClass}`}>
                    Your answers stay private until the host shows them on screen.
                  </span>
                )}
              </div>

              <button
                type="submit"
                disabled={slide.isLocked}
                className="px-6 py-3 min-h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold text-sm shadow-md transition cursor-pointer"
              >
                {existingSubmission ? 'Update Feedback' : 'Submit Feedback'}
              </button>
            </div>
          </form>
        ) : (
          /* Revealed Feedbacks Screen (Admin & All Members Synced Per Question) */
          <div className="space-y-4">
            {/* Per-Question Stepper Bar */}
            {(mode === 'member' || presenterViewMode === 'per-question') &&
              slide.questions.length > 0 && (
                <div
                  className={`rounded-2xl border p-3 flex flex-wrap items-center justify-between gap-3 ${theme.surfaceClass} ${theme.borderClass}`}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    {slide.questions.map((q, idx) => {
                      const active = idx === safeQuestionIdx;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          disabled={mode !== 'present' || !onFeedbackControl}
                          onClick={() =>
                            onFeedbackControl?.({ activeQuestionIndex: idx })
                          }
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                            active
                              ? 'bg-indigo-600 text-white shadow-sm'
                              : `${theme.borderClass} border opacity-70 ${
                                  mode === 'present' ? 'hover:opacity-100 cursor-pointer' : ''
                                }`
                          }`}
                        >
                          Q{idx + 1}
                        </button>
                      );
                    })}
                    <span className={`ml-2 text-xs font-medium ${theme.mutedTextClass}`}>
                      Showing Question {safeQuestionIdx + 1} of {slide.questions.length}
                    </span>
                  </div>

                  {mode === 'present' && onFeedbackControl && slide.questions.length > 1 && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={safeQuestionIdx === 0}
                        onClick={() =>
                          onFeedbackControl({ activeQuestionIndex: safeQuestionIdx - 1 })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-black/10 hover:bg-black/20 disabled:opacity-30 text-xs font-bold cursor-pointer"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                        Prev Q
                      </button>
                      <button
                        type="button"
                        disabled={safeQuestionIdx >= slide.questions.length - 1}
                        onClick={() =>
                          onFeedbackControl({ activeQuestionIndex: safeQuestionIdx + 1 })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-30 text-white text-xs font-bold cursor-pointer"
                      >
                        Next Q
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              )}

            {mode === 'present' && presenterViewMode === 'all' ? (
              slide.questions.map((q, idx) => (
                <QuestionResultsCard
                  key={q.id}
                  question={q}
                  index={idx}
                  submissions={submissions}
                  theme={theme}
                />
              ))
            ) : activeQuestion ? (
              <QuestionResultsCard
                question={activeQuestion}
                index={safeQuestionIdx}
                submissions={submissions}
                theme={theme}
              />
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
