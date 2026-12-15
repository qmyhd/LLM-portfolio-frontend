import useSWR from 'swr';
import { createFetcher } from '@/lib/api-fetcher';
import { normalizeTicker } from '@/lib/ticker';
import type { Vitals } from './types';

const fetcher = createFetcher({ fallback: 'Failed to fetch vitals' }) as (url: string) => Promise<Vitals>;

/** Pass enabled=false to keep the request from firing while the panel is hidden. */
export function useVitals(ticker: string, enabled = true) {
  const symbol = normalizeTicker(ticker);
  const url = enabled && symbol ? `/api/stocks/${encodeURIComponent(symbol)}/vitals` : null;
  const { data, error, isLoading } = useSWR<Vitals>(url, fetcher, { revalidateOnFocus: false, dedupingInterval: 60000 });
  return { data, error, isLoading };
}
