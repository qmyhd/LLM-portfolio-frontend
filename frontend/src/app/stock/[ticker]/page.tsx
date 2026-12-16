import { Page } from '@/components/layout/Page';
import { StockHubContent } from '@/components/stock/StockHubContent';
import { redirect } from 'next/navigation';
import { normalizeTicker } from '@/lib/ticker';
import { stockHref, parseBucket } from '@/lib/bucket';

interface StockPageProps {
  params: Promise<{ ticker: string }>;
  searchParams?: Promise<{ bucket?: string | string[] }>;
}

export default async function StockPage({ params, searchParams }: StockPageProps) {
  const { ticker } = await params;
  const normalizedTicker = normalizeTicker(ticker);

  // Old links and cashtags (/stock/%24CRWV, /stock/$crwv) land on the clean
  // URL. Compared as paths so an encoded character that belongs in the
  // symbol can't cause a redirect loop.
  if (normalizedTicker && stockHref(normalizedTicker, null) !== `/stock/${ticker}`) {
    const sp = (await searchParams) ?? {};
    const rawBucket = Array.isArray(sp.bucket) ? sp.bucket[0] : sp.bucket;
    redirect(stockHref(normalizedTicker, parseBucket(rawBucket ?? null)));
  }

  return (
    <Page width="full">
      <StockHubContent ticker={normalizedTicker} />
    </Page>
  );
}

// Generate static params for popular tickers (optional optimization)
export async function generateStaticParams() {
  return [
    { ticker: 'AAPL' },
    { ticker: 'MSFT' },
    { ticker: 'GOOGL' },
    { ticker: 'NVDA' },
    { ticker: 'TSLA' },
  ];
}
