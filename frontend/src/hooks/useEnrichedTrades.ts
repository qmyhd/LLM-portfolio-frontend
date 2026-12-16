import useSWR from 'swr';
import { useBucket, withBucket } from '@/contexts/BucketContext';
import type { EnrichedTradesResponse } from '@/types/api';
import { createFetcher } from '@/lib/api-fetcher';

const fetcher = createFetcher({ fallback: 'Failed to fetch trades' }) as (url: string) => Promise<EnrichedTradesResponse>;

/** Fetch enriched trades for a specific stock. */
export function useStockTrades(ticker: string, limit = 20) {
  const bucket = useBucket();
  const { data, error, isLoading } = useSWR<EnrichedTradesResponse>(
    withBucket(`/api/stocks/${ticker}/trades?limit=${limit}`, bucket),
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 30000 },
  );
  return { data, error, isLoading };
}

/** Fetch recent enriched trades across all stocks (dashboard). */
export function useRecentTrades(limit = 10) {
  const bucket = useBucket();
  const { data, error, isLoading, mutate } = useSWR<EnrichedTradesResponse>(
    withBucket(`/api/trades?limit=${limit}`, bucket),
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 30000 },
  );
  return { data, error, isLoading, refresh: () => void mutate() };
}
