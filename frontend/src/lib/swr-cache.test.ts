import { describe, expect, it } from "vitest";
import { cacheWriteAllowed, isCacheRemovalEvent, isOwnerRequiredFailure, roleDemotesCache, pendingGuardBlocks, serializePendingGuard, shouldClearPendingGuard, performAuthRedirect, authFailureTarget, cacheStorageKey, cacheKeysToDelete, canPersist, isCacheStorageKey, shouldPersistKey, staleKeys } from "@/lib/swr-cache";
import type { AuthRedirectDeps } from "@/lib/swr-cache";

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

describe("canPersist", () => {
  it("is true only for an owner with a user id", () => {
    expect(canPersist("owner", "u1")).toBe(true);
    expect(canPersist("owner", "")).toBe(false);
    expect(canPersist("owner", null)).toBe(false);
    expect(canPersist("owner", undefined)).toBe(false);
  });
  it("is false for every other role", () => {
    for (const role of ["guest", "family", "pending", "viewer", "", null, undefined]) {
      expect(canPersist(role, "u1")).toBe(false);
    }
  });
});

describe("cacheKeysToDelete", () => {
  const all = [
    "app-swr-cache",
    "app-swr-cache-v1",
    "app-swr-cache-v1:u1",
    "app-swr-cache-v2:u1",
    "app-swr-cache-v3:u1",
    "app-swr-cache-v3:other",
    "app-swr-cache-v10:u1",
    "theme",
  ];
  it("for a guest deletes every cache key, v3 included, and nothing else", () => {
    const del = cacheKeysToDelete(all, "guest", "u1");
    expect(del).toContain("app-swr-cache-v3:u1");
    expect(del).toContain("app-swr-cache-v3:other");
    expect(del).not.toContain("theme");
    expect(del).not.toContain("app-swr-cache-v10:u1");
  });
  it("deletes everything while the role is unknown", () => {
    expect(cacheKeysToDelete(all, null, "u1")).toContain("app-swr-cache-v3:u1");
  });
  it("for an owner deletes v1, v2 and others' v3, and keeps their own v3", () => {
    const del = cacheKeysToDelete(all, "owner", "u1");
    expect(del).toEqual([
      "app-swr-cache",
      "app-swr-cache-v1",
      "app-swr-cache-v1:u1",
      "app-swr-cache-v2:u1",
      "app-swr-cache-v3:other",
    ]);
  });
});

describe("staleKeys exact matching", () => {
  it("matches the bare keys and v1/v2 user keys but not v10", () => {
    expect(staleKeys(["app-swr-cache", "app-swr-cache-v2", "app-swr-cache-v10", "app-swr-cache-v10:a", "app-swr-cache-v1x"])).toEqual([
      "app-swr-cache",
      "app-swr-cache-v2",
    ]);
  });
});

describe("performAuthRedirect", () => {
  function deps(over: Partial<AuthRedirectDeps> = {}) {
    const calls: string[] = [];
    const d: AuthRedirectDeps = {
      update: async () => {
        calls.push("update");
        return {};
      },
      navigate: (to) => calls.push(`navigate:${to}`),
      isPendingBlocked: () => false,
      markPendingRedirect: () => calls.push("mark"),
      now: () => 1_000_000,
      ...over,
    };
    return { d, calls };
  }

  it("refreshes the session before navigating to /pending", async () => {
    const { d, calls } = deps();
    expect(await performAuthRedirect("/pending", d)).toBe(true);
    expect(calls).toEqual(["mark", "update", "navigate:/pending"]);
  });
  it("still navigates when the refresh fails", async () => {
    const { d, calls } = deps({
      update: async () => {
        throw new Error("x");
      },
    });
    await performAuthRedirect("/pending", d);
    expect(calls).toEqual(["mark", "navigate:/pending"]);
  });
  it("does nothing and returns false when the guard blocks", async () => {
    const { d, calls } = deps({ isPendingBlocked: () => true });
    expect(await performAuthRedirect("/pending", d)).toBe(false);
    expect(calls).toEqual([]);
  });
  it("sends /login straight away without a refresh", async () => {
    const { d, calls } = deps();
    await performAuthRedirect("/login", d);
    expect(calls).toEqual(["navigate:/login"]);
  });
});

