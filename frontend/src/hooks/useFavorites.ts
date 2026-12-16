'use client';

import { useCallback, useEffect, useState } from 'react';
import useSWR from 'swr';
import { apiFetcher } from '@/lib/api-fetcher';
import { FAVORITES_EVENT, FAVORITES_KEY, parseFavorites, toggled } from '@/lib/favorites';

const read = () => {
  try {
    return parseFavorites(localStorage.getItem(FAVORITES_KEY));
  } catch {
    return [];
  }
};

/** The starred tickers, in step across every component and tab. */
export function useFavorites() {
  const [favorites, setFavorites] = useState<string[]>([]);

  useEffect(() => {
    const sync = () => setFavorites(read());
    sync();
    window.addEventListener('storage', sync);
    window.addEventListener(FAVORITES_EVENT, sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(FAVORITES_EVENT, sync);
    };
  }, []);

  const toggle = useCallback((ticker: string) => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(toggled(read(), ticker)));
    } catch {
      /* storage blocked: nothing to keep it in */
    }
    window.dispatchEvent(new Event(FAVORITES_EVENT));
  }, []);

  return { favorites, toggle };
}

interface FavoriteQuote {
  symbol: string;
  price: number;
  changePercent: number;
}

/** Today's change for the first few favorites. Fetches only while `enabled`. */
export function useFavoriteQuotes(favorites: string[], enabled: boolean) {
  const key = enabled && favorites.length > 0 ? `/api/watchlist?tickers=${favorites.slice(0, 10).map(encodeURIComponent).join(',')}` : null;
  const { data } = useSWR<{ items?: FavoriteQuote[] }>(key, apiFetcher, { revalidateOnFocus: false, dedupingInterval: 30_000 });
  return new Map((data?.items ?? []).map((q) => [q.symbol, q]));
}
