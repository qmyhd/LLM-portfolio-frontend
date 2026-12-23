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

const OWNER_REQUIRED_TEXT = "This action requires the owner role";

/**
 * True for the 403 an owner-only route gives a caller who is not (or no
 * longer) the owner. For a cookie that still says "owner" it means the role
 * was demoted since the cookie was written, so the role should be re-read.
 */
export function isOwnerRequiredFailure(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { message, status } = error as { message?: unknown; status?: unknown };
  return (
    typeof message === "string" &&
    message.includes(OWNER_REQUIRED_TEXT) &&
    (status === undefined || status === 403)
  );
}

/**
 * True when a freshly read role means the persisted owner cache must go.
 * Unknown (no role came back, e.g. a failed refresh) keeps it: the server
 * still gates every response, and the next check can try again.
 */
export function roleDemotesCache(refreshedRole: string | null | undefined): boolean {
  return typeof refreshedRole === "string" && refreshedRole !== "owner";
}

/**
 * Whether the saver may write the cache now. `revokedFor` is the user id a
 * demotion or another tab's sign-out was seen for; it blocks that user only.
 */
export function cacheWriteAllowed(
  role: string | null | undefined,
  userId: string | null | undefined,
  revokedFor: string | null | undefined
): boolean {
  if (!canPersist(role, userId)) return false;
  return !revokedFor || revokedFor !== userId;
}

/**
 * True when a `storage` event (fired in the other tabs) shows this user's
 * cache was removed: the key itself deleted, or localStorage cleared. That
 * happens on sign-out, on another user's sign-in, and on a demotion.
 */
export function isCacheRemovalEvent(
  e: { key: string | null; newValue: string | null },
  storageKey: string
): boolean {
  if (e.key === null) return true;
  return e.key === storageKey && e.newValue === null;
}

/** True for any localStorage key this cache has ever used (all users, old keys). */
export function isCacheStorageKey(key: string): boolean {
  return key.startsWith(`${BASE_KEY}:`) || staleKeys([key]).length > 0;
}

/** Remember a /pending redirect for this long, to break a loop across page loads. */
export const PENDING_REDIRECT_WINDOW_MS = 30_000;
const UPDATE_TIMEOUT_MS = 4_000;

/** sessionStorage key for the "already sent to /pending" guard. */
export const PENDING_GUARD_KEY = "pending-redirect-at";

export function serializePendingGuard(at: number, userId: string | null | undefined): string {
  return JSON.stringify({ at, userId: userId ?? null });
}

function parsePendingGuard(
  raw: string | null | undefined
): { at: number; userId: string | null } | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as { at?: unknown; userId?: unknown };
    if (typeof v.at !== "number" || !Number.isFinite(v.at)) return null;
    return { at: v.at, userId: typeof v.userId === "string" ? v.userId : null };
  } catch {
    return null;
  }
}

/**
 * True when this user was already sent to /pending in the last 30 s, so a
 * second redirect would loop. The page then shows the "access changed" notice.
 */
export function pendingGuardBlocks(
  raw: string | null | undefined,
  userId: string | null | undefined,
  now: number
): boolean {
  const g = parsePendingGuard(raw);
  if (!g || g.userId !== (userId ?? null)) return false;
  return now - g.at >= 0 && now - g.at < PENDING_REDIRECT_WINDOW_MS;
}

/**
 * True when the stored guard should be removed: /pending loaded (the
 * redirect worked), the entry is unreadable, or it belongs to another user
 * (sign-in or sign-out happened since).
 */
export function shouldClearPendingGuard(
  raw: string | null | undefined,
  ctx: { pathname: string; userId: string | null | undefined }
): boolean {
  if (raw === null || raw === undefined) return false;
  const g = parsePendingGuard(raw);
  if (!g) return true;
  return ctx.pathname === "/pending" || g.userId !== (ctx.userId ?? null);
}

export const ACCESS_CHANGED_TEXT =
  "Your access has changed. Sign out and sign in again to continue.";

export interface AuthRedirectDeps {
  /** next-auth `update`: re-reads the role into the cookie when given an argument. */
  update: (data: unknown) => Promise<unknown>;
  navigate: (to: string) => void;
  /** The 30 s guard says a /pending redirect already happened. */
  isPendingBlocked: () => boolean;
  markPendingRedirect: (at: number) => void;
  now: () => number;
}

/**
 * Carry out an auth redirect. For /pending the session is refreshed first
 * (`update({})`) so the cookie says pending before the browser navigates;
 * otherwise the middleware would bounce a still-"guest" cookie back to "/".
 * If the guard says a /pending redirect already happened it does nothing and
 * returns false (the caller shows the "access changed" notice), so a failed
 * refresh cannot loop across page loads. Returns true when it navigated.
 */
export async function performAuthRedirect(
  target: "/pending" | "/login",
  deps: AuthRedirectDeps
): Promise<boolean> {
  if (target === "/pending") {
    if (deps.isPendingBlocked()) return false;
    deps.markPendingRedirect(deps.now());
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        deps.update({}),
        new Promise((resolve) => {
          timer = setTimeout(resolve, UPDATE_TIMEOUT_MS);
        }),
      ]);
    } catch {
      /* navigate anyway; the guard stops a loop */
    } finally {
      clearTimeout(timer);
    }
  }
  deps.navigate(target);
  return true;
}
