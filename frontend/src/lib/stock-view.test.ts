import { describe, expect, it } from "vitest";
import type { Position, StockProfileCurrent } from "@/types/api";
import {
  analysisState,
  arrowFor,
  riskState,
  dataSources,
  markerLabel,
  positionCardModel,
  showTradeActivity,
  type PositionCardModel,
} from "@/lib/stock-view";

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
    portfolioDiversity: 11,
    ...over,
  };
}

/** What the server sends a non-owner for one merged row. */
function hiddenPos(over: Partial<Position> = {}): Position {
  return pos({ accountId: null, quantity: null, equity: null, openPnl: null, dayChange: null, ...over });
}

const heldProfile = {
  held: true,
  positionWeightPct: 7.5,
  avgBuyPrice: 100,
  unrealizedPnlPct: 10,
};

function allText(m: PositionCardModel): string[] {
  return [
    m.heroArrow, m.heroText, m.sharesText ?? "", m.todayText, m.avgCostText, m.weightText,
    ...m.accounts.flatMap((a) => [a.name, a.sharesText]),
  ];
}

describe("positionCardModel, hidden money", () => {
  it("shows the server's percentages and the per-share average cost", () => {
    const m = positionCardModel({
      positions: [hiddenPos({ dayChangePercent: -0.5 })],
      totalEquity: null,
      profile: { ...heldProfile, unrealizedPnlPct: 12.345, avgBuyPrice: 98.5, positionWeightPct: 7.5 },
    });
    expect(m.kind).toBe("position");
    expect(m.heroText).toBe("+12.35%");
    expect(m.heroArrow).toBe("▲");
    expect(m.heroSign).toBe("up");
    expect(m.todayText).toBe("-0.50%");
    expect(m.todaySign).toBe("down");
    expect(m.avgCostText).toBe("$98.50");
    expect(m.weightText).toBe("7.5%");
    expect(m.sharesText).toBeNull();
    expect(m.accounts).toEqual([]);
  });

  it("reads down for a loss", () => {
    const m = positionCardModel({
      positions: [hiddenPos({ openPnlPercent: -8.2 })],
      totalEquity: null,
      profile: { ...heldProfile, unrealizedPnlPct: -8.2 },
    });
    expect(m.heroText).toBe("-8.20%");
    expect(m.heroArrow).toBe("▼");
    expect(m.heroSign).toBe("down");
  });

  it("falls back to the position row when the profile is not loaded", () => {
    const m = positionCardModel({
      positions: [hiddenPos({ openPnlPercent: 4, averageBuyPrice: 50, portfolioDiversity: 2 })],
      totalEquity: null,
      profile: null,
    });
    expect(m.heroText).toBe("+4.00%");
    expect(m.avgCostText).toBe("$50.00");
    expect(m.weightText).toBe("2.0%");
  });

  it("reads a tiny weight as <0.1%", () => {
    const m = positionCardModel({
      positions: [hiddenPos()],
      totalEquity: null,
      profile: { ...heldProfile, positionWeightPct: 0.03 },
    });
    expect(m.weightText).toBe("<0.1%");
  });

  it("never throws on a null accountId and lists no accounts", () => {
    const rows = [hiddenPos(), hiddenPos()];
    expect(() => positionCardModel({ positions: rows, totalEquity: null, profile: heldProfile })).not.toThrow();
    expect(positionCardModel({ positions: rows, totalEquity: null, profile: heldProfile }).accounts).toEqual([]);
  });

  it("does not throw when an owner-style row has a null accountId", () => {
    const rows = [pos({ accountId: null }), pos({ accountId: null })];
    const m = positionCardModel({ positions: rows, totalEquity: 10000 });
    expect(m.accounts.map((a) => a.name)).toEqual(["Account", "Account"]);
  });

  it("is the No position state when the profile says not held", () => {
    const m = positionCardModel({
      positions: [hiddenPos()],
      totalEquity: null,
      profile: { ...heldProfile, held: false },
    });
    expect(m.kind).toBe("none");
  });

  it("builds a held card from the profile alone when there is no row", () => {
    const m = positionCardModel({
      positions: [],
      totalEquity: null,
      profile: { ...heldProfile, unrealizedPnlPct: -3.5, avgBuyPrice: 42, positionWeightPct: 0.03 },
    });
    expect(m.kind).toBe("position");
    expect(m.heroText).toBe("-3.50%");
    expect(m.heroArrow).toBe("▼");
    expect(m.avgCostText).toBe("$42.00");
    expect(m.weightText).toBe("<0.1%");
    expect(m.todayText).toBe("—");
    expect(m.sharesText).toBeNull();
    expect(m.accounts).toEqual([]);
    for (const t of allText(m)) expect(t).not.toMatch(BAD);
  });

  it("is loading when there is no row and the profile has not loaded", () => {
    expect(positionCardModel({ positions: [], totalEquity: null, profile: null }).kind).toBe("loading");
    expect(
      positionCardModel({ positions: [], totalEquity: null, profile: null, profileState: "loading" }).kind,
    ).toBe("loading");
  });

  it("is unknown (never No position) when there is no row and the profile failed", () => {
    expect(
      positionCardModel({ positions: [], totalEquity: null, profile: null, profileState: "error" }).kind,
    ).toBe("unknown");
  });

  it("is No position when the profile says not held, with or without rows", () => {
    const p = { ...heldProfile, held: false };
    expect(positionCardModel({ positions: [], totalEquity: null, profile: p }).kind).toBe("none");
  });

  it("still shows a row's position when the profile failed", () => {
    const m = positionCardModel({
      positions: [hiddenPos()],
      totalEquity: null,
      profile: null,
      profileState: "error",
    });
    expect(m.kind).toBe("position");
    expect(m.heroText).toBe("+10.00%");
  });

  it("shows dashes, not zeros, for percentages the server did not send", () => {
    const m = positionCardModel({
      positions: [hiddenPos({ dayChangePercent: null, portfolioDiversity: undefined })],
      totalEquity: null,
      profile: { held: true, positionWeightPct: null, avgBuyPrice: null, unrealizedPnlPct: null },
    });
    expect(m.todayText).toBe("—");
    expect(m.weightText).toBe("—");
    expect(m.weightKnown).toBe(false);
  });

  it("keeps a real 0% as 0.00%", () => {
    const m = positionCardModel({
      positions: [hiddenPos({ dayChangePercent: 0 })],
      totalEquity: null,
      profile: heldProfile,
    });
    expect(m.todayText).toBe("0.00%");
    expect(m.todaySign).toBe("flat");
  });

  it("never prints $0.00, NaN, null or undefined", () => {
    const cases: PositionCardModel[] = [
      positionCardModel({ positions: [hiddenPos()], totalEquity: null, profile: heldProfile }),
      positionCardModel({
        positions: [hiddenPos({ dayChangePercent: null, portfolioDiversity: undefined })],
        totalEquity: null,
        profile: null,
      }),
      positionCardModel({
        positions: [hiddenPos({ openPnlPercent: Number.NaN, averageBuyPrice: Number.NaN })],
        totalEquity: null,
        profile: { held: true, positionWeightPct: null, avgBuyPrice: null, unrealizedPnlPct: null },
      }),
    ];
    for (const m of cases) {
      for (const t of allText(m)) expect(t).not.toMatch(BAD);
      expect(m.heroText).not.toBe("+0.00%");
    }
  });
});

