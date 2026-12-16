import { clsx } from 'clsx';
import { formatSignedPct } from '@/lib/format';
import { signOf } from '@/lib/guest-view';
import { RollingNumber } from './RollingNumber';

interface ChangeProps {
  /** Percent. null is unknown or hidden and prints a dash. */
  value: number | null | undefined;
  decimals?: number;
  /** The arrow says the direction without colour. Drop it only beside another arrow. */
  arrow?: boolean;
  /** Roll the digits when the value updates. */
  live?: boolean;
  className?: string;
}

/** A percentage change: sign, arrow and colour together, so no reader depends on colour alone. */
export function Change({ value, decimals = 2, arrow = true, live, className }: ChangeProps) {
  const sign = signOf(value == null ? value : Number(value.toFixed(decimals))); // the sign of what is printed
  const text = formatSignedPct(value, decimals).replace('-', '−');
  return (
    <span className={clsx('whitespace-nowrap font-mono', sign === 'up' ? 'text-up' : sign === 'down' ? 'text-down' : 'text-foreground-muted', className)}>
      {arrow && sign !== 'flat' && <span aria-hidden="true" className="mr-1 text-[0.7em]">{sign === 'up' ? '▲' : '▼'}</span>}
      {live ? <RollingNumber text={text} /> : text}
    </span>
  );
}
