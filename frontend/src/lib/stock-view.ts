/**
 * Pure view logic for the stock page: the position card, the chart's order
 * markers, the Trade Activity block and the analysis panel's states.
 *
 * Decisions key on the data (`isHidden`), never on the browser's idea of the
 * role. An owner (money fields present) gets exactly the numbers the card has
 * always shown; a non-owner gets the percentages the server sends to everyone.
 */

import type { ChartOrder, Position, StockProfileCurrent } from '@/types/api';
import { formatNumber, formatPercent, formatPrice, formatQuantity } from '@/lib/format';
import { isHidden, signOf } from '@/lib/guest-view';
import { guestWeightText, type Sign } from '@/lib/holdings-view';
import { isPricePending } from '@/lib/mappers';

/** A finite number, or null when hidden, missing or not finite. */
function num(v: number | null | undefined): number | null {
  return isHidden(v) || !Number.isFinite(v) ? null : v;
}

// ---------------------------------------------------------------------------
// Position card
// ---------------------------------------------------------------------------

export type CardProfile = Pick<
  StockProfileCurrent,
  'held' | 'positionWeightPct' | 'avgBuyPrice' | 'unrealizedPnlPct'
>;

export interface PositionCardInput {
  /** The /api/portfolio rows for this ticker (one merged row for a non-owner). */
  positions: Position[];
  /** `summary.totalEquity`; null for a non-owner. */
  totalEquity: number | null | undefined;
  /** /api/stocks/{t}; null while loading or if it failed (see `profileState`). */
  profile?: CardProfile | null;
  /** Where the profile fetch stands. Default: 'ready' when `profile` is set, else 'loading'. */
  profileState?: 'loading' | 'ready' | 'error';
  /** The browser's role flag. May hide more; never shows more. */
  hideSizes?: boolean;
}

export interface PositionCardModel {
  /**
   * 'none' renders the "No position" state (only when the profile says not
   * held); 'loading' the skeleton; 'unknown' renders nothing, since we can't
   * tell whether it is held.
   */
  kind: 'none' | 'position' | 'loading' | 'unknown';
  /** '▲', '▼', or '' when there is no total return to show. */
  heroArrow: '▲' | '▼' | '';
  heroText: string;
  heroSign: Sign;
  /** null = hide the Shares tile. */
  sharesText: string | null;
  todayText: string;
  todaySign: Sign;
  avgCostText: string;
  /** Text for the "of portfolio" tile; '—' when unknown. */
  weightText: string;
  weightKnown: boolean;
  /** Per-account lines. Empty unless an owner holds the ticker in several accounts. */
  accounts: { name: string; sharesText: string }[];
  /** No market price yet: returns are dashes and the card says so. */
  pricePending: boolean;
}

/** Arrow for a sign: flat (zero, hidden or unknown) has none, matching its muted colour. */
export function arrowFor(sign: 'up' | 'down' | 'flat'): '▲' | '▼' | '' {
  return sign === 'up' ? '▲' : sign === 'down' ? '▼' : '';
}

const EMPTY: PositionCardModel = {
  kind: 'none',
  heroArrow: '',
  heroText: '—',
  heroSign: 'flat',
  sharesText: null,
  todayText: '—',
  todaySign: 'flat',
  avgCostText: '—',
  weightText: '—',
  weightKnown: false,
  accounts: [],
  pricePending: false,
};

/** True when every row carries the dollar and share fields the owner's math needs. */
function hasMoney(positions: Position[]): boolean {
  return positions.every(
    (p) => !isHidden(p.quantity) && !isHidden(p.equity) && !isHidden(p.averageBuyPrice),
  );
}

