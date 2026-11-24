'use client';

/** Sends /stock/{ticker}/story to the latest in-scope trade, or shows the empty state. */

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { usePrivacy } from '@/hooks/usePrivacy';
import { useTradeStory } from '@/hooks/useTradeStory';
import { storyHref, thresholdLabel, tradesByTime } from '@/lib/trade-story/view';
import { StoryRoot } from './TradeStoryView';

export function LatestTradeRedirect({ ticker }: { ticker: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const { isOwner } = usePrivacy();
  const { data: story, error } = useTradeStory(ticker, params.get('fixture'));
  const trades = story ? tradesByTime(story) : [];
  const latest = trades[trades.length - 1];

  useEffect(() => {
    if (latest) router.replace(storyHref(ticker, latest.id, params));
  }, [latest, router, ticker, params]);

  if (error) {
    return (
      <StoryRoot>
        <p className="text-story-muted">Couldn&apos;t load the trades for {ticker}.</p>
      </StoryRoot>
    );
  }
  if (!story || latest) {
    return (
      <StoryRoot>
        <div className="h-[460px] animate-pulse rounded-2xl bg-story-panel" aria-label="Loading" />
      </StoryRoot>
    );
  }
  // the threshold is the owner's setting; others are told only that there is nothing to show
  const empty =
    isOwner && story.minUsd != null
      ? `No ${story.symbol} trades of ${thresholdLabel(story.minUsd)} or more.`
      : `No ${story.symbol} trades to show.`;
  return (
    <StoryRoot>
      <h1 className="m-0 text-[44px] font-bold leading-none tracking-[-.02em]">{story.symbol}</h1>
      <p className="mt-4 text-story-muted">{empty}</p>
    </StoryRoot>
  );
}
