/** The one-sentence summary at the top of the dashboard. Built only from numbers already on the page. */

const WORDS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty',
];

export function countWords(n: number): string {
  return WORDS[n] ?? n.toLocaleString('en-US');
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** 9.4 -> "up more than nine percent", -0.3 -> "down less than one percent". null when it rounds to 0.0%. */
export function moveWords(pct: number): string | null {
  const v = Math.abs(Number(pct.toFixed(1)));
  if (v === 0) return null;
  const dir = pct > 0 ? 'up' : 'down';
  if (v < 1) return `${dir} less than one percent`;
  const whole = Math.floor(v);
  return `${dir} ${v === whole ? '' : 'more than '}${countWords(whole)} percent`;
}

/** "NVIDIA Corp." -> "NVIDIA": a name as you would say it. */
export function spokenName(name: string | null | undefined, symbol: string): string {
  const short = (name ?? '').replace(/,?\s+(inc|corp|corporation|co|company|ltd|plc|holdings|group|n\.?v|s\.?a|common stock|class [a-c])\.?$/gi, '').trim();
  return short || symbol;
}

export interface HeadlineInput {
  /** Ideas waiting for review. null: unknown, or not this viewer's to review. */
  toReview: number | null;
  /** The day's top mover. null when there is none, or no prices for today. */
  mover: { name: string; pct: number } | null;
  /** The portfolio's move today, percent. */
  dayPct: number | null;
}

export function headline({ toReview, mover, dayPct }: HeadlineInput): string {
  const parts: string[] = [];
  if (toReview !== null) {
    parts.push(
      toReview === 0 ? 'nothing is waiting for you'
        : toReview === 1 ? 'one idea is waiting for you'
          : `${countWords(toReview)} ideas are waiting for you`,
    );
  }
  const move = mover ? moveWords(mover.pct) : null;
  if (mover && move) parts.push(`${mover.name} is ${move}`);
  const day = dayPct === null ? null : moveWords(dayPct);
  if (parts.length < 2 && day) parts.push(`the portfolio is ${day} today`);
  if (parts.length === 0) return 'Here is where things stand.';
  return `${cap(parts.join(', and '))}.`;
}
