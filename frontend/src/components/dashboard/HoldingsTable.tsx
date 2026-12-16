'use client';

import { useState, useMemo, useEffect, useCallback } from 'react';
import { clsx } from 'clsx';
import {
  ChevronUpIcon,
  ChevronDownIcon,
} from '@heroicons/react/24/outline';
import { usePortfolio, useSparklines } from '@/hooks';
import { usePrivacy } from '@/hooks/usePrivacy';
import { AssetBadge } from '@/components/ui/AssetBadge';
import {
  isColumnHidden,
  isSortKey,
  resolveSort,
  signTextClass,
  sortRows,
  toHoldingRow,
  type SortDir,
  type SortKey,
} from '@/lib/holdings-view';
import { Card, SectionHeading } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadError } from '@/components/ui/LoadError';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { TickerLink } from '@/components/ui/TickerLink';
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
  align: 'left' | 'right';
  /** Tailwind classes to hide on smaller breakpoints */
  hideClass?: string;
  sortable: boolean;
}

const COLUMNS: ColumnDef[] = [
  { key: 'symbol', label: 'Symbol', align: 'left', sortable: true },
  { key: 'equity', label: 'Weight', align: 'right', sortable: true },
  { key: 'openPnlPercent', label: 'Return', align: 'right', sortable: true },
  { key: 'quantity', label: 'Shares', align: 'right', hideClass: 'hidden sm:table-cell', sortable: true },
  { key: 'averageBuyPrice', label: 'Cost', align: 'right', hideClass: 'hidden md:table-cell', sortable: true },
  { key: 'currentPrice', label: 'Price', align: 'right', hideClass: 'hidden md:table-cell', sortable: true },
  { key: 'dayChange', label: 'Today', align: 'right', hideClass: 'hidden xl:table-cell', sortable: true },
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

const FILTER_OPTIONS: readonly { value: AssetFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'equity', label: 'Stocks' },
  { value: 'etf', label: 'ETFs' },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function HoldingsTable() {
  const { data, error, isLoading, isValidating, refresh } = usePortfolio();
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

  const heading = (
    <SectionHeading
      title="Holdings"
      meta={data ? sortedPositions.length : undefined}
      action={<SegmentedControl label="Show" options={FILTER_OPTIONS} value={filter} onChange={setFilter} />}
      className="!mb-1 px-4 pt-4 sm:px-[18px] sm:pt-[18px]"
    />
  );

  if (isLoading && !data) {
    return (
      <Card pad={false}>
        {heading}
        <Skeleton.Rows rows={PAGE_SIZE + 1} height={56} className="px-4 sm:px-[18px]" />
      </Card>
    );
  }
  if (error && !data) {
    return (
      <Card pad={false}>
        {heading}
        <LoadError what="your holdings" onRetry={refresh} retrying={isValidating} />
      </Card>
    );
  }
  if (!rows.length && filter === 'all') {
    return (
      <Card pad={false}>
        {heading}
        <EmptyState title="No stocks or funds held" />
      </Card>
    );
  }

  const cell = 'px-3 py-1.5 last:pr-4 sm:last:pr-[18px]';
  return (
    <Card pad={false} className="overflow-hidden">
      {heading}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr>
              {columns.map((col) => {
                const on = effectiveSort.key === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    aria-sort={on ? (effectiveSort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                    className={clsx('px-3 text-xs font-medium first:pl-4 last:pr-4 sm:first:pl-[18px] sm:last:pr-[18px]', col.align === 'left' ? 'text-left' : 'text-right', col.hideClass)}
                  >
                    <button
                      type="button"
                      onClick={() => handleSort(col.key)}
                      className={clsx('inline-flex h-9 items-center whitespace-nowrap max-md:h-11', on ? 'text-cyan' : 'text-foreground-muted hover:text-foreground')}
                    >
                      {col.label}
                      <SortIcon column={col.key} sortKey={effectiveSort.key} sortDir={effectiveSort.dir} />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visiblePositions.map((row) => (
              <tr key={row.symbol} className="border-t border-line hover:bg-white/[0.04]">
                {/* Ticker and name, with the month's line beside them */}
                <td className="py-1.5 pl-4 pr-3 sm:pl-[18px]">
                  <TickerLink symbol={row.symbol} className="flex min-h-[44px] items-center gap-3">
                    <span className="min-w-0 sm:w-[120px]">
                      <span className="flex items-baseline gap-1.5">
                        <span className="font-mono text-sm font-semibold text-cyan">{row.symbol}</span>
                        <AssetBadge assetType={row.assetType} />
                      </span>
                      <span className="block max-w-[130px] truncate text-xs text-foreground-muted">
                        {row.companyName}
                      </span>
                    </span>
                    <MiniSparkline data={sparklinesMap[row.symbol] ?? []} width={56} height={20} className="max-sm:hidden" />
                  </TickerLink>
                </td>

                {/* Weight, with the share count under it on phones */}
                <td className={clsx(cell, 'text-right')}>
                  <span className="font-mono text-sm">{row.weightText}</span>
                  {showShares && row.quantityText !== null && (
                    <span className="block text-xs text-foreground-muted sm:hidden">{row.quantityText} shares</span>
                  )}
                </td>

                {/* Return, with price and cost under it where their columns are hidden */}
                <td className={clsx(cell, 'text-right')}>
                  <span className={clsx('font-mono text-sm', signTextClass(row.plSign))}>{row.plText}</span>
                  {row.pricePending ? (
                    <span className="block whitespace-nowrap text-xs text-foreground-muted">Price pending</span>
                  ) : (
                    <span className="block whitespace-nowrap font-mono text-xs text-foreground-muted md:hidden">{row.avgCostText} to {row.priceText}</span>
                  )}
                </td>

                {/* Share count: position size, so owner only */}
                {showShares && <td className={clsx(cell, 'hidden text-right font-mono text-sm text-foreground-muted sm:table-cell')}>{row.quantityText ?? '—'}</td>}
                <td className={clsx(cell, 'hidden text-right font-mono text-sm text-foreground-muted md:table-cell')}>{row.avgCostText}</td>
                <td className={clsx(cell, 'hidden text-right font-mono text-sm md:table-cell')}>{row.priceText}</td>
                <td className={clsx(cell, 'hidden text-right font-mono text-sm xl:table-cell', signTextClass(row.daySign))}>{row.dayText}</td>
              </tr>
            ))}
            {visiblePositions.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-4 py-8 text-center text-sm text-foreground-muted">
                  No {filter === 'etf' ? 'ETFs' : 'stocks'} held
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex min-h-[52px] items-center justify-between border-t border-line px-4 text-[13px] text-foreground-muted sm:px-[18px]">
        <span>{visiblePositions.length} of {sortedPositions.length}</span>
        {hasMore && (
          <button type="button" onClick={() => setVisibleCount((c) => c + PAGE_SIZE)} className="-mr-2 min-h-[44px] rounded-control px-2 font-medium text-cyan hover:underline">
            Show more
          </button>
        )}
      </div>
    </Card>
  );
}
