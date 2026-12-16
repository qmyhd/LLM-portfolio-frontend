import { describe, expect, it } from "vitest";
import type { Position, PortfolioSummary } from "@/types/api";
import { toUiPosition } from "@/lib/mappers";
import {
  assetTypeLabel,
  breakdownBars,
  cryptoHeader,
  guestWeightText,
  shortPercentText,
  sortLabel,
  sortSelectOptions,
  isColumnHidden,
  resolveSort,
  signBgClass,
  signTextClass,
  sortRows,
  toHoldingRow,
  totalMarketValue,
  uiPositionToRow,
  type HoldingRow,
} from "@/lib/holdings-view";

const BAD = /\$0\.00|NaN|null|undefined/;

function pos(over: Partial<Position> = {}): Position {
  return {
    symbol: "AAA",
    accountId: "acct-1",
    quantity: 10,
    averageBuyPrice: 100,
    currentPrice: 110,
    equity: 1100,
    openPnl: 100,
    openPnlPercent: 10,
    dayChange: 11,
    dayChangePercent: 1,
    rawSymbol: null,
    portfolioDiversity: 55,
    assetType: "equity",
    ...over,
  };
}

/** What the server sends a non-owner: dollars, shares and account are null. */
function guest(over: Partial<Position> = {}): Position {
  return pos({
    accountId: null,
    quantity: null,
    equity: null,
    openPnl: null,
    dayChange: null,
    ...over,
  });
}

function allText(r: HoldingRow): string {
  return [r.weightText, r.plText, r.dayText, r.avgCostText, r.priceText, r.quantityText ?? ""].join(" | ");
}

function summary(over: Partial<PortfolioSummary> = {}): PortfolioSummary {
  return {
    totalValue: 5000,
    totalEquity: 4000,
    totalCost: 3000,
    unrealizedPL: 1000,
    unrealizedPLPercent: 33.3,
    dayChange: 10,
    dayChangePercent: 0.2,
    cashBalance: 1000,
    positionsCount: 3,
    lastSync: "2026-11-16T00:00:00Z",
    source: "snaptrade",
    ...over,
  };
}

describe("toHoldingRow (hidden dollars)", () => {
  it("a loser with hidden dollars is down, never up", () => {
    const r = toHoldingRow(guest({ openPnlPercent: -12.5 }));
    expect(r.plSign).toBe("down");
    expect(signTextClass(r.plSign)).toBe("text-loss");
    expect(signBgClass(r.plSign)).toBe("bg-loss/10");
    expect(r.plText).toBe("-12.50%");
  });

  it("a winner with hidden dollars is up", () => {
    const r = toHoldingRow(guest({ openPnlPercent: 4, dayChangePercent: -0.5 }));
    expect(r.plSign).toBe("up");
    expect(r.plText).toBe("+4.00%");
    expect(r.daySign).toBe("down");
  });

  it("an exact 0 percent is flat", () => {
    const r = toHoldingRow(guest({ openPnlPercent: 0, dayChangePercent: 0 }));
    expect(r.plSign).toBe("flat");
    expect(r.daySign).toBe("flat");
    expect(signTextClass("flat")).toBe("text-foreground-muted");
  });

  it("weight is portfolioDiversity, not recomputed from equity", () => {
    // equity is null: a recompute would give 0 or NaN
    expect(toHoldingRow(guest({ portfolioDiversity: 7.25 })).weightPct).toBe(7.25);
    expect(toHoldingRow(guest({ portfolioDiversity: 7.25 })).weightText).toBe("7.3%");
    // Even if an inconsistent equity is present, the server's weight wins.
    expect(toHoldingRow(pos({ equity: 1, portfolioDiversity: 42 })).weightPct).toBe(42);
  });

  it("never renders $0.00, NaN, null or undefined for hidden inputs", () => {
    const rows = [
      toHoldingRow(guest()),
      toHoldingRow(guest({ portfolioDiversity: undefined })),
      toHoldingRow(guest({ openPnlPercent: 0, dayChangePercent: null })),
      toHoldingRow(guest({ openPnlPercent: NaN })),
    ];
    for (const r of rows) {
      expect(allText(r)).not.toMatch(BAD);
      expect(r.quantityText).toBeNull();
    }
    expect(toHoldingRow(guest({ portfolioDiversity: undefined })).weightText).toBe("—");
    expect(toHoldingRow(guest({ dayChangePercent: null })).dayText).toBe("—");
  });

  it("shows prices and avg cost, which are public", () => {
    const r = toHoldingRow(guest({ averageBuyPrice: 12.5, currentPrice: 13 }));
    expect(r.avgCostText).toBe("$12.50");
    expect(r.priceText).toBe("$13.00");
  });
});

