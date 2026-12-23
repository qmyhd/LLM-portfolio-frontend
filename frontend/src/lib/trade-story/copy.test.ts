import { describe, expect, it } from "vitest";
import type { StoryLot, StoryNote, StoryTrade } from "@/types/api";
import { dayCount, etDate, etLabel, etMonthDay, legend, money, pct, refPhrase, subline } from "./copy";

function trade(over: Partial<StoryTrade>): StoryTrade {
  return {
    id: "t",
    executedAt: "2025-08-20T15:36:37Z",
    action: "BUY",
    price: 39.87,
    usd: 39.87,
    quantity: 1,
    lots: [],
    lotUnknown: false,
    lotReturn: null,
    checkpoints: [],
    today: null,
    rangePosition: null,
    defaultNoteId: null,
    ...over,
  };
}
const note: StoryNote = {
  id: "n7",
  postedAt: "2025-08-18T07:23:38Z",
  channel: "c",
  text: "t",
  self: true,
  refDate: "2025-08-15",
  refClose: 44.27,
  splitFactor: 1,
  claims: [],
};
const lot: StoryLot = { buyOrderId: "b", buyDate: "2025-05-08", buyPrice: 23.13, quantity: 1 };
const sell = (over: Partial<StoryTrade> = {}) =>
  trade({ action: "SELL", executedAt: "2026-06-08T18:12:20Z", price: 114.05, usd: 114.05, lots: [lot], ...over });
const NO_NOTE = "No note about RKLB in the 120 days before this trade.";

describe("number formats", () => {
  it("pct uses a real minus sign", () => {
    expect(pct(-0.04)).toBe("−4.0%");
    expect(pct(0.123)).toBe("+12.3%");
    expect(pct(0)).toBe("+0.0%");
    expect(pct(0.5, 0)).toBe("+50%");
    expect(pct(-0.04).charCodeAt(0)).toBe(0x2212);
  });
  it("money has two decimals", () => {
    expect(money(23.13)).toBe("$23.13");
    expect(money(60)).toBe("$60.00");
  });
  it("dayCount pluralises", () => {
    expect(dayCount(1)).toBe("1 day");
    expect(dayCount(50)).toBe("50 days");
  });
});

describe("etLabel", () => {
  it("renders an Eastern time label", () => {
    expect(etLabel("2025-08-18T07:23:38Z")).toBe("Aug 18, 2025, 3:23 AM ET");
    expect(etLabel("2025-12-02T17:05:00Z")).toBe("Dec 2, 2025, 12:05 PM ET");
  });
  it("does not mix up UTC and ET after 8 PM ET (the UTC date is the next day)", () => {
    // 01:41 UTC on Jun 11 is 9:41 PM ET on Jun 10 (EDT).
    expect(etLabel("2025-06-11T01:41:19Z")).toBe("Jun 10, 2025, 9:41 PM ET");
    // Winter: 03:30 UTC on Jan 6 is 10:30 PM ET on Jan 5 (EST).
    expect(etLabel("2026-01-06T03:30:00Z")).toBe("Jan 5, 2026, 10:30 PM ET");
  });
  it("handles the DST change day", () => {
    expect(etLabel("2025-11-02T05:30:00Z")).toBe("Nov 2, 2025, 1:30 AM ET");
    expect(etLabel("2025-11-02T07:30:00Z")).toBe("Nov 2, 2025, 2:30 AM ET");
  });
});

describe("legend and refPhrase", () => {
  it("owner copy", () => {
    expect(legend(true)).toEqual({
      self: "Your notes and mentions",
      relayed: "Someone's call mentioned in your notes",
    });
    expect(refPhrase(true)).toBe("the last close before you posted");
  });
  it("guest copy", () => {
    expect(legend(false)).toEqual({
      self: "Qais's notes and mentions",
      relayed: "Someone's call mentioned in his notes",
    });
    expect(refPhrase(false)).toBe("the last close before it was posted");
  });
});

describe("subline", () => {
  it("owner buy after a note", () => {
    expect(subline(trade({}), note, true, "RKLB")).toBe("$39.87 added. 2 days after your note on Aug 18.");
  });
  it("guest buy after a note has no dollars", () => {
    expect(subline(trade({ usd: null }), note, false, "RKLB")).toBe("2 days after a note on Aug 18.");
  });
  it("owner sell names the lot and the price", () => {
    expect(subline(sell(), null, true, "RKLB")).toBe(
      `$114.05, closing the May 8, 2025 buy at $23.13. ${NO_NOTE}`,
    );
  });
  it("guest sell has no price and no dollars", () => {
    expect(subline(sell({ usd: null }), null, false, "RKLB")).toBe(`Closing the May 8, 2025 buy. ${NO_NOTE}`);
    const withNote = { ...note, postedAt: "2026-06-06T12:00:00Z" };
    const s = subline(sell({ usd: null }), withNote, false, "RKLB");
    expect(s).toBe("Closing the May 8, 2025 buy. 2 days after a note on Jun 6.");
    expect(s).not.toContain("$");
  });
  it("no note at all", () => {
    expect(subline(trade({ usd: null }), null, false, "RKLB")).toBe(NO_NOTE);
  });
  it("a same-day note still reads as 1 day", () => {
    const t = trade({ usd: null, executedAt: "2025-08-18T09:00:00Z" });
    expect(subline(t, note, false, "RKLB")).toBe("1 day after a note on Aug 18.");
  });
  it("a note posted after 8 PM ET is dated by its ET day", () => {
    const late = { ...note, postedAt: "2025-06-11T01:41:19Z" };
    expect(subline(trade({ usd: null, executedAt: "2025-06-13T15:00:00Z" }), late, false, "RKLB")).toContain(
      "note on Jun 10.",
    );
  });
  it("sell with an unmatched or split lot", () => {
    expect(subline(sell({ lots: [], lotUnknown: true }), null, true, "RKLB")).toMatch(
      /^\$114\.05, closing an earlier buy\./,
    );
    const two = sell({ lots: [lot, { ...lot, buyDate: "2025-06-01" }], usd: null });
    expect(subline(two, null, false, "RKLB")).toMatch(/^Closing 2 buys, the first on May 8, 2025\./);
  });
});

describe("pct, money and Eastern labels on bad input", () => {
  it("never prints a negative zero", () => {
    expect(pct(-0.0001)).toBe("+0.0%");
    expect(pct(-0.0004, 1)).toBe("+0.0%");
  });
  it("shows a dash for NaN and Infinity", () => {
    expect(pct(NaN)).toBe("—");
    expect(pct(Infinity)).toBe("—");
    expect(money(NaN)).toBe("—");
  });
  it("does not throw on an invalid timestamp", () => {
    expect(etLabel("not a date")).toBe("—");
    expect(etMonthDay("")).toBe("—");
    expect(etDate("nope")).toBe("");
  });
});
