/**
 * Entry points into the story view: which trade /stock/{T}/story should open
 * for ?at=&side= (a trade card or chart order marker) or ?note= (a chart note marker).
 */

import type { StoryNote, StoryTrade } from "@/types/api";
import { etDate } from "./copy";
import { dayMs, isBuy } from "./view";

export interface StoryTargetQuery {
  /** YYYY-MM-DD */
  at?: string | null;
  side?: string | null;
  note?: string | null;
}

const DAY = 86_400_000;
const WINDOW_DAYS = 2;

/** The trade a story link should open, or null when none fits. */
export function resolveStoryTarget(
  trades: StoryTrade[],
  q: StoryTargetQuery,
  notes: StoryNote[] = [],
): StoryTrade | null {
  if (q.note) {
    const note = notes.find((n) => n.id === q.note);
    if (!note) return null;
    const own = trades.find((t) => t.defaultNoteId === note.id);
    if (own) return own;
    const at = Date.parse(note.postedAt);
    let best: StoryTrade | null = null;
    let bestGap = Infinity;
    for (const t of trades) {
      const gap = Math.abs(Date.parse(t.executedAt) - at);
      if (gap < bestGap) {
        best = t;
        bestGap = gap;
      }
    }
    return best;
  }

  const side = q.side?.toUpperCase();
  if (!q.at || !/^\d{4}-\d{2}-\d{2}$/.test(q.at) || (side !== "BUY" && side !== "SELL")) return null;
  const target = dayMs(q.at);
  if (Number.isNaN(target)) return null;
  let best: StoryTrade | null = null;
  let bestGap = Infinity;
  for (const t of trades) {
    if (isBuy(t) !== (side === "BUY")) continue;
    const gap = Math.abs(dayMs(etDate(t.executedAt)) - target) / DAY;
    if (gap <= WINDOW_DAYS && gap < bestGap) {
      best = t;
      bestGap = gap;
    }
  }
  return best;
}

export interface LevelLine {
  price: number;
  title: string;
}

/** The newest of the owner's own notes that was scored (has a reference close) and names a level. */
export function latestLevelNote(notes: StoryNote[]): StoryNote | null {
  let best: StoryNote | null = null;
  for (const n of notes) {
    if (!n.self || !n.refDate) continue;
    if (!n.claims.some((c) => c.kind !== "direction" && (c.value != null || c.low != null || c.high != null))) continue;
    if (!best || Date.parse(n.postedAt) > Date.parse(best.postedAt)) best = n;
  }
  return best;
}

/** Price lines for a note's levels: one for a single price, two (titled once) for a band. */
export function levelLines(note: StoryNote | null): LevelLine[] {
  if (!note) return [];
  const lines: LevelLine[] = [];
  for (const c of note.claims) {
    if (c.kind === "direction") continue;
    if (c.value != null) lines.push({ price: c.value, title: c.label });
    else if (c.low != null && c.high != null) {
      lines.push({ price: c.high, title: c.label }, { price: c.low, title: "" });
    } else if (c.low != null) lines.push({ price: c.low, title: c.label });
    else if (c.high != null) lines.push({ price: c.high, title: c.label });
  }
  return lines;
}

/**
 * Multiplier from story prices (split-adjusted) to chart prices (raw ohlcv_daily):
 * chart close / story close on the note's reference date, or the nearest earlier date in
 * both series. null when there is no common date (the levels are then not drawn).
 */
export const LEVELS_HINT = "Levels need the note's date inside the chart period";

/** Why "Show my levels" draws nothing: the note has levels but no factor could be found. */
export function levelsHint(note: StoryNote | null, factor: number | null): string | null {
  return note && factor == null ? LEVELS_HINT : null;
}

export function levelFactor(
  chartBars: { date: string; close: number }[],
  storyBars: { d: string; c: number }[],
  refDate: string | null,
): number | null {
  if (!refDate) return null;
  const story = new Map(storyBars.map((b) => [b.d, b.c]));
  let best: { date: string; ratio: number } | null = null;
  for (const b of chartBars) {
    const c = story.get(b.date);
    if (b.date > refDate || c == null || !(c > 0) || !(b.close > 0)) continue;
    if (!best || b.date > best.date) best = { date: b.date, ratio: b.close / c };
  }
  return best ? best.ratio : null;
}
