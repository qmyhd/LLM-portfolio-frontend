'use client';

import { useMemo } from 'react';
import { clsx } from 'clsx';
import { Card, SectionHeading } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadError } from '@/components/ui/LoadError';
import { SplitMeter } from '@/components/ui/Meter';
import { Skeleton } from '@/components/ui/Skeleton';
import { TickerLink } from '@/components/ui/TickerLink';
import { usePortfolio } from '@/hooks/usePortfolio';
import { allocation, type Slice } from '@/lib/dashboard/allocation';
import { guestWeightText } from '@/lib/holdings-view';

const FILLS = ['bg-up', 'bg-cyan', 'bg-level', 'bg-amber', 'bg-note', 'bg-white/70'];
const fill = (s: Slice, i: number) => (s.symbol ? FILLS[i] : 'bg-white/30');
const nameOf = (s: Slice) => s.symbol ?? `${s.count} others`;

/** The shape of the portfolio: the five biggest holdings and the rest, by the server's own weights. */
export function WhatYouHold() {
  const { data, error, isLoading, isValidating, refresh } = usePortfolio();
  const slices = useMemo(() => allocation(data?.positions ?? []), [data?.positions]);
  const count = data?.summary.positionsCount ?? 0;

  return (
    <Card>
      <SectionHeading title="What you hold" meta={count > 0 ? `${count} ${count === 1 ? 'position' : 'positions'}` : undefined} />
      {isLoading && !data ? (
        <>
          <Skeleton.Line className="h-[22px] w-full" />
          <Skeleton.Line className="mt-4 h-[92px] w-full sm:h-[60px]" />
        </>
      ) : error && !data ? (
        <LoadError what="your holdings" onRetry={refresh} retrying={isValidating} className="min-h-[98px] py-0" />
      ) : slices.length === 0 ? (
        <EmptyState title="No holdings yet" className="min-h-[98px] py-0" />
      ) : (
        <>
          <SplitMeter
            className="h-[22px]"
            label={slices.map((s) => `${nameOf(s)} ${guestWeightText(s.pct)}`).join(', ')}
            parts={slices.map((s, i) => ({ key: s.key, value: s.pct, fill: fill(s, i), title: `${nameOf(s)} ${guestWeightText(s.pct)}` }))}
          />
          <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(min(45%,160px),1fr))] gap-x-5 gap-y-1">
            {slices.map((s, i) => (
              <li key={s.key} className="flex min-h-[28px] items-center gap-2 text-sm">
                <span aria-hidden="true" className={clsx('h-2.5 w-2.5 shrink-0 rounded-[3px]', fill(s, i))} />
                {s.symbol ? (
                  <TickerLink symbol={s.symbol} className="font-mono font-semibold hover:underline">{s.symbol}</TickerLink>
                ) : (
                  <span className="whitespace-nowrap text-foreground-muted">{nameOf(s)}</span>
                )}
                <span className="ml-auto font-mono text-foreground-muted">{guestWeightText(s.pct)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
