'use client';

/**
 * Global SWR configuration mounted at the app root.
 *
 * - `keepPreviousData: true` — when a key changes (e.g. switching bucket),
 *   SWR keeps the previously-loaded data on screen while the new key loads,
 *   so views never flash to an empty/skeleton state mid-session.
 * - localStorage persistence, per signed-in user — the cache is hydrated from
 *   a key that includes the user's id and written back on unload, so a hard
 *   refresh shows the last-known data, then revalidates. With no user id
 *   nothing is persisted. Responses for /api/users and /api/connections are
 *   never written. When the session becomes unauthenticated, or a different
 *   user signs in, the in-memory cache is emptied and every stored cache is
 *   removed, so a shared browser never shows the previous person's data.
 * - Global onError — a 403 "waiting for approval" or a 401 "sign in again"
 *   from any request sends the browser to /pending or /login (full navigation,
 *   once). For /pending the session is refreshed with update({}) first.
 *
 * Stale data is clearly marked as "updating" by consumers via `isValidating`
 * (see RefreshingIndicator).
 */

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { SWRConfig } from 'swr';
import type { Cache } from 'swr';
import { signOut, useSession } from 'next-auth/react';
import {
  authFailureTarget,
  cacheKeysToDelete,
  cacheStorageKey,
  canPersist,
  isCacheStorageKey,
  ACCESS_CHANGED_TEXT,
  PENDING_GUARD_KEY,
  pendingGuardBlocks,
  performAuthRedirect,
  serializePendingGuard,
  shouldClearPendingGuard,
  shouldPersistKey,
} from '@/lib/swr-cache';

function readGuard(): string | null {
  try {
    return window.sessionStorage.getItem(PENDING_GUARD_KEY);
  } catch {
    return null;
  }
}

function listStorageKeys(): string[] {
  const keys: string[] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const k = window.localStorage.key(i);
    if (k) keys.push(k);
  }
  return keys;
}

/** Remove the given localStorage keys. Storage may be unavailable. */
function removeKeys(pick: (all: string[]) => string[]) {
  try {
    pick(listStorageKeys()).forEach((k) => window.localStorage.removeItem(k));
  } catch {
    /* storage unavailable */
  }
}

function removeAllStoredCaches() {
  removeKeys((all) => all.filter(isCacheStorageKey));
}

export function SWRProvider({ children }: { children: ReactNode }) {
  const { data: session, status, update } = useSession();
  const userId = session?.user?.id ?? null;
  const role = session?.user?.role ?? null;

  // One in-memory cache for the life of the page. Persistence is attached to
  // it below, per user.
  const mapRef = useRef<Map<string, unknown>>(new Map());
  const loadedFor = useRef<string | null>(null);
  const redirected = useRef(false);
  const [accessChanged, setAccessChanged] = useState(false);

  // Drop the /pending guard once /pending has loaded, and when the signed-in
  // user changes, so a stale entry cannot suppress a later real redirect.
  useEffect(() => {
    if (status === 'loading') return;
    if (shouldClearPendingGuard(readGuard(), { pathname: window.location.pathname, userId })) {
      try {
        window.sessionStorage.removeItem(PENDING_GUARD_KEY);
      } catch {
        /* storage unavailable */
      }
    }
  }, [userId, status]);

  useEffect(() => {
    if (status === 'loading') return;
    const map = mapRef.current;

    // Only an owner persists. Earlier generations, other users' caches and,
    // for anyone else, every cache key (v3 included) are deleted on load.
    removeKeys((all) => cacheKeysToDelete(all, role, userId));

    // Signed out, a non-owner, or a different user than the cache belongs to.
    if (!canPersist(role, userId) || (loadedFor.current && loadedFor.current !== userId)) {
      map.clear();
      removeAllStoredCaches();
      loadedFor.current = null;
    }
    if (!canPersist(role, userId)) return;

    const storageKey = cacheStorageKey(userId);
    if (!storageKey) return;

    if (loadedFor.current !== userId) {
      try {
        const raw = window.localStorage.getItem(storageKey);
        const entries = raw ? (JSON.parse(raw) as [string, unknown][]) : [];
        for (const [k, v] of entries) {
          if (shouldPersistKey(k) && !map.has(k)) map.set(k, v);
        }
      } catch {
        /* unreadable cache — start empty */
      }
      loadedFor.current = userId;
    }

    // Persist on unload so the next load renders instantly.
    const persist = () => {
      try {
        const entries = Array.from(map.entries()).filter(([k]) => shouldPersistKey(k));
        window.localStorage.setItem(storageKey, JSON.stringify(entries));
      } catch {
        /* quota exceeded or non-serializable entry — skip persistence */
      }
    };
    window.addEventListener('beforeunload', persist);
    return () => window.removeEventListener('beforeunload', persist);
  }, [userId, role, status]);

  return (
    <SWRConfig
      value={{
        keepPreviousData: true,
        provider: () => mapRef.current as unknown as Cache,
        onError: (error) => {
          const target = authFailureTarget(error);
          if (!target || redirected.current) return;
          if (window.location.pathname === target) return;
          redirected.current = true;
          performAuthRedirect(target, {
            update,
            navigate: (to) => window.location.assign(to),
            isPendingBlocked: () => pendingGuardBlocks(readGuard(), userId, Date.now()),
            markPendingRedirect: (at) => {
              try {
                window.sessionStorage.setItem(PENDING_GUARD_KEY, serializePendingGuard(at, userId));
              } catch {
                /* storage unavailable */
              }
            },
            now: () => Date.now(),
          }).then((navigated) => {
            if (!navigated && target === '/pending') setAccessChanged(true);
          });
        },
      }}
    >
      {accessChanged && (
        <div
          role="alert"
          className="flex items-center gap-3 px-4 py-2.5 m-3 rounded-lg text-sm bg-status-warning/10 text-status-warning border border-status-warning/20"
        >
          <span className="flex-1">{ACCESS_CHANGED_TEXT}</span>
          <button
            type="button"
            onClick={() => signOut({ callbackUrl: '/login' })}
            className="font-medium underline underline-offset-2 hover:opacity-80 flex-shrink-0 inline-flex items-center min-h-[40px] px-2"
          >
            Sign out
          </button>
        </div>
      )}
      {children}
    </SWRConfig>
  );
}