describe("toHoldingRow (owner)", () => {
  it("matches the existing output", () => {
    const r = toHoldingRow(pos({ quantity: 1.7226000000001, portfolioDiversity: 12.34 }));
    expect(r.weightText).toBe("12.3%");
    expect(r.plText).toBe("+10.00%");
    expect(r.dayText).toBe("+1.00%");
    expect(r.avgCostText).toBe("$100.00");
    expect(r.priceText).toBe("$110.00");
    expect(r.quantityText).toBe("1.7226");
    expect(r.equity).toBe(1100);
  });

  it("falls back to the company name table", () => {
    expect(toHoldingRow(pos({ symbol: "AAPL" })).companyName).toBe("Apple Inc.");
  });
});

describe("sorting", () => {
  const rows = (): HoldingRow[] => [
    toHoldingRow(guest({ symbol: "B", portfolioDiversity: 10, openPnlPercent: 5 })),
    toHoldingRow(guest({ symbol: "A", portfolioDiversity: 30, openPnlPercent: -9 })),
    toHoldingRow(guest({ symbol: "C", portfolioDiversity: 20, openPnlPercent: 1 })),
  ];

  it("owner: equity sort uses equity, as before", () => {
    const owner = [
      toHoldingRow(pos({ symbol: "B", equity: 100, portfolioDiversity: 50 })),
      toHoldingRow(pos({ symbol: "A", equity: 300, portfolioDiversity: 10 })),
      toHoldingRow(pos({ symbol: "C", equity: 200, portfolioDiversity: 40 })),
    ];
    expect(sortRows(owner, "equity", "desc").map((r) => r.symbol)).toEqual(["A", "C", "B"]);
    expect(sortRows(owner, "equity", "asc").map((r) => r.symbol)).toEqual(["B", "C", "A"]);
    expect(resolveSort(owner, "equity", "desc")).toEqual({ key: "equity", dir: "desc" });
  });

  it("a restored key that points at a hidden column falls back to weight descending", () => {
    for (const key of ["equity", "quantity"]) {
      for (const dir of ["asc", "desc"]) {
        expect(resolveSort(rows(), key, dir)).toEqual({ key: "weight", dir: "desc" });
        expect(sortRows(rows(), key, dir).map((r) => r.symbol)).toEqual(["A", "C", "B"]);
      }
    }
  });

  it("an unknown or corrupt restored key falls back the same way", () => {
    expect(resolveSort(rows(), "not-a-key", "sideways")).toEqual({ key: "weight", dir: "desc" });
    expect(resolveSort(rows(), "", "asc")).toEqual({ key: "weight", dir: "desc" });
  });

  it("public columns still sort and keep their direction", () => {
    expect(sortRows(rows(), "openPnlPercent", "desc").map((r) => r.symbol)).toEqual(["B", "C", "A"]);
    expect(sortRows(rows(), "openPnlPercent", "asc").map((r) => r.symbol)).toEqual(["A", "C", "B"]);
    expect(sortRows(rows(), "weight", "asc").map((r) => r.symbol)).toEqual(["B", "C", "A"]);
    expect(sortRows(rows(), "symbol", "asc").map((r) => r.symbol)).toEqual(["A", "B", "C"]);
  });

  it("sorting by a hidden column never throws and the comparator never yields NaN", () => {
    const input = [
      ...rows(),
      toHoldingRow(guest({ symbol: "D", portfolioDiversity: undefined })),
      toHoldingRow(guest({ symbol: "E", portfolioDiversity: undefined })),
    ];
    expect(() => sortRows(input, "equity", "desc")).not.toThrow();
    const out = sortRows(input, "quantity", "asc");
    expect(out).toHaveLength(5);
    // rows with no weight go last, in their original order
    expect(out.map((r) => r.symbol)).toEqual(["A", "C", "B", "D", "E"]);

  });

  it("does not mutate its input", () => {
    const input = rows();
    const before = input.map((r) => r.symbol);
    sortRows(input, "weight", "desc");
    expect(input.map((r) => r.symbol)).toEqual(before);
  });

  it("detects a hidden column from the data, not the role", () => {
    expect(isColumnHidden(rows(), "quantity")).toBe(true);
    expect(isColumnHidden([toHoldingRow(pos())], "quantity")).toBe(false);
    // a mixed set counts as hidden: safest
    expect(isColumnHidden([toHoldingRow(pos()), toHoldingRow(guest())], "equity")).toBe(true);
  });
});

