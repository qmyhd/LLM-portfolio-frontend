'use client';

/**
 * Sends /stock/{ticker}/story to a trade, or shows the empty state. ?at=&side= picks the
 * nearest same-side trade (none = empty state); ?note= picks the note's trade (unknown
 * note = the latest trade). ?note is carried on to the trade's page.
 */

import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { usePrivacy } from '@/hooks/usePrivacy';
import { useTradeStory } from '@/hooks/useTradeStory';
import { resolveStoryTarget } from '@/lib/trade-story/entry';
import { storyHref, thresholdLabel, tradesByTime } from '@/lib/trade-story/view';
import { StoryRoot } from './TradeStoryView';

export function LatestTradeRedirect({ ticker }: { ticker: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const { isOwner } = usePrivacy();
  const { data: story, error, isLoading, mutate } = useTradeStory(ticker);
  const trades = story ? tradesByTime(story) : [];
  const at = params.get('at');
  const side = params.get('side');
  const note = params.get('note');
  const byDate = Boolean(at && side);
  const target = story
    ? byDate
      ? resolveStoryTarget(trades, { at, side })
      : (note ? resolveStoryTarget(trades, { note }, story.notes) : null) ?? trades[trades.length - 1]
    : undefined;

  useEffect(() => {
    if (!target) return;
    const href = storyHref(ticker, target.id, params);
    router.replace(note ? `${href}${href.includes('?') ? '&' : '?'}note=${encodeURIComponent(note)}` : href);
  }, [target, note, router, ticker, params]);

  if (error) {
    return (
      <StoryRoot>
        <p className="text-story-muted" role="alert">
          Couldn&apos;t load the trades for {ticker}.{' '}
          <button
            type="button"
            onClick={() => mutate()}
            className="text-story-ink underline underline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-story-level"
          >
            Try again
          </button>
        </p>
      </StoryRoot>
    );
  }
  if (!story && !isLoading) {
    // No request was made (the ticker did not normalise), so nothing will ever load.
    return (
      <StoryRoot>
        <p className="text-story-muted">That doesn&apos;t look like a stock symbol.</p>
      </StoryRoot>
    );
  }
  if (!story || target) {
    return (
      <StoryRoot>
        <div className="h-[460px] animate-pulse rounded-2xl bg-story-panel" role="status" aria-label="Loading trade story" />
      </StoryRoot>
    );
  }
  // the threshold is the owner's setting; others are told only that there is nothing to show
  const empty = byDate
    ? `No ${story.symbol} ${side?.toLowerCase() === 'sell' ? 'sale' : 'purchase'} near ${at} to show.`
    : isOwner && story.minUsd != null
      ? `No ${story.symbol} trades of ${thresholdLabel(story.minUsd)} or more.`
      : `No ${story.symbol} trades to show.`;
  return (
    <StoryRoot>
      <h1 className="m-0 text-[44px] font-bold leading-none tracking-[-.02em]">{story.symbol}</h1>
      <p className="mt-4 text-story-muted">{empty}</p>
    </StoryRoot>
  );
}
