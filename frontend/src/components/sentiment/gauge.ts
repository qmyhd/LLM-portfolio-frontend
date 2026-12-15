/**
 * Pure helpers for the sentiment gauge: needle geometry, zones, trend arrows,
 * the distribution bar and the text equivalent read by screen readers.
 *
 * The score is -100 (all bearish) .. +100 (all bullish), recency-weighted with a
 * 14-day half-life on the backend (src/analysis/sentiment_score.py).
 */

import type { SentimentData, SentimentSide } from '@/hooks/useSentiment';

export const CX = 100;
export const CY = 100;
export const R = 80;

export type Tone = 'bullish' | 'bearish' | 'neutral';

/** Label bands, matching the backend's `label()` thresholds. */
export const ZONES: { from: number; to: number; tone: Tone; strong: boolean; label: string }[] = [
  { from: -100, to: -50, tone: 'bearish', strong: true, label: 'Strongly bearish' },
  { from: -50, to: -15, tone: 'bearish', strong: false, label: 'Bearish' },
  { from: -15, to: 15, tone: 'neutral', strong: false, label: 'Neutral' },
  { from: 15, to: 50, tone: 'bullish', strong: false, label: 'Bullish' },
  { from: 50, to: 100, tone: 'bullish', strong: true, label: 'Strongly bullish' },
];

export function clampScore(score: number): number {
  if (!Number.isFinite(score)) return 0;
  return Math.max(-100, Math.min(100, score));
}

/** Degrees on the semicircle: -100 -> 180 (left), 0 -> 90 (top), +100 -> 0 (right). */
export function scoreToAngle(score: number): number {
  return 180 - ((clampScore(score) + 100) / 200) * 180;
}

export function polar(angleDeg: number, radius = R): { x: number; y: number } {
  const a = (angleDeg * Math.PI) / 180;
  return { x: +(CX + radius * Math.cos(a)).toFixed(2), y: +(CY - radius * Math.sin(a)).toFixed(2) };
}

/** SVG arc path along the gauge between two scores (left to right). */
export function arcPath(fromScore: number, toScore: number, radius = R): string {
  const start = polar(scoreToAngle(fromScore), radius);
  const end = polar(scoreToAngle(toScore), radius);
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 0 1 ${end.x} ${end.y}`;
}

/** Tone from the score as printed (rounded to a whole point), so "+15" is never grey. */
export function scoreTone(score: number | null | undefined): Tone {
  if (score == null) return 'neutral';
  const printed = Math.round(score);
  if (printed >= 15) return 'bullish';
  if (printed <= -15) return 'bearish';
  return 'neutral';
}

export function formatScore(score: number | null | undefined): string {
  if (score == null || !Number.isFinite(score)) return '—';
  const v = Math.round(score);
  if (v === 0) return '0';
  return v > 0 ? `+${v}` : `−${Math.abs(v)}`;
}

/** Arrow + tone for a change in score points. Under 1 point reads as flat. */
export function trendArrow(change: number | null | undefined): {
  symbol: string;
  tone: Tone;
  text: string;
} {
  if (change == null || !Number.isFinite(change)) return { symbol: '·', tone: 'neutral', text: 'no earlier data' };
  if (Math.abs(change) < 1) return { symbol: '→', tone: 'neutral', text: 'flat' };
  const pts = Math.round(Math.abs(change));
  return change > 0
    ? { symbol: '▲', tone: 'bullish', text: `up ${pts} point${pts === 1 ? '' : 's'}` }
    : { symbol: '▼', tone: 'bearish', text: `down ${pts} point${pts === 1 ? '' : 's'}` };
}

export interface Segment {
  key: 'bullish' | 'neutral' | 'mixed' | 'bearish';
  label: string;
  count: number;
  pct: number;
}

/** Distribution bar segments from counts (not rounded percentages), summing to 100. */
export function distribution(d: Pick<SentimentData, 'bullishCount' | 'neutralCount' | 'mixedCount' | 'bearishCount'>): Segment[] {
  const parts: Omit<Segment, 'pct'>[] = [
    { key: 'bullish', label: 'Bullish', count: d.bullishCount ?? 0 },
    { key: 'neutral', label: 'Neutral', count: d.neutralCount ?? 0 },
    { key: 'mixed', label: 'Mixed', count: d.mixedCount ?? 0 },
    { key: 'bearish', label: 'Bearish', count: d.bearishCount ?? 0 },
  ];
  const total = parts.reduce((s, p) => s + p.count, 0);
  return parts.map((p) => ({ ...p, pct: total ? (p.count / total) * 100 : 0 }));
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** The whole gauge as one sentence, for aria-label and the screen-reader paragraph. */
export function describeSentiment(d: SentimentData): string {
  const scope = d.ticker && d.ticker !== 'ALL' ? d.ticker : 'All notes';
  if (d.score == null) {
    return `${scope}: no sentiment data in the last ${d.window}.`;
  }
  const parts = [
    `${scope} sentiment ${formatScore(d.score)} of 100, ${d.scoreLabel.toLowerCase()}.`,
    `7-day change: ${trendArrow(d.change7d).text}; 30-day change: ${trendArrow(d.change30d).text}.`,
    `Based on ${plural(d.messageCount, 'message')} (${plural(d.totalMentions, 'idea')}) in the last ${d.window}:`,
    `${d.bullishCount} bullish, ${d.neutralCount} neutral, ${d.mixedCount} mixed, ${d.bearishCount} bearish.`,
  ];
  if (d.stale) parts.push('No new notes in the last week.');
  return parts.join(' ');
}

/** The Qais / everyone-else rows worth showing: a side with no ideas in the window is hidden. */
export function visibleSides(d: Pick<SentimentData, 'mine' | 'others'>): { who: string; side: SentimentSide }[] {
  return [
    { who: 'Your notes', side: d.mine },
    { who: 'Others', side: d.others },
  ].filter((r) => r.side.ideaCount > 0);
}

/** When the newest note was posted: what the card's "as of" chip shows, not the fetch time. */
export function latestNoteAt(d: Pick<SentimentData, 'lastMentionedAt'>): string | null {
  return d.lastMentionedAt ?? null;
}

export function retryLabel(retrying: boolean): string {
  return retrying ? 'Retrying…' : 'Try again';
}
