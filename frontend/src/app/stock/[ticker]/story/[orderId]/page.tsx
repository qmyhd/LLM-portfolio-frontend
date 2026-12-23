import { redirect } from 'next/navigation';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
import { TradeStoryView } from '@/components/trade-story/TradeStoryView';
import { normalizeTicker } from '@/lib/ticker';
import { storyPath, queryString } from '../story-path';

interface StoryPageProps {
  params: Promise<{ ticker: string; orderId: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default async function TradeStoryPage({ params, searchParams }: StoryPageProps) {
  const { ticker, orderId } = await params;
  const symbol = normalizeTicker(ticker);
  // Next 14 hands params over still percent-encoded
  let id = orderId;
  try {
    id = decodeURIComponent(orderId);
  } catch {
    // keep the raw value; it simply won't match a trade
  }

  // Same clean-URL rule as the stock page: /stock/%24rklb/story/x -> /stock/RKLB/story/x
  if (symbol && storyPath(symbol) !== `/stock/${ticker}/story`) {
    const qs = queryString((await searchParams) ?? {});
    redirect(`${storyPath(symbol)}/${encodeURIComponent(id)}${qs}`);
  }

  return (
    <div className="flex h-screen">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <TopBar currentTicker={symbol} />
        <main className="flex-1 overflow-y-auto overflow-x-hidden bg-[#0E1421]">
          <TradeStoryView ticker={symbol} orderId={id} />
        </main>
      </div>
    </div>
  );
}
