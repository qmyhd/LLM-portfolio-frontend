/**
 * Pure view logic for the holdings table, the crypto header and the positions
 * page, so that a hidden (null) dollar size never turns into `$0.00`, `0.0%`,
 * a wrong arrow or an unsortable column.
 *
 * Every decision keys on the value itself (`isHidden`), never on the browser's
 * idea of the role. An owner (all fields present) gets the same numbers as
 * before; a non-owner gets percentages, which the server sends to everyone.
 */

import type { Position, PortfolioSummary } from '@/types/api';
import { COMPANY_NAMES, isPricePending, type UiPosition } from '@/lib/mappers';
import { formatNumber, formatPercent, formatPrice, formatQuantity } from '@/lib/format';
import { isHidden, signOf } from '@/lib/guest-view';

// ---------------------------------------------------------------------------
// Signs
// ---------------------------------------------------------------------------

export type Sign = 'up' | 'down' | 'flat';

/** Text colour token for a direction. Same classes as `pnlTextColor`. */
export function signTextClass(sign: Sign): string {
  if (sign === 'up') return 'text-profit';
  if (sign === 'down') return 'text-loss';
  return 'text-foreground-muted';
}

/** Pill background token for a direction. Same classes as `pnlBgColor`. */
export function signBgClass(sign: Sign): string {
  if (sign === 'up') return 'bg-profit/10';
  if (sign === 'down') return 'bg-loss/10';
  return 'bg-background-tertiary';
}

/**
 * A portfolio weight, for every viewer: anything that would round to "0.0%"
 * (or "-0.0%") but isn't zero reads "<0.1%" / "-<0.1%" instead.
 */
export function guestWeightText(pct: number | null | undefined): string {
  if (!isHidden(pct) && Number.isFinite(pct) && pct !== 0 && Math.abs(pct) < 0.05) {
    return pct > 0 ? '<0.1%' : '-<0.1%';
  }
  return formatPercent(pct, 1);
}

/** Returns on the stacked small-screen line: one decimal, like the weight beside them. */
export function shortPercentText(pct: number | null | undefined): string {
  return formatPercent(pct, 1, { showSign: true });
}

/** A finite number, or null when hidden, missing or not finite. */
function num(v: number | null | undefined): number | null {
  return isHidden(v) || !Number.isFinite(v) ? null : v;
}

// ---------------------------------------------------------------------------
// Row model
// ---------------------------------------------------------------------------

export interface HoldingRow {
  symbol: string;
  companyName: string;
  assetType?: string;
  /** Dollar size. null = hidden. Only used to sort when present. */
  equity: number | null;
  /** Share count. null = hidden. */
  quantity: number | null;
  /** Share of the portfolio, 0-100. null = unknown. */
  weightPct: number | null;
  plPct: number | null;
  dayPct: number | null;
  avgCost: number | null;
  price: number | null;
  plSign: Sign;
  daySign: Sign;
  weightText: string;
  plText: string;
  dayText: string;
  /** One-decimal versions for the stacked small-screen line. */
  plShortText: string;
  dayShortText: string;
  avgCostText: string;
  priceText: string;
  /** No market price yet: say "Price pending" beside the dashes. */
  pricePending: boolean;
  /** null when the share count is hidden: render nothing. */
  quantityText: string | null;
}

/** Row for the dashboard Holdings table / crypto table. Weight is `portfolioDiversity`. */
export function toHoldingRow(p: Position): HoldingRow {
  const weightPct = num(p.portfolioDiversity);
  const pricePending = isPricePending(p);
  const plPct = pricePending ? null : num(p.openPnlPercent);
  const dayPct = pricePending ? null : num(p.dayChangePercent);
  const quantity = num(p.quantity);
  const price = pricePending ? null : num(p.currentPrice);
  return {
    symbol: p.symbol,
    companyName: p.companyName || COMPANY_NAMES[p.symbol] || '',
    assetType: p.assetType,
    equity: num(p.equity),
    quantity,
    weightPct,
    plPct,
    dayPct,
    avgCost: num(p.averageBuyPrice),
    price,
    plSign: signOf(plPct),
    daySign: signOf(dayPct),
    weightText: guestWeightText(weightPct),
    plText: formatPercent(plPct, 2, { showSign: true }),
    dayText: formatPercent(dayPct, 2, { showSign: true }),
    plShortText: shortPercentText(plPct),
    dayShortText: shortPercentText(dayPct),
    avgCostText: formatPrice(num(p.averageBuyPrice)),
    priceText: formatPrice(price),
    pricePending,
    quantityText: quantity === null ? null : formatQuantity(quantity),
  };
}

