import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { VitalsPanel } from '@/components/vitals/VitalsPanel';
import { buildGroups, compact } from './rows';
import type { Vitals } from './types';

const base: Vitals = {
  ticker: 'MRNA', enough: true, status: 'ok', reason: null, stale: false, cautions: [], bars: 300, asOf: '2026-12-11', close: 225,
  trend: { state: 'bullish', strength: 62, strengthLabel: 'Very strong', ageBars: 15 },
  market: { state: 'choppy', symbol: 'SPY' },
  sma: [10, 20, 50, 200].map((n, i) => ({ n, value: 100, pctAbove: [0.1356, 0.2292, 0.6274, -0.05][i] })),
  atr: { value: 15.19, pct: 0.068 },
  stretch20: { atrMultiple: 2.8, label: 'above (very stretched)' },
  stretch50: { atrMultiple: -0.7, label: 'below (near)' },
  range: { avgPct: 0.078, todayPct: 0.141, ratio: 1.8, label: 'wide' },
  volume: { relative: 1.71, label: 'much heavier than normal', today: 28.9e6, avg: 17e6, dollarToday: 6.5e9, dollarAvg: 3.1e9, closeLocation: 0.68 },
  pctFromHigh52w: 0,
  highSince: null,
  pastYear: { ret: 3, spyRet: 0.2, vsMarket: 2.8 },
  rs: { rating: 89, score: 1, rank: 3, universe: 24 },
  pullbacks: { horizonBars: 5, count: 67, pending: 1, winRate: 0.43, ciLow: 0.32, ciHigh: 0.55, baseRate: 0.52, baseCount: 800, edge: null, lowSample: false,
    byGrade: [{ grade: 'A', count: 25, winRate: 0.46 }, { grade: 'B', count: 31, winRate: 0.38 }, { grade: 'C', count: 11, winRate: null }], today: null },
  patterns: { timeframes: [
      { tf: 'D', type: '2U', sequence: ['1', '2U', '2U'], color: 'green' },
      { tf: 'W', type: '1', sequence: ['2U', '2U', '1'], color: 'red' },
      { tf: 'M', type: '3', sequence: ['1', '2D', '3'], color: null },
    ], ftfc: 'bullish',
    threeLineStrike: { kind: 'bullish', barsAgo: 0, date: '2026-12-11' } },
  earnings: { days: 17, date: '2026-12-28' },
};
const rows = (v: Vitals) => Object.fromEntries(buildGroups(v).flatMap((g) => g.rows).map((r) => [r.key, r]));
const dots = (p: Partial<NonNullable<Vitals['pullbacks']>>) => rows({ ...base, pullbacks: { ...base.pullbacks!, ...p } });
const html = (v: Vitals) => renderToStaticMarkup(createElement(VitalsPanel, { vitals: v }));

