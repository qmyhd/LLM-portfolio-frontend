import { describe, expect, it } from "vitest";
import { fixtureFor } from "./fixture";

const q = (s: string) => new URLSearchParams(s);

describe("fixtureFor", () => {
  it("returns null in production, whatever the query", async () => {
    expect(await fixtureFor("production", q("fixture=rklb"), true)).toBeNull();
    expect(await fixtureFor("production", q("fixture=rklb"), false)).toBeNull();
  });

  it("returns null without ?fixture=rklb", async () => {
    expect(await fixtureFor("development", q(""), true)).toBeNull();
    expect(await fixtureFor("development", q("fixture=other"), true)).toBeNull();
  });

  it("serves the owner payload with synthetic sizes only (quantity 1, usd = price, minUsd 5)", async () => {
    const s = (await fixtureFor("development", q("fixture=rklb"), true))!;
    expect(s.symbol).toBe("RKLB");
    expect(s.bars.length).toBeGreaterThan(300);
    expect(s.trades.length).toBeGreaterThan(0);
    expect(s.minUsd).toBe(5);
    for (const t of s.trades) {
      expect(t.quantity).toBe(1);
      expect(t.usd).toBe(Math.round(t.price * 100) / 100);
      for (const lot of t.lots) expect(lot.quantity).toBe(1);
    }
    const sell = s.trades.find((t) => t.action === "SELL")!;
    expect(sell.lots.length).toBeGreaterThan(0);
  });

  it("redacts usd, quantity, lot quantities and minUsd for non-owners", async () => {
    const s = (await fixtureFor("test", q("fixture=rklb"), false))!;
    expect(s.minUsd).toBeNull();
    for (const t of s.trades) {
      expect(t.usd).toBeNull();
      expect(t.quantity).toBeNull();
      for (const lot of t.lots) expect(lot.quantity).toBeNull();
    }
    // prices and percentages stay
    expect(s.trades.every((t) => typeof t.price === "number")).toBe(true);
    // the dollar keys are present but null, never a number anywhere in the payload
    expect(JSON.stringify(s)).not.toMatch(/"(usd|quantity|minUsd)":\s*[0-9]/);
  });

  it("does not redact the shared copy: an owner call after a guest call still has sizes", async () => {
    await fixtureFor("development", q("fixture=rklb"), false);
    const s = (await fixtureFor("development", q("fixture=rklb"), true))!;
    expect(s.trades[0].usd).not.toBeNull();
  });
});
