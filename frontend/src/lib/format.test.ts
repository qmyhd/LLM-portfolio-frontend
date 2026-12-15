import { describe, expect, it } from "vitest";
import {
  formatCompact,
  formatDate,
  formatMoney,
  formatNumber,
  formatPercent,
  formatPrice,
  formatQuantity,
  formatSignedMoney,
  formatSignedPct,
  formatTimeAgo,
} from "@/lib/format";

describe("formatTimeAgo", () => {
  const now = new Date(2026, 10, 12, 15, 0, 0).getTime(); // 12 Nov 2026, 15:00 local
  const at = (y: number, m: number, d: number, h = 12, min = 0) =>
    new Date(y, m, d, h, min).toISOString();

  it("says just now under a minute and for the future", () => {
    expect(formatTimeAgo(new Date(now - 20_000).toISOString(), now)).toBe("just now");
    expect(formatTimeAgo(new Date(now + 60_000).toISOString(), now)).toBe("just now");
  });
  it("uses minutes and hours with plurals", () => {
    expect(formatTimeAgo(new Date(now - 60_000).toISOString(), now)).toBe("1 minute ago");
    expect(formatTimeAgo(new Date(now - 5 * 60_000).toISOString(), now)).toBe("5 minutes ago");
    expect(formatTimeAgo(new Date(now - 3600_000).toISOString(), now)).toBe("1 hour ago");
    expect(formatTimeAgo(new Date(now - 3 * 3600_000).toISOString(), now)).toBe("3 hours ago");
  });
  it("says yesterday for the previous calendar day beyond 24 hours", () => {
    expect(formatTimeAgo(at(2026, 10, 11, 9), now)).toBe("yesterday");
  });
  it("uses days up to a week, then a short date", () => {
    expect(formatTimeAgo(at(2026, 10, 9, 9), now)).toBe("3 days ago");
    expect(formatTimeAgo(at(2026, 10, 1, 9), now)).toBe("1 Nov");
    expect(formatTimeAgo(at(2026, 9, 12, 9), now)).toBe("12 Oct");
  });
  it("adds the year for an earlier year", () => {
    expect(formatTimeAgo(at(2025, 11, 25, 9), now)).toBe("25 Dec 2025");
  });
  it("returns a placeholder for bad input", () => {
    expect(formatTimeAgo(null, now)).toBe("—");
    expect(formatTimeAgo("nope", now)).toBe("—");
  });
});

describe("zero and sign handling", () => {
  it("never prints negative zero", () => {
    expect(formatPercent(-0.001)).toBe("0.00%");
    expect(formatSignedPct(-0.004)).toBe("0.00%");
    expect(formatSignedPct(-0)).toBe("0.00%");
    expect(formatNumber(-0.0001, 2)).toBe("0.00");
    expect(formatSignedMoney(-0.004)).toBe("+$0.00");
    expect(formatMoney(-0.001)).toBe("$0.00");
    expect(formatCompact(-0.02)).toBe("0.0");
    expect(formatQuantity(-0)).toBe("0");
  });
  it("keeps real negatives and puts the sign before the dollar sign", () => {
    expect(formatPercent(-3.2, 1)).toBe("-3.2%");
    expect(formatSignedPct(2.5)).toBe("+2.50%");
    expect(formatMoney(-1234.5)).toBe("-$1,234.50");
    expect(formatSignedMoney(-42)).toBe("-$42.00");
  });
  it("formats with en-US separators whatever the runtime locale", () => {
    expect(formatMoney(1234567.891)).toBe("$1,234,567.89");
    expect(formatQuantity(12345)).toBe("12,345");
  });
  it("shows a placeholder for null and NaN", () => {
    expect(formatPercent(null)).toBe("—");
    expect(formatMoney(NaN)).toBe("—");
  });
});

describe("formatDate calendar days", () => {
  it("does not shift a bare date by the viewer's zone", () => {
    expect(formatDate("2026-03-15")).toBe("Mar 15, 2026");
    expect(formatDate("2026-03-01", "short")).toBe("Mar 1");
  });
});

describe("formatQuantity never prints a real quantity as 0", () => {
  it("keeps significant digits for sub-0.0001 crypto sizes", () => {
    expect(formatQuantity(0.00002)).toBe("0.00002");
    expect(formatQuantity(-0.00002)).toBe("-0.00002");
    expect(formatQuantity(0.000000123)).toBe("0.000000123");
    expect(formatQuantity(0.00004999)).not.toBe("0");
  });
  it("still prints a true zero and normal sizes as before", () => {
    expect(formatQuantity(0)).toBe("0");
    expect(formatQuantity(1.7226000000001)).toBe("1.7226");
    expect(formatQuantity(0.5)).toBe("0.5");
  });
  it("uses thousands separators for fractional sizes too", () => {
    expect(formatQuantity(1234.5)).toBe("1,234.5");
  });
});

describe("formatPrice", () => {
  it("is formatMoney for ordinary prices", () => {
    expect(formatPrice(150.255)).toBe(formatMoney(150.255));
    expect(formatPrice(0.01)).toBe("$0.01");
    expect(formatPrice(1234.5)).toBe("$1,234.50");
    expect(formatPrice(0)).toBe("$0.00");
  });
  it("shows significant digits for a price under one cent", () => {
    expect(formatPrice(0.00000891)).toBe("$0.00000891");
    expect(formatPrice(0.00002)).toBe("$0.00002");
    expect(formatPrice(0.0049)).toBe("$0.0049");
    expect(formatPrice(0.00000891)).not.toBe("$0.00");
  });
  it("shows a placeholder for null and NaN", () => {
    expect(formatPrice(null)).toBe("—");
    expect(formatPrice(NaN)).toBe("—");
  });
});
