'use client';

import { useState, useEffect } from 'react';
import useSWR from 'swr';
import { BanknotesIcon } from '@heroicons/react/24/outline';
import type { Position, StockProfileCurrent } from '@/types/api';
import { signTextClass } from '@/lib/holdings-view';
import { positionCardModel } from '@/lib/stock-view';
import { useBucket, withBucket } from '@/contexts/BucketContext';
import { usePrivacy } from '@/hooks/usePrivacy';

interface RobinhoodPositionCardProps {
  ticker: string;
}

interface PortfolioRows {
  positions: Position[];
  totalEquity: number | null;
}

// Same key and fetcher as StockMetrics, so SWR shares one request.
const profileFetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error(`Failed to fetch: ${r.status}`);
    return r.json();
  });

export function RobinhoodPositionCard({ ticker }: RobinhoodPositionCardProps) {
  const [rows, setRows] = useState<PortfolioRows | null>(null);
  const [loading, setLoading] = useState(true);
  const bucket = useBucket();
  const { hideSizes, isOwner } = usePrivacy();
  const positionLabel = isOwner ? 'Your Position' : 'Position';
  const { data: profile, error: profileError } = useSWR<StockProfileCurrent>(
    withBucket(`/api/stocks/${ticker}`, bucket),
    profileFetcher,
    { revalidateOnFocus: false, dedupingInterval: 30000 },
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const fetchData = async () => {
      try {
        const res = await fetch(withBucket('/api/portfolio', bucket));
        if (cancelled) return;
        if (!res.ok) { setRows(null); return; }
        const data = await res.json();
        if (cancelled) return;
        const positions: Position[] = (data.positions || []).filter(
          (p: Position) => p.symbol === ticker,
        );
        if (positions.length === 0) { setRows(null); return; }
        setRows({ positions, totalEquity: data.summary?.totalEquity ?? null });
      } catch {
        if (!cancelled) setRows(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchData();
    return () => {
      cancelled = true;
    };
  }, [ticker, bucket]);

  if (loading) {
    return (
      <div className="card p-4 animate-pulse">
        <div className="skeleton h-4 w-24 mb-3 rounded" />
        <div className="skeleton h-6 w-32 mb-2 rounded" />
        <div className="skeleton h-3 w-full rounded" />
      </div>
    );
  }

  const model = positionCardModel({
    positions: rows?.positions ?? [],
    totalEquity: rows?.totalEquity ?? null,
    profile,
    profileState: profile ? 'ready' : profileError ? 'error' : 'loading',
    hideSizes,
  });

  if (model.kind === 'loading') {
    return (
      <div className="card p-4 animate-pulse">
        <div className="skeleton h-4 w-24 mb-3 rounded" />
        <div className="skeleton h-6 w-32 mb-2 rounded" />
        <div className="skeleton h-3 w-full rounded" />
      </div>
    );
  }

  // Can't tell whether it is held: say nothing rather than "No position".
  if (model.kind === 'unknown') return null;

  if (model.kind === 'none') {
    return (
      <div className="card p-4">
        <div className="flex items-center gap-2 text-foreground-muted mb-2">
          <BanknotesIcon className="h-4 w-4" />
          <span className="text-sm font-medium">{positionLabel}</span>
        </div>
        <p className="text-sm text-foreground-muted">No position in {ticker}</p>
      </div>
    );
  }

  return (
    <div className="card p-4">
      {/* Header */}
      <div className="flex items-center gap-2 text-foreground-muted mb-3">
        <BanknotesIcon className="h-4 w-4" />
        <span className="text-xs font-semibold uppercase tracking-wider">{positionLabel}</span>
      </div>

      {/* Hero: Total Return % */}
      <div className="text-center mb-4 py-2">
        <p className={`text-2xl font-bold font-mono tabular-nums ${signTextClass(model.heroSign)}`}>
          {model.heroArrow ? `${model.heroArrow} ` : ''}{model.heroText}
        </p>
        <p className="text-xs text-foreground-muted mt-0.5">Total return</p>
      </div>

      {/* Stats grid (no $ totals; avg cost kept as a factual price).
          Shares appear only when the server sent them (owner). */}
      <div className="grid grid-cols-2 gap-px bg-border rounded-lg overflow-hidden mb-3">
        {model.sharesText !== null && (
          <div className="bg-background p-3">
            <p className="text-lg font-bold font-mono tabular-nums">{model.sharesText}</p>
            <p className="text-xs text-foreground-muted mt-0.5">Shares</p>
          </div>
        )}
        <div className="bg-background p-3">
          <p className={`text-lg font-bold font-mono tabular-nums ${signTextClass(model.todaySign)}`}>
            {model.todayText}
          </p>
          <p className="text-xs text-foreground-muted mt-0.5">Today</p>
        </div>
        <div className="bg-background p-3">
          <p className="text-lg font-bold font-mono tabular-nums">{model.avgCostText}</p>
          <p className="text-xs text-foreground-muted mt-0.5">Avg Cost</p>
        </div>
        <div className="bg-background p-3">
          <p className={`text-lg font-bold font-mono tabular-nums ${model.weightKnown ? '' : 'text-foreground-muted'}`}>
            {model.weightText}
          </p>
          <p className="text-xs text-foreground-muted mt-0.5">Portfolio</p>
        </div>
      </div>

      {/* Per-account breakdown (owner, several accounts) — shares only, no $. */}
      {model.accounts.length > 0 && (
        <div className="pt-3 mt-3 border-t border-border">
          <p className="text-xs text-foreground-muted mb-2">Accounts</p>
          <div className="space-y-1.5">
            {model.accounts.map((acct, i) => (
              <div key={`${acct.name}-${i}`} className="flex items-center justify-between text-xs">
                <span className="text-foreground-muted truncate max-w-[120px]" title={acct.name}>
                  {acct.name.length > 8 ? `${acct.name.slice(0, 8)}…` : acct.name}
                </span>
                <span className="font-mono tabular-nums text-foreground-muted">
                  {acct.sharesText} sh
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
