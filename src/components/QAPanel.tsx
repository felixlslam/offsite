import {
  CheckCircle2,
  MessageSquarePlus,
  Pin,
  Send,
  ThumbsUp,
  Trash2,
} from 'lucide-react';
import { type FormEvent, useMemo, useState } from 'react';
import type { QAQuestion } from '../../shared/types';
import { AvatarBadge } from './AvatarBadge';

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}

export function QAPanel({
  questions,
  currentMemberId,
  isAdmin = false,
  onAsk,
  onToggleVote,
  onAdminAction,
}: {
  questions: QAQuestion[];
  currentMemberId?: string;
  isAdmin?: boolean;
  onAsk?: (text: string) => void;
  onToggleVote?: (questionId: string) => void;
  onAdminAction?: (
    questionId: string,
    action: 'pin' | 'unpin' | 'toggleAnswered' | 'delete'
  ) => void;
}) {
  const [sortBy, setSortBy] = useState<'top' | 'newest'>('top');
  const [draft, setDraft] = useState('');

  const sortedQuestions = useMemo(() => {
    const list = [...questions];
    list.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      if (sortBy === 'top') {
        if (b.upvotes.length !== a.upvotes.length) {
          return b.upvotes.length - a.upvotes.length;
        }
      }
      return b.createdAt - a.createdAt;
    });
    return list;
  }, [questions, sortBy]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !onAsk) return;
    onAsk(text);
    setDraft('');
  };

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold text-slate-900">Audience Q&amp;A</h3>
          <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700">
            {questions.length}
          </span>
        </div>
        <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
          <button
            type="button"
            onClick={() => setSortBy('top')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition cursor-pointer ${
              sortBy === 'top'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Top
          </button>
          <button
            type="button"
            onClick={() => setSortBy('newest')}
            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition cursor-pointer ${
              sortBy === 'newest'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Newest
          </button>
        </div>
      </div>

      {/* Questions List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {sortedQuestions.length === 0 ? (
          <div className="text-center py-12 px-4">
            <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-500 flex items-center justify-center mx-auto mb-3">
              <MessageSquarePlus className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-slate-700">No questions yet</p>
            <p className="text-xs text-slate-400 mt-1">
              Ask the first question below or upvote questions from teammates.
            </p>
          </div>
        ) : (
          sortedQuestions.map((q) => {
            const hasVoted = currentMemberId ? q.upvotes.includes(currentMemberId) : false;
            return (
              <div
                key={q.id}
                className={`rounded-xl border p-3 transition animate-slide-in ${
                  q.pinned
                    ? 'border-indigo-300 bg-indigo-50/60 ring-1 ring-indigo-200'
                    : q.answered
                      ? 'border-slate-200 bg-slate-50/80 opacity-80'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <AvatarBadge avatarId={q.avatarId} size="xs" />
                    <span className="text-xs font-semibold text-slate-700 truncate">
                      {q.memberName}
                    </span>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {formatRelativeTime(q.createdAt)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {q.pinned && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] font-semibold">
                        <Pin className="w-2.5 h-2.5" />
                        Pinned
                      </span>
                    )}
                    {q.answered && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-[10px] font-semibold">
                        <CheckCircle2 className="w-2.5 h-2.5" />
                        Answered
                      </span>
                    )}
                  </div>
                </div>

                <p className="mt-2 text-sm text-slate-800 leading-relaxed whitespace-pre-wrap break-words">
                  {q.text}
                </p>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={!onToggleVote || !currentMemberId}
                    onClick={() => onToggleVote?.(q.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition ${
                      !onToggleVote || !currentMemberId
                        ? 'bg-slate-50 border-slate-200 text-slate-500 cursor-default'
                        : hasVoted
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-2xs cursor-pointer'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-indigo-300 hover:text-indigo-600 cursor-pointer'
                    }`}
                  >
                    <ThumbsUp className="w-3 h-3" />
                    <span>{q.upvotes.length}</span>
                  </button>

                  {isAdmin && onAdminAction && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onAdminAction(q.id, q.pinned ? 'unpin' : 'pin')}
                        title={q.pinned ? 'Unpin from screen' : 'Spotlight on screen'}
                        className={`p-1.5 rounded-lg text-xs transition cursor-pointer ${
                          q.pinned
                            ? 'bg-indigo-100 text-indigo-700'
                            : 'text-slate-400 hover:text-indigo-600 hover:bg-indigo-50'
                        }`}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onAdminAction(q.id, 'toggleAnswered')}
                        title={q.answered ? 'Mark unanswered' : 'Mark answered'}
                        className={`p-1.5 rounded-lg text-xs transition cursor-pointer ${
                          q.answered
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onAdminAction(q.id, 'delete')}
                        title="Delete question"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Composer */}
      {onAsk && (
        <form
          onSubmit={handleSubmit}
          className="p-3 border-t border-slate-200 bg-slate-50/70 shrink-0"
        >
          <div className="flex items-end gap-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
              rows={2}
              maxLength={400}
              placeholder="Ask a question for the room..."
              className="flex-1 resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              className="h-10 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold text-sm inline-flex items-center gap-1.5 transition cursor-pointer shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
