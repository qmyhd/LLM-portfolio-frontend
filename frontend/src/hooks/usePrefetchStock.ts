'use client';

import { useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useSWRConfig } from 'swr';
import { useSession } from 'next-auth/react';
import { apiFetcher } from '@/lib/api-fetcher';
import { stockHref, type BucketName } from '@/lib/bucket';
import { mayPrefetch, stockKeys } from '@/lib/prefetch';

/** Pointing at a link this long counts as meaning it; crossing it does not. */
const INTENT_MS = 60;
const FRESH_MS = 30_000;
const fetchedAt = new Map<string, number>();

/**
 * Handlers that get a stock page ready on hover, focus or touch: its code, and
 * its first request into the shared SWR cache (the same cache SWRProvider
 * empties on sign-out or a demotion). Failures are silent; the page itself
 * will ask again and report them.
 */
export function usePrefetchStock(ticker: string, bucket: BucketName | null) {
  const router = useRouter();
  const { cache, mutate } = useSWRConfig();
  const { data: session } = useSession();
  const role = session?.user?.role;
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const run = useCallback(() => {
    router.prefetch(stockHref(ticker, bucket));
    if (!mayPrefetch(role)) return;
    for (const key of stockKeys(ticker, bucket)) {
      const at = fetchedAt.get(key) ?? 0;
      if (cache.get(key)?.data !== undefined && Date.now() - at < FRESH_MS) continue;
      if (Date.now() - at < 2_000) continue; // already on its way
      fetchedAt.set(key, Date.now());
      mutate(key, apiFetcher(key), { revalidate: false, populateCache: true }).catch(() => fetchedAt.delete(key));
    }
  }, [router, ticker, bucket, role, cache, mutate]);

  const wait = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(run, INTENT_MS);
  };
  return { onPointerEnter: wait, onPointerLeave: () => clearTimeout(timer.current), onFocus: wait, onTouchStart: run };
}
