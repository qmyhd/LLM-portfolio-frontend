import type { StoryBar, StoryNote } from "@/types/api";
import { etDate, money } from "./copy";

const DAY_MS = 86_400_000;

export interface Margins {
  l: number;
  r: number;
  t: number;
  b: number;
}

/** One level the chart draws from a note's claim (a target line, or a zone/support band). */
export interface LevelBand {
  /** the claim kind: target, zone, support, resistance, stop */
  kind: string;
  /** set for bands */
  low: number | null;
  high: number | null;
  /** set for single-price levels such as targets */
  value: number | null;
  /** short chart label, e.g. "target $60.00", "support 40–42", "buy $37.00" */
  label: string;
  /** YYYY-MM-DD, the Eastern day of the post */
  from: string;
  /** YYYY-MM-DD, the bar 63 bars after the reference close (clamped to the last bar) */
  to: string;
  /** the claim's verdict, used to colour the level */
  verdict: string;
}

/** Round tick values inside [lo, hi], about n of them, on 1/2/2.5/5/10 steps. */
export function niceTicks(lo: number, hi: number, n = 5): number[] {
  const span = hi - lo;
  if (!(span > 0) || !Number.isFinite(span) || n < 1) return [];
  const step0 = span / n;
  const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step0) ?? 10 * mag;
  const out: number[] = [];
  const first = Math.ceil(lo / step - 1e-9);
  for (let k = first; k * step <= hi + step * 1e-9; k++) out.push(+(k * step).toFixed(6));
  return out;
}

export function chartMargins(width: number, compact = false): Margins {
  return { l: 44, r: compact ? 14 : width < 600 ? 74 : 104, t: 22, b: 28 };
}

export function chartHeight(width: number): number {
  return width < 600 ? 320 : Math.min(460, Math.round(width * 0.6));
}

/** The date window for "Around this trade" (50 bars before, 75 after the fill) or the whole story. */
export function windowFor(
  tf: "near" | "all",
  bars: StoryBar[],
  fillIdx: number,
): { from: string; to: string } {
  if (bars.length === 0) return { from: "", to: "" };
  const last = bars.length - 1;
  if (tf === "all") return { from: bars[0].d, to: bars[last].d };
  const clamp = (i: number) => Math.min(Math.max(i, 0), last);
  return { from: bars[clamp(fillIdx - 50)].d, to: bars[clamp(fillIdx + 75)].d };
}

/** Split the price line wherever a [from, to] gap falls between two neighbouring bars. */
export function segments(bars: StoryBar[], gaps: string[][]): StoryBar[][] {
  if (bars.length === 0) return [];
  const out: StoryBar[][] = [];
  let cur: StoryBar[] = [];
  bars.forEach((b, k) => {
    if (k > 0) {
      const prev = bars[k - 1].d;
      if (gaps.some(([from, to]) => prev <= from && b.d >= to)) {
        out.push(cur);
        cur = [];
      }
    }
    cur.push(b);
  });
  out.push(cur);
  return out;
}

/** The pill behind a chart callout: 7px a character plus 18, kept inside the plot area. */
export function calloutBox(
  x: number,
  labelLen: number,
  width: number,
  m: Margins,
): { x: number; w: number } {
  const w = labelLen * 7 + 18;
  return { x: Math.min(Math.max(x - w / 2, m.l), width - m.r - w), w };
}

function shortLabel(kind: string, low: number | null, high: number | null, value: number | null): string {
  const word = kind === "zone" ? "buy" : kind;
  if (low != null && high != null) {
    return low === high ? `${word} ${money(low)}` : `${word} ${low}–${high}`;
  }
  return value != null ? `${word} ${money(value)}` : word;
}

/** Levels named in a note, drawn from the post to 63 bars after its reference close. */
export function levelBands(note: StoryNote | null, bars: StoryBar[]): LevelBand[] {
  if (!note || bars.length === 0 || !note.refDate) return [];
  const ref = bars.findIndex((b) => b.d === note.refDate);
  if (ref < 0) return [];
  const to = bars[Math.min(ref + 63, bars.length - 1)].d;
  const from = etDate(note.postedAt);
  return note.claims
    .filter((c) => c.kind !== "direction")
    .map((c) => ({
      kind: c.kind,
      low: c.low,
      high: c.high,
      value: c.value,
      label: shortLabel(c.kind, c.low, c.high, c.value),
      from,
      to,
      verdict: c.verdict,
    }));
}

/** Notes posted within 30 days either side of a trade, optionally leaving one out. */
export function nearbyNotes(notes: StoryNote[], tradeAt: string, exceptId?: string): StoryNote[] {
  const t = Date.parse(tradeAt);
  return notes.filter((n) => n.id !== exceptId && Math.abs(Date.parse(n.postedAt) - t) <= 30 * DAY_MS);
}
