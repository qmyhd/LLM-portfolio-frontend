import { describe, expect, it } from "vitest";
import { toUiOrder, toUiPosition } from "@/lib/mappers";
import type { Order, Position } from "@/types/api";

const hiddenPosition: Position = {
  symbol: "NVDA",
  accountId: null,
  quantity: null,
  averageBuyPrice: 100,
  currentPrice: 120,
  equity: null,
  openPnl: null,
  openPnlPercent: 20,
  dayChange: null,
  dayChangePercent: 1.5,
  rawSymbol: null,
  portfolioDiversity: 7.5,
};

describe("toUiPosition", () => {
  it("keeps hidden money fields null, never 0", () => {
    const ui = toUiPosition(hiddenPosition);
    expect(ui.quantity).toBeNull();
    expect(ui.marketValue).toBeNull();
    expect(ui.unrealizedPL).toBeNull();
    expect(ui.dayChange).toBeNull();
    expect(ui.totalCost).toBeNull();
  });
  it("keeps public values", () => {
    const ui = toUiPosition(hiddenPosition);
    expect(ui.currentPrice).toBe(120);
    expect(ui.averageCost).toBe(100);
    expect(ui.unrealizedPLPercent).toBe(20);
    expect(ui.dayChangePercent).toBe(1.5);
    expect(ui.weightPct).toBe(7.5);
  });
  it("computes totalCost for an owner", () => {
    const ui = toUiPosition({ ...hiddenPosition, quantity: 10, equity: 1200, openPnl: 200, dayChange: 5 });
    expect(ui.totalCost).toBe(1000);
    expect(ui.marketValue).toBe(1200);
    expect(ui.dayChange).toBe(5);
  });
  it("keeps a real zero as zero", () => {
    const ui = toUiPosition({ ...hiddenPosition, quantity: 0, equity: 0, openPnl: 0, dayChange: 0 });
    expect(ui.quantity).toBe(0);
    expect(ui.marketValue).toBe(0);
    expect(ui.dayChange).toBe(0);
  });
});

const hiddenOrder: Order = {
  brokerageOrderId: "opaque1",
  symbol: "AAPL",
  action: "BUY",
  orderType: "market",
  status: "executed",
  totalQuantity: null,
  executionPrice: 50,
  limitPrice: null,
  stopPrice: null,
  timeExecuted: null,
  timePlaced: "2026-11-01T00:00:00Z",
  notifiedAt: null,
  tradePct: 1.25,
};

describe("toUiOrder", () => {
  it("keeps a hidden quantity null and derives no dollar value", () => {
    const ui = toUiOrder(hiddenOrder);
    expect(ui.quantity).toBeNull();
    expect(ui.filledQuantity).toBeNull();
    expect(ui.totalValue).toBeNull();
    expect(ui.tradePct).toBe(1.25);
  });
  it("computes value and filled quantity for an owner", () => {
    const ui = toUiOrder({ ...hiddenOrder, totalQuantity: 4 });
    expect(ui.quantity).toBe(4);
    expect(ui.filledQuantity).toBe(4);
    expect(ui.totalValue).toBe(200);
  });
});

describe("toUiPosition never turns unknown into zero", () => {
  const base = { symbol: "A", accountId: null, quantity: null, averageBuyPrice: 10, equity: null, openPnl: null, dayChange: null, rawSymbol: null };
  it("keeps a missing return and day change null even with a price", () => {
    expect(toUiPosition({ ...base, currentPrice: 12, openPnlPercent: null, dayChangePercent: null })).toMatchObject({ currentPrice: 12, unrealizedPLPercent: null, dayChangePercent: null, pricePending: false });
  });
  it("keeps a real zero", () => {
    expect(toUiPosition({ ...base, currentPrice: 12, openPnlPercent: 0, dayChangePercent: 0 })).toMatchObject({ unrealizedPLPercent: 0, dayChangePercent: 0 });
  });
});