function ownerModel(
  positions: Position[],
  totalEquity: number | null | undefined,
  hideSizes: boolean,
): PositionCardModel {
  const totalShares = positions.reduce((s, p) => s + (p.quantity as number), 0);
  const totalValue = positions.reduce((s, p) => s + (p.equity as number), 0);
  const totalCost = positions.reduce((s, p) => s + (p.quantity as number) * p.averageBuyPrice, 0);
  const weightedAvgCost = totalShares > 0 ? totalCost / totalShares : null;
  // Without a market price the equity is only the cost again, and the
  // difference would read as a true 0%.
  const pricePending = positions.some(isPricePending);
  const unrealizedPL = pricePending ? null : totalValue - totalCost;
  const unrealizedPLPct = unrealizedPL === null ? null : totalCost > 0 ? (unrealizedPL / totalCost) * 100 : 0;

  // Day change pct, weighted by equity.
  let dayPct: number | null = null;
  const withDay = pricePending ? [] : positions.filter((p) => p.dayChangePercent != null);
  if (withDay.length > 0) {
    const weightedSum = withDay.reduce((s, p) => s + (p.dayChangePercent ?? 0) * (p.equity as number), 0);
    const totalEq = withDay.reduce((s, p) => s + (p.equity as number), 0);
    dayPct = totalEq > 0 ? weightedSum / totalEq : null;
  }

  const te = num(totalEquity);
  const diversity = te !== null && te > 0 ? (totalValue / te) * 100 : null;

  return {
    kind: 'position',
    heroArrow: arrowFor(signOf(unrealizedPL)),
    heroText: formatPercent(unrealizedPLPct, 2, { showSign: true }),
    heroSign: signOf(unrealizedPL),
    sharesText: hideSizes ? null : totalShares > 0 ? formatQuantity(totalShares) : '—',
    todayText: dayPct != null ? formatPercent(dayPct, 2, { showSign: true }) : '—',
    todaySign: signOf(dayPct),
    avgCostText: formatPrice(weightedAvgCost),
    weightText: diversity != null ? guestWeightText(diversity) : '—',
    weightKnown: diversity != null,
    accounts:
      hideSizes || positions.length <= 1
        ? []
        : positions.map((p) => ({
            name: p.accountId ?? 'Account',
            sharesText: formatQuantity(p.quantity),
          })),
    pricePending,
  };
}

/**
 * Card from percentages only. `positions[0]` (the backend merges a ticker's
 * accounts into one row) backs up the profile; with no row the profile alone
 * is used and Today reads "—".
 */
function hiddenModel(positions: Position[], profile: CardProfile | null | undefined): PositionCardModel {
  const row: Position | undefined = positions[0];
  const pricePending = row !== undefined && isPricePending(row);
  const retPct = pricePending ? null : num(profile?.unrealizedPnlPct) ?? num(row?.openPnlPercent);
  const dayPct = pricePending ? null : num(row?.dayChangePercent);
  const avgCost = num(profile?.avgBuyPrice) ?? num(row?.averageBuyPrice);
  const weightPct = num(profile?.positionWeightPct) ?? num(row?.portfolioDiversity);

  return {
    kind: 'position',
    heroArrow: arrowFor(signOf(retPct)),
    heroText: formatPercent(retPct, 2, { showSign: true }),
    heroSign: signOf(retPct),
    sharesText: null,
    todayText: formatPercent(dayPct, 2, { showSign: true }),
    todaySign: signOf(dayPct),
    avgCostText: formatPrice(avgCost),
    weightText: guestWeightText(weightPct),
    weightKnown: weightPct !== null,
    accounts: [],
    pricePending,
  };
}

/**
 * What the stock page's position card shows.
 *
 * Money present on every row: today's numbers, computed from the rows. Money
 * hidden: the server's percentages (total return, today, share of portfolio)
 * and the per-share average cost, never recomputed from dollars; no shares
 * line, no account lines. Not held (the profile says so, or there is no row):
 * the "No position" state. Held with no row (portfolio still loading or failed)
 * is a card built from the profile alone, for every role: we never claim "No
 * position" for something held. An owner's rows are authoritative, so `held`
 * is only consulted when the money is hidden or absent.
 */
