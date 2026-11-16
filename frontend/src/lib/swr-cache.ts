/** Pure helpers for the SWR provider: per-user cache key and auth failures. */

// v3: responses cached before the guest view held dollar fields for non-owners.
const BASE_KEY = "app-swr-cache-v3";

/** Old, shared key (pre per-user). Removed on load so nothing lingers. */
export const LEGACY_CACHE_KEY = "app-swr-cache-v1";

/** Prefixes of earlier cache generations, all deleted on load. */
const STALE_PREFIXES = ["app-swr-cache-v1", "app-swr-cache-v2"];

/**
 * Every key in `allKeys` that belongs to an earlier cache generation: anything
 * starting with app-swr-cache-v1 or app-swr-cache-v2 (any user), and the bare
 * legacy key. Current v3 keys are never returned.
 */
export function staleKeys(allKeys: string[]): string[] {
  return allKeys.filter(
    (k) => k === LEGACY_CACHE_KEY || STALE_PREFIXES.some((p) => k.startsWith(p))
  );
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