describe("positionCardModel, owner", () => {
  it("reproduces today's numbers for a seeded multi-account position", () => {
    const m = positionCardModel({
      positions: [
        pos({ accountId: "alpha-account-1", quantity: 10, averageBuyPrice: 100, equity: 1100, dayChangePercent: 1 }),
        pos({ accountId: "beta", quantity: 30, averageBuyPrice: 80, equity: 3000, dayChangePercent: -2 }),
      ],
      totalEquity: 41000,
    });
    // shares 40, value 4100, cost 1000 + 2400 = 3400, avg 85, P/L 700 -> 20.588%
    expect(m.kind).toBe("position");
    expect(m.heroArrow).toBe("▲");
    expect(m.heroText).toBe("+20.59%");
    expect(m.heroSign).toBe("up");
    expect(m.sharesText).toBe("40");
    expect(m.avgCostText).toBe("$85.00");
    // equity-weighted day: (1*1100 + -2*3000) / 4100 = -1.195
    expect(m.todayText).toBe("-1.20%");
    expect(m.todaySign).toBe("down");
    // 4100 / 41000
    expect(m.weightText).toBe("10.0%");
    expect(m.accounts).toEqual([
      { name: "alpha-account-1", sharesText: "10" },
      { name: "beta", sharesText: "30" },
    ]);
  });

  it("shows ▼ and the loss for a losing position", () => {
    const m = positionCardModel({
      positions: [pos({ quantity: 10, averageBuyPrice: 100, equity: 900 })],
      totalEquity: 9000,
    });
    expect(m.heroArrow).toBe("▼");
    expect(m.heroText).toBe("-10.00%");
    expect(m.heroSign).toBe("down");
    expect(m.accounts).toEqual([]);
  });

  it("hides shares and accounts when the browser flag says to, keeping the rest", () => {
    const m = positionCardModel({
      positions: [pos({ accountId: "a" }), pos({ accountId: "b" })],
      totalEquity: 10000,
      hideSizes: true,
    });
    expect(m.sharesText).toBeNull();
    expect(m.accounts).toEqual([]);
    expect(m.heroText).not.toBe("—");
  });

  it("ignores held for an owner whose rows carry the money", () => {
    const m = positionCardModel({
      positions: [pos()],
      totalEquity: 10000,
      profile: { ...heldProfile, held: false },
    });
    expect(m.kind).toBe("position");
  });

  it("shows a dash for the weight when the total equity is zero", () => {
    const m = positionCardModel({ positions: [pos()], totalEquity: 0 });
    expect(m.weightText).toBe("—");
  });
});

