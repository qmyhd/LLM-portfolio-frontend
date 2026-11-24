'use client';

/**
 * How the trade went: the stock 1 week, 1 month and 3 months after the fill,
 * then today (a buy) or the lot's buy-to-sell return (a sell), and where the
 * fill sat in the 3-month range around it. Percentages and prices only.
 */

import type { StoryBar, StoryCheckpoint, StoryTrade } from '@/types/api';
import { dateLabel, etDate, etMonthDay, money, pct } from '@/lib/trade-story/copy';
import { isBuy, outcomeTitle, rangeExtent, rangeLine } from '@/lib/trade-story/view';

interface Tile {
  k: string;
  v: string;
  tone: 'up' | 'dn' | 'na';
  s: string;
}

const TONE = { up: 'text-story-buy', dn: 'text-story-sell', na: 'text-story-faint' } as const;
const tone = (r: number | null): Tile['tone'] => (r == null ? 'na' : r >= 0 ? 'up' : 'dn');

function checkpointTile(c: StoryCheckpoint, sign: number): Tile {
  return {
    k: `${c.label} later`,
    v: c.ret == null ? c.why ?? 'n/a' : pct(c.ret),
    // after a sell, the stock falling is the good outcome
    tone: tone(c.ret == null ? null : c.ret * sign),
    s: c.close != null ? `close ${money(c.close)}` : '',
  };
}

function lastTile(t: StoryTrade): Tile | null {
  if (isBuy(t)) {
    const c = t.today;
    if (!c) return null;
    return {
      k: 'Today',
      v: c.ret == null ? c.why ?? 'n/a' : pct(c.ret),
      tone: tone(c.ret),
      s: c.close != null && c.date ? `close ${money(c.close)} on ${etMonthDay(c.date + 'T12:00:00Z')}` : '',
    };
  }
  const sold = dateLabel(etDate(t.executedAt));
  if (t.lotUnknown || t.lotReturn == null || t.lots.length === 0) {
    return { k: 'This lot, buy to sell', v: 'lot unknown', tone: 'na', s: 'no matching buy on record' };
  }
  const first = dateLabel(t.lots[0].buyDate);
  return {
    k: 'This lot, buy to sell',
    v: pct(t.lotReturn),
    tone: tone(t.lotReturn),
    s: t.lots.length === 1 ? `${first} to ${sold}` : `${t.lots.length} buys from ${first} to ${sold}`,
  };
}

export function OutcomeStrip({ trade, bars, fillIdx, isOwner }: { trade: StoryTrade; bars: StoryBar[]; fillIdx: number; isOwner: boolean }) {
  const sign = isBuy(trade) ? 1 : -1;
  const tiles = trade.checkpoints.map((c) => checkpointTile(c, sign));
  const last = lastTile(trade);
  if (last) tiles.push(last);
  const p = trade.rangePosition;
  const ext = rangeExtent(bars, fillIdx);

  return (
    <div className="rounded-2xl border border-story-rule2 bg-story-panel px-[18px] py-4">
      <h4 className="mb-2 mt-0 text-[13.5px] font-semibold">{outcomeTitle(trade, isOwner)}</h4>
      {tiles.length > 0 ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {tiles.map((x) => (
            <div key={x.k} className="min-w-0 rounded-xl bg-story-panel2 px-3 py-2.5">
              <div className="text-xs text-story-muted">{x.k}</div>
              <div className={`text-xl font-semibold tracking-[-.01em] ${TONE[x.tone]}`}>{x.v}</div>
              <div className="text-xs text-story-muted">{x.s}</div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-sm text-story-muted">No price data after this trade yet.</div>
      )}
      {p != null && (
        <div className="mt-3.5">
          <div className="mb-2 text-[13.5px]">{rangeLine(trade, p)}</div>
          <div
            className="relative h-2 rounded-full"
            style={{ background: 'linear-gradient(90deg,rgba(70,199,174,.5),rgba(143,153,174,.25) 50%,rgba(238,123,99,.5))' }}
          >
            <b
              className="absolute -top-[5px] h-[18px] w-[3px] rounded-sm bg-story-ink"
              style={{ left: `calc(${(Math.min(Math.max(p, 0), 1) * 100).toFixed(1)}% - 1px)` }}
            />
          </div>
          {ext && (
            <div className="mt-1.5 flex justify-between text-xs text-story-muted">
              <span>low {money(ext.low)}</span>
              <span>high {money(ext.high)}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