describe("uiPositionToRow (positions page)", () => {
  it("owner: weight is value over the total, arrows follow dollars (>= 0 is up)", () => {
    const ui = [
      toUiPosition(pos({ symbol: "A", equity: 750, openPnl: 5, openPnlPercent: 1 })),
      toUiPosition(pos({ symbol: "B", equity: 250, openPnl: -5, openPnlPercent: -1 })),
      toUiPosition(pos({ symbol: "Z", equity: 0, openPnl: 0, openPnlPercent: 0, dayChange: 0, dayChangePercent: 0 })),
    ];
    const total = totalMarketValue(ui);
    expect(total).toBe(1000);
    const [a, b, z] = ui.map((u) => uiPositionToRow(u, total));
    expect(a.weightText).toBe("75.0%");
    expect(b.weightText).toBe("25.0%");
    expect(a.plSign).toBe("up");
    expect(b.plSign).toBe("down");
    // existing quirk kept for owners: a zero P/L in dollars is still "up"
    expect(z.plSign).toBe("up");
    expect(z.dayText).toBe("—");
    expect(a.dayText).toBe("+1.00%");
    expect(a.quantityText).toBe("10");
  });

  it("owner: a zero total gives 0.0% as before", () => {
    const ui = [toUiPosition(pos({ equity: 0 }))];
    expect(uiPositionToRow(ui[0], totalMarketValue(ui)).weightText).toBe("0.0%");
  });

  it("hidden dollars: weight from portfolioDiversity, loser is down, flat is flat", () => {
    const ui = [
      toUiPosition(guest({ symbol: "L", portfolioDiversity: 60, openPnlPercent: -12.5, dayChangePercent: -2 })),
      toUiPosition(guest({ symbol: "F", portfolioDiversity: 40, openPnlPercent: 0, dayChangePercent: 0 })),
    ];
    const total = totalMarketValue(ui);
    expect(total).toBeNull();
    const [l, f] = ui.map((u) => uiPositionToRow(u, total));
    expect(l.weightText).toBe("60.0%");
    expect(l.plSign).toBe("down");
    expect(l.daySign).toBe("down");
    expect(l.quantityText).toBeNull();
    expect(f.plSign).toBe("flat");
    expect(f.daySign).toBe("flat");
    expect(f.dayText).toBe("—");
    for (const r of [l, f]) expect(allText(r)).not.toMatch(BAD);
  });

  it("hidden dollars: a missing weight reads dash", () => {
    const ui = toUiPosition(guest({ portfolioDiversity: undefined }));
    const r = uiPositionToRow(ui, null);
    expect(r.weightText).toBe("—");
    expect(allText(r)).not.toMatch(BAD);
  });

  it("sorting the page's rows by hidden value falls back to weight descending", () => {
    const ui = [
      toUiPosition(guest({ symbol: "A", portfolioDiversity: 5 })),
      toUiPosition(guest({ symbol: "B", portfolioDiversity: 80 })),
    ];
    const rows = ui.map((u) => uiPositionToRow(u, null));
    expect(sortRows(rows, "equity", "asc").map((r) => r.symbol)).toEqual(["B", "A"]);
  });
});

