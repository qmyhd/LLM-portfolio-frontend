import { Suspense } from 'react';
import { Page } from '@/components/layout/Page';
import { ConnectionBanner } from '@/components/dashboard/ConnectionBanner';
import { DebugOverlay } from '@/components/dashboard/DebugOverlay';
import { ReconPanel } from '@/components/dashboard/ReconPanel';
import { RobinhoodHeader } from '@/components/dashboard/RobinhoodHeader';
import { PortfolioBody } from '@/components/portfolio/PortfolioBody';

export default function PortfolioLandingPage() {
  return (
    <Page className="space-y-6">
      <ConnectionBanner />
      <DebugOverlay />
      <Suspense fallback={null}>
        <ReconPanel />
      </Suspense>
      <RobinhoodHeader />
      <PortfolioBody />
    </Page>
  );
}