/**
 * Sum of the market values, or null when any is hidden. An owner's positions
 * page weighs each row against this sum, as it always has.
 */
export function totalMarketValue(positions: UiPosition[]): number | null {
  let sum = 0;
  for (const p of positions) {
    if (isHidden(p.marketValue)) return null;
    sum += p.marketValue;
  }
  return sum;
}

/**
 * Row for the positions page. When market values are present the weight is
 * computed from them as before (`value / total`, 0 when the total is 0). When
 * they are hidden the weight is the server's `portfolioDiversity`, never
 * recomputed. Arrows keep the owner's dollar rule (`>= 0` is up) while the
 * dollars exist and follow the percentage once they are hidden.
 */
export function uiPositionToRow(p: UiPosition, total: number | null): HoldingRow {
  const plPct = num(p.unrealizedPLPercent);
  const dayPct = num(p.dayChangePercent);
  const mv = num(p.marketValue);
  const weightPct =
    mv !== null && total !== null ? (total > 0 ? (mv / total) * 100 : 0) : num(p.weightPct);

  const plSign: Sign = isHidden(p.unrealizedPL) || plPct === null
    ? signOf(plPct)
    : p.unrealizedPL >= 0 ? 'up' : 'down';

  const dayIsDash = (isHidden(p.dayChange) || p.dayChange === 0) && dayPct === 0;
  const daySign: Sign = dayIsDash || dayPct === null
    ? 'flat'
    : isHidden(p.dayChange)
      ? signOf(dayPct)
      : dayPct >= 0 ? 'up' : 'down';

  const quantity = num(p.quantity);
  return {
    symbol: p.symbol,
    companyName: p.companyName,
    assetType: p.assetType,
    equity: mv,
    quantity,
    weightPct,
    plPct,
    dayPct,
    avgCost: num(p.averageCost),
    price: num(p.currentPrice),
    plSign,
    daySign,
    weightText: guestWeightText(weightPct),
    plText: formatPercent(plPct, 2, { showSign: true }),
    dayText: dayIsDash ? '—' : formatPercent(dayPct, 2, { showSign: true }),
    plShortText: shortPercentText(plPct),
    dayShortText: dayIsDash ? '—' : shortPercentText(dayPct),
    avgCostText: formatPrice(num(p.averageCost)),
    priceText: formatPrice(num(p.currentPrice)),
    pricePending: p.pricePending,
    quantityText: quantity === null ? null : formatQuantity(quantity),
  };
}

// ---------------------------------------------------------------------------
// Sorting
// ---------------------------------------------------------------------------

export type SortDir = 'asc' | 'desc';
export type SortKey =
  | 'symbol'
  | 'equity'
  | 'weight'
  | 'currentPrice'
  | 'quantity'
  | 'averageBuyPrice'
  | 'openPnlPercent'
  | 'dayChange';

/** Visible name of each sort key, for the small-screen sort select. */
const SORT_LABELS: Record<SortKey, string> = {
  symbol: 'Ticker',
  equity: 'Weight',
  weight: 'Weight',
  currentPrice: 'Price',
  quantity: 'Qty',
  averageBuyPrice: 'Avg Cost',
  openPnlPercent: 'Return',
  dayChange: 'Today',
};

export function sortLabel(key: SortKey): string {
  return SORT_LABELS[key];
}

/**
 * Options for the small-screen sort select. The active key is always among
 * them, with its own label, so the select never shows "Weight" for a sort
 * that is really by price or cost.
 */