describe("cryptoHeader", () => {
  const crypto = (over: Partial<Position> = {}) =>
    pos({ symbol: "BTC", assetType: "crypto", quantity: 2, averageBuyPrice: 50, equity: 150, openPnl: 50, ...over });

  it("owner: computed from dollars exactly as before", () => {
    const h = cryptoHeader([crypto()], summary({ totalEquity: 1500 }));
    expect(h.weightPct).toBeCloseTo(10);
    expect(h.weightText).toBe("10.0%");
    expect(h.pnlPct).toBeCloseTo(50);
    expect(h.pnlText).toBe("+50.00%");
    expect(h.pnlSign).toBe("up");
    expect(h.showWeight).toBe(true);
    expect(h.showQuantity).toBe(true);
  });

  it("owner: no weight is shown when portfolio equity is 0, P/L is 0 without cost", () => {
    const h = cryptoHeader([crypto({ quantity: 0 })], summary({ totalEquity: 0 }));
    expect(h.showWeight).toBe(false);
    expect(h.pnlText).toBe("0.00%");
    expect(h.pnlSign).toBe("flat");
  });

  it("hidden dollars: uses cryptoWeightPct and cryptoPnlPct", () => {
    const g = guest({ symbol: "BTC", assetType: "crypto" });
    const h = cryptoHeader(
      [g],
      summary({
        totalEquity: null,
        cryptoValue: null,
        cryptoPnl: null,
        cryptoWeightPct: 12.34,
        cryptoPnlPct: -8.5,
      }),
    );
    expect(h.weightText).toBe("12.3%");
    expect(h.pnlText).toBe("-8.50%");
    expect(h.pnlSign).toBe("down");
    expect(h.showWeight).toBe(true);
    expect(h.showQuantity).toBe(false);
    expect(`${h.weightText} ${h.pnlText}`).not.toMatch(BAD);
  });

  it("hidden dollars with null percentages shows a dash, not 0", () => {
    const h = cryptoHeader(
      [guest({ assetType: "crypto" })],
      summary({ totalEquity: null, cryptoWeightPct: null, cryptoPnlPct: null }),
    );
    expect(h.weightText).toBe("—");
    expect(h.pnlText).toBe("—");
    expect(h.pnlSign).toBe("flat");
    // no weight: the header omits "of portfolio" entirely
    expect(h.showWeight).toBe(false);
    expect(`${h.weightText} ${h.pnlText}`).not.toMatch(BAD);
  });

  it("hidden dollars with no summary at all shows dashes", () => {
    const h = cryptoHeader([guest({ assetType: "crypto" })], undefined);
    expect(h.weightText).toBe("—");
    expect(h.pnlText).toBe("—");
  });

  it("a stale owner role does not matter: only the data decides", () => {
    // summary dollars present but positions hidden: still use the percentages
    const h = cryptoHeader(
      [guest({ assetType: "crypto" })],
      summary({ totalEquity: 4000, cryptoWeightPct: 3, cryptoPnlPct: 1 }),
    );
    expect(h.weightText).toBe("3.0%");
    expect(h.pnlText).toBe("+1.00%");
  });
});

