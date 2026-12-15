import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { SentimentGauge } from './SentimentGauge';
import type { SentimentData } from '@/hooks/useSentiment';
import {
  CX,
  CY,
  R,
  ZONES,
  arcPath,
  clampScore,
  describeSentiment,
  distribution,
  formatScore,
  latestNoteAt,
  polar,
  retryLabel,
  scoreToAngle,
  scoreTone,
  trendArrow,
  visibleSides,
} from './gauge';

const side = { score: null, label: 'No data', evidenceWeight: 0, ideaCount: 0 };

function data(over: Partial<SentimentData> = {}): SentimentData {
  return {
    ticker: 'ALL',
    window: '30d',
    totalMentions: 10,
    messageCount: 8,
    bullishCount: 5,
    bearishCount: 2,
    neutralCount: 2,
    mixedCount: 1,
    bullishPct: 50,
    bearishPct: 20,
    neutralPct: 20,
    mixedPct: 10,
    firstMentionedAt: null,
    lastMentionedAt: '2026-12-13T12:00:00+00:00',
    score: 24.4,
    scoreLabel: 'Bullish',
    evidenceWeight: 6.2,
    halfLifeDays: 14,
    change7d: 3.6,
    change30d: -12.2,
    mine: side,
    others: side,
    movers: [],
    asOf: '2026-12-14T12:00:00+00:00',
    stale: false,
    ...over,
  };
}

describe('needle geometry', () => {
  it('maps -100 left, 0 top, +100 right', () => {
    expect(scoreToAngle(-100)).toBe(180);
    expect(scoreToAngle(0)).toBe(90);
    expect(scoreToAngle(100)).toBe(0);
    expect(polar(90)).toEqual({ x: CX, y: CY - R });
    expect(polar(0)).toEqual({ x: CX + R, y: CY });
  });

  it('clamps out-of-range and non-finite scores', () => {
    expect(scoreToAngle(250)).toBe(0);
    expect(scoreToAngle(-250)).toBe(180);
    expect(clampScore(Number.NaN)).toBe(0);
  });

  it('a 0..1 value is not mistaken for a big score (old card showed 0.50 as an overall score)', () => {
    expect(scoreToAngle(0.5)).toBeCloseTo(89.55, 2); // essentially neutral, not halfway to bullish
  });

  it('draws zone arcs left to right along the top', () => {
    expect(arcPath(-100, 100)).toBe(`M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY}`);
  });

  it('zones tile -100..100 without gaps and match the backend label thresholds', () => {
    for (let i = 1; i < ZONES.length; i++) expect(ZONES[i].from).toBe(ZONES[i - 1].to);
    expect(ZONES[0].from).toBe(-100);
    expect(ZONES[ZONES.length - 1].to).toBe(100);
    expect(ZONES.map((z) => z.to)).toEqual([-50, -15, 15, 50, 100]);
  });
});

describe('labels', () => {
  it('formats signed scores and no data', () => {
    expect(formatScore(24.4)).toBe('+24');
    expect(formatScore(-8.7)).toBe('−9');
    expect(formatScore(0.3)).toBe('0');
    expect(formatScore(null)).toBe('—');
  });

  it('tones follow the ±15 neutral band', () => {
    expect(scoreTone(15)).toBe('bullish');
    expect(scoreTone(14.4)).toBe('neutral');
    expect(scoreTone(-15)).toBe('bearish');
    expect(scoreTone(null)).toBe('neutral');
  });

  it('trend arrows', () => {
    expect(trendArrow(3.6)).toMatchObject({ symbol: '▲', tone: 'bullish', text: 'up 4 points' });
    expect(trendArrow(-1)).toMatchObject({ symbol: '▼', text: 'down 1 point' });
    expect(trendArrow(0.4)).toMatchObject({ symbol: '→', text: 'flat' });
    expect(trendArrow(null)).toMatchObject({ text: 'no earlier data' });
  });
});

describe('distribution', () => {
  it('uses counts, includes mixed, and sums to 100', () => {
    const segs = distribution(data());
    expect(segs.map((s) => s.key)).toEqual(['bullish', 'neutral', 'mixed', 'bearish']);
    expect(segs.reduce((s, x) => s + x.pct, 0)).toBeCloseTo(100, 6);
    expect(segs.find((s) => s.key === 'mixed')?.count).toBe(1);
  });

  it('no divide-by-zero on no data', () => {
    const segs = distribution(data({ bullishCount: 0, bearishCount: 0, neutralCount: 0, mixedCount: 0 }));
    expect(segs.every((s) => s.pct === 0)).toBe(true);
  });
});

describe('text equivalent', () => {
  it('says the score, label, trend, basis and counts', () => {
    const text = describeSentiment(data());
    expect(text).toContain('All notes sentiment +24 of 100, bullish.');
    expect(text).toContain('7-day change: up 4 points; 30-day change: down 12 points.');
    expect(text).toContain('Based on 8 messages (10 ideas) in the last 30d');
    expect(text).toContain('5 bullish, 2 neutral, 1 mixed, 2 bearish.');
    expect(text).not.toContain('No new notes');
  });

  it('flags stale data and handles no data', () => {
    expect(describeSentiment(data({ stale: true }))).toContain('No new notes in the last week.');
    expect(describeSentiment(data({ ticker: 'NVDA', score: null }))).toBe('NVDA: no sentiment data in the last 30d.');
  });
});

describe('label and tone follow the printed (rounded) score', () => {
  it('49.6 prints +50; 14.6 prints +15 and reads bullish (the backend labels the same rounded value)', () => {
    expect(formatScore(49.6)).toBe('+50');
    expect(scoreTone(14.6)).toBe('bullish');
    expect(scoreTone(14.4)).toBe('neutral');
    expect(scoreTone(-14.6)).toBe('bearish');
    expect(scoreTone(-14.4)).toBe('neutral');
  });
});

describe('author sides', () => {
  it('hides a side with no ideas in the window', () => {
    const mine = { score: 6.6, label: 'Neutral', evidenceWeight: 40, ideaCount: 12 };
    expect(visibleSides(data({ mine })).map((s) => s.who)).toEqual(['Your notes']);
    expect(visibleSides(data())).toEqual([]);
    const others = { score: -20, label: 'Bearish', evidenceWeight: 2, ideaCount: 3 };
    expect(visibleSides(data({ mine, others })).map((s) => s.who)).toEqual(['Your notes', 'Others']);
  });
});

describe('as-of chip', () => {
  it('shows the newest note time, not when the data was fetched', () => {
    expect(latestNoteAt(data())).toBe('2026-12-13T12:00:00+00:00');
    expect(latestNoteAt(data({ lastMentionedAt: null }))).toBeNull();
  });
});

describe('retry feedback', () => {
  it('says so while the retry is in flight', () => {
    expect(retryLabel(false)).toBe('Try again');
    expect(retryLabel(true)).toBe('Retrying…');
  });
});

describe('gauge svg', () => {
  it('is decorative: the card carries one text equivalent, so it is not announced twice', () => {
    const html = renderToStaticMarkup(createElement(SentimentGauge, { score: 24 }));
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('role="img"');
    expect(html).not.toContain('aria-label');
  });
});
