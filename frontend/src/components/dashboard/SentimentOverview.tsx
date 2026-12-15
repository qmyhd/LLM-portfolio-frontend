'use client';

import Link from 'next/link';
import { clsx } from 'clsx';
import { CardSpotlight } from '@/components/ui/CardSpotlight';
import { SentimentGauge } from '@/components/sentiment/SentimentGauge';
import {
  describeSentiment,
  distribution,
  formatScore,
  latestNoteAt,
  retryLabel,
  scoreTone,
  trendArrow,
  visibleSides,
  type Tone,
} from '@/components/sentiment/gauge';
import { useSentiment, type SentimentData, type SentimentSide } from '@/hooks/useSentiment';
import { formatExactDateTime, formatTimeAgo } from '@/lib/format';

const TONE_TEXT: Record<Tone, string> = {
  bullish: 'text-profit',
  bearish: 'text-loss',
  neutral: 'text-foreground-muted',
};

const SEGMENT_BG = {
  bullish: 'bg-profit',
  neutral: 'bg-sentiment-neutral',
  mixed: 'bg-foreground-subtle',
  bearish: 'bg-loss',
} as const;

const LOW_EVIDENCE = 0.5;

function SentimentSkeleton() {
  return (
    <CardSpotlight className="card">
      <div className="px-5 py-4 border-b border-border">
        <div className="h-5 w-24 bg-background-hover rounded animate-pulse" />
      </div>
      <div className="p-4 space-y-4 animate-pulse">
        <div className="mx-auto h-28 w-56 bg-background-hover rounded-t-full" />
        <div className="h-3 w-full bg-background-hover rounded-full" />
        <div className="h-16 w-full bg-background-hover rounded-lg" />
      </div>
    </CardSpotlight>
  );
}

function Trend({ label, change }: { label: string; change: number | null }) {
  const t = trendArrow(change);
  return (
    <span className="inline-flex items-center gap-1" title={`${label} change: ${t.text}`}>
      <span className="text-foreground-subtle">{label}</span>
      <span className={clsx('font-mono', TONE_TEXT[t.tone])} aria-hidden="true">
        {t.symbol}
        {change != null && Math.abs(change) >= 1 ? Math.round(Math.abs(change)) : ''}
      </span>
    </span>
  );
}

function SideRow({ who, side }: { who: string; side: SentimentSide }) {
  const tone = side.evidenceWeight < LOW_EVIDENCE ? 'neutral' : scoreTone(side.score);
  return (
    <div className="flex items-center justify-between text-xs">
      <span className="text-foreground-muted">{who}</span>
      <span className="font-mono">
        <span className={TONE_TEXT[tone]}>{formatScore(side.score)}</span>
        <span className="text-foreground-subtle"> · {side.label} · {side.ideaCount} ideas</span>
      </span>
    </div>
  );
}

