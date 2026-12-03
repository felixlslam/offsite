import { AVATARS } from '../../shared/types';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_MAP: Record<AvatarSize, string> = {
  xs: 'w-6 h-6 text-xs',
  sm: 'w-8 h-8 text-sm',
  md: 'w-10 h-10 text-lg',
  lg: 'w-12 h-12 text-2xl',
  xl: 'w-16 h-16 text-3xl',
};

const DOT_MAP: Record<AvatarSize, string> = {
  xs: 'w-2 h-2 border',
  sm: 'w-2.5 h-2.5 border-2',
  md: 'w-3 h-3 border-2',
  lg: 'w-3.5 h-3.5 border-2',
  xl: 'w-4 h-4 border-2',
};

export function AvatarBadge({
  avatarId,
  size = 'md',
  online,
  className = '',
}: {
  avatarId: string;
  size?: AvatarSize;
  online?: boolean;
  className?: string;
}) {
  const preset = AVATARS.find((a) => a.id === avatarId) ?? AVATARS[0];

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <div
        className={`${SIZE_MAP[size]} rounded-full bg-gradient-to-br ${preset.bgClass} flex items-center justify-center shadow-sm ring-2 ring-white/80 select-none`}
        title={preset.label}
      >
        <span role="img" aria-label={preset.label}>
          {preset.emoji}
        </span>
      </div>
      {typeof online === 'boolean' && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 rounded-full border-white ${DOT_MAP[size]} ${
            online ? 'bg-emerald-500' : 'bg-slate-300'
          }`}
          title={online ? 'Online' : 'Offline'}
        />
      )}
    </div>
  );
}
