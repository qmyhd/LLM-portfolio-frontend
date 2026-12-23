import type { StoryNote, StoryTrade } from "@/types/api";

const DAY_MS = 86_400_000;
const ET = "America/New_York";

const MINUS = "−";

/** "+12.3%" / "−4.0%" with a real minus sign (U+2212). */
export function pct(r: number, dp = 1): string {
  if (!Number.isFinite(r)) return "—";
  const v = Number((r * 100).toFixed(dp)); // a move that rounds to zero is "+0.0%", never "−0.0%"
  return (v >= 0 ? "+" : MINUS) + Math.abs(v).toFixed(dp) + "%";
}

/** "$23.13" */
export function money(v: number): string {
  if (!Number.isFinite(v)) return "—";
  return "$" + v.toFixed(2);
}

/** "1 day" / "50 days" */
export function dayCount(n: number): string {
  return n === 1 ? "1 day" : `${n} days`;
}

const etParts = new Intl.DateTimeFormat("en-US", {
  timeZone: ET,
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

function partsOf(iso: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (Number.isNaN(new Date(iso).getTime())) return out; // Intl throws on an invalid date
  for (const p of etParts.formatToParts(new Date(iso))) out[p.type] = p.value;
  return out;
}

/** "Aug 18" in Eastern time (not the machine's zone, not UTC). */
export function etMonthDay(iso: string): string {
  const p = partsOf(iso);
  return p.month ? `${p.month} ${p.day}` : "—";
}

/** "May 8, 2025" for a YYYY-MM-DD bar/lot date (no zone conversion). */
export function dateLabel(ymd: string): string {
  const d = new Date(ymd + "T00:00:00Z");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** "Aug 18, 2025, 3:23 AM ET" via Intl, pinned to America/New_York. */
export function etLabel(iso: string): string {
  const p = partsOf(iso);
  if (!p.month) return "—";
  return `${p.month} ${p.day}, ${p.year}, ${p.hour}:${p.minute} ${p.dayPeriod} ET`;
}

const etYmd = new Intl.DateTimeFormat("en-CA", {
  timeZone: ET,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The Eastern calendar date of a timestamp, as YYYY-MM-DD. */
export function etDate(iso: string): string {
  if (Number.isNaN(new Date(iso).getTime())) return "";
  const o: Record<string, string> = {};
  for (const p of etYmd.formatToParts(new Date(iso))) o[p.type] = p.value;
  return `${o.year}-${o.month}-${o.day}`;
}

export function legend(isOwner: boolean): { self: string; relayed: string } {
  return isOwner
    ? { self: "Your notes and mentions", relayed: "Someone's call mentioned in your notes" }
    : { self: "Qais's notes and mentions", relayed: "Someone's call mentioned in his notes" };
}

export function refPhrase(isOwner: boolean): string {
  return isOwner ? "the last close before you posted" : "the last close before it was posted";
}

function lotPart(t: StoryTrade, isOwner: boolean): string {
  const usd = isOwner && t.usd != null ? money(t.usd) : null;
  if (t.action.toUpperCase() !== "SELL") return usd ? `${usd} added. ` : "";
  let closing: string;
  if (t.lotUnknown || t.lots.length === 0) {
    closing = "an earlier buy";
  } else if (t.lots.length === 1) {
    const lot = t.lots[0];
    closing = `the ${dateLabel(lot.buyDate)} buy` + (isOwner ? ` at ${money(lot.buyPrice)}` : "");
  } else {
    closing = `${t.lots.length} buys, the first on ${dateLabel(t.lots[0].buyDate)}`;
  }
  return usd ? `${usd}, closing ${closing}. ` : `Closing ${closing}. `;
}

/** The line under the trade headline. `before` is the default note for this trade. */
export function subline(t: StoryTrade, before: StoryNote | null, isOwner: boolean, symbol: string): string {
  const size = lotPart(t, isOwner);
  if (!before) return `${size}No note about ${symbol} in the 120 days before this trade.`;
  const days = Math.max(1, Math.round((Date.parse(t.executedAt) - Date.parse(before.postedAt)) / DAY_MS));
  return `${size}${dayCount(days)} after ${isOwner ? "your" : "a"} note on ${etMonthDay(before.postedAt)}.`;
}
