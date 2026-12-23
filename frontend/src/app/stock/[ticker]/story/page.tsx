import { redirect } from 'next/navigation';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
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
    <div className="flex h-screen">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <TopBar currentTicker={symbol} />
        <main className="flex-1 overflow-y-auto overflow-x-hidden bg-[#0E1421]">
          <LatestTradeRedirect ticker={symbol} />
        </main>
      </div>
    </div>
  );
}
