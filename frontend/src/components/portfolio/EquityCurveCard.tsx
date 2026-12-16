'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import useSWR from 'swr';
import { clsx } from 'clsx';
import { CurveChart } from '@/components/charts/CurveChart';
import { Card, SectionHeading } from '@/components/ui/Card';
import { Change } from '@/components/ui/Change';
import { LoadError } from '@/components/ui/LoadError';
import { RefreshingIndicator } from '@/components/ui/RefreshingIndicator';
import { RollingNumber } from '@/components/ui/RollingNumber';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { useBucket, withBucket } from '@/contexts/BucketContext';
import { usePortfolio } from '@/hooks/usePortfolio';
import { usePrivacy } from '@/hooks/usePrivacy';
import { apiFetcher } from '@/lib/api-fetcher';
import { BUCKET_LABELS } from '@/lib/bucket';
import { worstDip } from '@/lib/dashboard/curve';
import { formatSignedPct } from '@/lib/format';
import type { EquityCurveResponse, ReturnSeriesResponse } from '@/types/api';

type Range = '1W' | '1M' | '3M' | 'YTD' | '1Y' | 'ALL';
type Mode = 'return' | 'value';

const RANGES = [
  { value: '1W', label: '1W', title: 'One week' },
  { value: '1M', label: '1M', title: 'One month' },
  { value: '3M', label: '3M', title: 'Three months' },
  { value: 'YTD', label: 'YTD', title: 'Year to date' },
  { value: '1Y', label: '1Y', title: 'One year' },
  { value: 'ALL', label: 'All', title: 'All time' },
] as const;
const MODES = [
  { value: 'return', label: '%', title: 'Return' },
  { value: 'value', label: '$', title: 'Account value' },
] as const;
const SPAN: Record<Range, string> = {
  '1W': 'over one week', '1M': 'over one month', '3M': 'over three months', YTD: 'this year', '1Y': 'over one year', ALL: 'over all time',
};

const RETURN_NOTE = 'What you hold today, repriced over this period. It is not your account history.';
const VALUE_NOTE = 'Account value from nightly snapshots, with deposits, withdrawals and trades included.';
const LS_MODE = 'equity-curve-mode';
const OPTS = { revalidateOnFocus: false, dedupingInterval: 300_000 };

