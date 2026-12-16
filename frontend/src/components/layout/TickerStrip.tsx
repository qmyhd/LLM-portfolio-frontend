'use client';

import { useMemo, type ReactNode } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { BucketProvider } from '@/contexts/BucketContext';
import { Change } from '@/components/ui/Change';
import { TickerLink } from '@/components/ui/TickerLink';
import { usePortfolio } from '@/hooks/usePortfolio';
import { parseBucket } from '@/lib/bucket';
import { formatPrice } from '@/lib/format';
import { stripItems } from '@/lib/dashboard/movers';

/** The strip's fixed-height bar. Always drawn, so nothing moves when prices land. */
export function StripFrame({ children }: { children?: ReactNode }) {
  return (
    <div className="surface h-[34px] overflow-x-auto bg-[rgb(var(--c-header)/0.5)] no-scrollbar" aria-label="Your holdings today" role="region">
      <div className="flex h-full items-center gap-6 whitespace-nowrap px-4 text-[13px] md:px-6">{children}</div>
    </div>
  );
}

/** Your own holdings, biggest move of the day first. Follows the bucket on Portfolio and stock pages. */
export function TickerStrip() {
  const pathname = usePathname();
  const params = useSearchParams();
  const scoped = pathname.startsWith('/portfolio') || pathname.startsWith('/stock');
  return (
    <BucketProvider bucket={scoped ? parseBucket(params.get('bucket')) : null}>
      <Strip />
    </BucketProvider>
  );
}

function Strip() {
  // Pages that show the portfolio poll it every minute; this alone need not.
  const { data } = usePortfolio({ refreshInterval: 300_000 });
  const items = useMemo(() => stripItems(data?.positions ?? []), [data?.positions]);
  return (
    <StripFrame>
      {items.map((p) => (
        <TickerLink key={p.symbol} symbol={p.symbol} title={`${p.companyName || p.symbol}, ${formatPrice(p.currentPrice)}`} className="flex h-full items-center gap-1.5">
          <span className="font-mono font-semibold text-cyan">{p.symbol}</span>
          <Change value={p.dayChangePercent} decimals={1} />
        </TickerLink>
      ))}
    </StripFrame>
  );
}
