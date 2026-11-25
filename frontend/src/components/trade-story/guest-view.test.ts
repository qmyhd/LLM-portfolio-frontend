/**
 * Final review R1: what a guest's story view renders. The payload is the guest
 * shape (opaque ids, as the backend now sends) but with the private fields
 * deliberately left filled in, so the test proves the UI gates them as well.
 */
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { TradeStory } from "@/types/api";
import { fixtureFor } from "@/lib/trade-story/fixture";
import { subline } from "@/lib/trade-story/copy";
import { levelBands, windowFor } from "@/lib/trade-story/geometry";
import { fillIndex, selectedNote, storyHref, tradesByTime } from "@/lib/trade-story/view";
import { ChartSvg } from "./StoryChart";
import { NotePanel } from "./NotePanel";
import { OutcomeStrip } from "./OutcomeStrip";

const USD = 98765.43;
const QTY = 7.7777;
const opaque = (id: string) => `x${Buffer.from(id).toString("hex").padEnd(16, "0").slice(0, 16)}`;

const base = (await fixtureFor("test", new URLSearchParams("fixture=rklb"), true)) as TradeStory;
const rawIds = base.trades.map((t) => t.id);
const story: TradeStory = {
  ...base,
  minUsd: USD,
  trades: base.trades.map((t) => ({
    ...t,
    id: opaque(t.id),
    usd: USD,
    quantity: QTY,
    lots: t.lots.map((l) => ({ ...l, buyOrderId: opaque(l.buyOrderId), quantity: QTY })),
  })),
};

function renderView(isOwner: boolean): string {
  const trades = tradesByTime(story);
  let html = "";
  for (const trade of trades) {
    const fi = fillIndex(story.bars, trade.executedAt);
    const win = windowFor("near", story.bars, fi);
    const note = selectedNote(story, trade, null);
    const before = trade.defaultNoteId ? story.notes.find((n) => n.id === trade.defaultNoteId) ?? null : null;
    html += subline(trade, before, isOwner, story.symbol);
    html += storyHref(story.symbol, trade.id, new URLSearchParams());
    html += renderToStaticMarkup(
      createElement(ChartSvg, {
        symbol: story.symbol, bars: story.bars, gaps: story.gaps, trades, notes: story.notes,
        selTradeId: trade.id, selNoteId: note?.id ?? null, levels: levelBands(note, story.bars), hits: [],
        from: win.from, to: win.to, isOwner, onNote: () => {}, onTrade: () => {}, width: 900, onTip: () => {},
      }),
    );
    html += renderToStaticMarkup(
      createElement(NotePanel, {
        symbol: story.symbol, note, notes: story.notes, trade, isOwner,
        onSelectNote: () => {}, onClaimsSaved: () => {},
      }),
    );
    html += renderToStaticMarkup(createElement(OutcomeStrip, { trade, bars: story.bars, fillIdx: fi, isOwner }));
  }
  return html;
}

describe("guest story view", () => {
  const guest = renderView(false);
  const owner = renderView(true);

  it("renders the trades (control: the owner sees the dollar size)", () => {
    expect(guest).toContain("Bought at");
    expect(owner).toContain("$98765.43");
  });

  it("has no dollar size, no share count and no raw order id", () => {
    expect(guest).not.toContain("98765");
    expect(guest).not.toContain("7.7777");
    expect(guest).not.toContain("7.78");
    for (const id of rawIds) expect(guest).not.toContain(id);
  });

  it("every $ figure is a per-share price, never a size", () => {
    const sizes = new Set([USD.toFixed(2), QTY.toFixed(2)]);
    const amounts = [...guest.matchAll(/\$(\d+(?:\.\d+)?)/g)].map((m) => m[1]);
    expect(amounts.length).toBeGreaterThan(0);
    expect(amounts.filter((a) => sizes.has(a))).toEqual([]);
    expect(Math.max(...amounts.map(Number))).toBeLessThan(1000); // RKLB per-share prices
  });
});