describe("breakdownBars", () => {
  it("owner: groups by sector against the total, as before", () => {
    const ui = [
      toUiPosition(pos({ symbol: "A", equity: 300 })),
      toUiPosition(pos({ symbol: "B", equity: 100 })),
    ];
    expect(breakdownBars(ui, { equity: 99 })).toEqual({
      source: "sector",
      bars: [{ label: "Other", percent: 100, percentText: "100.0%" }],
    });
  });

  it("hidden dollars: uses assetBreakdownPct, largest first, labelled", () => {
    const ui = [toUiPosition(guest())];
    const bars = breakdownBars(ui, { crypto: 10.04, equity: 70, etf: 19.96, cash: 0 });
    expect(bars?.source).toBe("assetType");
    expect(bars?.bars).toEqual([
      { label: "Equity", percent: 70, percentText: "70.0%" },
      { label: "ETF", percent: 19.96, percentText: "20.0%" },
      { label: "Crypto", percent: 10.04, percentText: "10.0%" },
    ]);
    expect(JSON.stringify(bars)).not.toMatch(BAD);
  });

  it("hidden dollars with no usable breakdown hides the block", () => {
    const ui = [toUiPosition(guest())];
    expect(breakdownBars(ui, null)).toBeNull();
    expect(breakdownBars(ui, undefined)).toBeNull();
    expect(breakdownBars(ui, {})).toBeNull();
    expect(breakdownBars(ui, { equity: NaN })).toBeNull();
  });

  it("no positions: no block, for an owner and for a guest", () => {
    expect(breakdownBars([], { equity: 100 })).toBeNull();
    expect(breakdownBars([], null)).toBeNull();
  });

  it("a share below 0.05% prints <0.1%, not 0.0%", () => {
    const ui = [toUiPosition(guest())];
    const bars = breakdownBars(ui, { equity: 99.97, crypto: 0.03 });
    expect(bars?.bars.map((b) => b.percentText)).toEqual(["100.0%", "<0.1%"]);
  });

  it("labels unknown asset types", () => {
    expect(assetTypeLabel("bond")).toBe("Bond");
    expect(assetTypeLabel("")).toBe("Other");
  });
});

describe("tiny weights", () => {
  it("guest rows and crypto header print <0.1% for a weight that rounds to 0.0%", () => {
    expect(toHoldingRow(guest({ portfolioDiversity: 0.03 })).weightText).toBe("<0.1%");
    expect(toHoldingRow(guest({ portfolioDiversity: 0.05 })).weightText).toBe("0.1%");
    expect(toHoldingRow(guest({ portfolioDiversity: 0 })).weightText).toBe("0.0%");
    const ui = toUiPosition(guest({ portfolioDiversity: 0.01 }));
    expect(uiPositionToRow(ui, null).weightText).toBe("<0.1%");
    const h = cryptoHeader(
      [guest({ assetType: "crypto" })],
      summary({ totalEquity: null, cryptoWeightPct: 0.02, cryptoPnlPct: 1 }),
    );
    expect(h.weightText).toBe("<0.1%");
  });

  it("an owner's row uses the same <0.1% rule, with the sign kept", () => {
    expect(toHoldingRow(pos({ portfolioDiversity: 0.03 })).weightText).toBe("<0.1%");
    expect(toHoldingRow(pos({ portfolioDiversity: -0.03 })).weightText).toBe("-<0.1%");
    expect(toHoldingRow(pos({ portfolioDiversity: 12.34 })).weightText).toBe("12.3%");
  });
});

describe("saved weight key maps to the viewer's own column", () => {
  const owner = [toHoldingRow(pos({ symbol: "A" })), toHoldingRow(pos({ symbol: "B" }))];
  const hiddenRows = [toHoldingRow(guest({ symbol: "A" })), toHoldingRow(guest({ symbol: "B" }))];

  it("owner: weight highlights the equity column, direction kept", () => {
    expect(resolveSort(owner, "weight", "asc")).toEqual({ key: "equity", dir: "asc" });
  });
  it("guest: equity maps to weight, descending", () => {
    expect(resolveSort(hiddenRows, "equity", "asc")).toEqual({ key: "weight", dir: "desc" });
    expect(resolveSort(hiddenRows, "weight", "asc")).toEqual({ key: "weight", dir: "asc" });
  });
});

