import { describe, expect, it } from "vitest";
import type { EnrichedTrade } from "@/types/api";
import {
  feesTabVisible,
  formatShares,
  matchesTradeSearch,
  orderQtyText,
  tradeLine,
  tradePctLabel,
  tradeTone,
} from "@/lib/trade-text";

const BAD = /\$0\.00|NaN|null|undefined|0\.0000/;

function trade(over: Partial<EnrichedTrade> = {}): EnrichedTrade {
  return {
    id: "t1",
    source: "order",
    type: "BUY",
    symbol: "NVDA",
    tradeDate: "2026-11-10",
    price: 165.36,
    units: 10,
    amount: 1653.6,
    fee: 0,
    description: null,
    tradePct: 0.04,
    portfolioPct: 3,
    unrealizedPnlPct: null,
    realizedPnlPct: null,
    realizedPnl: null,
    unrealizedPnl: null,
    avgCost: null,
    totalShares: null,
    marketValue: null,
    ...over,
  } as EnrichedTrade;
}

/** What the server sends a non-owner. */
function hidden(over: Partial<EnrichedTrade> = {}): EnrichedTrade {
  return trade({
    units: null,
    amount: null,
    fee: null,
    description: null,
    totalShares: null,
    marketValue: null,
    realizedPnl: null,
    unrealizedPnl: null,
    ...over,
  });
}

// These owner strings are what the card printed before the guest view.
describe("tradeLine, owner (today's wording)", () => {
  it("buy", () => {
    expect(tradeLine(trade({ units: 10 }))).toBe("Bought 10 shares @ $165.36");
  });
  it("sell with a realized gain", () => {
    expect(
      tradeLine(trade({ type: "SELL", units: -4, price: 150.25, realizedPnl: 80, realizedPnlPct: 5 }))
    ).toBe("Sold 4 shares @ $150.25");
  });
  it("dividend", () => {
    expect(tradeLine(trade({ type: "DIVIDEND", units: null, price: null, amount: -12.5 }))).toBe(
      "$12.50 dividend received"
    );
  });
  it("reinvestment", () => {
    expect(tradeLine(trade({ type: "REI", units: 2, price: 100, amount: 200 }))).toBe(
      "REI 2 shares @ $100.00"
    );
  });
  it("one share is singular", () => {
    expect(tradeLine(trade({ units: 1 }))).toBe("Bought 1 share @ $165.36");
  });
  it("a fractional count never prints as 0.0000", () => {
    expect(tradeLine(trade({ units: 0.0302 }))).toBe("Bought 0.0302 shares @ $165.36");
    expect(tradeLine(trade({ units: 0.00002 }))).toBe("Bought 0.00002 shares @ $165.36");
    expect(tradeLine(trade({ units: 1.5 }))).toBe("Bought 1.5 shares @ $165.36");
  });
  it("omits a missing price and zero units", () => {
    expect(tradeLine(trade({ units: 0, price: null }))).toBe("Bought");
  });
});

describe("tradeLine, owner-shaped row with null units", () => {
  it("uses the hidden-size wording (a decision: more informative, shows no size)", () => {
    expect(tradeLine(trade({ units: null }))).toBe("Bought @ $165.36 · 0.04% of portfolio");
  });
});

describe("formatShares", () => {
  it.each([
    [2, "2"],
    [1, "1"],
    [0.0302, "0.0302"],
    [0.00002, "0.00002"],
    [1.2345678, "1.2346"],
    [-3.25, "3.25"],
    [1.00001, "1"],
  ])("%s -> %s", (n, text) => {
    expect(formatShares(n)).toBe(text);
  });
  it("never returns zeros for a real quantity", () => {
    expect(formatShares(0.0000004)).not.toMatch(/^0(\.0+)?$/);
  });
});

describe("tradeLine, hidden sizes", () => {
  it("buy", () => {
    expect(tradeLine(hidden())).toBe("Bought @ $165.36 · 0.04% of portfolio");
  });
  it("sell", () => {
    expect(tradeLine(hidden({ type: "SELL" }))).toBe("Sold @ $165.36 · 0.04% of portfolio");
  });
  it("tradePct null has no trailing separator", () => {
    expect(tradeLine(hidden({ tradePct: null }))).toBe("Bought @ $165.36");
  });
  it("a tiny tradePct reads under 0.01%", () => {
    expect(tradeLine(hidden({ tradePct: 0.004 }))).toBe(
      "Bought @ $165.36 · under 0.01% of portfolio"
    );
  });
  it("a missing price drops the price part", () => {
    expect(tradeLine(hidden({ price: null }))).toBe("Bought · 0.04% of portfolio");
  });
  it("dividend and reinvestment carry no number", () => {
    expect(tradeLine(hidden({ type: "DIVIDEND", price: null, tradePct: null }))).toBe("Dividend received");
    expect(tradeLine(hidden({ type: "REI", tradePct: null }))).toBe("Dividend reinvested");
  });
  it("never prints a placeholder", () => {
    for (const t of [
      hidden(),
      hidden({ type: "SELL", tradePct: null }),
      hidden({ tradePct: 0.001 }),
      hidden({ type: "DIVIDEND" }),
      hidden({ type: "REI" }),
      hidden({ price: null, tradePct: null }),
    ]) {
      expect(tradeLine(t)).not.toMatch(BAD);
    }
  });
});

