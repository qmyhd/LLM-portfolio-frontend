import { describe, expect, it } from "vitest";
import type { StoryNote, StoryTrade } from "@/types/api";
import { latestLevelNote, levelFactor, levelLines, levelsHint, resolveStoryTarget } from "./entry";

const trade = (id: string, executedAt: string, action: string, defaultNoteId: string | null = null) =>
  ({ id, executedAt, action, defaultNoteId }) as StoryTrade;
const note = (id: string, postedAt: string) => ({ id, postedAt }) as StoryNote;

const trades = [
  trade("b1", "2025-05-08T18:47:25Z", "BUY", "n1"),
  trade("s1", "2025-05-12T15:00:00Z", "SELL"),
  trade("b2", "2025-06-20T14:00:00Z", "BUY", "n2"),
];
const notes = [note("n1", "2025-05-07T12:00:00Z"), note("n2", "2025-06-19T12:00:00Z"), note("n3", "2025-06-22T12:00:00Z")];

describe("resolveStoryTarget", () => {
  it("picks the same-side trade within 2 days", () => {
    expect(resolveStoryTarget(trades, { at: "2025-05-10", side: "BUY" })?.id).toBe("b1");
    expect(resolveStoryTarget(trades, { at: "2025-05-06", side: "BUY" })?.id).toBe("b1");
  });
  it("ignores trades of the other side", () => {
    expect(resolveStoryTarget(trades, { at: "2025-05-08", side: "SELL" })).toBeNull();
  });
  it("returns null when nothing is within 2 days", () => {
    expect(resolveStoryTarget(trades, { at: "2025-05-11", side: "BUY" })).toBeNull();
    expect(resolveStoryTarget(trades, { at: "2025-01-01", side: "BUY" })).toBeNull();
  });
  it("takes the nearest of two candidates", () => {
    const two = [trade("a", "2025-05-08T15:00:00Z", "BUY"), trade("c", "2025-05-11T15:00:00Z", "BUY")];
    expect(resolveStoryTarget(two, { at: "2025-05-10", side: "BUY" })?.id).toBe("c");
  });
  it("uses the Eastern date of the fill", () => {
    const late = [trade("x", "2025-05-09T02:00:00Z", "BUY")]; // May 8, 10 PM ET
    expect(resolveStoryTarget(late, { at: "2025-05-06", side: "BUY" })?.id).toBe("x");
  });
  it("ignores a malformed date or side", () => {
    expect(resolveStoryTarget(trades, { at: "soon", side: "BUY" })).toBeNull();
    expect(resolveStoryTarget(trades, { at: "2025-05-08" })).toBeNull();
  });
  it("opens the trade whose default note it is", () => {
    expect(resolveStoryTarget(trades, { note: "n2" }, notes)?.id).toBe("b2");
  });
  it("otherwise the trade nearest the note in time", () => {
    expect(resolveStoryTarget(trades, { note: "n3" }, notes)?.id).toBe("b2");
  });
  it("null for an unknown note or no trades", () => {
    expect(resolveStoryTarget(trades, { note: "zzz" }, notes)).toBeNull();
    expect(resolveStoryTarget([], { note: "n1" }, notes)).toBeNull();
  });
});

const claim = (kind: string, label: string, v: Partial<{ value: number; low: number; high: number }> = {}) =>
  ({ kind, label, value: null, low: null, high: null, ...v }) as unknown as StoryNote["claims"][number];
const withClaims = (id: string, postedAt: string, self: boolean, refDate: string | null, claims: StoryNote["claims"]) =>
  ({ id, postedAt, self, refDate, claims }) as StoryNote;

describe("levels", () => {
  const lv = [claim("target", "target $60", { value: 60 })];
  const older = withClaims("o", "2025-05-01T12:00:00Z", true, "2025-04-30", lv);
  const newer = withClaims("n", "2025-06-01T12:00:00Z", true, "2025-05-30", lv);
  it("takes the newest scored own note that names a level", () => {
    expect(latestLevelNote([older, newer])?.id).toBe("n");
    expect(latestLevelNote([older, withClaims("r", "2025-07-01T12:00:00Z", false, "2025-06-30", lv)])?.id).toBe("o");
    expect(latestLevelNote([withClaims("u", "2025-07-01T12:00:00Z", true, null, lv), older])?.id).toBe("o");
    expect(latestLevelNote([withClaims("d", "2025-07-01T12:00:00Z", true, "2025-06-30", [claim("direction", "bullish")])])).toBeNull();
  });
  it("draws a line per price and titles a band once", () => {
    const n = withClaims("n", "2025-06-01T12:00:00Z", true, "2025-05-30", [
      claim("direction", "bullish"),
      claim("target", "target $60", { value: 60 }),
      claim("support", "support 40-42", { low: 40, high: 42 }),
    ]);
    expect(levelLines(n)).toEqual([
      { price: 60, title: "target $60" },
      { price: 42, title: "support 40-42" },
      { price: 40, title: "" },
    ]);
    expect(levelLines(null)).toEqual([]);
  });
});

describe("levelFactor", () => {
  const chart = [
    { date: "2025-05-01", close: 10 },
    { date: "2025-05-02", close: 11 },
    { date: "2025-05-05", close: 12 },
  ];
  it("is 1 with no split", () => {
    const story = chart.map((b) => ({ d: b.date, c: b.close }));
    expect(levelFactor(chart, story, "2025-05-02")).toBe(1);
  });
  it("is 0.1 when a 1:10 reverse split came after the note (story = raw x10)", () => {
    const story = chart.map((b) => ({ d: b.date, c: b.close * 10 }));
    expect(levelFactor(chart, story, "2025-05-02")).toBeCloseTo(0.1, 10);
  });
  it("uses the nearest earlier common date", () => {
    const story = [{ d: "2025-05-01", c: 20 }, { d: "2025-05-05", c: 12 }];
    expect(levelFactor(chart, story, "2025-05-03")).toBe(0.5);
  });
  it("is null with no common date or no reference date", () => {
    expect(levelFactor(chart, [{ d: "2025-04-01", c: 5 }], "2025-05-02")).toBeNull();
    expect(levelFactor(chart, [{ d: "2025-05-05", c: 12 }], "2025-05-02")).toBeNull();
    expect(levelFactor(chart, chart.map((b) => ({ d: b.date, c: b.close })), null)).toBeNull();
  });
});

describe("levelsHint (final review R2)", () => {
  const n = { id: "n" } as unknown as StoryNote;
  it("explains why the levels are not drawn", () => {
    expect(levelsHint(n, null)).toBe("Levels need the note's date inside the chart period");
  });
  it("is silent when they are drawn or there is nothing to draw", () => {
    expect(levelsHint(n, 1.2)).toBeNull();
    expect(levelsHint(null, null)).toBeNull();
  });
});
