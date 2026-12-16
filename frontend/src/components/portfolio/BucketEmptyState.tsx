'use client';

import { BriefcaseIcon } from '@heroicons/react/24/outline';
import { AppLink } from '@/components/ui/AppLink';
import { useBucket } from '@/contexts/BucketContext';
import { BUCKET_LABELS } from '@/lib/bucket';

/**
 * Single, friendly empty state for a bucket with zero accounts/positions.
 *
 * Used in place of the stacked widget grid on `/portfolio` when the
 * active bucket has nothing to show — previously the page rendered four
 * separate "No data" cards from TradeRecap, HoldingsTable, TopMovers,
 * and DailyMoversTable side-by-side, which felt like the page was
 * broken. This is a single intentional empty state instead.
 */
export function BucketEmptyState() {
  const bucket = useBucket();
  const label = bucket ? BUCKET_LABELS[bucket] : 'this bucket';

  return (
    <div className="card mx-auto max-w-xl p-8 text-center">
      <BriefcaseIcon className="mx-auto mb-3 h-8 w-8 text-foreground-subtle" aria-hidden="true" />
      <h1 className="text-[17px] font-semibold">Nothing in {label} yet</h1>
      <p className="mx-auto mt-2 max-w-md text-sm text-foreground-muted">
        No account is assigned to this bucket. Assign one in Settings and its positions, trades and curve show up here.
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        <AppLink href="/settings" className="btn-primary press">Open settings</AppLink>
        <AppLink href="/portfolio" className="btn-ghost press">Show all buckets</AppLink>
      </div>
    </div>
  );
}
