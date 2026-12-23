import useSWR from 'swr';
import { useBucket, withBucket } from '@/contexts/BucketContext';
import type { StockActivitiesResponse } from '@/types/api';
import { createFetcher } from '@/lib/api-fetcher';

const fetcher = createFetcher({ fallback: 'Failed to fetch stock activities' }) as (url: string) => Promise<StockActivitiesResponse>;

export function useStockActivities(ticker: string, limit = 50) {
  const bucket = useBucket();
  const { data, error, isLoading } = useSWR<StockActivitiesResponse>(
    withBucket(`/api/stocks/${ticker}/activities?limit=${limit}`, bucket),
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 30000 },
  );
  return { data, error, isLoading };
}
