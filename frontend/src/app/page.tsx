import { Page } from '@/components/layout/Page';
import { HomeSummary } from '@/components/dashboard/HomeSummary';
import { ResearchFeed } from '@/components/research/ResearchFeed';

export default function ResearchHome() {
  return (
    <Page className="space-y-6">
      <HomeSummary />
      <ResearchFeed />
    </Page>
  );
}