describe("markerLabel", () => {
  const withQty = { action: "BUY" as const, price: 165.356, quantity: 50 };
  const hidden = { action: "SELL" as const, price: 165.36, quantity: null };

  it("keeps today's text when the quantity is present", () => {
    expect(markerLabel(withQty)).toBe("BUY 50");
    expect(markerLabel(withQty, "long")).toBe("BUY 50 shares");
    expect(markerLabel(withQty, "detail")).toBe("50 shares @ $165.36");
  });

  it("reads SIDE @ $price when the quantity is hidden", () => {
    expect(markerLabel(hidden)).toBe("SELL @ $165.36");
    expect(markerLabel({ ...hidden, action: "BUY" })).toBe("BUY @ $165.36");
  });

  it("has no shares wording or null in any hidden form", () => {
    for (const form of ["short", "long", "detail"] as const) {
      const t = markerLabel(hidden, form);
      expect(t).not.toMatch(/shares|null|undefined|NaN/);
    }
    expect(markerLabel(hidden, "long")).toBe("SELL @ $165.36");
    expect(markerLabel(hidden, "detail")).toBe("@ $165.36");
  });

  it("treats a quantity of 0 as a real quantity", () => {
    expect(markerLabel({ ...withQty, quantity: 0 })).toBe("BUY 0");
  });
});

describe("showTradeActivity", () => {
  const base: Pick<StockProfileCurrent, "held" | "totalOrdersCount" | "buyOrdersCount" | "sellOrdersCount"> = {
    held: false,
    totalOrdersCount: 0,
    buyOrdersCount: 0,
    sellOrdersCount: 0,
  };

  it("is true when held", () => {
    expect(showTradeActivity({ ...base, held: true })).toBe(true);
  });
  it("is true when any order count is above zero", () => {
    expect(showTradeActivity({ ...base, totalOrdersCount: 3 })).toBe(true);
    expect(showTradeActivity({ ...base, buyOrdersCount: 1 })).toBe(true);
    expect(showTradeActivity({ ...base, sellOrdersCount: 1 })).toBe(true);
  });
  it("is false when not held and no orders", () => {
    expect(showTradeActivity(base)).toBe(false);
  });
});

describe("analysisState and dataSources", () => {
  it("is unavailable for { available: false }", () => {
    expect(analysisState({ available: false })).toBe("unavailable");
    expect(analysisState({ available: false, ticker: "AAA" })).toBe("unavailable");
  });
  it("is unavailable for a missing or empty body", () => {
    expect(analysisState(null)).toBe("unavailable");
    expect(analysisState(undefined)).toBe("unavailable");
    expect(analysisState({})).toBe("unavailable");
    expect(analysisState("")).toBe("unavailable");
  });
  it("is ready for a report, with or without the available flag", () => {
    expect(analysisState({ available: true, ticker: "AAA", overall_signal: "buy", agent_signals: [] })).toBe("ready");
    expect(analysisState({ ticker: "AAA", overall_signal: "buy", agent_signals: [] })).toBe("ready");
  });
  it("is unavailable for an object that is not a usable report", () => {
    expect(analysisState({ error: "boom" })).toBe("unavailable");
    expect(analysisState({ available: true })).toBe("unavailable");
    expect(analysisState({ available: true, overall_signal: "buy" })).toBe("unavailable");
  });
  it("returns the data sources, and [] when missing", () => {
    expect(dataSources({ data_sources: ["Price history", "News"] })).toEqual(["Price history", "News"]);
    expect(dataSources({ ticker: "AAA" })).toEqual([]); // old-shaped report
    expect(dataSources({ data_sources: null })).toEqual([]);
    expect(dataSources(null)).toEqual([]);
    expect(dataSources({ data_sources: "x" })).toEqual([]);
  });
});

