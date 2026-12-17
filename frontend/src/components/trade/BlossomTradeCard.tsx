'use client';

import { clsx } from 'clsx';
import { AppLink as Link } from '@/components/ui/AppLink';
import { formatMoney, formatPrice, formatDate, formatPercent } from '@/lib/format';
import { isHidden } from '@/lib/guest-view';
import { tradeLine, tradeTone } from '@/lib/trade-text';
import { pnlTextColor } from '@/lib/colors';
import { useBucket } from '@/contexts/BucketContext';
import { stockHref } from '@/lib/bucket';
import { storyPath } from '@/app/stock/[ticker]/story/story-path';
import type { EnrichedTrade } from '@/types/api';

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface BlossomTradeCardProps {
  trade: EnrichedTrade;
  /** Show ticker symbol (used on dashboard). Hidden on per-stock pages. */
  showSymbol?: boolean;
  /** Compact mode strips the metric boxes at the bottom (for dashboard rows). */
  compact?: boolean;
}

// ---------------------------------------------------------------------------
// Style helpers
// ---------------------------------------------------------------------------

interface TradeStyle {
  borderColor: string;
  badgeBg: string;
  badgeText: string;
  icon: string;
  label: string;
}

function getTradeStyle(trade: EnrichedTrade): TradeStyle {
  const type = trade.type.toUpperCase();

  if (type === 'BUY') {
    return {
      borderColor: 'border-l-indigo-500',
      badgeBg: 'bg-indigo-500/20',
      badgeText: 'text-indigo-400',
      icon: '\u25B2',
      label: 'BUY',
    };
  }

  if (type === 'SELL') {
    // The colour comes from the realized percent. With none (position fully
    // closed, or hidden) the SELL stays neutral rather than looking profitable.
    const tone = tradeTone(trade);
    if (tone === 'flat') {
      return {
        borderColor: 'border-l-foreground-muted',
        badgeBg: 'bg-foreground-muted/20',
        badgeText: 'text-foreground-muted',
        icon: '\u25BC',
        label: 'SELL',
      };
    }
    const profitable = tone === 'up';
    return {
      borderColor: profitable ? 'border-l-profit' : 'border-l-loss',
      badgeBg: profitable ? 'bg-profit/20' : 'bg-loss/20',
      badgeText: profitable ? 'text-profit' : 'text-loss',
      icon: '\u25BC',
      label: 'SELL',
    };
  }

  if (type === 'DIVIDEND') {
    return {
      borderColor: 'border-l-blue-500',
      badgeBg: 'bg-blue-500/20',
      badgeText: 'text-blue-400',
      icon: '\u25CF',
      label: 'DIV',
    };
  }

  // FEE or unknown
  return {
    borderColor: 'border-l-foreground-muted',
    badgeBg: 'bg-background-tertiary',
    badgeText: 'text-foreground-muted',
    icon: '\u25CB',
    label: type || 'OTHER',
  };
}

