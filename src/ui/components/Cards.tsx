import type { ReactNode } from 'react';
import { Button } from './Button.tsx';
import { card, muted } from './cardStyles.ts';

/* Cards, stat tiles, chips and icon buttons for the side panels, in the game's sea style. */

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`${card} ${className}`}>{children}</div>;
}

export function CardTitle({
  icon,
  children,
  aside,
}: {
  icon: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="mb-2 flex items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-sand-100">
        <span aria-hidden className="text-base">
          {icon}
        </span>
        {children}
      </h3>
      {aside}
    </div>
  );
}

export function Tile({
  icon,
  label,
  value,
  tone,
  onClick,
}: {
  icon: string;
  label: string;
  value: ReactNode;
  tone?: 'warn' | 'good' | undefined;
  onClick?: () => void;
}) {
  const color = tone === 'warn' ? 'text-sun-400' : tone === 'good' ? 'text-emerald-300' : '';
  const body = (
    <>
      <span aria-hidden className="text-xl leading-none">
        {icon}
      </span>
      <span className="min-w-0">
        <span className={`block ${muted}`}>{label}</span>
        <span className={`block truncate font-semibold tabular-nums ${color}`}>{value}</span>
      </span>
    </>
  );
  const className = `flex items-center gap-2 rounded-xl bg-sea-950/60 px-3 py-2 text-left text-sm`;
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={`${className} transition-colors hover:bg-sea-700/60 focus-visible:outline-2 focus-visible:outline-sun-400`}
    >
      {body}
    </button>
  ) : (
    <div className={className}>{body}</div>
  );
}

export function Chip({
  children,
  tone,
}: {
  children: ReactNode;
  tone?: 'sun' | 'sea' | undefined;
}) {
  const colors =
    tone === 'sun'
      ? 'border-sun-400/40 bg-sun-400/10 text-sun-400'
      : 'border-white/10 bg-sea-950/60 text-sand-200';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs ${colors}`}
    >
      {children}
    </span>
  );
}

export function IconButton({
  icon,
  label,
  onClick,
  disabled,
  danger,
}: {
  icon: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <Button
      variant="ghost"
      className={`size-9 min-h-9 p-0! text-base ${danger ? 'hover:bg-red-700/40!' : ''}`}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <span aria-hidden>{icon}</span>
    </Button>
  );
}
