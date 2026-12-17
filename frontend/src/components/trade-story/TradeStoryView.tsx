'use client';

/**
 * The trade story: one trade on one chart with the owner's notes around it,
 * how the notes' claims played out, and how the trade went.
 *
 * State lives in the URL: the trade is the path's orderId, `?note=` picks the
 * note in the side panel, `?tf=near|all` the time frame. Owner-only parts (the
 * review box, the claim editor, dollar sizes) render only for the owner; for
 * everyone else the server already sends those fields as null.
 */

import { useCallback, useMemo } from 'react';
import { AppLink as Link } from '@/components/ui/AppLink';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Schibsted_Grotesk } from 'next/font/google';
import { usePrivacy } from '@/hooks/usePrivacy';
import { useTradeReviews, useTradeStory } from '@/hooks/useTradeStory';
import { dateLabel, etDate, legend, money, subline } from '@/lib/trade-story/copy';
import { levelBands, windowFor } from '@/lib/trade-story/geometry';
import { fillIndex, isBuy, selectedNote, storyHref, tradesByTime, unpricedLine } from '@/lib/trade-story/view';
import { StoryChart } from './StoryChart';
import { NotePanel } from './NotePanel';
import { OutcomeStrip } from './OutcomeStrip';
import { ReviewBox } from './ReviewBox';

const schibsted = Schibsted_Grotesk({ subsets: ['latin'], weight: ['400', '500', '600', '700'], display: 'swap' });