/** The story this card opens: an order's own story, or the nearest trade to an activity's date. */
export function storyLink(trade: EnrichedTrade): string | null {
  const type = trade.type.toUpperCase();
  if (type !== 'BUY' && type !== 'SELL') return null;
  if (trade.source === 'order') return `${storyPath(trade.symbol)}/${encodeURIComponent(trade.id)}`;
  if (trade.source === 'activity' && trade.tradeDate) {
    return `${storyPath(trade.symbol)}?at=${encodeURIComponent(trade.tradeDate.slice(0, 10))}&side=${type}`;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function BlossomTradeCard({ trade, showSymbol = true, compact = false }: BlossomTradeCardProps) {
  const style = getTradeStyle(trade);
  const type = trade.type.toUpperCase();
  const isSell = type === 'SELL';
  const isBuy = type === 'BUY';
  const bucket = useBucket();
  const story = storyLink(trade);

  return (
    <div
      className={clsx(
        'card relative border-l-[3px] hover:bg-background-tertiary/50',
        compact ? 'px-3 py-2.5' : 'p-3',
        style.borderColor,
      )}
    >
      {/* Whole card opens the trade story; the ticker link and other controls sit above it */}
      {story && (
        <Link
          href={story}
          aria-label={`${style.label} ${trade.symbol} trade story`}
          className="absolute inset-0 z-0 rounded-[inherit] focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        />
      )}
      {/* Top row: badge + symbol + date */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {/* Action badge */}
          <span
            className={clsx(
              'inline-flex items-center gap-1 shrink-0 px-2 py-0.5 rounded-md text-2xs font-semibold',
              style.badgeBg,
              style.badgeText,
            )}
          >
            {style.icon} {style.label}
          </span>

          {/* Ticker link */}
          {showSymbol && (
            <Link
              href={stockHref(trade.symbol, bucket)}
              className="font-mono font-semibold text-sm relative z-10 hover:text-primary truncate inline-flex items-center min-h-[40px]"
            >
              {trade.symbol}
            </Link>
          )}
        </div>

        {/* Date */}
        <span className="text-xs text-foreground-subtle whitespace-nowrap shrink-0">
          {formatDate(trade.tradeDate, 'short')}
        </span>
      </div>

      {/* Action text: "Bought 10 shares @ $150.25" */}
      <p className="text-sm text-foreground-muted mt-1.5">
        {tradeLine(trade)}
      </p>

      {/* Realized P/L for SELL trades — percent only (no P/L $) */}
      {isSell && trade.realizedPnlPct != null && (
        <p className={clsx('text-sm font-medium font-mono mt-1', pnlTextColor(trade.realizedPnlPct))}>
          {formatPercent(trade.realizedPnlPct, 2, { showSign: true })}
          <span className="text-xs ml-1 text-foreground-muted">realized</span>
        </p>
      )}

      {/* Metric boxes — hidden in compact mode */}
      {!compact && (isBuy || isSell) && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {isBuy && (
            <>
              {/* Portfolio % */}
              <div className="bg-background-tertiary/50 rounded-lg px-3 py-2">
                <p className="text-2xs text-foreground-subtle">Portfolio %</p>
                <p className="text-sm font-mono font-medium text-foreground">
                  {trade.portfolioPct != null ? formatPercent(trade.portfolioPct, 1) : '\u2014'}
                </p>
              </div>
              {/* Position P/L \u2014 percent only (no P/L $) */}
              <div className="bg-background-tertiary/50 rounded-lg px-3 py-2">
                <p className="text-2xs text-foreground-subtle">Position P/L</p>
                <p className={clsx('text-sm font-mono font-medium', pnlTextColor(trade.unrealizedPnlPct))}>
                  {trade.unrealizedPnlPct != null
                    ? formatPercent(trade.unrealizedPnlPct, 2, { showSign: true })
                    : '\u2014'}
                </p>
              </div>
            </>
          )}
          {isSell && (
            <>
              {/* Avg Cost */}
              <div className="bg-background-tertiary/50 rounded-lg px-3 py-2">
                <p className="text-2xs text-foreground-subtle">Avg Cost</p>
                <p className="text-sm font-mono font-medium text-foreground">
                  {trade.avgCost != null ? formatPrice(trade.avgCost) : '\u2014'}
                </p>
              </div>
              {/* Portfolio % */}
              <div className="bg-background-tertiary/50 rounded-lg px-3 py-2">
                <p className="text-2xs text-foreground-subtle">Portfolio %</p>
                <p className="text-sm font-mono font-medium text-foreground">
                  {trade.portfolioPct != null ? formatPercent(trade.portfolioPct, 1) : '\u2014'}
                </p>
              </div>
            </>
          )}
        </div>
      )}

      {/* Fee + description (non-compact only; the server sends neither to non-owners) */}
      {!compact && ((!isHidden(trade.fee) && trade.fee > 0) || trade.description) && (
        <div className="mt-2 flex items-center gap-2 text-xs text-foreground-subtle">
          {!isHidden(trade.fee) && trade.fee > 0 && <span>Fee: {formatMoney(trade.fee)}</span>}
          {trade.description && (
            <span className="truncate">{trade.description}</span>
          )}
        </div>
      )}
    </div>
  );
}
