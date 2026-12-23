'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { clsx } from 'clsx';
import {
  ChevronUpIcon,
  ChevronDownIcon,
  ArrowPathIcon,
} from '@heroicons/react/24/outline';
import { usePortfolio, useSparklines } from '@/hooks';
import { usePrivacy } from '@/hooks/usePrivacy';
import { useBucket } from '@/contexts/BucketContext';
import { stockHref } from '@/lib/bucket';
import { AssetBadge } from '@/components/ui/AssetBadge';
import {
  isColumnHidden,
  isSortKey,
  resolveSort,
  signBgClass,
  signTextClass,
  sortRows,
  toHoldingRow,
  type SortDir,
  type SortKey,
} from '@/lib/holdings-view';
import { CardSpotlight } from '@/components/ui/CardSpotlight';
import { MiniSparkline } from '@/components/ui/MiniSparkline';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type AssetFilter = 'all' | 'equity' | 'etf';

const PAGE_SIZE = 10;
const LS_SORT_KEY = 'holdings-sort-key';
const LS_SORT_DIR = 'holdings-sort-dir';
const LS_FILTER = 'holdings-filter';

// ---------------------------------------------------------------------------
// Column definitions
// ---------------------------------------------------------------------------

interface ColumnDef {
  key: SortKey;
  label: string;
  shortLabel?: string;
  align: 'left' | 'right';
  /** Tailwind classes to hide on smaller breakpoints */
  hideClass?: string;
  sortable: boolean;
}

const COLUMNS: ColumnDef[] = [
  { key: 'symbol', label: 'Symbol', align: 'left', sortable: true },
  { key: 'equity', label: 'Weight', shortLabel: 'Weight', align: 'right', sortable: true },
  { key: 'openPnlPercent', label: 'Total P/L %', shortLabel: 'P/L %', align: 'right', sortable: true },
  { key: 'quantity', label: 'Shares', align: 'right', hideClass: 'hidden sm:table-cell', sortable: true },
  { key: 'averageBuyPrice', label: 'Avg Cost', align: 'right', hideClass: 'hidden md:table-cell', sortable: true },
  { key: 'currentPrice', label: 'Price', align: 'right', hideClass: 'hidden md:table-cell', sortable: true },
  { key: 'dayChange', label: 'Today %', shortLabel: 'Today', align: 'right', hideClass: 'hidden lg:table-cell', sortable: true },
];

// ---------------------------------------------------------------------------
// Sort icon
// ---------------------------------------------------------------------------

function SortIcon({ column, sortKey, sortDir }: { column: SortKey; sortKey: SortKey; sortDir: SortDir }) {
  if (sortKey !== column) return null;
  return sortDir === 'asc' ? (
    <ChevronUpIcon className="w-3.5 h-3.5 inline ml-0.5" />
  ) : (
    <ChevronDownIcon className="w-3.5 h-3.5 inline ml-0.5" />
  );
}

// ---------------------------------------------------------------------------
// Filter pills
// ---------------------------------------------------------------------------