/** Days for the equity-curve endpoint (7 to 730). */
function rangeToDays(range: Range): number {
  if (range !== 'YTD') return { '1W': 7, '1M': 30, '3M': 90, '1Y': 365, ALL: 730 }[range];
  const now = new Date();
  return Math.min(730, Math.max(7, Math.ceil((now.getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / 86_400_000)));
}

const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const usdShort = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });
const pct = (n: number) => formatSignedPct(n).replace('-', '−');
const pctTick = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Number(Math.abs(n).toFixed(1))}%`;

/**
 * Two views of the portfolio over time. Return: the current holdings repriced
 * over the window, from 0%. Value (owner only): the account's real dollars.
 * Below it, the facts the old page header used to carry.
 */
export function EquityCurveCard() {
  const bucket = useBucket();
  const { isOwner } = usePrivacy();
  const { data: portfolio, error: portfolioError, isValidating } = usePortfolio();
  const [range, setRange] = useState<Range>('3M');
  const [stored, setStored] = useState<Mode>('return');
  // A stored "value" is ignored for anyone but the owner, so the owner-only
  // endpoint is never asked for.
  const mode: Mode = isOwner ? stored : 'return';

  useEffect(() => {
    const saved = localStorage.getItem(LS_MODE);
    if (saved === 'return' || saved === 'value') setStored(saved);
  }, []);
  const switchMode = (next: Mode) => {
    setStored(next);
    localStorage.setItem(LS_MODE, next);
  };

  const ret = useSWR<ReturnSeriesResponse>(mode === 'return' ? withBucket(`/api/portfolio/return-series?period=${range}`, bucket) : null, apiFetcher, OPTS);
  const val = useSWR<EquityCurveResponse>(mode === 'value' ? withBucket(`/api/portfolio/equity-curve?days=${rangeToDays(range)}`, bucket) : null, apiFetcher, OPTS);
  const active = mode === 'return' ? ret : val;

  const points = useMemo(
    () =>
      mode === 'return'
        ? (ret.data?.points ?? []).map((p) => ({ date: p.date, value: p.returnPct }))
        : (val.data?.points ?? []).map((p) => ({ date: p.date, value: p.equity })),
    [mode, ret.data, val.data],
  );
  const first = points[0]?.value;
  const last = points[points.length - 1]?.value;
  const change = mode === 'return' ? ret.data?.periodReturnPct ?? null : first && last !== undefined ? ((last - first) / first) * 100 : null;
  const enough = points.length > 1;
  // In dollars a withdrawal would count as a fall, so the dip is only given for returns.
  const dip = mode === 'return' ? worstDip(points.map((p) => p.value)) : null;
  // keepPreviousData: the last curve stays up, dimmed, while the next range loads.
  const stale = active.isLoading && active.data !== undefined;
  const loading = active.isLoading && active.data === undefined;
  const failed = active.error && active.data === undefined;
  const summary = portfolio?.summary;
  const unpriced = summary?.unpricedCount ?? 0;
  const missing = mode === 'return' ? ret.data?.missing ?? [] : [];

  const held = (summary?.positionsCount ?? 0) > 0;
  const fact = (node: ReactNode) => (summary ? node : portfolioError ? <span className="text-foreground-muted">—</span> : <Wait />);

  return (
    <Card>
      <SectionHeading
        title="Equity curve"
        meta={bucket ? BUCKET_LABELS[bucket] : undefined}
        action={
          <div className="flex gap-2 max-sm:w-full">
            {isOwner && <SegmentedControl label="Show" options={MODES} value={mode} onChange={switchMode} mono />}
            <SegmentedControl label="Period" options={RANGES} value={range} onChange={setRange} mono className="max-sm:flex-1" />
          </div>
        }
      />

      <div className="mb-3 flex h-8 items-baseline gap-2">
        {loading ? (
          <Skeleton.Line className="h-6 w-36 self-center" />
        ) : !failed && enough ? (
          <>
            {mode === 'value' && last !== undefined && <RollingNumber text={usd(last)} className="font-mono text-[22px] font-medium tracking-[-0.03em]" />}
            <Change value={change} live className={mode === 'value' ? 'text-sm' : 'text-[22px] font-medium tracking-[-0.03em]'} />
            <span className="text-[13px] text-foreground-muted">{SPAN[range]}</span>
          </>
        ) : null}
      </div>

      <div className={clsx('h-[230px] sm:h-[276px] transition-opacity duration-state', stale && 'opacity-60')} data-fade>
        {loading ? (
          <Skeleton.Line className="h-full w-full rounded-control" />
        ) : failed ? (
          <LoadError what="the curve" onRetry={() => void active.mutate()} retrying={active.isValidating} className="h-full" />
        ) : !enough ? (
          <div className="flex h-full flex-col items-center justify-center px-4 text-center">
            <p className="text-sm">{mode === 'return' ? 'Not enough price history yet' : 'Not enough snapshots yet'}</p>
            <p className="mt-1 max-w-sm text-[13px] text-foreground-muted">
              {mode === 'return' ? 'The curve needs two trading days of prices for what you hold.' : 'A snapshot is saved each night; the curve starts with the second one.'}
            </p>
          </div>
        ) : (
          <CurveChart
            // A new series draws itself; a refresh of the same one does not.
            key={`${mode}-${mode === 'return' ? ret.data?.period : val.data?.days}-${bucket ?? 'all'}`}
            points={points}
            fromZero={mode === 'return'}
            format={mode === 'return' ? pct : usd}
            formatTick={mode === 'return' ? pctTick : usdShort}
            label={`${mode === 'return' ? 'Return' : 'Account value'} ${SPAN[range]}${change !== null ? `: ${formatSignedPct(change)}` : ''}`}
          />
        )}
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-3 sm:grid-cols-4">
        <Fact name="Today">{fact(<Change value={held ? summary?.dayChangePercent : null} arrow={false} live />)}</Fact>
        <Fact name="Against cost">{fact(<Change value={held ? summary?.unrealizedPLPercent : null} arrow={false} live />)}</Fact>
        <Fact name={mode === 'return' ? 'Worst dip' : 'Period change'}>{loading ? <Wait /> : <Change value={mode === 'return' ? dip : change} arrow={false} />}</Fact>
        <Fact name="Positions">{fact(<span className="font-mono">{summary?.positionsCount}</span>)}</Fact>
      </dl>

      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-xs text-foreground-muted">
        <p>
          {mode === 'return' ? RETURN_NOTE : VALUE_NOTE}
          {missing.length > 0 && ` Without ${missing.join(', ')}.`}
          {unpriced > 0 && ` ${unpriced === 1 ? 'One holding has' : `${unpriced} holdings have`} no price yet and ${unpriced === 1 ? 'is' : 'are'} left out of the returns.`}
        </p>
        {summary && <RefreshingIndicator updating={isValidating} asOf={portfolio?.lastUpdated ?? summary.lastSync} />}
      </div>
    </Card>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[13px] text-foreground-muted">{name}</dt>
      <dd className="min-h-[24px] text-base font-medium">{children}</dd>
    </div>
  );
}

function Wait() {
  return <Skeleton.Line className="my-1 h-4 w-16" />;
}