describe("sortRows, null avg cost and day change", () => {
  const rows = [
    toHoldingRow(pos({ symbol: "A", averageBuyPrice: 50, dayChangePercent: 2 })),
    toHoldingRow(pos({ symbol: "B", averageBuyPrice: null as unknown as number, dayChangePercent: null })),
    toHoldingRow(pos({ symbol: "C", averageBuyPrice: 10, dayChangePercent: -1 })),
  ];
  it.each(["asc", "desc"])("nulls go last (%s)", (dir) => {
    expect(sortRows(rows, "averageBuyPrice", dir).map((r) => r.symbol).pop()).toBe("B");
    expect(sortRows(rows, "dayChange", dir).map((r) => r.symbol).pop()).toBe("B");
  });
});

describe("tiny negative weights", () => {
  it("uses the absolute value: no -0.0%", () => {
    expect(guestWeightText(-0.03)).toBe("-<0.1%");
    expect(guestWeightText(0.03)).toBe("<0.1%");
    expect(guestWeightText(-0.05)).toBe("-0.1%");
    expect(guestWeightText(0)).toBe("0.0%");
    expect(toHoldingRow(guest({ portfolioDiversity: -0.02 })).weightText).toBe("-<0.1%");
  });
});

describe("sort select labels", () => {
  it("labels the real key, never Weight for a desktop-only key", () => {
    expect(sortLabel("currentPrice")).toBe("Price");
    expect(sortLabel("quantity")).toBe("Qty");
    expect(sortLabel("averageBuyPrice")).toBe("Avg Cost");
    const opts = sortSelectOptions("weight", "currentPrice");
    expect(opts.find((o) => o.key === "currentPrice")?.label).toBe("Price");
    expect(opts.filter((o) => o.label === "Weight")).toHaveLength(1);
  });

  it("adds nothing when the active key is already offered", () => {
    expect(sortSelectOptions("equity", "dayChange").map((o) => o.key)).toEqual([
      "equity", "openPnlPercent", "dayChange", "symbol",
    ]);
  });
});

describe("stacked-line returns", () => {
  it("print one decimal, like the weight beside them", () => {
    const row = toHoldingRow(pos({ openPnlPercent: 12.345, dayChangePercent: -1.234 }));
    expect(row.plShortText).toBe("+12.3%");
    expect(row.dayShortText).toBe("-1.2%");
    expect(row.plText).toBe("+12.35%");
    expect(shortPercentText(null)).toBe("—");
  });
});

describe("a holding with no market price yet", () => {
  const pending = { priceSource: "avgcost" as const, openPnl: null, openPnlPercent: null, dayChange: null, dayChangePercent: null };
  it.each([
    ["owner", pos(pending)],
    ["guest", guest({ ...pending, currentPrice: null })],
    ["a server still sending zeros", pos({ ...pending, openPnlPercent: 0, dayChangePercent: 0 })],
  ])("%s: dashes and a pending flag, never a zero", (_who, p) => {
    for (const row of [toHoldingRow(p), uiPositionToRow(toUiPosition(p), 2000)]) {
      expect(row.pricePending).toBe(true);
      expect([row.priceText, row.plText, row.dayText]).toEqual(["—", "—", "—"]);
      expect([row.plSign, row.daySign]).toEqual(["flat", "flat"]);
      expect(allText(row)).not.toMatch(BAD);
    }
  });
  it("is off for the current backend, which sends no priceSource", () => {
    expect(toHoldingRow(pos()).pricePending).toBe(false);
    expect(toUiPosition(pos()).pricePending).toBe(false);
  });
});
