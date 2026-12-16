import type { Tone } from '@/components/ui/Chip';
import { formatPrice } from '@/lib/format';

/** A price level the parser read out of a note. Ranges use low and high. */
export interface IdeaLevel {
  kind: string | null;
  value: number | null;
  low?: number | null;
  high?: number | null;
  qualifier?: string | null;
}

const TONE: Record<string, Tone> = { entry: 'cyan', target: 'up', stop: 'down', support: 'amber', resistance: 'amber' };

/** Colour by what the level means: where to act, where it wins, where it fails, what to watch. */
export function levelTone(kind: string | null | undefined): Tone {
  return TONE[(kind ?? '').toLowerCase()] ?? 'quiet';
}

const price = (n: number) => formatPrice(n).replace(/\.00$/, '');

/** "Entry $24", "Support $14 to $14.50", "Stop near $170", "Target $36 or more". */
export function levelText(level: IdeaLevel): string {
  const kind = (level.kind || 'level').toLowerCase();
  const name = kind.charAt(0).toUpperCase() + kind.slice(1);
  if (level.value != null) return `${name} ${level.qualifier ? `${level.qualifier} ` : ''}${price(level.value)}`;
  if (level.low != null && level.high != null) return `${name} ${price(level.low)} to ${price(level.high)}`;
  if (level.low != null) return `${name} ${price(level.low)} or more`;
  if (level.high != null) return `${name} ${price(level.high)} or less`;
  return name;
}
