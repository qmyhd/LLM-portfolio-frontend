'use client';

import dynamic from 'next/dynamic';
import { DashboardTop } from '@/components/dashboard/DashboardTop';
import { MoversCard } from '@/components/dashboard/MoversCard';
import { RecentIdeas } from '@/components/dashboard/RecentIdeas';
import { WhatYouHold } from '@/components/dashboard/WhatYouHold';
import { WhenNear } from '@/components/ui/WhenNear';
import { useBucket } from '@/contexts/BucketContext';
import { usePortfolio } from '@/hooks/usePortfolio';
import { BucketEmptyState } from './BucketEmptyState';
import { EquityCurveCard } from './EquityCurveCard';

// Below the first screen: their code arrives with them.
const HoldingsTable = dynamic(() => import('@/components/dashboard/HoldingsTable').then((m) => m.HoldingsTable), { ssr: false });
const CryptoSection = dynamic(() => import('@/components/dashboard/CryptoSection').then((m) => m.CryptoSection), { ssr: false });
const SentimentOverview = dynamic(() => import('@/components/dashboard/SentimentOverview').then((m) => m.SentimentOverview), { ssr: false });
const PortfolioRiskCard = dynamic(() => import('@/components/dashboard/PortfolioRiskCard').then((m) => m.PortfolioRiskCard), { ssr: false });
const TradeRecap = dynamic(() => import('@/components/dashboard/TradeRecap').then((m) => m.TradeRecap), { ssr: false });

const TWO = 'grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]';

/**
 * The /portfolio overview. A bucket with nothing in it gets one explanation
 * instead of a page of empty cards; a failed request is not "empty", and each
 * card shows its own error.
 */
export function PortfolioBody() {
  const { data, error } = usePortfolio();
  const bucket = useBucket();
  if (bucket !== null && !error && data !== undefined && data.positions.length === 0) return <BucketEmptyState />;

  return (
    <>
      <DashboardTop />
      <div className={`${TWO} lg:!items-stretch`}>
        <EquityCurveCard />
        <MoversCard rows={8} />
      </div>
      <RecentIdeas />
      <div className={TWO}>
        <div className="min-w-0 space-y-4">
          <WhatYouHold />
          <WhenNear height={720}>
            <div className="space-y-4">
              <HoldingsTable />
              <CryptoSection />
            </div>
          </WhenNear>
        </div>
        <div className="min-w-0 space-y-4">
          <WhenNear height={560}><SentimentOverview /></WhenNear>
          <WhenNear height={300}><PortfolioRiskCard /></WhenNear>
        </div>
      </div>
      <WhenNear height={520}><TradeRecap /></WhenNear>
    </>
  );
}
