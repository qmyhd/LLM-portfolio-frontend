'use client';

import { useState } from 'react';
import useSWR from 'swr';
import { clsx } from 'clsx';
import { IdeaRow } from '@/components/ideas/IdeaRow';
import { Card, SectionHeading } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadError } from '@/components/ui/LoadError';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { TickerLink } from '@/components/ui/TickerLink';
import { apiFetcher } from '@/lib/api-fetcher';
import type { FeedResponse } from '@/lib/feed';

const CHANNELS = [
  { value: 'all', label: 'All channels' },
  { value: 'trading', label: 'Trading picks' },
  { value: 'market', label: 'Market news' },
] as const;
const SOURCES = [
  { value: 'all', label: 'All' },
  { value: 'parsed', label: 'Parsed' },
  { value: 'raw', label: 'Raw' },
] as const;
type Channel = (typeof CHANNELS)[number]['value'];
type Source = (typeof SOURCES)[number]['value'];

const FIRST = 10;

/**
 * What has been said lately across every ticker: parsed ideas and, so a stuck
 * parser never leaves the page empty, raw messages too. The filters are local
 * state because the feed is a section of the home page, not a page.
 */
export function ResearchFeed({ limit = 30, days = 30 }: { limit?: number; days?: number }) {
  const [channel, setChannel] = useState<Channel>('all');
  const [source, setSource] = useState<Source>('all');
  const [all, setAll] = useState(false);

  const params = new URLSearchParams({ limit: String(limit), days: String(days) });
  if (channel !== 'all') params.set('channel_type', channel);
  if (source !== 'all') params.set('source', source);
  const { data, error, isLoading, isValidating, mutate } = useSWR<FeedResponse>(`/api/sentiment/feed?${params}`, apiFetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 60_000,
  });
  const items = data?.items ?? [];
  const shown = all ? items : items.slice(0, FIRST);

  return (
    <Card aria-label="Recent ideas">
      <SectionHeading title="Recent ideas" meta={data ? `${data.parsedCount} parsed, ${data.rawCount} raw, last ${days} days` : `Last ${days} days`} />
      <div className="flex flex-wrap gap-2">
        <SegmentedControl label="Channel" options={CHANNELS} value={channel} onChange={setChannel} className="max-sm:w-full" />
        <SegmentedControl label="Source" options={SOURCES} value={source} onChange={setSource} className="max-sm:w-full" />
      </div>

      {/* One line, scrolled sideways, so the list below never moves when it arrives. */}
      <div className="-mx-4 mt-3 flex h-8 items-center gap-4 overflow-x-auto px-4 no-scrollbar sm:-mx-[18px] sm:px-[18px]" aria-label="Talked about lately" role="group">
        {data?.trendingTickers.map((t) => <TickerLink key={t} symbol={t} />)}
      </div>

      <div className={clsx('mt-1 transition-opacity duration-state', isLoading && data && 'opacity-60')} data-fade>
        {!data && !error ? (
          <Skeleton.Rows rows={8} height={96} />
        ) : !data ? (
          <LoadError what="the feed" onRetry={() => void mutate()} retrying={isValidating} />
        ) : items.length === 0 ? (
          <EmptyState title={`Nothing matches in the last ${days} days`} description="Try a wider filter. New Discord messages show up here." />
        ) : (
          <ul>{shown.map((i) => <IdeaRow key={`${i.source}:${i.id}`} item={i} detail />)}</ul>
        )}
      </div>
      {items.length > FIRST && !all && (
        <button type="button" onClick={() => setAll(true)} className="btn-secondary mt-3 w-full">
          Show {items.length - FIRST} more
        </button>
      )}
    </Card>
  );
}
