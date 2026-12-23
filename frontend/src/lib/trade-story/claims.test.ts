import { describe, expect, it } from "vitest";
import type { StoryNote } from "@/types/api";
import { MAX_CLAIMS } from "@/types/api";
import { canAddClaim, draftToClaim, toDrafts, type Draft } from "./claims";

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

describe("split basis (final review F1)", () => {
  const note = (splitFactor: number, claim: Record<string, unknown>) =>
    ({ splitFactor, claims: [{ id: 1, dir: null, low: null, high: null, value: null, label: "x", ...claim }] }) as unknown as StoryNote;

  it("shows the prices as written in the note: level / splitFactor", () => {
    // a 1-for-10 reverse split after the note: the API sends $120, the note said $12
    const [t] = toDrafts(note(10, { kind: "target", value: 120 }));
    expect(t.value).toBe("12");
    const [z] = toDrafts(note(10, { kind: "zone", low: 210, high: 230 }));
    expect([z.low, z.high]).toEqual(["21", "23"]);
  });

  it("round-trips to the API as written, without float noise", () => {
    const [d] = toDrafts(note(0.1, { kind: "target", value: 2.05 * 0.1 })); // a 10-for-1 split
    expect(d.value).toBe("2.05");
    expect(draftToClaim(d)).toEqual({ kind: "target", value: 2.05, label: "x" });
  });

  it("treats a missing or bad factor as 1", () => {
    expect(toDrafts(note(0, { kind: "target", value: 12 }))[0].value).toBe("12");
    expect(toDrafts({ claims: [{ id: 1, kind: "stop", value: 9.5, label: "s" }] } as unknown as StoryNote)[0].value).toBe("9.5");
  });
});

describe("claim limits (final review F7)", () => {
  it("matches the backend's MAX_CLAIMS", () => {
    expect(MAX_CLAIMS).toBe(20);
    expect(canAddClaim(19)).toBe(true);
    expect(canAddClaim(20)).toBe(false);
  });
});
