import { DashboardTop } from '@/components/dashboard/DashboardTop';
import { HomeRail } from '@/components/dashboard/HomeRail';
import { Page } from '@/components/layout/Page';
import { ResearchFeed } from '@/components/research/ResearchFeed';

/**
 * Home. The same opening as Portfolio, then what has been said lately across
 * every ticker, with the movers, weights and sentiment beside it. The manual
 * capture form lives at /ideas.
 */
export default function ResearchHome() {
  return (
    <Page className="space-y-4 md:space-y-5">
      <DashboardTop />
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <ResearchFeed />
        <HomeRail />
      </div>
    </Page>
  );
}