describe("tradePctLabel", () => {
  it.each([
    [0.04, "0.04%"],
    [12.345, "12.35%"],
    [0.004, "under 0.01%"],
    [0.01, "0.01%"],
    [null, null],
    [undefined, null],
    [Number.NaN, null],
  ])("%s -> %s", (v, text) => {
    expect(tradePctLabel(v as number | null)).toBe(text);
  });
});

describe("tradeTone", () => {
  it("a sell takes its colour from realizedPnlPct", () => {
    expect(tradeTone(hidden({ type: "SELL", realizedPnlPct: 5 }))).toBe("up");
    expect(tradeTone(hidden({ type: "SELL", realizedPnlPct: -2 }))).toBe("down");
  });
  it("a sell with no percent is neutral", () => {
    expect(tradeTone(hidden({ type: "SELL", realizedPnlPct: null }))).toBe("flat");
  });
  it("a sell ignores a dollar P&L", () => {
    expect(tradeTone(trade({ type: "SELL", realizedPnl: 500, realizedPnlPct: null }))).toBe("flat");
  });
  it("other types have no tone", () => {
    expect(tradeTone(trade({ type: "BUY", realizedPnlPct: 5 }))).toBe("flat");
  });
});

describe("matchesTradeSearch", () => {
  it("empty search matches", () => {
    expect(matchesTradeSearch(hidden(), "")).toBe(true);
  });
  it("rows with a description match ticker or description", () => {
    const t = trade({ description: "LONG CALL on NVDA" });
    expect(matchesTradeSearch(t, "call")).toBe(true);
    expect(matchesTradeSearch(t, "nvd")).toBe(true);
    expect(matchesTradeSearch(t, "sell")).toBe(false);
  });
  it("hidden-description rows match ticker and type only", () => {
    const t = hidden({ type: "DIVIDEND" });
    expect(matchesTradeSearch(t, "nvd")).toBe(true);
    expect(matchesTradeSearch(t, "divi")).toBe(true);
    expect(matchesTradeSearch(t, "call")).toBe(false);
  });
});

describe("feesTabVisible", () => {
  it("is hidden in the guest view", () => {
    expect(feesTabVisible([trade({ fee: 1 })], true)).toBe(false);
  });
  it("is hidden when the data carries no fee or amount", () => {
    expect(feesTabVisible([hidden(), hidden({ type: "SELL" })], false)).toBe(false);
  });
  it("is shown to an owner with data, and while nothing has loaded", () => {
    expect(feesTabVisible([trade()], false)).toBe(true);
    expect(feesTabVisible([], false)).toBe(true);
  });
});

describe("tradeLine, symbol", () => {
  it("never repeats the ticker (the card shows it beside the line)", () => {
    expect(tradeLine(hidden())).not.toContain("NVDA");
    expect(tradeLine(trade({ units: null }))).not.toContain("NVDA");
  });
});

describe("orderQtyText", () => {
  it("filled shows the quantity, or a dash when hidden", () => {
    expect(orderQtyText({ status: "filled", quantity: 5, filledQuantity: 5 })).toBe("5");
    expect(orderQtyText({ status: "filled", quantity: null, filledQuantity: null })).toBe("—");
  });
  it("open shows filled/total only when both are known", () => {
    expect(orderQtyText({ status: "pending", quantity: 10, filledQuantity: 0 })).toBe("0/10");
    expect(orderQtyText({ status: "pending", quantity: null, filledQuantity: null })).toBe("—");
    expect(orderQtyText({ status: "pending", quantity: 10, filledQuantity: null })).toBe("—");
  });
  it("never prints null", () => {
    for (const status of ["filled", "pending", "cancelled"]) {
      expect(orderQtyText({ status, quantity: null, filledQuantity: null })).not.toMatch(/null/);
    }
  });
});

describe("orderQtyText float noise", () => {
  it("strips floating-point noise from fractional quantities", () => {
    expect(orderQtyText({ status: "filled", quantity: 1.7226000000001, filledQuantity: 1.7226 })).toBe("1.7226");
    expect(orderQtyText({ status: "pending", quantity: 2.5, filledQuantity: 0.30000000000000004 })).toBe("0.3/2.5");
  });
});

describe("orderQtyText sub-cent crypto and separators", () => {
  it("never prints a real fraction as 0", () => {
    expect(orderQtyText({ status: "filled", quantity: 0.00002, filledQuantity: 0.00002 })).toBe("0.00002");
    expect(orderQtyText({ status: "pending", quantity: 0.00002, filledQuantity: 0 })).toBe("0/0.00002");
  });
  it("keeps thousands separators in filled quantities (intended)", () => {
    expect(orderQtyText({ status: "filled", quantity: 12345, filledQuantity: 12345 })).toBe("12,345");
    expect(orderQtyText({ status: "filled", quantity: 1234.5, filledQuantity: 1234.5 })).toBe("1,234.5");
  });
});

describe("tradeLine tiny price", () => {
  it("does not print a nonzero price as $0.00", () => {
    expect(tradeLine(trade({ type: "BUY", units: 1000000, price: 0.00000891 }))).toContain("@ $0.00000891");
  });
});

describe("tradeTone rounding", () => {
  it("a sell that prints 0.00% is neutral", () => {
    expect(tradeTone(trade({ type: "SELL", realizedPnlPct: -0.001 }))).toBe("flat");
  });
});