function Body({ d }: { d: SentimentData }) {
  const lowEvidence = d.score != null && d.evidenceWeight < LOW_EVIDENCE;
  const tone = lowEvidence ? 'neutral' : scoreTone(d.score);
  const segments = distribution(d);
  const total = segments.reduce((s, x) => s + x.count, 0);
  const description = describeSentiment(d);
  const sides = visibleSides(d);
  const allScope = d.ticker === 'ALL';

  return (
    <div className="p-4 space-y-4">
      <p className="sr-only">{description}</p>

      {/* Gauge + readout */}
      <div className="flex flex-col items-center">
        <SentimentGauge score={d.score} lowEvidence={lowEvidence} />
        <div className="-mt-3 text-center" aria-hidden="true">
          <div className={clsx('text-3xl font-bold font-mono', TONE_TEXT[tone])}>{formatScore(d.score)}</div>
          <div className="text-sm text-foreground-muted">{d.scoreLabel}</div>
          <div className="mt-1 flex justify-center gap-3 text-2xs">
            <Trend label="7d" change={d.change7d} />
            <Trend label="30d" change={d.change30d} />
          </div>
        </div>
      </div>

      {/* What it is based on */}
      <p className="text-2xs text-foreground-subtle text-center" aria-hidden="true">
        Based on {d.messageCount} message{d.messageCount === 1 ? '' : 's'} ({d.totalMentions} idea
        {d.totalMentions === 1 ? '' : 's'}) in the last {d.window}. Recent notes count more (half-life{' '}
        {d.halfLifeDays} days).
        {d.stale && d.lastMentionedAt && (
          <span className="block text-status-warning">
            Last note {formatTimeAgo(d.lastMentionedAt)}: the score is fading toward neutral.
          </span>
        )}
      </p>

      {/* Distribution: counts, all four directions, sums to 100% */}
      {total > 0 && (
        <div aria-hidden="true">
          <div className="flex h-2.5 rounded-full overflow-hidden bg-background-hover">
            {segments.map((s) =>
              s.count > 0 ? (
                <div key={s.key} className={SEGMENT_BG[s.key]} style={{ width: `${s.pct}%` }} title={`${s.label}: ${s.count}`} />
              ) : null,
            )}
          </div>
          <ul className="mt-2 grid grid-cols-4 gap-1 text-2xs text-center">
            {segments.map((s) => (
              <li key={s.key}>
                <span className={clsx('inline-block w-2 h-2 rounded-sm mr-1 align-middle', SEGMENT_BG[s.key])} />
                <span className="font-mono text-foreground">{s.count}</span>{' '}
                <span className="text-foreground-subtle">{s.label}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Qais vs everyone else */}
      {sides.length > 0 && (
        <div className="space-y-1 border-t border-border pt-3">
          {sides.map((r) => (
            <SideRow key={r.who} who={r.who} side={r.side} />
          ))}
        </div>
      )}

      {/* What moved it */}
      {d.movers.length > 0 && (
        <div className="border-t border-border pt-3">
          <div className="text-2xs uppercase tracking-wider text-foreground-subtle mb-1.5">
            Moved it most (14 days)
          </div>
          <ul className="space-y-1">
            {d.movers.map((m) => (
              <li key={m.key} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-foreground-muted" title={m.label}>
                  {allScope && m.key !== 'MARKET' ? (
                    <Link href={`/stock/${encodeURIComponent(m.key)}`} className="hover:text-foreground">
                      {m.label}
                    </Link>
                  ) : allScope ? (
                    'Market-wide notes'
                  ) : (
                    m.label
                  )}
                  {allScope && <span className="text-foreground-subtle"> · {m.ideaCount} ideas</span>}
                </span>
                <span className={clsx('font-mono shrink-0', TONE_TEXT[m.points > 0 ? 'bullish' : 'bearish'])}>
                  {m.points > 0 ? '+' : '−'}
                  {Math.abs(m.points).toFixed(1)} pts
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

interface SentimentOverviewProps {
  /** Scope to one ticker; omit for every note. */
  ticker?: string;
  window?: string;
}

export function SentimentOverview({ ticker, window = '30d' }: SentimentOverviewProps = {}) {
  const { data, error, isLoading, isValidating, refresh } = useSentiment(ticker, window);

  if (isLoading) return <SentimentSkeleton />;

  return (
    <CardSpotlight className="card">
      <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">
          Sentiment
          <span className="ml-2 text-xs font-normal text-foreground-subtle">{ticker || 'All notes'}</span>
        </h2>
        {data && latestNoteAt(data) && (
          <span className="text-2xs text-foreground-subtle" title={formatExactDateTime(latestNoteAt(data))}>
            latest note {formatTimeAgo(latestNoteAt(data))}
          </span>
        )}
      </div>

      {error || !data ? (
        <div className="p-6 text-center text-sm text-foreground-muted">
          Sentiment is unavailable right now.{' '}
          <button
            type="button"
            onClick={refresh}
            disabled={isValidating}
            className="underline hover:text-foreground disabled:opacity-60 disabled:no-underline"
          >
            {retryLabel(isValidating)}
          </button>
        </div>
      ) : (
        <Body d={data} />
      )}
    </CardSpotlight>
  );
}
