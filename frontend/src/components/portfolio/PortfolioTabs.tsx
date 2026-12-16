'use client';

import { usePathname } from 'next/navigation';
import { SegmentedLinks } from '@/components/ui/SegmentedControl';
import { withBucket } from '@/contexts/BucketContext';
import type { BucketName } from '@/lib/bucket';
import { PORTFOLIO_TABS, isActive } from '@/lib/nav';

/** Overview, Positions, Orders, Activity. Moving between them keeps the chosen bucket. */
export function PortfolioTabs({ bucket }: { bucket: BucketName | null }) {
  const pathname = usePathname();
  return (
    <SegmentedLinks
      label="Portfolio pages"
      current={PORTFOLIO_TABS.findIndex((t) => isActive(t, pathname))}
      links={PORTFOLIO_TABS.map((t) => ({ label: t.name, href: withBucket(t.href, bucket) }))}
      className="w-full md:w-auto"
    />
  );
}
