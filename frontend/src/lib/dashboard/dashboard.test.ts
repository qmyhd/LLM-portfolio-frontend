import { describe, expect, it } from 'vitest';
import type { Position } from '@/types/api';
import type { MoverItem } from '@/types/ideas';
import { allocation } from './allocation';
import { curveShape, nearestIndex, niceTicks, worstDip } from './curve';
import { headline, moveWords, spokenName } from './headline';
import { hasDayMoves, moverRows, stripItems, topMover } from './movers';

const pos = (symbol: string, day: number | null, over: Partial<Position> = {}): Position => ({
  symbol, accountId: null, quantity: null, averageBuyPrice: 10, currentPrice: 12, equity: null, openPnl: null, openPnlPercent: 20,
  dayChange: null, dayChangePercent: day, rawSymbol: null, ...over,
});

describe('headline', () => {
  it('joins what waits with what moved', () => {
    expect(headline({ toReview: 7, mover: { name: 'Rocket Lab', pct: 9.4 }, dayPct: 1.2 }))
      .toBe('Seven ideas are waiting for you, and Rocket Lab is up more than nine percent.');
  });
  it('never mentions review to someone who cannot review', () => {
    const s = headline({ toReview: null, mover: { name: 'Oklo', pct: -7 }, dayPct: 1.2 });
    expect(s).toBe('Oklo is down seven percent, and the portfolio is up more than one percent today.');
    expect(s).not.toMatch(/waiting/);
  });
  it('keeps its grammar for none, one and many', () => {
    const at = (toReview: number) => headline({ toReview, mover: null, dayPct: null });
    expect(at(0)).toBe('Nothing is waiting for you.');
    expect(at(1)).toBe('One idea is waiting for you.');
    expect(at(1240)).toBe('1,240 ideas are waiting for you.');
  });
  it('says nothing it does not know', () => {
    expect(headline({ toReview: null, mover: null, dayPct: null })).toBe('Here is where things stand.');
    expect(headline({ toReview: 2, mover: { name: 'X', pct: 0.01 }, dayPct: 0 })).toBe('Two ideas are waiting for you.');
  });
  it('agrees with the figure printed beside it', () => {
    expect(moveWords(9.97)).toBe('up ten percent'); // the card prints +10.0%
    expect(moveWords(0.96)).toBe('up one percent');
    expect(moveWords(-0.4)).toBe('down less than one percent');
    expect(moveWords(24.8)).toBe('up more than 24 percent');
  });
  it('says company names the short way', () => {
    expect(spokenName('NVIDIA Corp.', 'NVDA')).toBe('NVIDIA');
    expect(spokenName('Amazon.com Inc.', 'AMZN')).toBe('Amazon.com');
    expect(spokenName('', 'ZZZ')).toBe('ZZZ');
    expect(spokenName(undefined, 'ZZZ')).toBe('ZZZ');
  });
});

