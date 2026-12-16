import { clsx } from 'clsx';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type Tone = 'up' | 'down' | 'amber' | 'cyan' | 'note' | 'level' | 'quiet';

const SOLID: Record<Tone, string> = {
  up: 'bg-up text-on-bright', down: 'bg-down text-on-bright', amber: 'bg-amber text-on-bright', cyan: 'bg-cyan text-on-bright',
  note: 'bg-note text-on-bright', level: 'bg-level text-on-bright', quiet: 'bg-white/15 text-foreground',
};
const TEXT: Record<Tone, string> = {
  up: 'text-up', down: 'text-down', amber: 'text-amber', cyan: 'text-cyan', note: 'text-note', level: 'text-level', quiet: 'text-foreground-muted',
};

interface BitProps {
  tone?: Tone;
  children: ReactNode;
  className?: string;
  title?: string;
}

/** Bright filled label for the one thing to read first: the direction of an idea, a status. One per row. */
export function Tag({ tone = 'quiet', children, className, title }: BitProps) {
  return (
    <span title={title} className={clsx('inline-flex shrink-0 items-center whitespace-nowrap rounded-chip px-2 py-0.5 text-[13px] font-semibold leading-5', SOLID[tone], className)}>
      {children}
    </span>
  );
}

/** Quiet label for detail: price levels, topics, sources. Colour is the text only. */
export function Chip({ tone = 'quiet', children, className, title }: BitProps) {
  return (
    <span title={title} className={clsx('inline-flex items-center whitespace-nowrap rounded-chip bg-white/[0.09] px-2 text-xs font-medium leading-5', TEXT[tone], className)}>
      {children}
    </span>
  );
}

const DIRECTION: Record<string, [Tone, string]> = {
  bullish: ['up', 'Bullish'], bearish: ['down', 'Bearish'], neutral: ['amber', 'Neutral'], mixed: ['level', 'Mixed'],
};

/** The direction of an idea, always in the same colour and word. */
export function DirectionTag({ direction, className }: { direction: string | null | undefined; className?: string }) {
  if (!direction) return null;
  const [tone, label] = DIRECTION[direction.toLowerCase()] ?? ['quiet', direction];
  return <Tag tone={tone} className={className}>{label}</Tag>;
}

interface FilterChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected: boolean;
  count?: number;
}

/** An on/off filter. For "pick exactly one of a few", use <SegmentedControl>. */
export function FilterChip({ selected, count, children, className, ...rest }: FilterChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={clsx(
        'inline-flex min-h-[36px] items-center gap-1.5 rounded-control px-3 text-[13px] font-medium',
        selected ? 'bg-cyan text-on-bright' : 'bg-white/[0.09] text-foreground-muted hover:text-foreground',
        className,
      )}
      {...rest}
    >
      {children}
      {count != null && <span className="font-mono text-xs opacity-75">{count}</span>}
    </button>
  );
}
