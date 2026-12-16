'use client';

import { Suspense, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { BucketSwitcher } from '@/components/portfolio/BucketSwitcher';
import { PortfolioTabs } from '@/components/portfolio/PortfolioTabs';
import { BucketProvider } from '@/contexts/BucketContext';
import { parseBucket } from '@/lib/bucket';

const BAR = 'mx-auto flex w-full max-w-[1180px] flex-col gap-3 px-4 pt-4 md:min-h-[58px] md:flex-row md:items-center md:justify-between md:px-5 md:pt-5';

/**
 * Wraps every /portfolio page: the sub-tabs and bucket switch stay in place
 * while the page under them changes, and the bucket from the URL
 * (`?bucket=long_term`) reaches every hook through BucketContext.
 */
function WithBucket({ children }: { children: ReactNode }) {
  const bucket = parseBucket(useSearchParams().get('bucket'));
  return (
    <BucketProvider bucket={bucket}>
      <div className={BAR}>
        <PortfolioTabs bucket={bucket} />
        <BucketSwitcher />
      </div>
      {children}
    </BucketProvider>
  );
}

export default function PortfolioLayout({ children }: { children: ReactNode }) {
  // useSearchParams suspends in the static HTML. The fallback draws the bar but
  // not the page: a page outside BucketProvider would fetch with no bucket and
  // flash the wrong numbers.
  return (
    <Suspense
      fallback={
        <div className={BAR}>
          <PortfolioTabs bucket={null} />
          <div className="h-[44px] md:h-[38px]" />
        </div>
      }
    >
      <WithBucket>{children}</WithBucket>
    </Suspense>
  );
}