describe('movers', () => {
  const list = [pos('A', 1), pos('B', -5), pos('C', null), pos('D', 3)];
  it('ranks by size of move, unknown last', () => {
    const rows = moverRows(list, 'day');
    expect(rows.map((r) => r.symbol)).toEqual(['B', 'D', 'A', 'C']);
    expect(rows.map((r) => Math.round(r.bar))).toEqual([100, 60, 20, 0]);
    expect(rows[3].pct).toBeNull();
  });
  it('a pending price is a dash, not a zero, and stays out of the strip', () => {
    const p = [pos('A', 1), pos('BTC', null, { priceSource: 'avgcost', openPnlPercent: null }), pos('SOL', null, { currentPrice: null })];
    for (const r of moverRows(p, 'open').filter((r) => r.symbol !== 'A')) expect(r).toMatchObject({ pricePending: true, price: null, pct: null });
    expect(stripItems(p).map((x) => x.symbol)).toEqual(['A']);
  });
  it('a flat day draws no bars', () => expect(moverRows([pos('A', 0)], 'day')[0].bar).toBe(0));
  it('does not reorder the cached positions', () => {
    stripItems(list);
    moverRows(list, 'week');
    expect(list.map((p) => p.symbol)).toEqual(['A', 'B', 'C', 'D']);
  });
  it('fills the strip by weight when nothing moved', () => {
    const quiet = [pos('A', 0, { portfolioDiversity: 2 }), pos('B', 0, { portfolioDiversity: 9 }), pos('C', 0, { currentPrice: 0, portfolioDiversity: 50 })];
    expect(stripItems(quiet).map((p) => p.symbol)).toEqual(['B', 'A']);
    expect(hasDayMoves(quiet)).toBe(false);
    expect(hasDayMoves(list)).toBe(true);
  });
  it('knows when the server fell back to return since purchase', () => {
    const item = { symbol: 'A', dayChangePct: null, openPnlPct: 40 } as MoverItem;
    expect(topMover({ topGainers: [item], topLosers: [], source: 'unrealized' })).toEqual({ symbol: 'A', pct: 40, today: false });
    expect(topMover({ topGainers: [{ ...item, dayChangePct: 3 }], topLosers: [], source: 'intraday' })).toEqual({ symbol: 'A', pct: 3, today: true });
    expect(topMover({ topGainers: [], topLosers: [], source: 'intraday' })).toBeNull();
    expect(topMover(undefined)).toBeNull();
  });
});

describe('allocation', () => {
  const w = (symbol: string, portfolioDiversity?: number) => pos(symbol, 0, { portfolioDiversity });
  it('names the biggest and adds up the rest', () => {
    const s = allocation([w('A', 30), w('B', 25), w('C', 15), w('D', 12), w('E', 8), w('F', 6), w('G', 4)]);
    expect(s.map((x) => x.symbol)).toEqual(['A', 'B', 'C', 'D', 'E', null]);
    expect(s[5]).toMatchObject({ pct: 10, count: 2 });
    expect(s.reduce((t, x) => t + x.pct, 0)).toBe(100);
  });
  it('never hides a single holding behind "other"', () => {
    expect(allocation(['A', 'B', 'C', 'D', 'E', 'F'].map((s) => w(s, 10))).every((x) => x.symbol)).toBe(true);
  });
  it('merges one ticker held twice and skips unknown weights', () => {
    expect(allocation([w('A', 10), w('A', 5), w('B')])).toEqual([{ key: 'A', symbol: 'A', pct: 15, count: 1 }]);
  });
});

describe('curve', () => {
  it('measures a dip from the high, compounded', () => {
    expect(worstDip([0, 50, 20, 60])).toBeCloseTo(-20);
    expect(worstDip([0, 1, 2])).toBe(0);
    expect(worstDip([0, -10])).toBeCloseTo(-10);
    expect(worstDip([3])).toBeNull();
  });
  it('uses round ticks inside the range', () => {
    expect(niceTicks(0, 30)).toEqual([0, 10, 20, 30]);
    expect(niceTicks(-3, 14)).toEqual([0, 5, 10]);
    expect(niceTicks(5, 5)).toEqual([5]);
  });
  it('keeps zero in view for returns and fills towards it', () => {
    const c = curveShape([2, 5, 3], 100, 50, true);
    expect(c.baseY).toBe(50);
    expect(c.y(5)).toBeGreaterThan(0);
    const d = curveShape([-1, 4], 100, 50, true);
    expect(d.baseY).toBeGreaterThan(0);
    expect(d.baseY).toBeLessThan(50);
  });
  it('survives a flat series', () => expect(curveShape([0, 0], 100, 50, true).line).not.toMatch(/NaN/));
  it('finds the point under the finger', () => {
    expect(nearestIndex(-5, 100, 11)).toBe(0);
    expect(nearestIndex(52, 100, 11)).toBe(5);
    expect(nearestIndex(500, 100, 11)).toBe(10);
  });
});
