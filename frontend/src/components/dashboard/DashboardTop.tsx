'use client';

import useSWR from 'swr';
import { PencilSquareIcon } from '@heroicons/react/24/outline';
import { describeSentiment, distribution, formatScore, latestNoteAt, scoreTone, trendArrow } from '@/components/sentiment/gauge';
import { PageHeader } from '@/components/layout/Page';
import { AppLink } from '@/components/ui/AppLink';
import { StatCard } from '@/components/ui/Card';
import { Change } from '@/components/ui/Change';
import { ScaleMeter, SplitMeter } from '@/components/ui/Meter';
import { MiniSparkline } from '@/components/ui/MiniSparkline';
import { RollingNumber } from '@/components/ui/RollingNumber';
import { Skeleton } from '@/components/ui/Skeleton';
import { useBucket, withBucket } from '@/contexts/BucketContext';
import { useMovers } from '@/hooks/useMovers';
import { usePortfolio } from '@/hooks/usePortfolio';
import { usePrivacy } from '@/hooks/usePrivacy';
import { useSentiment } from '@/hooks/useSentiment';
import { useSparklines } from '@/hooks/useSparklines';
import { apiFetcher } from '@/lib/api-fetcher';
import { stockHref } from '@/lib/bucket';
import { headline, spokenName } from '@/lib/dashboard/headline';
import { topMover } from '@/lib/dashboard/movers';
import { formatTimeAgo } from '@/lib/format';
import { COMPANY_NAMES } from '@/lib/mappers';
import type { ReturnSeriesResponse } from '@/types/api';
import type { ParsedIdeasListResponse } from '@/types/ideas';

/** Enough to draw the bullish/bearish split; the count itself is the server's total. */
const REVIEW_SAMPLE = 50;
const FAILED = "Couldn't load this";
const DASH = <span className="text-foreground-muted">—</span>;

interface Query {
  data?: unknown;
  error?: unknown;
}
const settled = (q: Query) => q.data !== undefined || q.error !== undefined;
const word = (text: string) => <span className="font-sans text-[0.8em] tracking-normal">{text}</span>;

/** The opening of the dashboard: one sentence, then four numbers. Used on / and /portfolio. */
export function DashboardTop() {
  const bucket = useBucket();
  const { isOwner, canWrite, role } = usePrivacy();
  const portfolio = usePortfolio();
  const movers = useMovers({ limit: 1 });
  const sentiment = useSentiment();
  const { sparklinesMap } = useSparklines('1M');
  const series = useSWR<ReturnSeriesResponse>(withBucket('/api/portfolio/return-series?period=ALL', bucket), apiFetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 300_000,
  });
  // Only the owner can review, so only the owner asks.
  const review = useSWR<ParsedIdeasListResponse>(isOwner ? `/api/parsed-ideas?review_status=unreviewed&limit=${REVIEW_SAMPLE}` : null, apiFetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 120_000,
  });

  const summary = portfolio.data?.summary;
  const held = (summary?.positionsCount ?? 0) > 0;
  const total = held ? series.data?.periodReturnPct ?? null : null;
  const mover = topMover(movers.data);
  const moverName = mover && spokenName(portfolio.data?.positions.find((p) => p.symbol === mover.symbol)?.companyName || COMPANY_NAMES[mover.symbol], mover.symbol);

  const ready = role !== undefined && settled(portfolio) && settled(movers) && (!isOwner || settled(review));
  const sentence = headline({
    toReview: isOwner ? review.data?.total ?? null : null,
    mover: mover?.today && mover.pct !== null && moverName ? { name: moverName, pct: mover.pct } : null,
    dayPct: held ? summary?.dayChangePercent ?? null : null,
  });

  const s = sentiment.data;
  const tone = scoreTone(s?.score);

  return (
    <>
      <PageHeader
        // A fixed three lines on phones and two on desktop, so the cards below never move.
        title={<span className="flex min-h-[3.75em] items-end md:min-h-[2.5em]">{ready ? <span>{sentence}</span> : <Skeleton.Line className="h-[1.1em] w-[15em] max-w-full" />}</span>}
        action={
          <AppLink href="/ideas" className="btn-secondary press">
            <PencilSquareIcon className="h-4 w-4" aria-hidden="true" />
            {canWrite ? 'Log an idea' : 'Browse ideas'}
          </AppLink>
        }
      />

      <section aria-label="At a glance" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-[1.35fr_1fr_1fr_1fr]">
        <StatCard
          lead
          className="col-span-2 lg:col-span-1"
          href="/portfolio"
          label="Return on what you hold"
          tint={total !== null && total < 0 ? 'down' : 'up'}
          loading={!settled(series) || !settled(portfolio)}
          value={total === null ? DASH : <Change value={total} decimals={1} arrow={false} live />}
          foot={
            (series.error && !series.data) || (portfolio.error && !summary) ? FAILED
              : !held ? 'No holdings yet'
                : <>Today <Change value={summary?.dayChangePercent} decimals={1} live /></>
          }
        />
        <StatCard
          href={mover ? stockHref(mover.symbol, bucket) : '/portfolio'}
          label={mover && !mover.today ? 'Best since purchase' : 'Top mover'}
          tint="cyan"
          loading={!settled(movers)}
          value={mover ? <><span className="text-cyan">{mover.symbol}</span> <Change value={mover.pct} decimals={1} arrow={false} live /></> : DASH}
          visual={<span className="block h-[30px]">{mover && <MiniSparkline data={sparklinesMap[mover.symbol] ?? []} width={160} height={30} className="h-full w-full" />}</span>}
          foot={movers.error && !movers.data ? FAILED : mover ? 'Price, last month' : 'No moves to show'}
        />
        {role === undefined || isOwner ? <ReviewCard query={review} /> : <IdeasCard query={sentiment} />}
        <StatCard
          className="max-lg:col-span-2"
          label="Sentiment, two-week"
          tint="note"
          loading={!settled(sentiment)}
          value={
            s?.score == null ? DASH : (
              <span className={tone === 'bullish' ? 'text-up' : tone === 'bearish' ? 'text-down' : 'text-amber'}>
                <RollingNumber text={formatScore(s.score)} /> {word(s.scoreLabel)}
              </span>
            )
          }
          visual={<ScaleMeter value={s?.score ?? null} label={s ? describeSentiment(s) : 'No sentiment score'} className="mt-3" />}
          foot={sentiment.error && !s ? FAILED : s?.score == null ? 'No notes to score yet' : s.stale ? `Last note ${formatTimeAgo(latestNoteAt(s))}` : weekly(s.change7d)}
        />
      </section>
    </>
  );
}

