import { describe, expect, it } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { VitalsPanel } from '@/components/vitals/VitalsPanel';
import { buildGroups, compact } from './rows';
import type { Vitals } from './types';

const base: Vitals = {
  ticker: 'MRNA', enough: true, bars: 300, asOf: '2026-12-11', close: 225,
  trend: { state: 'bullish', strength: 62, strengthLabel: 'Very strong', ageBars: 15 },
  market: { state: 'choppy', symbol: 'SPY' },
  sma: [10, 20, 50, 200].map((n, i) => ({ n, value: 100, pctAbove: [0.1356, 0.2292, 0.6274, -0.05][i] })),
  atr: { value: 15.19, pct: 0.068 },
  stretch20: { atrMultiple: 2.8, label: 'above (very stretched)' },
  stretch50: { atrMultiple: 5.7, label: 'above (extended)' },
  range: { avgPct: 0.078, todayPct: 0.141, ratio: 1.8, label: 'wide' },
  volume: { relative: 1.71, label: 'much heavier than normal', today: 28.9e6, avg: 17e6, dollarToday: 6.5e9, dollarAvg: 3.1e9, buyPressure: 0.68 },
  pctFromHigh52w: 0,
  pastYear: { ret: 3, spyRet: 0.2, vsMarket: 2.8 },
  rs: { rating: 99, score: 1, universe: 40 },
  pullbacks: { horizonBars: 5, count: 67, pending: 1, winRate: 0.43, lowSample: false,
    byGrade: [{ grade: 'A', count: 10, winRate: 0.46 }, { grade: 'B', count: 20, winRate: 0.38 }, { grade: 'C', count: 37, winRate: null }], today: null },
  patterns: { timeframes: [{ tf: 'D', type: '2U', sequence: ['1', '2U', '2U'], color: 'green' }], ftfc: 'bullish',
    threeLineStrike: { kind: 'bearish', barsAgo: 0, date: '2026-12-11' } },
  earnings: { days: 17, date: '2026-12-28' },
};
const rows = (v: Vitals) => Object.fromEntries(buildGroups(v).flatMap((g) => g.rows).map((r) => [r.key, r]));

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
    expect(r.rvol).toMatchObject({ value: '171% (much heavier than normal)', tone: 'warn' });
    expect(r.high.value).toBe('At the high');
    expect(r.sma200).toMatchObject({ value: '5.00% below', tone: 'bad', marker: '!' });
    expect(r.dots.value).toBe('43% won (67 dots)');
    expect(r.dots.tone).toBe('bad');
    expect(r.tls.tone).toBe('warn');
    expect(r.earn.value).toBe('in 17 days (2026-12-28)');
    expect(r.past.value).toBe('Beating the market by 280%');
  });
  it('omits rows with no data and the earnings row when unknown', () => {
    const r = rows({ ...base, rs: { rating: null, score: null, universe: 3 }, earnings: null, pullbacks: null });
    expect(r.rs).toBeUndefined();
    expect(r.earn).toBeUndefined();
    expect(r.dots).toBeUndefined();
  });
});

describe('VitalsPanel', () => {
  it('renders groups and markers', () => {
    const html = renderToStaticMarkup(createElement(VitalsPanel, { vitals: base }));
    expect(html).toContain('Trend (daily)');
    expect(html).toContain('BULLISH');
    expect(html).toContain('▲');
    expect(html).toContain('Price vs average');
    expect(html).toContain('40 tracked symbols');
  });
  it('shows the insufficient-history message', () => {
    const html = renderToStaticMarkup(createElement(VitalsPanel, { vitals: { ...base, enough: false, bars: 20 } }));
    expect(html).toContain('Not enough daily history');
  });
  it('shows loading and error states', () => {
    expect(renderToStaticMarkup(createElement(VitalsPanel, { isLoading: true }))).toContain('vitals-loading');
    expect(renderToStaticMarkup(createElement(VitalsPanel, { error: new Error('x') }))).toContain('unavailable');
  });
});
