/**
 * Mapping layer: Backend API types → UI-friendly display types.
 *
 * Single source of truth for all field renaming between the FastAPI
 * backend response shapes (types/api.ts) and the display models
 * consumed by standalone pages.
 *
 * Dashboard components (PositionsTable, RecentOrders, etc.) use the
 * api.ts types directly and do NOT need these mappers.
 */

import type { Position as ApiPosition, Order as ApiOrder } from '@/types/api';

// ---------------------------------------------------------------------------
// Client-side company name fallback until backend provides names for all tickers
// ---------------------------------------------------------------------------
export const COMPANY_NAMES: Record<string, string> = {
  AAPL: 'Apple Inc.',
  MSFT: 'Microsoft Corp.',
  GOOGL: 'Alphabet Inc.',
  GOOG: 'Alphabet Inc.',
  NVDA: 'NVIDIA Corp.',
  TSLA: 'Tesla Inc.',
  META: 'Meta Platforms',
  AMD: 'Advanced Micro Devices',
  PLTR: 'Palantir Technologies',
  AMZN: 'Amazon.com Inc.',
  NFLX: 'Netflix Inc.',
  SPY: 'SPDR S&P 500 ETF',
  QQQ: 'Invesco QQQ Trust',
  SOFI: 'SoFi Technologies',
  NIO: 'NIO Inc.',
  RIVN: 'Rivian Automotive',
  COIN: 'Coinbase Global',
  MARA: 'Marathon Digital',
  INTC: 'Intel Corp.',
  DIS: 'Walt Disney Co.',
  BA: 'Boeing Co.',
  JPM: 'JPMorgan Chase',
  V: 'Visa Inc.',
  WMT: 'Walmart Inc.',
};

// ---------------------------------------------------------------------------
// UI display types (used by standalone pages)
// ---------------------------------------------------------------------------

/**
 * Position display model used by /positions page.
 * Field names are human-friendly (averageCost, marketValue, etc.).
 *
 * quantity, marketValue, totalCost, unrealizedPL and dayChange are null when
 * the backend hid them (non-owner). null is hidden; 0 is a real zero.
 */
export interface UiPosition {
  symbol: string;
  companyName: string;
  quantity: number | null;
  averageCost: number;
  currentPrice: number | null; // null while the price is pending
  marketValue: number | null;
  totalCost: number | null;
  unrealizedPL: number | null;
  unrealizedPLPercent: number | null;
  dayChange: number | null;
  dayChangePercent: number | null;
  /** No market price yet: show a dash and "Price pending", never a zero. */
  pricePending: boolean;
  weightPct: number | null; // share of the portfolio (portfolioDiversity)
  sector: string;
  assetType: string;
}

/**
 * Order display model used by /orders page.
 * Normalises casing and field names.
 */
export interface UiOrder {
  id: string;
  symbol: string;
  side: 'buy' | 'sell';
  type: string;
  status: 'filled' | 'pending' | 'cancelled' | 'rejected' | 'expired';
  quantity: number | null; // null when hidden
  filledQuantity: number | null; // null when hidden
  price: number | null;
  limitPrice: number | null;
  stopPrice: number | null;
  createdAt: string;
  filledAt: string | null;
  totalValue: number | null;
  tradePct: number | null; // row size as % of the portfolio
}

// ---------------------------------------------------------------------------
// Mapper functions
// ---------------------------------------------------------------------------

/**
 * True when a holding has no market price yet: the server fell back to the
 * average cost, or sent no price. A price, return or day change shown for it
 * would be made up. Older backends send no `priceSource` and are never pending.
 */
export function isPricePending(p: Pick<ApiPosition, 'currentPrice' | 'priceSource'>): boolean {
  return p.priceSource === 'avgcost' || p.currentPrice == null;
}

/**
 * Map a backend Position to the UI display model.
 *
 * Renames:
 *   averageBuyPrice → averageCost
 *   equity          → marketValue
 *   openPnl         → unrealizedPL
 *   openPnlPercent  → unrealizedPLPercent
 *
 * Computes:
 *   totalCost = quantity × averageCost (null when quantity is hidden)
 *
 * Defaults:
 *   companyName = "" (backend doesn't provide it yet)
 *   sector      = "" (backend doesn't provide it yet)
 */
export function toUiPosition(api: ApiPosition): UiPosition {
  const averageCost = api.averageBuyPrice ?? 0;
  const quantity = api.quantity ?? null;
  const pending = isPricePending(api);

  return {
    symbol: api.symbol,
    companyName: api.companyName || COMPANY_NAMES[api.symbol] || '',
    quantity,
    averageCost,
    currentPrice: pending ? null : api.currentPrice,
    marketValue: api.equity ?? null,
    totalCost: quantity === null ? null : quantity * averageCost,
    unrealizedPL: api.openPnl ?? null,
    unrealizedPLPercent: pending ? null : api.openPnlPercent ?? null,
    dayChange: api.dayChange ?? null,
    dayChangePercent: pending ? null : api.dayChangePercent ?? null,
    pricePending: pending,
    weightPct: api.portfolioDiversity ?? null,
    sector: '',
    assetType: api.assetType ?? 'equity',
  };
}

/**
 * Map a backend Order to the UI display model.
 *
 * Renames:
 *   brokerageOrderId → id
 *   action           → side (lower-cased)
 *   totalQuantity    → quantity
 *   executionPrice   → price
 *   timePlaced       → createdAt
 *   timeExecuted     → filledAt
 *
 * Computes:
 *   filledQuantity (not in API — default 0, but quantity for filled)
 *   totalValue = quantity × price
 *
 * Normalises:
 *   status to lowercase with 'canceled' → 'cancelled'
 */
export function toUiOrder(api: ApiOrder): UiOrder {
  const statusMap: Record<string, UiOrder['status']> = {
    executed: 'filled',
    filled: 'filled',
    pending: 'pending',
    cancelled: 'cancelled',
    canceled: 'cancelled',
    rejected: 'rejected',
    expired: 'expired',
  };
  const rawStatus = (api.status ?? '').toLowerCase();
  const status = statusMap[rawStatus] ?? 'pending';

  const side: 'buy' | 'sell' = (api.action ?? '').toUpperCase() === 'SELL' ? 'sell' : 'buy';

  const price = api.executionPrice ?? api.limitPrice ?? null;
  const quantity = api.totalQuantity ?? null;
  const totalValue =
    quantity !== null && price != null && price > 0 ? quantity * price : null;

  return {
    id: api.brokerageOrderId,
    symbol: api.symbol,
    side,
    type: api.orderType ?? 'market',
    status,
    quantity,
    filledQuantity: quantity === null ? null : status === 'filled' ? quantity : 0,
    price,
    limitPrice: api.limitPrice ?? null,
    stopPrice: api.stopPrice ?? null,
    createdAt: api.timePlaced ?? '',
    filledAt: api.timeExecuted ?? null,
    totalValue,
    tradePct: api.tradePct ?? null,
  };
}
