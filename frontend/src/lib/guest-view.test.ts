import { describe, expect, it } from "vitest";
import { isHidden, pctOr, signOf } from "@/lib/guest-view";

describe("isHidden", () => {
  it("is true for null and undefined only", () => {
    expect(isHidden(null)).toBe(true);
    expect(isHidden(undefined)).toBe(true);
    expect(isHidden(0)).toBe(false);
    expect(isHidden("")).toBe(false);
    expect(isHidden(false)).toBe(false);
    expect(isHidden(NaN)).toBe(false);
  });
});

describe("pctOr", () => {
  it("formats a number with two decimals and a percent sign", () => {
    expect(pctOr(12.345)).toBe("12.35%");
    expect(pctOr(0)).toBe("0.00%");
    expect(pctOr(-3.1)).toBe("-3.10%");
  });
  it("returns the fallback when hidden or not finite", () => {
    expect(pctOr(null)).toBe("—");
    expect(pctOr(undefined)).toBe("—");
    expect(pctOr(NaN)).toBe("—");
    expect(pctOr(null, "n/a")).toBe("n/a");
  });
});

describe("signOf", () => {
  it("reads the sign of a percentage", () => {
    expect(signOf(1.2)).toBe("up");
    expect(signOf(-0.01)).toBe("down");
    expect(signOf(0)).toBe("flat");
  });
  it("is flat when hidden", () => {
    expect(signOf(null)).toBe("flat");
    expect(signOf(undefined)).toBe("flat");
  });
});
