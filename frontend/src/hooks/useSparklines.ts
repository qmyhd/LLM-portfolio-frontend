/**
 * SWR hook for batch sparkline close-price data.
 *
 * Fetches close prices for all held symbols, used by HoldingsList sparklines.
 */

import useSWR from 'swr';
import { useBucket, withBucket } from '@/contexts/BucketContext';
import type { SparklineResponse } from '@/types/api';
import { createFetcher } from '@/lib/api-fetcher';

const fetcher = createFetcher({ prefix: 'Sparklines error', fallback: 'Failed to fetch sparklines' }) as (url: string) => Promise<SparklineResponse>;

export function useSparklines(period: '1W' | '1M' | '3M' = '1M') {
  const bucket = useBucket();
  const url = withBucket(`/api/sparklines?period=${period}`, bucket);

  const { data, error, isLoading } = useSWR<SparklineResponse>(url, fetcher, {
    refreshInterval: 300000, // 5 minutes
    revalidateOnFocus: false,
    revalidateOnReconnect: true,
    dedupingInterval: 60000,
    errorRetryCount: 2,
    errorRetryInterval: 10000,
  });

  // Build a symbol -> closes lookup map for quick access
  const sparklinesMap: Record<string, number[]> = {};
  for (const item of data?.sparklines ?? []) {
    sparklinesMap[item.symbol] = item.closes;
  }

  return {
    data,
    sparklinesMap,
    error,
    isLoading,
  };
}
