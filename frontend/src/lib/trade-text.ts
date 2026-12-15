/**
 * Wording for trades in the activity feed, trade cards and orders page.
 *
 * Decide from the data, not the role: the server sends `null` for a share
 * count the viewer may not see, and `null` means hidden (never zero).
 */

import type { EnrichedTrade } from "@/types/api";
import { formatMoney, formatNumber, formatPrice, formatQuantity } from "@/lib/format";
import { isHidden, pctOr, signOf } from "@/lib/guest-view";

function trimZeros(fixed: string): string {
  return fixed.includes(".") ? fixed.replace(/0+$/, "").replace(/\.$/, "") : fixed;
}

/**
 * A share count: whole numbers without decimals, fractions to 4 decimals with
 * trailing zeros trimmed. A real quantity that rounds to 0.0000 keeps 4
 * significant decimals instead (0.00002 stays 0.00002).
 */
export function formatShares(units: number): string {
  const q = Math.abs(units);
  if (Number.isInteger(q)) return formatNumber(q, 0);
  let text = trimZeros(q.toFixed(4));
  if (text === "0") {
    const decimals = Math.min(12, -Math.floor(Math.log10(q)) + 3);
    text = trimZeros(q.toFixed(decimals));
    if (text === "0") return "under 0.0001";
  }
  return text;
}

/** "0.04%", "under 0.01%" for a real but tiny size, or null when unknown. */
export function tradePctLabel(tradePct: number | null | undefined): string | null {
  if (isHidden(tradePct) || !Number.isFinite(tradePct)) return null;
  if (tradePct > 0 && tradePct < 0.01) return "under 0.01%";
  return pctOr(tradePct);
}

/** The one-line description of a trade, e.g. "Bought 10 shares @ $150.25". */
export function tradeLine(trade: EnrichedTrade): string {
  const type = trade.type.toUpperCase();
  const price =
    !isHidden(trade.price) && trade.price > 0 ? `@ ${formatPrice(trade.price)}` : null;

  if (type === "DIVIDEND") {
    return isHidden(trade.amount)
      ? "Dividend received"
      : `${formatMoney(Math.abs(trade.amount))} dividend received`;
  }
  if (type === "REI" && isHidden(trade.units) && isHidden(trade.amount)) {
    return "Dividend reinvested";
  }

  const verb = type === "BUY" ? "Bought" : type === "SELL" ? "Sold" : type;

  if (isHidden(trade.units) && (type === "BUY" || type === "SELL")) {
    const head = [verb, price].filter(Boolean).join(" ");
    const pct = tradePctLabel(trade.tradePct);
    return pct ? `${head} · ${pct} of portfolio` : head;
  }

  const parts: string[] = [verb];
  if (!isHidden(trade.units) && trade.units !== 0) {
    const shares = formatShares(trade.units);
    parts.push(shares === "1" ? "1 share" : `${shares} shares`);
  }
  if (price) parts.push(price);
  return parts.join(" ");
}

/**
 * Quantity cell for an order row: the filled size for a filled order, or
 * "filled/total" for an open one. A hidden (null) value reads "—", never
 * "null/null".
 */
export function orderQtyText(order: {
  status: string;
  quantity: number | null;
  filledQuantity: number | null;
}): string {
  if (order.status === "filled") return formatQuantity(order.quantity);
  if (order.quantity === null || order.filledQuantity === null) return "—";
  return `${formatQuantity(order.filledQuantity)}/${formatQuantity(order.quantity)}`;
}

/** Colour of a trade. Only a SELL has one, from its realized percent. */
export function tradeTone(trade: EnrichedTrade): "up" | "down" | "flat" {
  return trade.type.toUpperCase() === "SELL" ? signOf(trade.realizedPnlPct) : "flat";
}

/**
 * Activity search. A row with a broker description matches ticker or
 * description; a row without one (hidden) matches ticker or activity type.
 */
export function matchesTradeSearch(trade: EnrichedTrade, search: string): boolean {
  const q = search.trim().toLowerCase();
  if (!q) return true;
  if (trade.symbol?.toLowerCase().includes(q)) return true;
  return isHidden(trade.description)
    ? Boolean(trade.type?.toLowerCase().includes(q))
    : trade.description.toLowerCase().includes(q);
}

/**
 * The Fees tab is offered only when fee rows can exist for the viewer: not in
 * the guest view, and not when loaded rows carry no fee or amount at all.
 */
export function feesTabVisible(trades: EnrichedTrade[], isGuestView: boolean): boolean {
  if (isGuestView) return false;
  if (trades.length === 0) return true;
  return trades.some((t) => !isHidden(t.fee) || !isHidden(t.amount));
}