export function sortSelectOptions(
  weightKey: SortKey,
  activeKey: SortKey,
): { key: SortKey; label: string }[] {
  const keys: SortKey[] = [weightKey, 'openPnlPercent', 'dayChange', 'symbol'];
  if (!keys.includes(activeKey)) keys.push(activeKey);
  return keys.map((key) => ({ key, label: sortLabel(key) }));
}

const SORT_KEYS: readonly SortKey[] = [
  'symbol', 'equity', 'weight', 'currentPrice', 'quantity', 'averageBuyPrice', 'openPnlPercent', 'dayChange',
];

export function isSortKey(v: unknown): v is SortKey {
  return typeof v === 'string' && (SORT_KEYS as readonly string[]).includes(v);
}

/** True when a private column has no value on at least one row. */
export function isColumnHidden(rows: HoldingRow[], key: 'equity' | 'quantity'): boolean {
  return rows.some((r) => isHidden(r[key]));
}

/**
 * The sort that will actually be applied. A key that points at a hidden
 * column (a share count or dollar size the server withheld, including one
 * restored from localStorage) or that is not a known key falls back to
 * weight, descending. A bad direction becomes descending.
 */
export function resolveSort(
  rows: HoldingRow[],
  key: string,
  dir: string,
): { key: SortKey; dir: SortDir } {
  const safeDir: SortDir = dir === 'asc' ? 'asc' : 'desc';
  if (!isSortKey(key)) return { key: 'weight', dir: 'desc' };
  // Weight and size are the same column: map a saved key to whichever this
  // viewer has, so the right header is highlighted.
  if (key === 'weight' && !isColumnHidden(rows, 'equity')) return { key: 'equity', dir: safeDir };
  if ((key === 'equity' || key === 'quantity') && isColumnHidden(rows, key)) {
    return { key: 'weight', dir: 'desc' };
  }
  return { key, dir: safeDir };
}

function sortValue(row: HoldingRow, key: SortKey): number | string | null {
  switch (key) {
    case 'symbol': return row.symbol;
    case 'equity': return row.equity;
    case 'weight': return row.weightPct;
    case 'currentPrice': return row.price;
    case 'quantity': return row.quantity;
    case 'averageBuyPrice': return row.avgCost;
    case 'openPnlPercent': return row.plPct;
    // The Today column shows the percentage, so sort by the same metric.
    case 'dayChange': return row.dayPct;
  }
}

/**
 * New array sorted by `key`/`dir` after `resolveSort`. A row with no value for
 * the key goes last in either direction; the comparator never subtracts
 * nulls, so it never returns NaN.
 */
export function sortRows(rows: HoldingRow[], key: string, dir: string): HoldingRow[] {
  const s = resolveSort(rows, key, dir);
  return [...rows].sort((a, b) => {
    const av = sortValue(a, s.key);
    const bv = sortValue(b, s.key);
    if (typeof av === 'string' && typeof bv === 'string') {
      return s.dir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
    }
    const an = typeof av === 'number' && Number.isFinite(av) ? av : null;
    const bn = typeof bv === 'number' && Number.isFinite(bv) ? bv : null;
    if (an === null && bn === null) return 0;
    if (an === null) return 1;
    if (bn === null) return -1;
    const diff = an - bn;
    return s.dir === 'asc' ? diff : -diff;
  });
}

// ---------------------------------------------------------------------------
// Crypto header
// ---------------------------------------------------------------------------

export interface CryptoHeader {
  /** false when there is no weight to show: omit the "of portfolio" text. */
  showWeight: boolean;
  weightPct: number | null;
  weightText: string;
  pnlPct: number | null;
  pnlText: string;
  pnlSign: Sign;
  /** Whether every crypto row carries a share count (so a Qty column is real). */
  showQuantity: boolean;
}

/**
 * Crypto weight and P/L for the section header. With dollars present they are
 * computed from them exactly as before. With dollars hidden they come from
 * the server's `cryptoWeightPct` / `cryptoPnlPct`, and read "—" when those
 * are null.
 */
