import { describe, expect, it } from "vitest";
import type { StoryNote } from "@/types/api";
import { draftToClaim, toDrafts, type Draft } from "./claims";

const d = (p: Partial<Draft>): Draft => ({ kind: "target", dir: "1", low: "", high: "", value: "", label: "x", ...p });

describe("draftToClaim", () => {
  it("builds each kind with only its fields", () => {
    expect(draftToClaim(d({ kind: "direction", dir: "-1", label: " Down " }))).toEqual({ kind: "direction", dir: -1, label: "Down" });
    expect(draftToClaim(d({ kind: "target", value: "60" }))).toEqual({ kind: "target", value: 60, label: "x" });
    expect(draftToClaim(d({ kind: "zone", low: "21", high: "23" }))).toEqual({ kind: "zone", low: 21, high: 23, label: "x" });
    expect(draftToClaim(d({ kind: "support", low: "40" }))).toEqual({ kind: "support", low: 40, high: null, label: "x" });
    expect(draftToClaim(d({ kind: "resistance", high: "70" }))).toEqual({ kind: "resistance", low: null, high: 70, label: "x" });
  });

  it("mirrors the backend's per-kind rules", () => {
    expect(draftToClaim(d({ label: "  " }))).toBe("Every claim needs a label");
    expect(draftToClaim(d({ kind: "target" }))).toBe("A target needs a price");
    expect(draftToClaim(d({ kind: "stop" }))).toBe("A stop needs a price");
    expect(draftToClaim(d({ kind: "zone", low: "25", high: "21" }))).toBe("A buy zone needs low ≤ high");
    expect(draftToClaim(d({ kind: "support" }))).toBe("Support needs a low");
    expect(draftToClaim(d({ kind: "resistance" }))).toBe("Resistance needs a high");
    expect(draftToClaim(d({ kind: "target", value: "abc" }))).toBe("Prices must be positive numbers");
  });
});

describe("toDrafts", () => {
  it("round-trips a note's claims", () => {
    const note = {
      claims: [{ id: 1, kind: "zone", dir: null, low: 21, high: 23, value: null, label: "Buy zone" }],
    } as unknown as StoryNote;
    const [draft] = toDrafts(note);
    expect(draftToClaim(draft)).toEqual({ kind: "zone", low: 21, high: 23, label: "Buy zone" });
  });
});
