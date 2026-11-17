/** Pure helpers for the SWR provider: per-user cache key and auth failures. */

// v3: responses cached before the guest view held dollar fields for non-owners.
const BASE_KEY = "app-swr-cache-v3";

/** Old, shared key (pre per-user). Removed on load so nothing lingers. */
export const LEGACY_CACHE_KEY = "app-swr-cache-v1";

/** Bare keys of earlier cache generations (no user id). */
const STALE_BARE_KEYS = ["app-swr-cache", "app-swr-cache-v1", "app-swr-cache-v2"];

/** Per-user prefixes of earlier generations. Exact, so a future v10 never matches. */
const STALE_PREFIXES = ["app-swr-cache-v1:", "app-swr-cache-v2:"];

/**
 * Every key in `allKeys` that belongs to an earlier cache generation (v1 or
 * v2, any user, plus the bare keys). Current v3 keys are never returned.
 */
export function staleKeys(allKeys: string[]): string[] {
  return allKeys.filter(
    (k) => STALE_BARE_KEYS.includes(k) || STALE_PREFIXES.some((p) => k.startsWith(p))
  );
}

/**
 * The cache is persisted only for an owner with a user id. Everyone else
 * (guest, family, pending, unknown, or role not yet known) reads and writes
 * nothing, so owner payloads can never outlive the owner role.
 */
export function canPersist(
  role: string | null | undefined,
  userId: string | null | undefined
): boolean {
  return role === "owner" && !!userId;
}

/**
 * Keys to delete from localStorage on load. When this user may persist: the
 * stale generations and other users' v3 keys, keeping their own v3 key.
 * Otherwise: every cache key, v3 included.
 */
export function cacheKeysToDelete(
  allKeys: string[],
  role: string | null | undefined,
  userId: string | null | undefined
): string[] {
  const own = canPersist(role, userId) ? cacheStorageKey(userId) : null;
  return allKeys.filter((k) => k !== own && isCacheStorageKey(k));
}

/** localStorage key for one user's cache. No user id means no persistence. */
export function cacheStorageKey(userId: string | null | undefined): string | null {
  return userId ? `${BASE_KEY}:${userId}` : null;
}

/** Admin responses and the owner-only equity curve are never written to localStorage. */
const NEVER_PERSIST = /\/api\/(users|connections|portfolio\/equity-curve)(?=$|[/?#])/;

export function shouldPersistKey(key: unknown): boolean {
  if (typeof key !== "string") return false;
  return !NEVER_PERSIST.test(key);
}

const WAITING_TEXT = "This account is waiting for approval";
const SIGN_IN_TEXT = "Please sign in again";

/**
 * Where to send the browser when a request shows access was revoked or the
 * session is stale. Fetchers differ in what they keep of the response, so the
 * server's exact error text is matched (and the status too, when one is kept).
 */
export function authFailureTarget(error: unknown): "/pending" | "/login" | null {
  if (!error || typeof error !== "object") return null;
  const { message, status } = error as { message?: unknown; status?: unknown };
  if (typeof message !== "string") return null;
  if (message.includes(WAITING_TEXT) && (status === undefined || status === 403)) {
    return "/pending";
  }
  if (message.includes(SIGN_IN_TEXT) && (status === undefined || status === 401)) {
    return "/login";
  }
  return null;
}

/** True for any localStorage key this cache has ever used (all users, old keys). */
export function isCacheStorageKey(key: string): boolean {
  return key.startsWith(`${BASE_KEY}:`) || staleKeys([key]).length > 0;
}

/** Remember a /pending redirect for this long, to break a loop across page loads. */
export const PENDING_REDIRECT_WINDOW_MS = 30_000;
const UPDATE_TIMEOUT_MS = 4_000;

export interface AuthRedirectDeps {
  /** next-auth `update`: re-reads the role into the cookie when given an argument. */
  update: (data: unknown) => Promise<unknown>;
  navigate: (to: string) => void;
  /** Last /pending redirect time (ms), from sessionStorage, or null. */
  lastPendingRedirect: () => number | null;
  markPendingRedirect: (at: number) => void;
  now: () => number;
}

/**
 * Carry out an auth redirect. For /pending the session is refreshed first
 * (`update({})`) so the cookie says pending before the browser navigates;
 * otherwise the middleware would bounce a still-"guest" cookie back to "/".
 * If a /pending redirect already happened in the last 30 s (the refresh did
 * not take) it does nothing, so a failure can't loop across page loads.
 * Returns true when it navigated.
 */
export async function performAuthRedirect(
  target: "/pending" | "/login",
  deps: AuthRedirectDeps
): Promise<boolean> {
  if (target === "/pending") {
    const last = deps.lastPendingRedirect();
    if (last !== null && deps.now() - last < PENDING_REDIRECT_WINDOW_MS) return false;
    deps.markPendingRedirect(deps.now());
    try {
      await Promise.race([
        deps.update({}),
        new Promise((resolve) => setTimeout(resolve, UPDATE_TIMEOUT_MS)),
      ]);
    } catch {
      /* navigate anyway; the guard above stops a loop */
    }
  }
  deps.navigate(target);
  return true;
}
