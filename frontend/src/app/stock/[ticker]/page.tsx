import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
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
    <div className="flex h-screen">
      {/* Sidebar navigation */}
      <Sidebar />
      
      {/* Main content area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top bar with search */}
        <TopBar currentTicker={normalizedTicker} />
        
        {/* Stock hub content - three column layout */}
        <StockHubContent ticker={normalizedTicker} />
      </div>
    </div>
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