describe("riskState", () => {
  const report = {
    var_95_1d_pct: 1.2,
    var_95_5d_pct: 2.6,
    concentration_hhi: 0.1,
    diversification_ratio: 1.4,
    sector_exposure: {},
  };
  it("is unavailable for { available: false } and for empty or non-object bodies", () => {
    expect(riskState({ available: false })).toBe("unavailable");
    expect(riskState(null)).toBe("unavailable");
    expect(riskState({})).toBe("unavailable");
    expect(riskState("x")).toBe("unavailable");
  });
  it("is unavailable when a field the card reads is missing or not a number", () => {
    expect(riskState({ available: true })).toBe("unavailable");
    expect(riskState({ error: "boom" })).toBe("unavailable");
    expect(riskState({ ...report, concentration_hhi: undefined })).toBe("unavailable");
    expect(riskState({ ...report, var_95_1d_pct: null })).toBe("unavailable");
  });
  it("is ready for a report, with or without the available flag", () => {
    expect(riskState({ ...report, available: true })).toBe("ready");
    expect(riskState(report)).toBe("ready");
  });
});

describe("arrowFor and flat P/L", () => {
  it("up, down and flat", () => {
    expect(arrowFor("up")).toBe("▲");
    expect(arrowFor("down")).toBe("▼");
    expect(arrowFor("flat")).toBe("");
  });
  it("zero total return has no arrow and a flat sign (owner and guest)", () => {
    const owner = positionCardModel({ positions: [pos({ equity: 1000, quantity: 10, averageBuyPrice: 100 })], totalEquity: 5000, profile: null });
    expect(owner.heroSign).toBe("flat");
    expect(owner.heroArrow).toBe("");
    const g = positionCardModel({ positions: [hiddenPos()], totalEquity: null, profile: { ...heldProfile, unrealizedPnlPct: 0 } });
    expect(g.heroSign).toBe("flat");
    expect(g.heroArrow).toBe("");
  });
});

describe("positionCardModel, null cost or shares never print as zero", () => {
  it("a null average cost falls back to the percentage-only card", () => {
    const m = positionCardModel({
      positions: [pos({ averageBuyPrice: null as unknown as number })],
      totalEquity: 10000,
      profile: heldProfile,
      profileState: "ready",
    });
    expect(m.sharesText).toBeNull();
    for (const t of allText(m)) expect(t).not.toMatch(/\$0\.00/);
  });

  it("an owner row with zero shares shows a dash, not $0.00 or 0 shares", () => {
    const m = positionCardModel({
      positions: [pos({ quantity: 0, equity: 0 })],
      totalEquity: 10000,
      profile: heldProfile,
      profileState: "ready",
    });
    expect(m.avgCostText).toBe("—");
    expect(m.sharesText).toBe("—");
  });
});

describe("positionCardModel, no market price yet", () => {
  const none = { priceSource: "avgcost" as const, currentPrice: 100, equity: 1000, openPnl: null, openPnlPercent: null, dayChange: null, dayChangePercent: null };
  it("an owner sees dashes, not the 0% that equity minus cost works out to", () => {
    const m = positionCardModel({ positions: [pos(none)], totalEquity: 10_000, profile: heldProfile });
    expect(m).toMatchObject({ pricePending: true, heroText: "—", heroArrow: "", heroSign: "flat", todayText: "—" });
    expect([m.sharesText, m.avgCostText]).toEqual(["10", "$100.00"]);
  });
  it("a guest sees the same, whatever the profile says", () => {
    const m = positionCardModel({ positions: [hiddenPos({ ...none, currentPrice: null, equity: null })], totalEquity: null, profile: { ...heldProfile, unrealizedPnlPct: 0 } });
    expect(m).toMatchObject({ pricePending: true, heroText: "—", todayText: "—" });
  });
  it("held with no return yet is still a position; only `held` decides", () => {
    const profile = { ...heldProfile, unrealizedPnlPct: null };
    expect(positionCardModel({ positions: [], totalEquity: null, profile })).toMatchObject({ kind: "position", heroText: "—", heroArrow: "" });
    expect(positionCardModel({ positions: [], totalEquity: null, profile: { ...profile, held: false } }).kind).toBe("none");
  });
  it("a real price, and a backend without priceSource, are unchanged", () => {
    expect(positionCardModel({ positions: [pos({ priceSource: "snaptrade" })], totalEquity: 10_000 })).toMatchObject({ pricePending: false, heroText: "+10.00%" });
    expect(positionCardModel({ positions: [pos()], totalEquity: 10_000 })).toMatchObject({ pricePending: false, heroText: "+10.00%" });
  });
});
