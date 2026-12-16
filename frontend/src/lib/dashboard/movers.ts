import type { Position } from '@/types/api';
import type { MoverItem, MoversResponse } from '@/types/ideas';
import { COMPANY_NAMES, isPricePending } from '@/lib/mappers';

const num = (v: number | null | undefined): number | null => (v == null || !Number.isFinite(v) ? null : v);
/** Biggest move first whatever its direction; unknown last. */
const byMove = (a: number | null, b: number | null) => (b === null ? -1 : Math.abs(b)) - (a === null ? -1 : Math.abs(a));

/** Holdings for the ticker strip: the day's biggest moves, then by weight when nothing has moved. */
export function stripItems(positions: Position[], limit = 14): Position[] {
  return positions
    .filter((p) => !isPricePending(p) && (p.currentPrice ?? 0) > 0)
    .sort((a, b) => byMove(num(a.dayChangePercent), num(b.dayChangePercent)) || (b.portfolioDiversity ?? 0) - (a.portfolioDiversity ?? 0))
    .slice(0, limit);
}

export type MoveWindow = 'day' | 'week' | 'open';

export interface MoverRow {
  symbol: string;
  name: string;
  assetType?: string;
  price: number | null;
  pct: number | null;
  pricePending: boolean;
  /** 0 to 100: this move against the biggest one in the list. */
  bar: number;
}

/** Every holding ranked by the size of its move over `window` ("open" is return since purchase). */
export function moverRows(positions: Position[], window: MoveWindow): MoverRow[] {
  const pctOf = (p: Position) => num(window === 'day' ? p.dayChangePercent : window === 'week' ? p.weekChangePct : p.openPnlPercent);
  const rows = positions.map((p) => ({
    symbol: p.symbol,
    name: p.companyName || COMPANY_NAMES[p.symbol] || '',
    assetType: p.assetType,
    price: isPricePending(p) ? null : num(p.currentPrice),
    pct: isPricePending(p) ? null : pctOf(p),
    pricePending: isPricePending(p),
  }));
  const max = Math.max(...rows.map((r) => Math.abs(r.pct ?? 0)), 0);
  return rows.sort((a, b) => byMove(a.pct, b.pct)).map((r) => ({ ...r, bar: max > 0 ? (Math.abs(r.pct ?? 0) / max) * 100 : 0 }));
}

/** True when any holding has moved today. Off-hours the day column is all zero, and return since purchase says more. */
export function hasDayMoves(positions: Position[]): boolean {
  return positions.some((p) => (num(p.dayChangePercent) ?? 0) !== 0);
}

export interface TopMover {
  symbol: string;
  pct: number | null;
  /** false: no prices for today, so the server ranked by return since purchase. */
  today: boolean;
}

export function topMover(movers: MoversResponse | undefined): TopMover | null {
  const item: MoverItem | undefined = movers?.topGainers?.[0] ?? movers?.topLosers?.[0];
  if (!item) return null;
  const today = item.dayChangePct != null && movers?.source !== 'unrealized';
  return { symbol: item.symbol, pct: num(item.dayChangePct ?? item.openPnlPct), today };
}
