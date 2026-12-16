'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { BUCKET_LABELS, BUCKET_NAMES, parseBucket, type BucketFilter, type BucketName } from '@/lib/bucket';

/** Labels short enough for six across on a phone. The full name is spoken. */
const SHORT: Record<BucketName, string> = { long_term: 'Long', swing: 'Swing', day: 'Day', retirement: 'IRA', other: 'Other' };

const OPTIONS = [
  { value: 'all' as NonNullable<BucketFilter>, label: 'All', title: 'All buckets' },
  ...BUCKET_NAMES.map((b) => ({ value: b as NonNullable<BucketFilter>, label: SHORT[b], title: BUCKET_LABELS[b] })),
];

/**
 * Picks the strategy bucket on Portfolio pages. The URL is the source of truth
 * (`?bucket=swing`); every bucket-aware hook refetches when it changes.
 * Reads the URL, so render it inside a Suspense boundary (the portfolio layout
 * has one).
 */
export function BucketSwitcher({ className }: { className?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const choose = (next: NonNullable<BucketFilter>) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next === 'all') params.delete('bucket');
    else params.set('bucket', next);
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  return (
    <SegmentedControl
      label="Strategy bucket"
      options={OPTIONS}
      value={parseBucket(searchParams.get('bucket')) ?? 'all'}
      onChange={choose}
      size="md"
      className={className}
    />
  );
}
