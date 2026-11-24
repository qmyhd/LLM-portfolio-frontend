/**
 * Trade-story data hooks.
 *
 * useTradeStory: the story payload for one stock (guest allowed; the backend
 * removes dollars and share counts for non-owners).
 * useTradeReviews: the owner's per-trade reviews. The SWR key is null unless
 * the viewer is the owner, so a guest never fires an owner-only request.
 */

import useSWR from 'swr';
import { useBucket, withBucket } from '@/contexts/BucketContext';
import { usePrivacy } from '@/hooks/usePrivacy';
import { createFetcher } from '@/lib/api-fetcher';
import { normalizeTicker } from '@/lib/ticker';
import type { TradeReview, TradeStory } from '@/types/api';

const storyFetcher = createFetcher({ fallback: 'Failed to fetch trade story' }) as (url: string) => Promise<TradeStory>;
const reviewsFetcher = createFetcher({ fallback: 'Failed to fetch trade reviews' }) as (url: string) => Promise<TradeReview[]>;

/** `fixture` (dev only) asks the BFF route for a stored payload, e.g. "rklb". */
export function useTradeStory(ticker: string, fixture?: string | null) {
  const bucket = useBucket();
  const symbol = normalizeTicker(ticker);
  const base = symbol ? withBucket(`/api/stocks/${encodeURIComponent(symbol)}/story`, bucket) : null;
  const url =
    base && fixture
      ? `${base}${base.includes('?') ? '&' : '?'}fixture=${encodeURIComponent(fixture)}`
      : base;

  const { data, error, isLoading, isValidating, mutate } = useSWR<TradeStory>(url, storyFetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 30000,
  });

  return { data, error, isLoading, isValidating, mutate, refresh: () => mutate() };
}

export function useTradeReviews(ticker: string, enabled: boolean) {
  const { isOwner } = usePrivacy();
  const symbol = normalizeTicker(ticker);
  const key = isOwner && enabled && symbol ? `/api/trade-reviews?symbol=${encodeURIComponent(symbol)}` : null;

  const { data, error, isLoading, mutate } = useSWR<TradeReview[]>(key, reviewsFetcher, {
    revalidateOnFocus: false,
  });

  return { data, error, isLoading, mutate };
}
