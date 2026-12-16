import { clsx } from 'clsx';
import type { Tone } from './Chip';

export const FILL: Record<Tone, string> = {
  up: 'bg-up', down: 'bg-down', amber: 'bg-amber', cyan: 'bg-cyan', note: 'bg-note', level: 'bg-level', quiet: 'bg-white/30',
};

const pct = (v: number) => Math.max(0, Math.min(100, Number.isFinite(v) ? v : 0));

/**
 * How full something is, 0 to 100. Decorative unless `label` is given: the
 * number it draws should be in the text beside it.
 */
export function Meter({ value, tone = 'up', label, track = true, className }: { value: number; tone?: Tone; label?: string; track?: boolean; className?: string }) {
  const v = pct(value);
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={clsx('block h-1.5 overflow-hidden rounded-full', track && 'bg-white/15', className ?? 'w-16')}
    >
      <span
        className={clsx('block h-full w-full origin-left rounded-full transition-transform duration-state', FILL[tone])}
        style={{ transform: `scaleX(${v / 100})` }}
      />
    </span>
  );
}

export interface Part {
  key: string;
  value: number;
  tone?: Tone;
  /** Any background class, when the tones run out. */
  fill?: string;
  title?: string;
}

/** Parts of a whole, side by side. Zero parts are left out; the parts need not add to 100. */
export function SplitMeter({ parts, label, className }: { parts: Part[]; label: string; className?: string }) {
  const shown = parts.filter((p) => p.value > 0);
  return (
    <span role="img" aria-label={label} className={clsx('flex gap-[3px]', className ?? 'h-2')}>
      {shown.length === 0 && <span className="h-full flex-1 rounded bg-white/15" />}
      {shown.map((p) => (
        <span key={p.key} title={p.title} className={clsx('h-full min-w-[3px] rounded', p.fill ?? FILL[p.tone ?? 'quiet'])} style={{ flexGrow: p.value, flexBasis: 0 }} />
      ))}
    </span>
  );
}

/** A position on a scale from bad to good, e.g. sentiment from -100 to +100. No marker when there is no value. */
export function ScaleMeter({ value, min = -100, max = 100, label, className }: { value: number | null; min?: number; max?: number; label: string; className?: string }) {
  const at = value == null ? null : pct(((value - min) / (max - min)) * 100);
  return (
    <span role="img" aria-label={label} className={clsx('relative block h-2', className)}>
      <span className={clsx('absolute inset-0 rounded-full bg-gradient-to-r from-down via-white/30 to-up', at == null && 'opacity-30')} />
      {/* The carrier is as wide as the scale, so a percentage moves the marker
          along it. Clipped, or it would widen the page. */}
      {at != null && (
        <span className="absolute -inset-y-1 inset-x-0 overflow-x-clip">
          <span className="absolute inset-y-0 left-0.5 right-0.5 transition-transform duration-state" style={{ transform: `translateX(${at}%)` }}>
            <span className="absolute left-0 top-0 h-full w-1 -translate-x-1/2 rounded-full bg-white" />
          </span>
        </span>
      )}
    </span>
  );
}
