import { describe, expect, it } from "vitest";
import { normalizeTicker } from "@/lib/ticker";
import { stockHref } from "@/lib/bucket";

describe("normalizeTicker", () => {
  it.each([
    ["%24CRWV", "CRWV"],
    ["%2524CBRS", "CBRS"],
    ["$cbrs", "CBRS"],
    ["$$NVDA", "NVDA"],
    [" aapl ", "AAPL"],
    ["BRK.B", "BRK.B"],
    ["BTC-USD", "BTC-USD"],
    ["%E0%A4%A", "%E0%A4%A"],
  ])("%s -> %s", (raw, expected) => {
    expect(normalizeTicker(raw)).toBe(expected);
  });
});

describe("stockHref", () => {
  it("never puts a cashtag in the URL", () => {
    expect(stockHref("$CRWV", null)).toBe("/stock/CRWV");
    expect(stockHref("$crwv", "swing")).toBe("/stock/CRWV?bucket=swing");
  });
});
