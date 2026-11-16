import { describe, expect, it } from "vitest";
import { authFailureTarget, cacheStorageKey, isCacheStorageKey, shouldPersistKey, staleKeys } from "@/lib/swr-cache";

describe("cacheStorageKey", () => {
  it("is per user", () => {
    expect(cacheStorageKey("a")).not.toBe(cacheStorageKey("b"));
    expect(cacheStorageKey("a")).toContain("a");
  });
  it("is null without a user id", () => {
    expect(cacheStorageKey(undefined)).toBeNull();
    expect(cacheStorageKey("")).toBeNull();
  });
});

describe("cache key version", () => {
  it("uses the v3 prefix", () => {
    expect(cacheStorageKey("a")).toBe("app-swr-cache-v3:a");
  });
});

describe("staleKeys", () => {
  it("returns every v1 and v2 key and the bare legacy key", () => {
    const all = [
      "app-swr-cache-v1",
      "app-swr-cache-v1:x",
      "app-swr-cache-v2:u1",
      "app-swr-cache-v2:u2",
      "app-swr-cache-v3:u1",
      "theme",
      "holdings-sort-key",
    ];
    expect(staleKeys(all)).toEqual([
      "app-swr-cache-v1",
      "app-swr-cache-v1:x",
      "app-swr-cache-v2:u1",
      "app-swr-cache-v2:u2",
    ]);
  });
  it("leaves the current key and unrelated keys alone", () => {
    expect(staleKeys(["app-swr-cache-v3:a", "app-swr-cache-v30:a", "other"])).toEqual([]);
  });
  it("handles an empty list", () => {
    expect(staleKeys([])).toEqual([]);
  });
});

describe("shouldPersistKey", () => {
  it("persists ordinary data", () => {
    expect(shouldPersistKey("/api/portfolio")).toBe(true);
    expect(shouldPersistKey("/api/usersx")).toBe(true);
  });
  it("never persists users or connections", () => {
    expect(shouldPersistKey("/api/users")).toBe(false);
    expect(shouldPersistKey("/api/users/abc")).toBe(false);
    expect(shouldPersistKey("/api/users?x=1")).toBe(false);
    expect(shouldPersistKey("/api/connections")).toBe(false);
    expect(shouldPersistKey("https://h/api/connections/x")).toBe(false);
  });
  it("never persists the owner-only equity curve", () => {
    expect(shouldPersistKey("/api/portfolio/equity-curve")).toBe(false);
    expect(shouldPersistKey("/api/portfolio/equity-curve?bucket=all&days=90")).toBe(false);
    expect(shouldPersistKey("/api/portfolio/equity-curves")).toBe(true);
  });
  it("skips non-string keys", () => {
    expect(shouldPersistKey(["/api/x", 1])).toBe(false);
  });
});

describe("authFailureTarget", () => {
  it("sends waiting-for-approval to /pending", () => {
    expect(authFailureTarget(new Error("This account is waiting for approval"))).toBe("/pending");
    expect(
      authFailureTarget({ status: 403, message: "This account is waiting for approval" })
    ).toBe("/pending");
  });
  it("sends a stale session to /login", () => {
    expect(authFailureTarget(new Error("Please sign in again"))).toBe("/login");
    expect(authFailureTarget({ status: 401, message: "Please sign in again" })).toBe("/login");
  });
  it("ignores other errors and mismatched statuses", () => {
    expect(authFailureTarget(new Error("Request failed (500)"))).toBeNull();
    expect(authFailureTarget({ status: 500, message: "Please sign in again" })).toBeNull();
    expect(authFailureTarget(null)).toBeNull();
    expect(authFailureTarget("x")).toBeNull();
  });
});

describe("isCacheStorageKey", () => {
  it("matches every user's key and the legacy key only", () => {
    expect(isCacheStorageKey(cacheStorageKey("a") as string)).toBe(true);
    expect(isCacheStorageKey("app-swr-cache-v1")).toBe(true);
    expect(isCacheStorageKey("theme")).toBe(false);
  });
});
