'use client';

import dynamic from 'next/dynamic';
import { WhenNear } from '@/components/ui/WhenNear';
import { MoversCard } from './MoversCard';
import { WhatYouHold } from './WhatYouHold';

const SentimentOverview = dynamic(() => import('./SentimentOverview').then((m) => m.SentimentOverview), { ssr: false });

/** Beside the feed on desktop, under it on phones. */
export function HomeRail() {
  return (
    <div className="min-w-0 space-y-4">
      <MoversCard />
      <WhatYouHold />
      <WhenNear height={560}><SentimentOverview /></WhenNear>
    </div>
  );
}
