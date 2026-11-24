/**
 * Pure helpers for the story view: which trade and note are selected, links
 * between trades, and the view's fixed copy.
 */

import type { StoryBar, StoryNote, StoryTrade, TradeStory } from "@/types/api";
import { etDate } from "./copy";

/** A YYYY-MM-DD bar date as a UTC-midnight timestamp (the chart's x axis). */
export function dayMs(ymd: string): number {
  return Date.parse(ymd + "T00:00:00Z");
}

/** Index of the last bar on or before the fill's Eastern date; -1 if none. */
export function fillIndex(bars: StoryBar[], executedAt: string): number {
  const d = etDate(executedAt);
  let k = -1;
  for (let i = 0; i < bars.length; i++) {
    if (bars[i].d <= d) k = i;
    else break;
  }
  return k;
}

export function isBuy(t: StoryTrade): boolean {
  return t.action.toUpperCase() !== "SELL";
}

/** The trades in time order (the stepper's order). */
export function tradesByTime(story: TradeStory): StoryTrade[] {
  return [...story.trades].sort(
    (a, b) => Date.parse(a.executedAt) - Date.parse(b.executedAt) || a.id.localeCompare(b.id),
  );
}

/** The note shown in the side panel: ?note= when it exists, else the trade's default note. */
export function selectedNote(story: TradeStory, trade: StoryTrade, noteParam: string | null): StoryNote | null {
  const byId = (id: string | null) => (id ? story.notes.find((n) => n.id === id) ?? null : null);
  return byId(noteParam) ?? byId(trade.defaultNoteId);
}

const KEEP = ["tf", "fixture", "bucket"] as const;

/** Link to one trade's story, carrying the time frame, bucket and fixture (never the note). */
export function storyHref(symbol: string, orderId: string, current: URLSearchParams): string {
  const qs = new URLSearchParams();
  for (const k of KEEP) {
    const v = current.get(k);
    if (v) qs.set(k, v);
  }
  const q = qs.toString();
  return `/stock/${encodeURIComponent(symbol)}/story/${encodeURIComponent(orderId)}${q ? `?${q}` : ""}`;
}

export function unpricedLine(n: number): string | null {
  if (n <= 0) return null;
  return n === 1 ? "1 order for this stock has no price" : `${n} orders for this stock have no price`;
}

export function outcomeTitle(t: StoryTrade, isOwner: boolean): string {
  if (isBuy(t)) return "How this trade went";
  return isOwner ? "What happened after you sold" : "What happened after the sale";
}

export function rangeLine(t: StoryTrade, position: number): string {
  return `${isBuy(t) ? "Bought" : "Sold"} ${Math.round(position * 100)}% of the way up the 3-month range around the trade`;
}

/** Low and high of the ±31-bar window around the fill (the range bar's end labels). */
export function rangeExtent(bars: StoryBar[], fi: number): { low: number; high: number } | null {
  if (fi < 0 || fi >= bars.length) return null;
  let low = Infinity;
  let high = -Infinity;
  for (let j = Math.max(fi - 31, 0); j <= Math.min(fi + 31, bars.length - 1); j++) {
    low = Math.min(low, bars[j].l);
    high = Math.max(high, bars[j].h);
  }
  return { low, high };
}

/** "$5" or "$7.50": the owner's threshold in the empty state. */
export function thresholdLabel(minUsd: number): string {
  return Number.isInteger(minUsd) ? `$${minUsd}` : `$${minUsd.toFixed(2)}`;
}

/**
 * True when the page shows the dev fixture (`?fixture=...`). Saving is then
 * switched off so nothing from sample data reaches the real backend.
 */
export function isFixtureMode(params: URLSearchParams): boolean {
  return !!params.get("fixture");
}