export function cryptoHeader(
  crypto: Position[],
  summary: PortfolioSummary | null | undefined,
): CryptoHeader {
  const equityOk = crypto.every((p) => !isHidden(p.equity));
  const portfolioEquity = summary?.totalEquity;
  const weightFromDollars = equityOk && !isHidden(portfolioEquity);

  let weightPct: number | null;
  if (weightFromDollars) {
    const value = crypto.reduce((s, p) => s + (p.equity as number), 0);
    const pe = portfolioEquity as number;
    weightPct = pe > 0 ? (value / pe) * 100 : null;
  } else {
    weightPct = num(summary?.cryptoWeightPct);
  }

  const pnlOk = crypto.every((p) => !isHidden(p.openPnl) && !isHidden(p.quantity));
  let pnlPct: number | null;
  if (pnlOk) {
    const pnl = crypto.reduce((s, p) => s + (p.openPnl as number), 0);
    const cost = crypto.reduce((s, p) => s + (p.quantity as number) * p.averageBuyPrice, 0);
    pnlPct = cost > 0 ? (pnl / cost) * 100 : 0;
  } else {
    pnlPct = num(summary?.cryptoPnlPct);
  }

  return {
    showWeight: weightPct !== null,
    weightPct,
    weightText: guestWeightText(weightPct),
    pnlPct,
    pnlText: formatPercent(pnlPct, 2, { showSign: true }),
    pnlSign: signOf(pnlPct),
    showQuantity: crypto.every((p) => !isHidden(p.quantity)),
  };
}

// ---------------------------------------------------------------------------
// Breakdown bars (positions page)
// ---------------------------------------------------------------------------

export interface BreakdownBar {
  label: string;
  percent: number;
  percentText: string;
}

const ASSET_LABELS: Record<string, string> = {
  equity: 'Equity',
  etf: 'ETF',
  adr: 'ADR',
  crypto: 'Crypto',
  cryptocurrency: 'Crypto',
  option: 'Options',
  cash: 'Cash',
};

export function assetTypeLabel(key: string): string {
  const k = key.trim().toLowerCase();
  if (!k) return 'Other';
  return ASSET_LABELS[k] ?? k.charAt(0).toUpperCase() + k.slice(1);
}

function bar(label: string, percent: number, guest = false): BreakdownBar {
  return {
    label,
    percent,
    percentText: guest ? guestWeightText(percent) : `${formatNumber(percent, 1)}%`,
  };
}

export interface Breakdown {
  /** "sector" for an owner's groups; "assetType" for the server's shares. */
  source: 'sector' | 'assetType';
  bars: BreakdownBar[];
}

/**
 * Bars for the positions page block. With market values present: grouped by
 * `sector` and weighed against the total, as before. With them hidden: the
 * server's asset-type shares (`assetBreakdownPct`). Returns null (hide the
 * block) when neither is available.
 */
export function breakdownBars(
  positions: UiPosition[],
  assetBreakdownPct: Record<string, number> | null | undefined,
): Breakdown | null {
  const total = totalMarketValue(positions);
  if (total !== null && positions.length > 0) {
    const groups: Record<string, number> = {};
    for (const p of positions) {
      const sector = p.sector || 'Other';
      groups[sector] = (groups[sector] || 0) + (p.marketValue as number);
    }
    const bars = Object.entries(groups)
      .sort(([, a], [, b]) => b - a)
      .map(([sector, value]) => bar(sector, total > 0 ? (value / total) * 100 : 0));
    return { source: 'sector', bars };
  }

  if (positions.length === 0 || !assetBreakdownPct) return null;
  const bars = Object.entries(assetBreakdownPct)
    .filter(([, v]) => typeof v === 'number' && Number.isFinite(v) && v > 0)
    .sort(([, a], [, b]) => b - a)
    .map(([k, v]) => bar(assetTypeLabel(k), v, true));
  return bars.length > 0 ? { source: 'assetType', bars } : null;
}
