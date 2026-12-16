import { Suspense } from 'react';
import { ConnectionBanner } from '@/components/dashboard/ConnectionBanner';
import { DebugOverlay } from '@/components/dashboard/DebugOverlay';
import { ReconPanel } from '@/components/dashboard/ReconPanel';
import { Page } from '@/components/layout/Page';
import { PortfolioBody } from '@/components/portfolio/PortfolioBody';

export default function PortfolioLandingPage() {
  return (
    <Page className="space-y-4 md:space-y-5">
      <ConnectionBanner />
      <DebugOverlay />
      <Suspense fallback={null}>
        <ReconPanel />
      </Suspense>
      <PortfolioBody />
    </Page>
  );
}