const FILTER_OPTIONS: { value: AssetFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'equity', label: 'Stocks' },
  { value: 'etf', label: 'ETFs' },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function HoldingsTable() {
  const { data, error, isLoading, refresh } = usePortfolio();
  const bucket = useBucket();
  const { hideSizes } = usePrivacy();
  const { sparklinesMap } = useSparklines('1M');

  // Persisted sort state
  const [sortKey, setSortKey] = useState<SortKey>('equity');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [filter, setFilter] = useState<AssetFilter>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  // Hydrate from localStorage
  useEffect(() => {
    try {
      const sk = localStorage.getItem(LS_SORT_KEY) as SortKey | null;
      const sd = localStorage.getItem(LS_SORT_DIR) as SortDir | null;
      const f = localStorage.getItem(LS_FILTER) as AssetFilter | null;
      if (sk && isSortKey(sk)) setSortKey(sk);
      if (sd === 'asc' || sd === 'desc') setSortDir(sd);
      if (f) setFilter(f);
    } catch { /* SSR / private browsing */ }
  }, []);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(LS_SORT_KEY, sortKey);
      localStorage.setItem(LS_SORT_DIR, sortDir);
      localStorage.setItem(LS_FILTER, filter);
    } catch { /* ignore */ }
  }, [sortKey, sortDir, filter]);

  // Filter out crypto (always separate), then apply asset filter
  const rows = useMemo(() => {
    const positions = data?.positions ?? [];
    return positions
      .filter(p => {
        const at = (p.assetType ?? '').toLowerCase();
        // Always exclude crypto — shown in dedicated CryptoSection
        if (at === 'crypto' || at === 'cryptocurrency') return false;
        if (filter === 'all') return true;
        if (filter === 'equity') return at === 'equity' || at === 'adr' || !p.assetType;
        if (filter === 'etf') return at === 'etf';
        return true;
      })
      .map(toHoldingRow);
  }, [data?.positions, filter]);

  // The sort actually applied: a key that points at a hidden column (dollar
  // size or share count the server withheld, including one restored from
  // localStorage) falls back to weight, descending.
  const effectiveSort = useMemo(
    () => resolveSort(rows, sortKey, sortDir),
    [rows, sortKey, sortDir],
  );

  const handleSort = useCallback((key: SortKey) => {
    if (effectiveSort.key === key) {
      setSortKey(key);
      setSortDir(effectiveSort.dir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir(key === 'symbol' ? 'asc' : 'desc');
    }
  }, [effectiveSort]);

  // Decide from the data, not the role: a stale browser role must not matter.
  // hideSizes may additionally drop the Shares column.
  const equityHidden = isColumnHidden(rows, 'equity');
  const columns = useMemo(() => {
    const showShares = !hideSizes && !isColumnHidden(rows, 'quantity');
    return COLUMNS
      .filter((c) => c.key !== 'quantity' || showShares)
      // Weight sorts by size when sizes exist, by weight itself when they don't.
      .map((c) => (c.key === 'equity' && equityHidden ? { ...c, key: 'weight' as SortKey } : c));
  }, [rows, hideSizes, equityHidden]);
  const showShares = columns.some((c) => c.key === 'quantity');

  const sortedPositions = useMemo(
    () => sortRows(rows, sortKey, sortDir),
    [rows, sortKey, sortDir],
  );

  // Paginate
  const visiblePositions = sortedPositions.slice(0, visibleCount);
  const hasMore = visibleCount < sortedPositions.length;

  // Reset pagination when filter changes
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [filter]);

  // -------------------------------------------------------------------------
  // Loading state
  // -------------------------------------------------------------------------
  if (isLoading) {
    return (
      <CardSpotlight className="card animate-pulse">
        <div className="px-4 py-3 border-b border-border">
          <div className="h-5 w-32 bg-background-hover rounded" />
        </div>
        <div className="divide-y divide-border">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 px-4 py-3">
              <div className="h-4 w-full bg-background-hover rounded" />
            </div>
          ))}
        </div>
      </CardSpotlight>
    );
  }

  // -------------------------------------------------------------------------
  // Error state
  // -------------------------------------------------------------------------
  if (error) {
    return (
      <CardSpotlight className="card p-5">
        <p className="text-loss text-sm mb-2">Failed to load positions</p>
        <p className="text-foreground-muted text-xs mb-3">{error.message}</p>
        <button
          onClick={refresh}
          className="inline-flex items-center gap-1.5 text-xs text-primary hover:text-primary/80 transition-colors focus-visible:ring-2 focus-visible:ring-primary rounded"
        >
          <ArrowPathIcon className="w-3 h-3" />
          Retry
        </button>
      </CardSpotlight>
    );
  }

  // -------------------------------------------------------------------------
  // Empty state
  // -------------------------------------------------------------------------
  if (!rows.length && filter === 'all') {
    return (
      <CardSpotlight className="card p-5 text-center">
        <p className="text-foreground-muted text-sm">No positions</p>
      </CardSpotlight>
    );
  }

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------
  return (
    <CardSpotlight className="card overflow-hidden">
      {/* Header: title + filter pills */}
      <div className="px-4 py-3 border-b border-border">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="text-lg font-semibold">
            Holdings
            <span className="ml-1.5 text-xs font-normal text-foreground-muted">
              ({sortedPositions.length})
            </span>
          </h2>
          <div className="flex items-center gap-1">
            {FILTER_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => setFilter(opt.value)}
                className={clsx(
                  'px-2.5 py-1 min-h-[40px] sm:min-h-0 text-xs font-medium rounded-md transition-colors',
                  filter === opt.value
                    ? 'bg-primary text-white'
                    : 'text-foreground-muted hover:text-foreground hover:bg-background-hover',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border">
              {/* Sparkline column header — hidden on mobile */}
              <th className="hidden sm:table-cell w-[72px]" />
              {columns.map(col => (
                <th
                  key={col.key}
                  scope="col"
                  onClick={col.sortable ? () => handleSort(col.key) : undefined}
                  className={clsx(
                    'px-3 h-10 text-[11px] font-medium uppercase tracking-wider whitespace-nowrap',
                    col.align === 'left' ? 'text-left' : 'text-right',
                    col.hideClass,
                    col.sortable && 'cursor-pointer select-none hover:text-foreground',
                    effectiveSort.key === col.key
                      ? 'text-primary bg-primary/5'
                      : 'text-foreground-muted',
                  )}
                >
                  {col.shortLabel ?? col.label}
                  {col.sortable && (
                    <SortIcon column={col.key} sortKey={effectiveSort.key} sortDir={effectiveSort.dir} />
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border stagger-fade-in">
            {visiblePositions.map(row => (
              <tr
                key={row.symbol}
                className="hover:bg-background-hover transition-colors"
              >
                {/* Sparkline */}
                <td className="hidden sm:table-cell px-2 py-2.5">
                  <MiniSparkline
                    data={sparklinesMap[row.symbol] ?? []}
                    width={56}
                    height={20}
                  />
                </td>

                {/* Symbol + company + price on mobile */}
                <td className="px-3 py-2.5">
                  <Link
                    href={stockHref(row.symbol, bucket)}
                    className="block min-h-[40px] hover:text-primary transition-colors"
                  >
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono font-semibold text-sm">{row.symbol}</span>
                      <AssetBadge assetType={row.assetType} />
                      <span className="md:hidden text-[11px] text-foreground-muted font-mono tabular-nums">
                        {row.priceText}
                      </span>
                    </div>
                    {row.companyName && (
                      <p className="text-[11px] text-foreground-muted truncate max-w-[140px]">
                        {row.companyName}
                      </p>
                    )}
                  </Link>
                </td>

                {/* Weight (% of portfolio) + shares on mobile */}
                <td className="px-3 py-2.5 text-right">
                  <div className="font-mono text-sm tabular-nums">
                    {row.weightText}
                  </div>
                  {showShares && row.quantityText !== null && (
                    <div className="sm:hidden text-[10px] text-foreground-muted font-mono tabular-nums mt-0.5">
                      {row.quantityText} shares
                    </div>
                  )}
                </td>

                {/* P/L % + avg cost */}
                <td className="px-3 py-2.5 text-right">
                  <span
                    className={clsx(
                      'inline-block px-2 py-0.5 rounded text-xs font-mono font-medium tabular-nums',
                      signTextClass(row.plSign),
                      signBgClass(row.plSign),
                    )}
                  >
                    {row.plText}
                  </span>
                  {row.avgCost !== null && (
                    <div className="text-[10px] text-foreground-muted font-mono tabular-nums mt-0.5">
                      AVG {row.avgCostText}
                    </div>
                  )}
                </td>

                {/* Quantity (hidden from guests and family — reveals position size) */}
                {showShares && (
                  <td className="hidden sm:table-cell px-3 py-2.5 text-right font-mono text-sm tabular-nums text-foreground-muted">
                    {row.quantityText ?? '—'}
                  </td>
                )}

                {/* Avg Cost */}
                <td className="hidden md:table-cell px-3 py-2.5 text-right font-mono text-sm tabular-nums text-foreground-muted">
                  {row.avgCostText}
                </td>

                {/* Price */}
                <td className="hidden md:table-cell px-3 py-2.5 text-right font-mono text-sm tabular-nums">
                  {row.priceText}
                </td>

                {/* Today's Change % */}
                <td className={clsx(
                  'hidden lg:table-cell px-3 py-2.5 text-right font-mono text-sm tabular-nums',
                  signTextClass(row.daySign),
                )}>
                  {row.dayText}
                </td>
              </tr>
            ))}

            {/* Empty filter state */}
            {visiblePositions.length === 0 && (
              <tr>
                <td colSpan={columns.length + 1} className="px-4 py-8 text-center text-sm text-foreground-muted">
                  No {filter === 'etf' ? 'ETF' : filter} positions
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Footer: Show more + count */}
      <div className="px-4 py-2.5 border-t border-border flex items-center justify-between">
        <p className="text-xs text-foreground-muted">
          {visiblePositions.length} of {sortedPositions.length}
        </p>
        {hasMore && (
          <button
            onClick={() => setVisibleCount(c => c + PAGE_SIZE)}
            className="min-h-[40px] px-2 text-xs font-medium text-primary hover:text-primary/80 transition-colors focus-visible:ring-2 focus-visible:ring-primary rounded"
          >
            Show more
          </button>
        )}
      </div>
    </CardSpotlight>
  );
}
