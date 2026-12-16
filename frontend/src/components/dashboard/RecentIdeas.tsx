'use client';

import useSWR from 'swr';
import { IdeaRow } from '@/components/ideas/IdeaRow';
import { AppLink } from '@/components/ui/AppLink';
import { Card, SectionHeading } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadError } from '@/components/ui/LoadError';
import { Skeleton } from '@/components/ui/Skeleton';
import { apiFetcher } from '@/lib/api-fetcher';
import type { FeedResponse } from '@/lib/feed';

const COUNT = 4;

/** The latest parsed ideas with their price levels. The full feed is on Research. */
export function RecentIdeas() {
  const { data, error, isValidating, mutate } = useSWR<FeedResponse>(`/api/sentiment/feed?limit=${COUNT}&days=30&source=parsed`, apiFetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 60_000,
  });
  return (
    <Card>
      <SectionHeading title="Recent ideas" action={<AppLink href="/" className="press flex min-h-[36px] items-center text-[13px] font-medium text-cyan hover:underline max-md:min-h-[44px]">All ideas</AppLink>} />
      {!data && !error ? (
        <Skeleton.Rows rows={COUNT} height={56} />
      ) : !data ? (
        <LoadError what="the ideas" onRetry={() => void mutate()} retrying={isValidating} />
      ) : data.items.length === 0 ? (
        <EmptyState title="No ideas in the last 30 days" description="Trading notes from Discord show up here once they are parsed." />
      ) : (
        <ul className="-mt-2">{data.items.map((i) => <IdeaRow key={i.id} item={i} />)}</ul>
      )}
    </Card>
  );
}
