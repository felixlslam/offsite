import { Check, Circle, Clock } from 'lucide-react';
import type { TimelineElement, TimelineStatus } from '../../../shared/types';
import { GRANULARITY_LABELS } from '../../lib/timeline';

function StatusIcon({ status }: { status: TimelineStatus }) {
  if (status === 'done') return <Check className="w-3.5 h-3.5 text-white" />;
  if (status === 'current') return <Clock className="w-3.5 h-3.5 text-white" />;
  return <Circle className="w-2.5 h-2.5 text-white fill-white/80" />;
}

export function TimelineElementView({
  element,
  isDarkTheme,
}: {
  element: TimelineElement;
  isDarkTheme?: boolean;
}) {
  const isHorizontal = element.orientation === 'horizontal';

  return (
    <div
      className={`w-full h-full rounded-2xl border p-5 overflow-auto flex flex-col ${
        isDarkTheme
          ? 'bg-slate-900/65 border-white/15 text-white'
          : 'bg-white/95 border-slate-200 text-slate-900 shadow-xs'
      }`}
    >
      {(element.title || element.granularity) && (
        <div className="flex items-center justify-between gap-2 mb-4 shrink-0">
          {element.title ? (
            <h3
              className={`text-base font-bold ${
                isDarkTheme ? 'text-white' : 'text-slate-900'
              }`}
            >
              {element.title}
            </h3>
          ) : (
            <span />
          )}
          {element.granularity && (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                isDarkTheme
                  ? 'bg-white/10 text-slate-300'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              {GRANULARITY_LABELS[element.granularity]}
            </span>
          )}
        </div>
      )}

      {element.events.length === 0 ? (
        <div className="flex-1 flex items-center justify-center text-sm opacity-60">
          Add milestones in the Inspector
        </div>
      ) : isHorizontal ? (
        <div className="flex-1 flex items-center min-w-0">
          <div className="relative w-full grid gap-4" style={{ gridTemplateColumns: `repeat(${element.events.length}, minmax(130px, 1fr))` }}>
            {/* Connecting track */}
            <div
              className={`absolute top-4 left-6 right-6 h-0.5 ${
                isDarkTheme ? 'bg-white/20' : 'bg-slate-200'
              }`}
            />
            {element.events.map((ev) => (
              <div key={ev.id} className="relative flex flex-col items-start min-w-0">
                <div className="relative z-10 flex items-center gap-2 mb-2.5">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shadow-sm ring-4 ${
                      isDarkTheme ? 'ring-slate-900' : 'ring-white'
                    } ${ev.status === 'current' ? 'animate-pulse' : ''}`}
                    style={{ backgroundColor: ev.color }}
                  >
                    <StatusIcon status={ev.status} />
                  </div>
                  <span
                    className="px-2 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide"
                    style={{
                      backgroundColor: `${ev.color}22`,
                      color: isDarkTheme ? '#f8fafc' : ev.color,
                    }}
                  >
                    {ev.date}
                  </span>
                </div>
                <p className="text-sm font-bold leading-snug">{ev.title}</p>
                {ev.description && (
                  <p
                    className={`text-xs mt-1 leading-relaxed ${
                      isDarkTheme ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {ev.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="relative pl-6 space-y-4 my-auto">
          <div
            className={`absolute left-[15px] top-2 bottom-2 w-0.5 ${
              isDarkTheme ? 'bg-white/20' : 'bg-slate-200'
            }`}
          />
          {element.events.map((ev) => (
            <div key={ev.id} className="relative flex items-start gap-3">
              <div
                className={`-ml-6 relative z-10 w-7 h-7 rounded-full flex items-center justify-center shrink-0 ring-4 ${
                  isDarkTheme ? 'ring-slate-900' : 'ring-white'
                } ${ev.status === 'current' ? 'animate-pulse' : ''}`}
                style={{ backgroundColor: ev.color }}
              >
                <StatusIcon status={ev.status} />
              </div>
              <div className="min-w-0 flex-1 pt-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className="px-2 py-0.5 rounded-full text-[11px] font-bold"
                    style={{
                      backgroundColor: `${ev.color}22`,
                      color: isDarkTheme ? '#f8fafc' : ev.color,
                    }}
                  >
                    {ev.date}
                  </span>
                  <span className="text-sm font-bold">{ev.title}</span>
                </div>
                {ev.description && (
                  <p
                    className={`text-xs mt-0.5 leading-relaxed ${
                      isDarkTheme ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {ev.description}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
