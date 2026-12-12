import { ChevronDown, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Member } from '../../shared/types';
import { AvatarBadge } from './AvatarBadge';

export function MembersStrip({
  members,
  currentMemberId,
  dark = false,
  maxVisible = 4,
}: {
  members: Member[];
  currentMemberId?: string;
  dark?: boolean;
  maxVisible?: number;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const sorted = [...members].sort((a, b) => {
    if (a.online !== b.online) return a.online ? -1 : 1;
    return a.joinedAt - b.joinedAt;
  });

  const onlineCount = sorted.filter((m) => m.online).length;
  const visible = sorted.slice(0, maxVisible);
  const overflowCount = Math.max(0, sorted.length - visible.length);

  return (
    <div ref={containerRef} className="relative flex items-center gap-1.5">
      {sorted.length === 0 ? (
        <div
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border ${
            dark
              ? 'bg-white/10 border-white/15 text-slate-300'
              : 'bg-slate-100 border-slate-200 text-slate-600'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Waiting for members</span>
        </div>
      ) : (
        <>
          <div className="hidden sm:flex items-center gap-1.5">
            {visible.map((m) => (
              <div
                key={m.id}
                className={`inline-flex items-center gap-1.5 rounded-full pl-1 pr-2.5 py-0.5 text-xs font-medium border transition ${
                  m.id === currentMemberId
                    ? dark
                      ? 'bg-indigo-500/25 border-indigo-400/50 text-white'
                      : 'bg-indigo-50 border-indigo-200 text-indigo-900'
                    : dark
                      ? 'bg-white/10 border-white/15 text-slate-100'
                      : 'bg-white border-slate-200 text-slate-700 shadow-2xs'
                } ${!m.online ? 'opacity-60' : ''}`}
                title={`${m.name} (${m.online ? 'Online' : 'Offline'})`}
              >
                <AvatarBadge avatarId={m.avatarId} size="xs" online={m.online} />
                <span className="max-w-[84px] truncate">{m.name}</span>
              </div>
            ))}
          </div>

          <button
            ref={triggerRef}
            type="button"
            aria-expanded={open}
            aria-haspopup="true"
            onClick={() => setOpen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 min-h-10 sm:min-h-0 text-xs font-semibold border transition cursor-pointer ${
              dark
                ? 'bg-white/10 hover:bg-white/20 border-white/15 text-white'
                : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700 shadow-2xs'
            }`}
            title="View all joined members"
          >
            <Users className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
            <span className="sm:hidden">{onlineCount} live</span>
            <span className="hidden sm:inline">
              {overflowCount > 0 ? `+${overflowCount} more` : `${onlineCount} online`}
            </span>
            <ChevronDown className={`w-3.5 h-3.5 transition ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
        </>
      )}

      {open && sorted.length > 0 && (
        <div className="absolute right-0 top-full mt-2 w-72 rounded-2xl bg-white border border-slate-200 shadow-xl z-50 overflow-hidden animate-slide-in text-slate-900">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
              Joined Members ({sorted.length})
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              {onlineCount} online
            </span>
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
            {sorted.map((m) => (
              <div key={m.id} className="px-4 py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <AvatarBadge avatarId={m.avatarId} size="sm" online={m.online} />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">
                      {m.name}
                      {m.id === currentMemberId && (
                        <span className="ml-1.5 text-[11px] font-semibold text-indigo-600">
                          (You)
                        </span>
                      )}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {m.online ? 'Active now' : 'Disconnected'}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