describe("pending redirect guard", () => {
  const raw = serializePendingGuard(1_000_000, "u1");

  it("blocks a second redirect within 30 s for the same user", () => {
    expect(pendingGuardBlocks(raw, "u1", 1_000_000 + 5_000)).toBe(true);
  });
  it("allows it after the window", () => {
    expect(pendingGuardBlocks(raw, "u1", 1_000_000 + 30_000)).toBe(false);
  });
  it("does not block another user or an empty or unreadable entry", () => {
    expect(pendingGuardBlocks(raw, "u2", 1_000_001)).toBe(false);
    expect(pendingGuardBlocks(null, "u1", 1_000_001)).toBe(false);
    expect(pendingGuardBlocks("junk", "u1", 1_000_001)).toBe(false);
  });
  it("is cleared when /pending loads", () => {
    expect(shouldClearPendingGuard(raw, { pathname: "/pending", userId: "u1" })).toBe(true);
  });
  it("is cleared when the user changes, including sign-out", () => {
    expect(shouldClearPendingGuard(raw, { pathname: "/", userId: "u2" })).toBe(true);
    expect(shouldClearPendingGuard(raw, { pathname: "/", userId: null })).toBe(true);
  });
  it("is kept for the same user elsewhere; an absent entry needs nothing", () => {
    expect(shouldClearPendingGuard(raw, { pathname: "/", userId: "u1" })).toBe(false);
    expect(shouldClearPendingGuard(null, { pathname: "/pending", userId: "u1" })).toBe(false);
  });
  it("allows a fresh redirect after the entry is cleared", () => {
    expect(pendingGuardBlocks(null, "u1", 1_000_000 + 1_000)).toBe(false);
  });
});

describe("isOwnerRequiredFailure", () => {
  it("matches the 403 owner-role text", () => {
    expect(isOwnerRequiredFailure({ message: "This action requires the owner role", status: 403 })).toBe(true);
    expect(isOwnerRequiredFailure({ message: "Portfolio error: This action requires the owner role" })).toBe(true);
  });
  it("ignores other errors and statuses", () => {
    expect(isOwnerRequiredFailure({ message: "This action requires the owner role", status: 500 })).toBe(false);
    expect(isOwnerRequiredFailure({ message: "This account is waiting for approval", status: 403 })).toBe(false);
    expect(isOwnerRequiredFailure(null)).toBe(false);
    expect(isOwnerRequiredFailure("x")).toBe(false);
  });
});

describe("roleDemotesCache", () => {
  it("drops the cache for any refreshed role that is not owner", () => {
    for (const r of ["guest", "family", "pending", "viewer"]) expect(roleDemotesCache(r)).toBe(true);
  });
  it("keeps it for owner and for an unknown result", () => {
    expect(roleDemotesCache("owner")).toBe(false);
    expect(roleDemotesCache(undefined)).toBe(false);
    expect(roleDemotesCache(null)).toBe(false);
  });
});

describe("cacheWriteAllowed", () => {
  it("allows only an owner with an id who is not revoked", () => {
    expect(cacheWriteAllowed("owner", "u1", null)).toBe(true);
    expect(cacheWriteAllowed("guest", "u1", null)).toBe(false);
    expect(cacheWriteAllowed("owner", null, null)).toBe(false);
  });
  it("a revocation blocks that user only", () => {
    expect(cacheWriteAllowed("owner", "u1", "u1")).toBe(false);
    expect(cacheWriteAllowed("owner", "u2", "u1")).toBe(true);
  });
});

describe("isCacheRemovalEvent", () => {
  const key = "app-swr-cache-v3:u1";
  it("sees the key deleted or storage cleared", () => {
    expect(isCacheRemovalEvent({ key, newValue: null }, key)).toBe(true);
    expect(isCacheRemovalEvent({ key: null, newValue: null }, key)).toBe(true);
  });
  it("ignores a rewrite of the key and other keys", () => {
    expect(isCacheRemovalEvent({ key, newValue: "[]" }, key)).toBe(false);
    expect(isCacheRemovalEvent({ key: "theme", newValue: null }, key)).toBe(false);
  });
});
