'use client';

import { clsx } from 'clsx';
import { Card, SectionHeading } from '@/components/ui/Card';
import { LoadError } from '@/components/ui/LoadError';
import { Skeleton } from '@/components/ui/Skeleton';
import { TickerLink } from '@/components/ui/TickerLink';
import { SentimentGauge } from '@/components/sentiment/SentimentGauge';
import {
  describeSentiment,
  distribution,
  formatScore,
  latestNoteAt,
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
  mixed: 'bg-level',
  bearish: 'bg-loss',
} as const;

const LOW_EVIDENCE = 0.5;

function SentimentSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton.Line className="mx-auto h-[200px] w-60 rounded-t-full" />
      <Skeleton.Line className="h-12 w-full" />
      <Skeleton.Line className="h-[190px] w-full" />
    </div>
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
    <div className="flex items-center min-h-[26px] justify-between text-[13px]">
      <span className="text-foreground-muted">{who}</span>
      <span>
        <span className={clsx('font-mono', TONE_TEXT[tone])}>{formatScore(side.score)}</span>
        <span className="text-foreground-muted"> {side.label}, {side.ideaCount} ideas</span>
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
    <div className="space-y-4">
      <p className="sr-only">{description}</p>

      {/* Gauge + readout */}
      <div className="flex flex-col items-center">
        <SentimentGauge score={d.score} lowEvidence={lowEvidence} />
        <div className="-mt-3 text-center" aria-hidden="true">
          <div className={clsx('text-[28px] font-medium font-mono tracking-[-0.03em]', TONE_TEXT[tone])}>{formatScore(d.score)}</div>
          <div className="text-sm">{d.scoreLabel}</div>
          <div className="mt-1 flex justify-center gap-3 text-xs">
            <Trend label="7d" change={d.change7d} />
            <Trend label="30d" change={d.change30d} />
          </div>
        </div>
      </div>

      {/* What it is based on */}
      <p className="text-xs text-foreground-muted text-center" aria-hidden="true">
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
          <div className="flex h-2 gap-[3px]">
            {segments.map((s) =>
              s.count > 0 ? (
                <div key={s.key} className={clsx('rounded', SEGMENT_BG[s.key])} style={{ width: `${s.pct}%` }} title={`${s.label}: ${s.count}`} />
              ) : null,
            )}
          </div>
          <ul className="mt-2 grid grid-cols-2 gap-1 text-xs sm:grid-cols-4 sm:text-center">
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
        <div className="space-y-1 border-t border-line pt-3">
          {sides.map((r) => (
            <SideRow key={r.who} who={r.who} side={r.side} />
          ))}
        </div>
      )}

      {/* What moved it */}
      {d.movers.length > 0 && (
        <div className="border-t border-line pt-3">
          <h3 className="mb-1 text-[13px] text-foreground-muted">Moved it most, last 14 days</h3>
          <ul className="space-y-1">
            {d.movers.map((m) => (
              <li key={m.key} className="flex items-center min-h-[30px] justify-between gap-2 text-[13px]">
                <span className="truncate text-foreground-muted" title={m.label}>
                  {allScope && m.key !== 'MARKET' ? (
                    <TickerLink symbol={m.key} />
                  ) : allScope ? (
                    'Market-wide notes'
                  ) : (
                    m.label
                  )}
                  {allScope && <span> {m.ideaCount} ideas</span>}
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
  const latest = data ? latestNoteAt(data) : null;

  return (
    <Card>
      <SectionHeading
        title="Sentiment"
        meta={ticker || 'All notes'}
        action={latest && <span className="text-xs text-foreground-muted" title={formatExactDateTime(latest)}>Latest note {formatTimeAgo(latest)}</span>}
      />
      {isLoading && !data ? <SentimentSkeleton /> : data ? <Body d={data} /> : <LoadError what="sentiment" onRetry={refresh} retrying={isValidating || !error} />}
    </Card>
  );
}