function weekly(change: number | null): string {
  const t = trendArrow(change).text;
  return t === 'no earlier data' ? 'No score from last week' : `${t.charAt(0).toUpperCase()}${t.slice(1)} this week`;
}

/** Bullish, neutral and bearish as one bar and one phrase. Mixed counts as neutral. */
function split(bull: number, neutral: number, bear: number) {
  const text = `${bull} bullish, ${neutral} neutral, ${bear} bearish`;
  const bar = (
    <SplitMeter
      className="mt-3 h-2"
      label={text}
      parts={[{ key: 'bull', value: bull, tone: 'up' }, { key: 'neutral', value: neutral, tone: 'amber' }, { key: 'bear', value: bear, tone: 'down' }]}
    />
  );
  return { text, bar };
}

function ReviewCard({ query: { data, error } }: { query: { data?: ParsedIdeasListResponse; error?: unknown } }) {
  const items = data?.items ?? [];
  const count = (...of: string[]) => items.filter((i) => of.includes(i.direction ?? '')).length;
  const { text, bar } = split(count('bullish'), count('neutral', 'mixed'), count('bearish'));
  const total = data?.total ?? 0;
  return (
    <StatCard
      href="/timeline"
      label="To review"
      tint="amber"
      loading={data === undefined && !error}
      value={data ? <span className="text-amber"><RollingNumber text={total.toLocaleString('en-US')} /> {word(total === 1 ? 'idea' : 'ideas')}</span> : DASH}
      visual={bar}
      foot={!data ? FAILED : total === 0 ? 'All caught up' : total > items.length ? `Newest ${items.length}: ${text}` : text}
    />
  );
}

/** What everyone but the owner sees in the review card's place, from the sentiment request already made. */
function IdeasCard({ query: { data, error } }: { query: ReturnType<typeof useSentiment> }) {
  const parts = data ? distribution(data) : [];
  const n = (key: string) => parts.find((p) => p.key === key)?.count ?? 0;
  const { text, bar } = split(n('bullish'), n('neutral') + n('mixed'), n('bearish'));
  return (
    <StatCard
      href="/ideas"
      label="Ideas, last 30 days"
      tint="amber"
      loading={!data && !error}
      value={data ? <span className="text-amber">{data.totalMentions} {word(data.totalMentions === 1 ? 'idea' : 'ideas')}</span> : DASH}
      visual={bar}
      foot={!data ? FAILED : data.totalMentions === 0 ? 'None yet' : text}
    />
  );
}
