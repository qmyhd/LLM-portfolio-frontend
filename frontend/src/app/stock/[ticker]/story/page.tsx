import { redirect } from 'next/navigation';
import { Page } from '@/components/layout/Page';
import { LatestTradeRedirect } from '@/components/trade-story/LatestTradeRedirect';
import { normalizeTicker } from '@/lib/ticker';
import { storyPath, queryString } from './story-path';

interface StoryIndexProps {
  params: Promise<{ ticker: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

/** /stock/{ticker}/story: open the latest in-scope trade, or say there are none. */
export default async function TradeStoryIndex({ params, searchParams }: StoryIndexProps) {
  const { ticker } = await params;
  const symbol = normalizeTicker(ticker);

  if (symbol && storyPath(symbol) !== `/stock/${ticker}/story`) {
    redirect(`${storyPath(symbol)}${queryString((await searchParams) ?? {})}`);
  }

  return (
    <Page width="full">
      <LatestTradeRedirect ticker={symbol} />
    </Page>
  );
}