export function positionCardModel(input: PositionCardInput): PositionCardModel {
  const { positions, totalEquity, profile, hideSizes = false } = input;
  const state = input.profileState ?? (profile ? 'ready' : 'loading');
  if (positions.length > 0 && hasMoney(positions)) return ownerModel(positions, totalEquity, hideSizes);
  if (state === 'ready' && profile) {
    if (profile.held === false) return EMPTY;
    return hiddenModel(positions, profile);
  }
  // No usable profile: rows alone can still show a position; with none, we don't know.
  if (positions.length > 0) return hiddenModel(positions, profile);
  return { ...EMPTY, kind: state === 'error' ? 'unknown' : 'loading' };
}

// ---------------------------------------------------------------------------
// Chart markers
// ---------------------------------------------------------------------------

export type MarkerForm = 'short' | 'long' | 'detail';

/**
 * Text for an order on the price chart.
 *
 * With a quantity (today's text): short `BUY 50`, long `BUY 50 shares`, detail
 * `50 shares @ $165.36`. With the quantity hidden: short and long
 * `BUY @ $165.36`, detail `@ $165.36`. The detail form sits beside a separate
 * side label in the selected-order panel.
 */
export function markerLabel(order: Pick<ChartOrder, 'action' | 'price' | 'quantity'>, form: MarkerForm = 'short'): string {
  const price = `$${formatNumber(order.price)}`;
  if (isHidden(order.quantity)) {
    return form === 'detail' ? `@ ${price}` : `${order.action} @ ${price}`;
  }
  if (form === 'detail') return `${order.quantity} shares @ ${price}`;
  if (form === 'long') return `${order.action} ${order.quantity} shares`;
  return `${order.action} ${order.quantity}`;
}

// ---------------------------------------------------------------------------
// Trade Activity block
// ---------------------------------------------------------------------------

/** The Trade Activity block shows for a held ticker, or one with any orders. */
export function showTradeActivity(
  profile: Pick<StockProfileCurrent, 'held' | 'totalOrdersCount' | 'buyOrdersCount' | 'sellOrdersCount'>,
): boolean {
  return (
    profile.held === true ||
    profile.totalOrdersCount > 0 ||
    profile.buyOrdersCount > 0 ||
    profile.sellOrdersCount > 0
  );
}

// ---------------------------------------------------------------------------
// Analysis panel
// ---------------------------------------------------------------------------

export type AnalysisState = 'unavailable' | 'ready';

/**
 * `unavailable` for `{available: false}`, for a missing or empty body and for
 * an object that is not a usable report; `ready` for a report (an old one has
 * no `available` key).
 */
export function analysisState(response: unknown): AnalysisState {
  if (response === null || response === undefined || typeof response !== 'object') return 'unavailable';
  const r = response as Record<string, unknown>;
  if (r.available === false) return 'unavailable';
  // The panel reads these without guards; anything else (an {error} body,
  // {available: true} alone) is not a report.
  if (typeof r.overall_signal !== 'string' || !Array.isArray(r.agent_signals)) return 'unavailable';
  return 'ready';
}

/** The report's data sources; `[]` when missing, null or not a list. */
export function dataSources(response: unknown): string[] {
  if (response === null || response === undefined || typeof response !== 'object') return [];
  const ds = (response as Record<string, unknown>).data_sources;
  return Array.isArray(ds) ? ds.filter((s): s is string => typeof s === 'string') : [];
}

/**
 * Same rule for the portfolio risk body: `unavailable` for `{available: false}`,
 * a missing, empty or non-object body, or one missing the numbers the risk
 * card reads without a guard; `ready` for a report (an old one has no
 * `available` key).
 */
export function riskState(response: unknown): AnalysisState {
  if (response === null || response === undefined || typeof response !== 'object') return 'unavailable';
  const r = response as Record<string, unknown>;
  if (r.available === false) return 'unavailable';
  const finite = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  if (
    !finite(r.concentration_hhi) ||
    !finite(r.var_95_1d_pct) ||
    !finite(r.var_95_5d_pct) ||
    !finite(r.diversification_ratio)
  ) {
    return 'unavailable';
  }
  return 'ready';
}
