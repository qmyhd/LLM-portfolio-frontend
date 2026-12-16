import { Page } from '@/components/layout/Page';
import { ActivityFeed } from '@/components/activity/ActivityFeed';

export default function ActivityPage() {
  return (
    <Page width="read" className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Activity</h1>
        <p className="text-sm text-foreground-muted mt-1">
          Trade history, dividends, and fees
        </p>
      </div>

      <ActivityFeed />
    </Page>
  );
}
