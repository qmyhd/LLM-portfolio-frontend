import { redirect } from 'next/navigation';
import { Page } from '@/components/layout/Page';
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
    <Page width="full">
      <TradeStoryView ticker={symbol} orderId={id} />
    </Page>
  );
}
