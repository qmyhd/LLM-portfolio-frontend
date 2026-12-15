import { describe, expect, it } from "vitest";
import { chatBackendBody, isHidden, pctOr, portfolioBackendQuery, signOf } from "@/lib/guest-view";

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

describe("portfolioBackendQuery", () => {
  const q = (s: string) => new URLSearchParams(s);
  it("drops recon and account_id for a non-owner", () => {
    const out = portfolioBackendQuery(q("recon=1&account_id=abc&asset_class=crypto"), false);
    expect(out.toString()).toBe("asset_class=crypto");
  });
  it("drops them in any casing or repetition", () => {
    const out = portfolioBackendQuery(
      q("RECON=1&Recon=1&recon=1&recon=1&ACCOUNT_ID=x&Account_Id=y&account_id=z&account_id=w"),
      false
    );
    expect(out.has("recon")).toBe(false);
    expect(out.has("account_id")).toBe(false);
    expect(out.toString()).toBe("");
  });
  it("forwards them for the owner", () => {
    const out = portfolioBackendQuery(q("recon=1&account_id=abc&asset_class=crypto"), true);
    expect(out.get("recon")).toBe("1");
    expect(out.get("account_id")).toBe("abc");
    expect(out.get("asset_class")).toBe("crypto");
  });
  it("owner: only recon=1 turns recon on, and a repeat uses the first value", () => {
    expect(portfolioBackendQuery(q("recon=0"), true).has("recon")).toBe(false);
    expect(portfolioBackendQuery(q("account_id=a&account_id=b"), true).getAll("account_id")).toEqual(["a"]);
  });
});

describe("chatBackendBody", () => {
  it("never forwards context for a non-owner", () => {
    const out = chatBackendBody({ message: "hi", context: "You own 100 shares", Context: "x" }, false);
    expect(out).toEqual({ message: "hi" });
  });
  it("forwards context for the owner", () => {
    expect(chatBackendBody({ message: "hi", context: "ctx" }, true)).toEqual({ message: "hi", context: "ctx" });
  });
  it("copies nothing else", () => {
    expect(chatBackendBody({ message: "hi", extra: 1, accountId: "a" }, true)).toEqual({ message: "hi" });
  });
  it("rejects a message that is not a string", () => {
    expect(chatBackendBody({ message: 5 }, true)).toBeNull();
    expect(chatBackendBody({ message: ["a"] }, false)).toBeNull();
    expect(chatBackendBody({}, true)).toBeNull();
    expect(chatBackendBody(null, true)).toBeNull();
    expect(chatBackendBody("hi", true)).toBeNull();
  });
});

describe("pctOr zero handling", () => {
  it("prints a tiny negative as 0.00%, not -0.00%", () => {
    expect(pctOr(-0.001)).toBe("0.00%");
    expect(pctOr(-0.04)).toBe("-0.04%");
  });
});

describe("signOf agrees with pctOr", () => {
  it("a value that prints as 0.00% is flat, never red or green", () => {
    expect(pctOr(-0.001)).toBe("0.00%");
    expect(signOf(-0.001)).toBe("flat");
    expect(signOf(0.004)).toBe("flat");
    expect(signOf(-0.005)).toBe("down");
    expect(signOf(0.01)).toBe("up");
  });
});
