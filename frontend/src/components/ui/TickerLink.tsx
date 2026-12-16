'use client';

import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useBucket } from '@/contexts/BucketContext';
import { usePrefetchStock } from '@/hooks/usePrefetchStock';
import { stockHref } from '@/lib/bucket';
import { AppLink } from './AppLink';

interface TickerLinkProps {
  symbol: string;
  /** Defaults to the symbol itself. Pass children to make a whole row the link. */
  children?: ReactNode;
  className?: string;
  title?: string;
}

/**
 * A ticker, linked to its stock page. Cyan mono by default; with children it
 * adds no style of its own. Keeps the active bucket and gets the page ready on
 * hover, focus or touch.
 */
export function TickerLink({ symbol, children, className, title }: TickerLinkProps) {
  const bucket = useBucket();
  const warm = usePrefetchStock(symbol, bucket);
  return (
    <AppLink
      href={stockHref(symbol, bucket)}
      prefetch={false}
      title={title}
      className={clsx('press', children === undefined && 'font-mono text-sm font-semibold text-cyan hover:underline', className)}
      {...warm}
    >
      {children ?? symbol}
    </AppLink>
  );
}
