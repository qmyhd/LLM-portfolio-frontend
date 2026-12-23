import { describe, expect, it } from "vitest";
import type { StoryBar, StoryClaim, StoryNote } from "@/types/api";
import {
  calloutBox,
  chartHeight,
  chartMargins,
  levelBands,
  nearbyNotes,
  niceTicks,
  segments,
  windowFor,
} from "./geometry";
import rklb from "./rklb-bars.fixture.json";

const bars = rklb as StoryBar[];
const idx = (d: string) => bars.findIndex((b) => b.d === d);

function claim(over: Partial<StoryClaim>): StoryClaim {
  return {
    id: 1,
    kind: "support",
    dir: null,
    low: null,
    high: null,
    value: null,
    label: "",
    source: "",
    verdict: "hit",
    line: "",
    checkpoints: [],
    hitDate: null,
    touchDate: null,
    breakDate: null,
    ...over,
  };
}
function note(id: string, postedAt: string, claims: StoryClaim[] = [], refDate: string | null = null): StoryNote {
  return { id, postedAt, channel: "c", text: "t", self: true, refDate, refClose: null, splitFactor: 1, claims };
}

describe("niceTicks", () => {
  it("returns round steps inside the range", () => {
    expect(niceTicks(0, 100)).toEqual([0, 20, 40, 60, 80, 100]);
    expect(niceTicks(36.2, 58.4)).toEqual([40, 45, 50, 55]);
  });
  it("uses a 2.5 step when it fits best", () => {
    expect(niceTicks(0, 12.5)).toEqual([0, 2.5, 5, 7.5, 10, 12.5]);
  });
});

describe("chart size", () => {
  it("margins: fixed l/t/b, right depends on width and compact", () => {
    expect(chartMargins(375)).toEqual({ l: 44, r: 74, t: 22, b: 28 });
    expect(chartMargins(375).r).toBe(74);
    expect(chartMargins(900).r).toBe(104);
    expect(chartMargins(900, true).r).toBe(14);
    expect(chartMargins(375, true).r).toBe(14);
  });
  it("height: 320 on phones, 0.6 of width capped at 460 otherwise", () => {
    expect(chartHeight(599)).toBe(320);
    expect(chartHeight(600)).toBe(360);
    expect(chartHeight(1000)).toBe(460);
  });
});

describe("windowFor", () => {
  const fill = idx("2025-08-20");
  it("near: 50 bars before and 75 after the fill", () => {
    const w = windowFor("near", bars, fill);
    expect(w.from).toBe(bars[Math.max(fill - 50, 0)].d);
    expect(w.to).toBe(bars[Math.min(fill + 75, bars.length - 1)].d);
  });
  it("near clamps at the start and the end", () => {
    expect(windowFor("near", bars, 3).from).toBe(bars[0].d);
    expect(windowFor("near", bars, bars.length - 2).to).toBe(bars[bars.length - 1].d);
  });
  it("all spans every bar", () => {
    expect(windowFor("all", bars, fill)).toEqual({ from: bars[0].d, to: bars[bars.length - 1].d });
  });
  it("empty bars give an empty window", () => {
    expect(windowFor("near", [], 0)).toEqual({ from: "", to: "" });
  });
});

describe("segments", () => {
  it("returns one segment when there are no gaps", () => {
    expect(segments(bars, [])).toEqual([bars]);
  });
  it("splits the line at a gap", () => {
    const b = ["2026-03-25", "2026-03-26", "2026-05-13", "2026-05-14"].map((d) => ({ d, c: 1, h: 1, l: 1 }));
    const s = segments(b, [["2026-03-26", "2026-05-13"]]);
    expect(s.map((x) => x.map((y) => y.d))).toEqual([
      ["2026-03-25", "2026-03-26"],
      ["2026-05-13", "2026-05-14"],
    ]);
  });
  it("returns no segments for no bars", () => {
    expect(segments([], [])).toEqual([]);
  });
});

describe("calloutBox", () => {
  const m = chartMargins(680);
  it("width is 7 per character plus 18", () => {
    expect(calloutBox(300, 10, 680, m).w).toBe(88);
    expect(calloutBox(300, 10, 680, m).x).toBe(300 - 44);
  });
  it("clamps to the left and right plot edges", () => {
    expect(calloutBox(m.l, 12, 680, m).x).toBe(m.l);
    const right = calloutBox(670, 12, 680, m);
    expect(right.x + right.w).toBe(680 - m.r);
  });
});

describe("levelBands", () => {
  const n7 = note(
    "n7",
    "2025-08-18T07:23:38Z",
    [
      claim({ id: 1, kind: "direction", dir: 1 }),
      claim({ id: 2, kind: "support", low: 40, high: 42, verdict: "broke" }),
      claim({ id: 3, kind: "zone", low: 37, high: 37 }),
      claim({ id: 4, kind: "target", value: 60, verdict: "hit" }),
    ],
    "2025-08-15",
  );
  it("returns nothing without a note or reference date", () => {
    expect(levelBands(null, bars)).toEqual([]);
    expect(levelBands(note("x", "2025-08-18T07:23:38Z", n7.claims, null), bars)).toEqual([]);
  });
  it("skips direction claims and draws from the post to ref + 63 bars", () => {
    const bands = levelBands(n7, bars);
    expect(bands.map((b) => b.kind)).toEqual(["support", "zone", "target"]);
    const to = bars[Math.min(idx("2025-08-15") + 63, bars.length - 1)].d;
    bands.forEach((b) => {
      expect(b.from).toBe("2025-08-18");
      expect(b.to).toBe(to);
    });
  });
  it("labels like the mockup and carries the verdict", () => {
    const [sup, zone, tgt] = levelBands(n7, bars);
    expect(sup).toMatchObject({ label: "support 40–42", low: 40, high: 42, verdict: "broke" });
    expect(zone.label).toBe("buy $37.00");
    expect(tgt).toMatchObject({ label: "target $60.00", value: 60, verdict: "hit" });
  });
  it("uses the ET date for from, not the UTC date", () => {
    const late = note("l", "2025-08-19T02:30:00Z", [claim({ kind: "target", value: 50 })], "2025-08-18");
    expect(levelBands(late, bars)[0].from).toBe("2025-08-18");
  });
});

describe("nearbyNotes", () => {
  const tradeAt = "2025-08-20T15:36:37Z";
  const list = [
    note("a", "2025-07-21T15:36:37Z"), // 30 days before: in
    note("b", "2025-07-20T15:36:36Z"), // just outside
    note("c", "2025-09-19T15:36:37Z"), // 30 days after: in
    note("d", "2025-09-20T00:00:00Z"), // out
    note("e", "2025-08-18T07:23:38Z"),
  ];
  it("keeps notes within 30 days either side", () => {
    expect(nearbyNotes(list, tradeAt).map((n) => n.id)).toEqual(["a", "c", "e"]);
  });
  it("leaves out the excepted note", () => {
    expect(nearbyNotes(list, tradeAt, "e").map((n) => n.id)).toEqual(["a", "c"]);
  });
});