describe('vitals rows', () => {
  it('formats compact numbers', () => {
    expect(compact(28.9e6)).toBe('28.9M');
    expect(compact(6.5e9, true)).toBe('$6.5B');
    expect(compact(null)).toBe('–');
  });
  it('colors by meaning and sets markers', () => {
    const r = rows(base);
    expect(r.trend).toMatchObject({ value: 'BULLISH', tone: 'good', marker: '▲' });
    expect(r.strength.value).toBe('Very strong (62/100)');
    expect(r.st20).toMatchObject({ tone: 'warn', marker: '!', value: '2.8x ATR above (very stretched)' });
    expect(r.st50).toMatchObject({ tone: 'neutral', value: '0.7x ATR below (near)' });
    expect(r.rvol).toMatchObject({ value: '171% (much heavier than normal)', tone: 'warn' });
    expect(r.sma200).toMatchObject({ value: '5.00% below', tone: 'bad', marker: '!' });
    expect(r.earn.value).toBe('in 17 days (2026-12-28)');
  });
  it('omits rows with no data and the earnings row when unknown', () => {
    const r = rows({ ...base, rs: { rating: null, score: null, rank: null, universe: 0 }, earnings: null, pullbacks: null });
    expect(r.rs).toBeUndefined();
    expect(r.earn).toBeUndefined();
    expect(r.dots).toBeUndefined();
  });

  it('gives the gap to the market in points, with both returns', () => {
    expect(rows(base).past).toMatchObject({ value: 'Beating the market by 280 points (+300% vs +20%)', tone: 'good' });
    const lag = rows({ ...base, pastYear: { ret: 0.1, spyRet: 0.2, vsMarket: -0.1 } });
    expect(lag.past).toMatchObject({ value: 'Lagging the market by 10 points (+10% vs +20%)', tone: 'bad' });
  });
  it('treats a gap that rounds to 0 as neutral', () => {
    for (const vsMarket of [0.004, -0.004, 0]) {
      const r = rows({ ...base, pastYear: { ret: 0.2, spyRet: 0.2, vsMarket } });
      expect(r.past).toMatchObject({ value: 'Level with the market (+20% vs +20%)', tone: 'neutral', marker: '' });
    }
  });
  it('labels the high with its start date on a short history', () => {
    expect(rows(base).high).toMatchObject({ label: 'From 52-week high', value: 'At the high' });
    expect(rows({ ...base, pctFromHigh52w: -0.12, highSince: '2026-06-02' }).high).toMatchObject({ label: 'From high since 2026-06-02', value: '-12.0%' });
  });
  it('shows the RS rank', () => {
    expect(rows(base).rs.value).toBe('89 (rank 3 of 24)');
  });
  it('names the close-in-range number for what it is', () => {
    const r = rows(base).loc;
    expect(r.label).toBe("Close in day's range");
    expect(r.value).toBe('68% of the way up');
    for (const closeLocation of [0, 0.2, 0.5, 0.8, 1]) {
      expect(rows({ ...base, volume: { ...base.volume!, closeLocation } }).loc).toMatchObject({ tone: 'neutral', marker: '' });
    }
    expect(r.note).toContain('weighted by volume');
    expect(JSON.stringify(buildGroups(base))).not.toMatch(/buying|selling/i);
  });
  it('never says today', () => {
    const v = { ...base, pullbacks: { ...base.pullbacks!, today: { grade: 'A' as const, level: 20 } } };
    expect(html(v)).not.toMatch(/today/i);
    expect(rows(v).rng.label).toBe('Last session low to high');
    expect(rows(v).vol.value).toBe('Last session 28.9M · Avg 17.0M');
    expect(rows(v).tls.value).toBe('Bullish, last session');
  });
  it('marks the week and month as unfinished', () => {
    const r = rows(base);
    expect(r['strat-D'].value).toBe('2U (green)  1-2U-2U');
    expect(r['strat-W'].value).toBe('1 so far (red)  2U-2U-1');
    expect(r['strat-M'].value).toBe('3 so far  1-2D-3');
  });
  it('says how a three-line strike is read', () => {
    expect(rows(base).tls.note).toBe('Three rising days, then one down day that erased them. Usually read as a pause in the rise; not tested here.');
    const bear = rows({ ...base, patterns: { ...base.patterns!, threeLineStrike: { kind: 'bearish', barsAgo: 2, date: '2026-12-09' } } });
    expect(bear.tls.value).toBe('Bearish, 2 bars ago');
    expect(bear.tls.note).toContain('Three falling days');
  });
});

