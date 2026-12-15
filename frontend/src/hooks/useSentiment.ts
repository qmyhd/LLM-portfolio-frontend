/**
 * Sentiment data fetching hook.
 *
 * Fetches the sentiment summary from the BFF proxy route. Dedupes requests
 * within 60 seconds (sentiment changes slowly) and only retries once on failure.
 */

import useSWR from 'swr';
import { createFetcher } from '@/lib/api-fetcher';

/** One author group's score (Qais's own notes, or everyone else's). */
export interface SentimentSide {
  score: number | null;
  label: string;
  evidenceWeight: number;
  ideaCount: number;
}

/** A ticker (all-notes scope) or one idea (ticker scope) that moved the score. */
export interface SentimentMover {
  key: string;
  label: string;
  direction: string;
  /** Contribution to the score, in score points. */
  points: number;
  ideaCount: number;
  lastAt: string | null;
  mine: boolean;
}

export interface SentimentData {
  /** The ticker, or 'ALL' for every note. */
  ticker: string;
  window: string;
  /** Ideas in the window (a message can hold several). */
  totalMentions: number;
  /** Distinct messages in the window. */
  messageCount: number;
  bullishCount: number;
  bearishCount: number;
  neutralCount: number;
  mixedCount: number;
  bullishPct: number | null;
  bearishPct: number | null;
  neutralPct: number | null;
  mixedPct: number | null;
  firstMentionedAt: string | null;
  lastMentionedAt: string | null;
  /** -100..+100, recency-weighted (half-life `halfLifeDays`); null when there is no data. */
  score: number | null;
  scoreLabel: string;
  /** Sum of weights: roughly the number of fresh, confident messages behind the score. */
  evidenceWeight: number;
  halfLifeDays: number;
  change7d: number | null;
  change30d: number | null;
  mine: SentimentSide;
  others: SentimentSide;
  movers: SentimentMover[];
  asOf: string | null;
  /** True when the newest note is more than 7 days old. */
  stale: boolean;
}

const fetcher = createFetcher({ fallback: 'Failed to fetch sentiment' }) as (url: string) => Promise<SentimentData>;

/**
 * Hook to fetch sentiment data.
 *
 * @param ticker - Optional ticker to scope sentiment. Omit for every note.
 * @param window - Window for the counts and distribution (default '30d'). The score
 *   itself is recency-weighted and does not depend on the window.
 */
export function useSentiment(ticker?: string, window = '30d') {
  const params = new URLSearchParams({ window });
  if (ticker) params.set('ticker', ticker);

  const { data, error, isLoading, isValidating, mutate } = useSWR<SentimentData>(
    `/api/sentiment?${params.toString()}`,
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 60000, errorRetryCount: 1 },
  );

  return {
    data,
    error,
    isLoading,
    /** True while a (re)fetch is in flight, including a retry after an error. */
    isValidating,
    refresh: () => mutate(),
  };
}
