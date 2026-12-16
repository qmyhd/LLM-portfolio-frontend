'use client';

import { storyLink } from '@/components/trade/BlossomTradeCard';
import { AppLink } from '@/components/ui/AppLink';
import { Card, SectionHeading } from '@/components/ui/Card';
import { Change } from '@/components/ui/Change';
import { Tag, type Tone } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadError } from '@/components/ui/LoadError';
import { Skeleton } from '@/components/ui/Skeleton';
import { TickerLink } from '@/components/ui/TickerLink';
import { useRecentTrades } from '@/hooks/useEnrichedTrades';
import { labelText } from '@/lib/feed';
import { formatDate } from '@/lib/format';
import { tradeLine, tradeTone } from '@/lib/trade-text';
import type { EnrichedTrade } from '@/types/api';

const COUNT = 10;

/** A buy is neither good nor bad news. A sell takes its colour from what it made; with nothing known it stays quiet. */
function tagOf(trade: EnrichedTrade): [Tone, string] {
  const type = trade.type.toUpperCase();
  if (type === 'BUY') return ['level', 'Buy'];
  if (type === 'SELL') return [{ up: 'up', down: 'down', flat: 'quiet' }[tradeTone(trade)] as Tone, 'Sell'];
  return ['quiet', labelText(type || 'other')];
}

/** The last trades. A buy or sell opens its trade story; the ticker opens the stock. */
export function TradeRecap() {
  const { data, error, isLoading, refresh } = useRecentTrades(COUNT);
  const trades = data?.trades ?? [];
  return (
    <Card>
      <SectionHeading
        title="Recent trades"
        action={<AppLink href="/portfolio/activity" className="press flex min-h-[36px] items-center text-[13px] font-medium text-cyan hover:underline max-md:min-h-[44px]">All activity</AppLink>}
      />
      {isLoading && !data ? (
        <Skeleton.Rows rows={COUNT} height={48} />
      ) : error && !data ? (
        <LoadError what="the trades" onRetry={refresh} />
      ) : trades.length === 0 ? (
        <EmptyState title="No trades yet" description="Orders show up here after the next brokerage sync." />
      ) : (
        <ul className="-mt-1">
          {trades.map((trade) => {
            const [tone, label] = tagOf(trade);
            const story = storyLink(trade);
            return (
              <li key={trade.id} className="relative border-t border-line first:border-t-0">
                {/* The whole row opens the story; the ticker sits above it. */}
                {story && <AppLink href={story} aria-label={`${label} ${trade.symbol}, trade story`} className="absolute inset-y-0 -inset-x-2 rounded-control hover:bg-white/[0.05]" />}
                <div className="pointer-events-none relative flex flex-wrap items-center gap-x-3 gap-y-0.5 py-2.5 sm:grid sm:min-h-[48px] sm:grid-cols-[80px_64px_minmax(0,1fr)_auto_64px] sm:py-0">
                  <Tag tone={tone} className="justify-self-start">{label}</Tag>
                  <TickerLink symbol={trade.symbol} className="pointer-events-auto flex min-h-[32px] items-center font-mono text-sm font-semibold text-cyan hover:underline max-sm:min-h-[44px]">{trade.symbol}</TickerLink>
                  <span className="text-right text-[13px] text-foreground-muted max-sm:ml-auto sm:order-5">{formatDate(trade.tradeDate, 'short')}</span>
                  <span className="text-sm max-sm:w-full sm:order-3">{tradeLine(trade)}</span>
                  <span className="text-sm sm:order-4">
                    {trade.type.toUpperCase() === 'SELL' && trade.realizedPnlPct != null && (
                      <><Change value={trade.realizedPnlPct} /> <span className="text-[13px] text-foreground-muted">realized</span></>
                    )}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