describe('pullback dots', () => {
  it('compares the win rate with any day, says what a win is, and stays uncoloured inside noise', () => {
    const r = rows(base).dots;
    expect(r.value).toBe('43% up after 5 days vs 52% any day (67 signals, 1 pending)');
    expect(r.tone).toBe('neutral');
    expect(r.note).toBe('Up = closed higher than on the signal day. No clear difference from any day (95% range 32–55%).');
  });
  it('does not turn green for a high rate that any day also has', () => {
    expect(dots({ winRate: 0.63, baseRate: 0.62, ciLow: 0.51, ciHigh: 0.74 }).dots.tone).toBe('neutral');
  });
  it('colours only a difference outside the interval', () => {
    expect(dots({ edge: 'above', baseRate: 0.3 }).dots).toMatchObject({ tone: 'good' });
    const below = dots({ edge: 'below', baseRate: 0.6 }).dots;
    expect(below.tone).toBe('bad');
    expect(below.note).toBe('Up = closed higher than on the signal day. Worse than any day by more than chance usually explains (95% range 32–55%).');
  });
  it('shows n per grade and hides rates for small grades', () => {
    expect(rows(base).grades).toMatchObject({ value: 'A 46% (25) · B 38% (31) · C – (11)', tone: 'neutral', note: 'Signals in brackets. No rate under 20.' });
  });
  it('gives no rate at all under 20 signals', () => {
    const r = dots({ count: 8, pending: 0, winRate: null, ciLow: null, ciHigh: null, lowSample: true });
    expect(r.dots).toMatchObject({ value: '8 signals, too few for a win rate', tone: 'neutral' });
    expect(dots({ count: 1, pending: 2, winRate: null }).dots.value).toBe('1 signal, 2 pending, too few for a win rate');
  });
  it('omits the rows when there were no signals', () => {
    expect(dots({ count: 0, pending: 0, winRate: null }).dots).toBeUndefined();
  });
  it('never colours a dot on the last session green, whatever its grade', () => {
    for (const grade of ['A', 'B', 'C'] as const) {
      expect(dots({ today: { grade, level: 20 } })['dot-last']).toMatchObject({ label: 'Dot last session', value: `Grade ${grade} at the 20 SMA`, tone: 'neutral' });
    }
  });
});

describe('VitalsPanel', () => {
  it('renders groups, markers and notes', () => {
    const h = html(base);
    expect(h).toContain('Trend (daily)');
    expect(h).toContain('BULLISH');
    expect(h).toContain('▲');
    expect(h).toContain('Price vs average');
    expect(h).toContain('24 tracked symbols');
    expect(h).toContain('No clear difference from any day');
    expect(h).not.toContain('vitals-caution');
  });
  it('drops the RS footer when there is no rating', () => {
    const h = html({ ...base, rs: { rating: null, score: null, rank: null, universe: 0 } });
    expect(h).toContain('As of 2026-12-11.');
    expect(h).not.toContain('tracked symbols');
  });
  it('shows cautions above the numbers', () => {
    const h = html({ ...base, stale: true, cautions: ['Prices stop at 2026-06-01.'] });
    expect(h).toContain('vitals-caution');
    expect(h.indexOf('Prices stop at 2026-06-01.')).toBeLessThan(h.indexOf('BULLISH'));
  });
  it('shows one sentence and no numbers when vitals are withheld', () => {
    for (const status of ['short', 'withheld', 'unavailable'] as const) {
      const h = html({ ticker: 'X', enough: false, status, reason: 'Because of this.', bars: 300, stale: false, cautions: [], asOf: null, close: null, trend: null,
        market: null, sma: [], atr: null, stretch20: null, stretch50: null, range: null, volume: null, pctFromHigh52w: null, highSince: null, pastYear: null,
        rs: null, pullbacks: null, patterns: null, earnings: null });
      expect(h.replace(/<[^>]+>/g, '')).toBe('Because of this.');
    }
  });
  it('shows loading and error states', () => {
    expect(renderToStaticMarkup(createElement(VitalsPanel, { isLoading: true }))).toContain('vitals-loading');
    expect(renderToStaticMarkup(createElement(VitalsPanel, { error: new Error('x') }))).toContain('unavailable');
    expect(renderToStaticMarkup(createElement(VitalsPanel, {}))).toContain('unavailable');
  });
});
