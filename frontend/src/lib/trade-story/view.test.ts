import { describe, expect, it } from "vitest";
import type { StoryBar, StoryNote, StoryTrade, TradeStory } from "@/types/api";
import {
  fillIndex,
  outcomeTitle,
  rangeExtent,
  rangeLine,
  selectedNote,
  storyHref,
  thresholdLabel,
  tradesByTime,
  unpricedLine,
} from "./view";

/** Small synthetic story: 100 daily bars from 2025-03-01, three trades, two notes. */
function makeStory(): TradeStory {
  const bars: StoryBar[] = Array.from({ length: 100 }, (_, i) => {
    const d = new Date(Date.UTC(2025, 2, 1 + i)).toISOString().slice(0, 10);
    const c = 20 + i * 0.25;
    return { d, c, h: c + 1, l: c - 1 };
  });
  const cp = { label: "1 week", ret: 0.1, why: null, close: 30, date: "2025-05-15" };
  const trade = (id: string, executedAt: string, action: string, price: number, defaultNoteId: string | null): StoryTrade => ({
    id, executedAt, action, price, usd: price, quantity: 1, lots: [], lotUnknown: false, lotReturn: null,
    checkpoints: [cp], today: { ...cp, label: "today" }, rangePosition: 0.4, defaultNoteId,
  });
  const note = (id: string, postedAt: string, refDate: string): StoryNote => ({
    id, postedAt, channel: "#picks", text: "Watching for a break higher", self: true, refDate, refClose: 25, splitFactor: 1,
    claims: [{
      id: 1, kind: "direction", dir: 1, low: null, high: null, value: null, label: "Bullish", source: "parser_v1",
      verdict: "right", line: "Right at 3 of 4 checkpoints", checkpoints: [cp], hitDate: null, touchDate: null, breakDate: null,
    }],
  });
  return {
    symbol: "TEST", asOf: "2025-06-08", bars, gaps: [],
    trades: [
      trade("t-1", "2025-04-10T15:00:00Z", "BUY", 25, null),
      trade("t-2", "2025-05-08T18:47:25Z", "BUY", 40, "n-2"),
      trade("t-3", "2025-06-02T15:00:00Z", "SELL", 44, null),
    ],
    notes: [note("n-1", "2025-04-05T12:00:00Z", "2025-04-05"), note("n-2", "2025-05-01T12:00:00Z", "2025-05-01")],
    unpricedCount: 1, minUsd: 5,
  };
}

const story = makeStory();
const buy = story.trades.find((t) => t.action === "BUY")!;
const sell = story.trades.find((t) => t.action === "SELL")!;

describe("fillIndex", () => {
  it("uses the fill's Eastern date", () => {
    // 2025-05-08 18:47 UTC is May 8 in New York
    const i = fillIndex(story.bars, "2025-05-08T18:47:25Z");
    expect(story.bars[i].d).toBe("2025-05-08");
  });
  it("an evening UTC timestamp that is still the same ET day", () => {
    const i = fillIndex(story.bars, "2025-05-09T01:00:00Z"); // 9 PM ET on May 8
    expect(story.bars[i].d).toBe("2025-05-08");
  });
  it("is -1 before the first bar", () => {
    expect(fillIndex(story.bars, "2020-01-02T15:00:00Z")).toBe(-1);
    expect(fillIndex([], "2025-05-08T15:00:00Z")).toBe(-1);
  });
});

describe("selection", () => {
  it("orders trades by time", () => {
    const ts = tradesByTime(story).map((t) => Date.parse(t.executedAt));
    expect(ts).toEqual([...ts].sort((a, b) => a - b));
  });
  it("prefers ?note= when it exists, else the default note", () => {
    const withDefault = story.trades.find((t) => t.defaultNoteId)!;
    expect(selectedNote(story, withDefault, null)?.id).toBe(withDefault.defaultNoteId);
    const other = story.notes[0].id;
    expect(selectedNote(story, withDefault, other)?.id).toBe(other);
    expect(selectedNote(story, withDefault, "nope")?.id).toBe(withDefault.defaultNoteId);
    const none = story.trades.find((t) => !t.defaultNoteId)!;
    expect(selectedNote(story, none, null)).toBeNull();
  });
  it("trade links keep tf and bucket but drop the note", () => {
    const href = storyHref("RKLB", "o 1", new URLSearchParams("tf=all&note=123&bucket=main&x=1"));
    expect(href).toBe("/stock/RKLB/story/o%201?tf=all&bucket=main");
  });
});

describe("copy", () => {
  it("unpriced line, singular and plural", () => {
    expect(unpricedLine(0)).toBeNull();
    expect(unpricedLine(1)).toBe("1 order for this stock has no price");
    expect(unpricedLine(2)).toBe("2 orders for this stock have no price");
  });
  it("outcome titles", () => {
    expect(outcomeTitle(buy, true)).toBe("How this trade went");
    expect(outcomeTitle(buy, false)).toBe("How this trade went");
    expect(outcomeTitle(sell, true)).toBe("What happened after you sold");
    expect(outcomeTitle(sell, false)).toBe("What happened after the sale");
  });
  it("range line", () => {
    expect(rangeLine(buy, 0.431)).toBe("Bought 43% of the way up the 3-month range around the trade");
    expect(rangeLine({ ...sell } as StoryTrade, 0.57)).toBe("Sold 57% of the way up the 3-month range around the trade");
  });
  it("range extent covers ±31 bars", () => {
    const e = rangeExtent(story.bars, 40)!;
    const win = story.bars.slice(9, 72);
    expect(e.low).toBe(Math.min(...win.map((b) => b.l)));
    expect(e.high).toBe(Math.max(...win.map((b) => b.h)));
    expect(rangeExtent(story.bars, -1)).toBeNull();
  });
  it("threshold label", () => {
    expect(thresholdLabel(5)).toBe("$5");
    expect(thresholdLabel(7.5)).toBe("$7.50");
  });
});
