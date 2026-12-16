import { clsx } from 'clsx';
import type { HTMLAttributes, ReactNode } from 'react';
import { AppLink } from './AppLink';
import { Skeleton } from './Skeleton';

export type Tint = 'up' | 'down' | 'cyan' | 'amber' | 'note';

const TINT: Record<Tint, string> = {
  up: 'tint-up', down: 'tint-down', cyan: 'tint-cyan', amber: 'tint-amber', note: 'tint-note',
};

interface CardProps extends HTMLAttributes<HTMLElement> {
  as?: 'section' | 'div' | 'article' | 'aside' | 'li';
  /** A wash of colour over the panel. Summary cards and quoted notes only. */
  tint?: Tint;
  /** Off when the card holds a table that runs edge to edge. */
  pad?: boolean;
}

/** The one container for data. Headlines and quoted notes sit on the open page instead. */
export function Card({ as: As = 'section', tint, pad = true, className, ...rest }: CardProps) {
  return <As className={clsx('card min-w-0', pad && 'p-4 sm:p-[18px]', tint && TINT[tint], className)} {...rest} />;
}

interface SectionHeadingProps {
  title: ReactNode;
  /** Quiet text after the title: a count, a scope, a date. */
  meta?: ReactNode;
  /** A control or link on the right. */
  action?: ReactNode;
  as?: 'h2' | 'h3';
  className?: string;
}

/** Amber title row at the top of a card. Sentence case, no capitals. */
export function SectionHeading({ title, meta, action, as: As = 'h2', className }: SectionHeadingProps) {
  return (
    <div className={clsx('mb-3 flex min-h-[28px] flex-wrap items-center justify-between gap-x-4 gap-y-2', className)}>
      <div className="flex min-w-0 items-baseline gap-2">
        <As className="section-heading">{title}</As>
        {meta != null && <span className="truncate text-[13px] text-foreground-muted">{meta}</span>}
      </div>
      {action}
    </div>
  );
}

interface StatCardProps {
  label: string;
  tint?: Tint;
  /** The big number. Wrap a live one in <RollingNumber>. */
  value: ReactNode;
  /** Larger type for the lead card of a row. */
  lead?: boolean;
  /** A meter or sparkline under the value. */
  visual?: ReactNode;
  foot?: ReactNode;
  href?: string;
  loading?: boolean;
  className?: string;
}

/**
 * Summary card: label, value, optional visual, one line of context. The height
 * is fixed by the slots, so loading, empty and filled cards are the same size.
 */
export function StatCard({ label, tint, value, lead, visual, foot, href, loading, className }: StatCardProps) {
  const cls = clsx('card flex min-w-0 flex-col p-4 sm:min-h-[138px] sm:px-[18px]', lead ? 'min-h-[138px]' : 'min-h-[160px]', tint && TINT[tint], href && 'press', className);
  const body = (
    <>
      <span className="text-[13px] text-foreground-muted">{label}</span>
      <span
        className={clsx(
          'mt-1 block truncate font-mono tracking-[-0.03em]',
          lead ? 'text-[40px] leading-[1.15] sm:text-[46px]' : 'text-[22px] font-medium leading-[1.35] sm:text-[25px]',
        )}
      >
        {loading ? <Skeleton.Line className={lead ? 'my-1.5 h-9 w-40' : 'my-1.5 h-5 w-28'} /> : value}
      </span>
      {visual && <span className="mt-2 block">{visual}</span>}
      <span className="mt-auto block pt-2 text-[13px] leading-snug text-foreground-muted">
        {loading ? <Skeleton.Line className="my-1 h-3 w-32" /> : foot}
      </span>
    </>
  );
  return href ? <AppLink href={href} className={cls}>{body}</AppLink> : <div className={cls}>{body}</div>;
}