export function StoryRoot({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${schibsted.className} story-root min-h-full text-[15px] leading-normal text-story-ink antialiased`}>
      <div className="mx-auto max-w-[1240px] px-4 pb-12 pt-4 sm:px-6 sm:pb-16 sm:pt-5">{children}</div>
    </div>
  );
}

function Legend({ isOwner }: { isOwner: boolean }) {
  const l = legend(isOwner);
  return (
    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[12.5px] text-story-muted">
      <span>
        <i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full bg-story-note align-[-1px]" />
        {l.self}
      </span>
      <span>
        <i className="mr-1.5 inline-block h-2.5 w-2.5 rounded-full border-2 border-story-note align-[-1px]" />
        {l.relayed}
      </span>
      <span>
        <i className="mr-1.5 inline-block h-0 w-0 border-x-[6px] border-b-[10px] border-x-transparent border-b-story-buy align-[-1px]" />
        Buys
      </span>
      <span>
        <i className="mr-1.5 inline-block h-0 w-0 border-x-[6px] border-t-[10px] border-x-transparent border-t-story-sell align-[-1px]" />
        Sells
      </span>
      <span>
        <i className="mr-1.5 inline-block h-2 w-4 border-y border-story-level bg-[rgba(167,177,255,.25)] align-[-1px]" />
        {isOwner ? 'Levels you named' : 'Levels named in the notes'}
      </span>
    </div>
  );
}

export function TradeStoryView({ ticker, orderId }: { ticker: string; orderId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { isOwner } = usePrivacy();
  const { data: story, error, isLoading, mutate } = useTradeStory(ticker);
  const reviews = useTradeReviews(ticker, isOwner);
  const tf: 'near' | 'all' = params.get('tf') === 'all' ? 'all' : 'near';

  const setQuery = useCallback(
    (patch: Record<string, string | null>) => {
      const qs = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v == null) qs.delete(k);
        else qs.set(k, v);
      }
      const q = qs.toString();
      router.replace(`${pathname}${q ? `?${q}` : ''}`, { scroll: false });
    },
    [params, pathname, router],
  );

  const trades = useMemo(() => (story ? tradesByTime(story) : []), [story]);
  const idx = trades.findIndex((t) => t.id === orderId);
  const trade = idx >= 0 ? trades[idx] : null;

  const goTrade = useCallback(
    (id: string) => router.replace(storyHref(ticker, id, params), { scroll: false }),
    [router, ticker, params],
  );

  if (error) {
    return (
      <StoryRoot>
        <p className="text-story-muted" role="alert">
          Couldn&apos;t load this trade story. {String(error.message ?? '')}{' '}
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
  if (isLoading || !story) {
    return (
      <StoryRoot>
        <div className="h-[460px] animate-pulse rounded-2xl bg-story-panel" role="status" aria-label="Loading trade story" />
      </StoryRoot>
    );
  }
  if (!trade) {
    const latest = trades[trades.length - 1];
    return (
      <StoryRoot>
        <h1 className="m-0 text-[44px] font-bold leading-none tracking-[-.02em]">{story.symbol}</h1>
        <p className="text-story-muted">
          That trade isn&apos;t in this stock&apos;s story.{' '}
          {latest && (
            <Link className="text-story-ink underline underline-offset-2" href={storyHref(ticker, latest.id, params)}>
              Open the latest trade
            </Link>
          )}
        </p>
      </StoryRoot>
    );
  }

  const bars = story.bars;
  const fi = fillIndex(bars, trade.executedAt);
  // a fill before the first bar (or no bars at all) gets the whole story
  const win = windowFor(fi < 0 ? 'all' : tf, bars, fi);
  const note = selectedNote(story, trade, params.get('note'));
  const before = trade.defaultNoteId ? story.notes.find((n) => n.id === trade.defaultNoteId) ?? null : null;
  const levels = levelBands(note, bars);
  const hits = note ? note.claims.map((c) => c.hitDate).filter((d): d is string => !!d) : [];
  const buy = isBuy(trade);
  const unpriced = unpricedLine(story.unpricedCount);
  const review = reviews.data?.find((r) => r.orderId === trade.id);

  return (
    <StoryRoot>
      <header className="mb-[18px] mt-1.5 grid grid-cols-1 items-end gap-5 min-[860px]:grid-cols-[auto_1fr_auto]">
        <div>
          <h1 className="m-0 text-[44px] font-bold leading-none tracking-[-.02em]">{story.symbol}</h1>
        </div>
        <div className="min-w-0">
          <div className="text-[22px] font-semibold tracking-[-.01em]">
            {buy ? 'Bought' : 'Sold'} at{' '}
            <span className={buy ? 'text-story-buy' : 'text-story-sell'}>{money(trade.price)}</span> on{' '}
            {dateLabel(etDate(trade.executedAt))}
          </div>
          <div className="mt-1 text-story-muted">{subline(trade, before, isOwner, story.symbol)}</div>
        </div>
        <nav className="flex items-center gap-2" aria-label="Trades">
          <button
            type="button"
            aria-label="Earlier trade"
            disabled={idx === 0}
            onClick={() => goTrade(trades[idx - 1].id)}
            className="rounded-[10px] border border-story-rule bg-story-panel px-3 py-2 disabled:cursor-default disabled:opacity-35"
          >
            ‹
          </button>
          <span className="min-w-[86px] text-center text-[13px] text-story-muted">
            Trade {idx + 1} of {trades.length}
          </span>
          <button
            type="button"
            aria-label="Later trade"
            disabled={idx === trades.length - 1}
            onClick={() => goTrade(trades[idx + 1].id)}
            className="rounded-[10px] border border-story-rule bg-story-panel px-3 py-2 disabled:cursor-default disabled:opacity-35"
          >
            ›
          </button>
        </nav>
      </header>

      <div className="grid grid-cols-1 gap-4 min-[1020px]:grid-cols-[minmax(0,1fr)_380px]">
        <section className="relative min-w-0 rounded-2xl border border-story-rule2 bg-story-panel px-3.5 pb-2 pt-3.5" aria-label="Chart">
          <div className="flex flex-wrap items-center justify-between gap-3 px-1 pb-2.5 pt-0.5">
            <div className="inline-flex overflow-hidden rounded-[10px] border border-story-rule" role="group" aria-label="Time frame">
              {(
                [
                  ['near', 'Around this trade'],
                  ['all', 'Whole story'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={tf === key}
                  onClick={() => setQuery({ tf: key === 'near' ? null : 'all' })}
                  className={`px-3 py-1.5 text-[13.5px] ${tf === key ? 'bg-story-panel2 text-story-ink' : 'text-story-muted'}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <Legend isOwner={isOwner} />
          </div>
          {bars.length === 0 ? (
            <div className="grid h-[320px] place-items-center text-sm text-story-muted">No price data for {story.symbol}</div>
          ) : (
            <StoryChart
              symbol={story.symbol}
              bars={bars}
              gaps={story.gaps}
              trades={trades}
              notes={story.notes}
              selTradeId={trade.id}
              selNoteId={note?.id ?? null}
              levels={levels}
              hits={hits}
              from={win.from}
              to={win.to}
              isOwner={isOwner}
              onNote={(id) => setQuery({ note: id })}
              onTrade={goTrade}
            />
          )}
          {unpriced && <div className="px-1 pb-1 pt-1 text-xs text-story-faint">{unpriced}</div>}
        </section>

        <aside
          className="flex min-w-0 flex-col gap-3.5 rounded-2xl border border-story-rule2 bg-story-panel px-[18px] pb-4 pt-[18px]"
          aria-live="polite"
          aria-label="Note"
        >
          <NotePanel
            key={note?.id ?? 'none'}
            symbol={story.symbol}
            note={note}
            notes={story.notes}
            trade={trade}
            isOwner={isOwner}
            onSelectNote={(id) => setQuery({ note: id })}
            onClaimsSaved={() => mutate()}
          />
        </aside>
      </div>

      <div className={`mt-4 grid grid-cols-1 gap-4 ${isOwner ? 'min-[1020px]:grid-cols-[minmax(0,1fr)_380px]' : ''}`}>
        <OutcomeStrip trade={trade} bars={bars} fillIdx={fi} isOwner={isOwner} />
        {isOwner && <ReviewBox orderId={trade.id} review={review} onSaved={() => reviews.mutate()} />}
      </div>
    </StoryRoot>
  );
}
