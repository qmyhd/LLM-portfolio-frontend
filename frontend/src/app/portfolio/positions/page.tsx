'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  ArrowUpIcon,
  ArrowDownIcon,
  ArrowPathIcon,
  ChartBarIcon,
  ChevronUpIcon,
  ChevronDownIcon,
  BriefcaseIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';
import { Suspense } from 'react';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
import { BucketSwitcher } from '@/components/portfolio/BucketSwitcher';
import { useBucket, withBucket } from '@/contexts/BucketContext';
import { stockHref } from '@/lib/bucket';
import { AssetBadge } from '@/components/ui/AssetBadge';
import type { Position as ApiPosition } from '@/types/api';
import type { SyncResponse } from '@/types/ideas';
import { toUiPosition, type UiPosition } from '@/lib/mappers';
import {
  breakdownBars,
  isColumnHidden,
  resolveSort,
  signTextClass,
  sortRows,
  totalMarketValue,
  uiPositionToRow,
  type SortKey,
} from '@/lib/holdings-view';
import { usePrivacy } from '@/hooks/usePrivacy';

type SyncStatus = 'idle' | 'syncing' | 'success' | 'partial' | 'error';

interface SyncFeedback {
  status: SyncStatus;
  message: string;
  details?: string[];
}

export default function PositionsPage() {
  const [positions, setPositions] = useState<UiPosition[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [syncFeedback, setSyncFeedback] = useState<SyncFeedback>({ status: 'idle', message: '' });
  const [assetBreakdownPct, setAssetBreakdownPct] = useState<Record<string, number> | null>(null);
  const [sortBy, setSortBy] = useState<SortKey>('equity');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const bucket = useBucket();
  const { hideSizes, isOwner } = usePrivacy();

  const fetchPositions = useCallback(async () => {
    try {
      setFetchError(null);
      const res = await fetch(withBucket('/api/portfolio', bucket));
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody?.error || errBody?.detail || `Server error (${res.status})`);
      }
      const data = await res.json();
      const apiPositions: ApiPosition[] = data.positions || [];
      setPositions(apiPositions.map(toUiPosition));
      setAssetBreakdownPct(data.summary?.assetBreakdownPct ?? null);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to fetch positions';
      setFetchError(msg);
      if (process.env.NODE_ENV === 'development') {
        console.error('Failed to fetch positions:', error);
      }
    } finally {
      setLoading(false);
    }
  }, [bucket]);

  useEffect(() => {
    fetchPositions();
  }, [fetchPositions]);

  const syncBrokerage = async () => {
    setSyncFeedback({ status: 'syncing', message: 'Syncing with brokerage...' });
    try {
      const res = await fetch('/api/portfolio', { method: 'POST' });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody?.error || errBody?.detail || `Sync failed (${res.status})`);
      }
      const result: SyncResponse = await res.json();

      if (result.authError) {
        setSyncFeedback({
          status: 'error',
          message: result.message || 'Brokerage authentication failed — please re-link your account',
          details: result.errors?.length ? result.errors : undefined,
        });
      } else if (result.status === 'success') {
        setSyncFeedback({
          status: 'success',
          message: `Sync complete: ${result.positions} positions, ${result.orders} orders updated`,
        });
      } else if (result.status === 'error') {
        setSyncFeedback({
          status: 'error',
          message: result.message || 'Sync failed',
          details: result.errors?.length ? result.errors : undefined,
        });
      } else {
        setSyncFeedback({
          status: 'partial',
          message: result.message || 'Sync completed with some errors',
          details: result.errors?.length ? result.errors : undefined,
        });
      }

      // Refresh portfolio data after sync (skip if full error with no data)
      if (result.status !== 'error') {
        await fetchPositions();
      }

      // Auto-dismiss success after 5s
      if (result.status === 'success') {
        setTimeout(() => setSyncFeedback((prev) =>
          prev.status === 'success' ? { status: 'idle', message: '' } : prev
        ), 5000);
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sync failed';
      setSyncFeedback({
        status: 'error',
        message: msg,
      });
      if (process.env.NODE_ENV === 'development') {
        console.error('Sync error:', error);
      }
    }
  };

  // Rows carry the formatted text and the direction, decided from the data:
  // a hidden dollar value never becomes $0.00, 0.0% or an "up" arrow.
  const rows = useMemo(() => {
    const total = totalMarketValue(positions);
    return positions.map((p) => uiPositionToRow(p, total));
  }, [positions]);
  const bars = useMemo(
    () => breakdownBars(positions, assetBreakdownPct),
    [positions, assetBreakdownPct],
  );

  // A sort on a hidden column falls back to weight, descending. The Weight
  // header sorts by size when sizes exist and by weight itself when not.
  const equityHidden = isColumnHidden(rows, 'equity');
  const weightKey: SortKey = equityHidden ? 'weight' : 'equity';
  const effectiveSort = resolveSort(rows, sortBy, sortOrder);
  const sortedRows = sortRows(rows, sortBy, sortOrder);

  // Share counts hidden by the data (or by the role): use the stacked
  // small-screen layout, which has no room for a Qty column anyway.
  const showQty = !hideSizes && !isColumnHidden(rows, 'quantity');
  const compact = !showQty;
  const sm = compact ? 'hidden sm:table-cell' : '';

  // Loading placeholder cells follow the same column visibility as the rows.
  const skeletonCells = [
    '', sm, ...(showQty ? [''] : []), sm, sm, sm, sm, sm, sm,
  ];

  const sortOptions: { key: SortKey; label: string }[] = [
    { key: weightKey, label: 'Weight' },
    { key: 'openPnlPercent', label: 'Return' },
    { key: 'dayChange', label: 'Today' },
    { key: 'symbol', label: 'Ticker' },
  ];

  const toggleSort = (column: SortKey) => {
    if (effectiveSort.key === column) {
      setSortBy(column);
      setSortOrder(effectiveSort.dir === 'desc' ? 'asc' : 'desc');
    } else {
      setSortBy(column);
      setSortOrder('desc');
    }
  };

  return (
    <div className="flex h-screen">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <TopBar />
        <main className="flex-1 overflow-y-auto p-6">
    <div className="max-w-7xl mx-auto space-y-6">
      <Suspense fallback={<div className="h-9 mb-4 border-b border-border" aria-hidden />}>
        <BucketSwitcher />
      </Suspense>

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Positions</h1>
          <p className="text-foreground-muted">Your current holdings</p>
        </div>

        {isOwner && (
          <button
            onClick={syncBrokerage}
            disabled={syncFeedback.status === 'syncing'}
            className="btn-primary inline-flex items-center gap-2"
          >
            <ArrowPathIcon className={`h-4 w-4 ${syncFeedback.status === 'syncing' ? 'animate-spin' : ''}`} />
            {syncFeedback.status === 'syncing' ? 'Syncing...' : 'Sync Brokerage'}
          </button>
        )}
      </div>

      {/* Sync Feedback Banner */}
      {syncFeedback.status !== 'idle' && syncFeedback.status !== 'syncing' && (
        <div className={`rounded-lg p-4 flex items-start gap-3 ${
          syncFeedback.status === 'success'
            ? 'bg-profit/10 border border-profit/20'
            : syncFeedback.status === 'partial'
            ? 'bg-status-warning/10 border border-status-warning/20'
            : 'bg-loss/10 border border-loss/20'
        }`}>
          {syncFeedback.status === 'success' && (
            <CheckCircleIcon className="h-5 w-5 text-profit flex-shrink-0 mt-0.5" />
          )}
          {syncFeedback.status === 'partial' && (
            <ExclamationTriangleIcon className="h-5 w-5 text-status-warning flex-shrink-0 mt-0.5" />
          )}
          {syncFeedback.status === 'error' && (
            <XCircleIcon className="h-5 w-5 text-loss flex-shrink-0 mt-0.5" />
          )}
          <div className="flex-1 min-w-0">
            <p className={`text-sm font-medium ${
              syncFeedback.status === 'success'
                ? 'text-profit'
                : syncFeedback.status === 'partial'
                ? 'text-status-warning'
                : 'text-loss'
            }`}>
              {syncFeedback.message}
            </p>
            {syncFeedback.details && syncFeedback.details.length > 0 && (
              <ul className="mt-1 space-y-0.5">
                {syncFeedback.details.map((detail, i) => (
                  <li key={i} className="text-xs text-foreground-muted">{detail}</li>
                ))}
              </ul>
            )}
          </div>
          <button
            onClick={() => setSyncFeedback({ status: 'idle', message: '' })}
            className="text-foreground-muted hover:text-foreground text-xs flex-shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Fetch Error Banner */}
      {fetchError && (
        <div className="rounded-lg p-4 flex items-start gap-3 bg-loss/10 border border-loss/20">
          <XCircleIcon className="h-5 w-5 text-loss flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-medium text-loss">{fetchError}</p>
          </div>
          <button
            onClick={() => { setFetchError(null); setLoading(true); fetchPositions(); }}
            className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary/80"
          >
            <ArrowPathIcon className="w-3 h-3" />
            Retry
          </button>
        </div>
      )}

      {/* Summary cards removed — totals belong on the /portfolio landing's
          headline, this page is the position-by-position drill-down. The
          per-stock cost / unrealized columns inside the table below still
          show that detail row-by-row. */}

      {/* Small-screen sort: the header row is hidden when sizes are hidden */}
      {compact && (
        <label className="flex items-center gap-2 text-sm text-foreground-muted sm:hidden">
          Sort by
          <select
            value={effectiveSort.key}
            onChange={(e) => {
              const key = e.target.value as SortKey;
              setSortBy(key);
              setSortOrder(key === 'symbol' ? 'asc' : 'desc');
            }}
            className="min-h-[40px] flex-1 bg-background-secondary border border-border rounded-md px-3 py-2 text-sm text-foreground"
          >
            {sortOptions.map((o) => (
              <option key={o.key} value={o.key}>{o.label}</option>
            ))}
          </select>
        </label>
      )}

      {/* Positions Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border text-left text-sm text-foreground-muted">
                <th scope="col" className="px-4 py-3 font-medium">Symbol</th>
                <th scope="col" className={`px-4 py-3 font-medium ${sm}`}>Company</th>
                {showQty && <th scope="col" className="px-4 py-3 font-medium text-right">Qty</th>}
                <th scope="col" className={`px-4 py-3 font-medium text-right ${sm}`}>Avg Cost</th>
                <th scope="col" className={`px-4 py-3 font-medium text-right ${sm}`}>Price</th>
                <th
                  scope="col"
                  className={`cursor-pointer px-4 py-3 font-medium text-right hover:text-foreground select-none ${sm}`}
                  onClick={() => toggleSort(weightKey)}
                >
                  <span className="inline-flex items-center gap-1">
                    Weight
                    {effectiveSort.key === weightKey && (effectiveSort.dir === 'desc'
                      ? <ChevronDownIcon className="h-3.5 w-3.5" />
                      : <ChevronUpIcon className="h-3.5 w-3.5" />)}
                  </span>
                </th>
                <th
                  scope="col"
                  className={`cursor-pointer px-4 py-3 font-medium text-right hover:text-foreground select-none ${sm}`}
                  onClick={() => toggleSort('openPnlPercent')}
                >
                  <span className="inline-flex items-center gap-1">
                    P/L
                    {effectiveSort.key === 'openPnlPercent' && (effectiveSort.dir === 'desc'
                      ? <ChevronDownIcon className="h-3.5 w-3.5" />
                      : <ChevronUpIcon className="h-3.5 w-3.5" />)}
                  </span>
                </th>
                <th
                  scope="col"
                  className={`cursor-pointer px-4 py-3 font-medium text-right hover:text-foreground select-none ${sm}`}
                  onClick={() => toggleSort('dayChange')}
                >
                  <span className="inline-flex items-center gap-1">
                    Day
                    {effectiveSort.key === 'dayChange' && (effectiveSort.dir === 'desc'
                      ? <ChevronDownIcon className="h-3.5 w-3.5" />
                      : <ChevronUpIcon className="h-3.5 w-3.5" />)}
                  </span>
                </th>
                <th scope="col" className={`px-4 py-3 font-medium ${sm}`}><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [...Array(8)].map((_, i) => (
                  <tr key={i} className="border-b border-border/50">
                    {skeletonCells.map((cls, j) => (
                      <td key={j} className={`px-4 py-3 ${cls}`}>
                        <div className="skeleton h-4 w-16 rounded" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : sortedRows.length === 0 ? (
                <tr>
                  <td colSpan={showQty ? 9 : 8} className="px-4 py-12 text-center">
                    <BriefcaseIcon className="mx-auto h-10 w-10 text-foreground-muted/50 mb-2" />
                    {bucket ? (
                      <>
                        <p className="text-foreground-muted">
                          No positions in this bucket
                        </p>
                        <p className="text-xs text-foreground-subtle mt-1">
                          Switch to <span className="font-semibold">All</span> above, or assign accounts to this bucket in{' '}
                          <Link href="/settings" className="text-primary hover:underline">Settings</Link>.
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-foreground-muted">No positions found</p>
                        <p className="text-xs text-foreground-subtle mt-1">Sync your brokerage to see holdings</p>
                      </>
                    )}
                  </td>
                </tr>
              ) : (
                sortedRows.map((pos) => (
                  <tr key={pos.symbol} className="table-row">
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5">
                        <Link
                          href={stockHref(pos.symbol, bucket)}
                          className="font-bold text-foreground hover:text-primary"
                        >
                          {pos.symbol}
                        </Link>
                        <AssetBadge assetType={pos.assetType} />
                      </span>
                      {compact && (
                        <Link
                          href={stockHref(pos.symbol, bucket)}
                          aria-label={`${pos.symbol} details`}
                          className="sm:hidden mt-1 flex min-h-[40px] flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-sm"
                        >
                          <span className="font-medium text-foreground">
                            {pos.weightText} <span className="text-xs font-normal text-foreground-muted">of portfolio</span>
                          </span>
                          <span className={signTextClass(pos.plSign)}>
                            {pos.plText} <span className="text-xs text-foreground-muted">return</span>
                          </span>
                          <span className={signTextClass(pos.daySign)}>
                            {pos.dayText} <span className="text-xs text-foreground-muted">today</span>
                          </span>
                        </Link>
                      )}
                    </td>
                    <td className={`px-4 py-3 text-sm text-foreground-muted max-w-[200px] truncate ${sm}`} title={pos.companyName}>
                      {pos.companyName}
                    </td>
                    {showQty && (
                      <td className="px-4 py-3 text-right font-mono text-sm">
                        {pos.quantityText ?? '\u2014'}
                      </td>
                    )}
                    <td className={`px-4 py-3 text-right font-mono text-sm text-foreground-muted ${sm}`}>
                      {pos.avgCostText}
                    </td>
                    <td className={`px-4 py-3 text-right font-mono text-sm ${sm}`}>
                      {pos.priceText}
                    </td>
                    <td className={`px-4 py-3 text-right font-mono text-sm font-medium ${sm}`}>
                      {pos.weightText}
                    </td>
                    <td className={`px-4 py-3 text-right ${sm}`}>
                      <span className={`inline-flex items-center gap-1 font-mono text-sm font-medium ${signTextClass(pos.plSign)}`}>
                        {pos.plSign === 'up' && <ArrowUpIcon className="h-3 w-3" />}
                        {pos.plSign === 'down' && <ArrowDownIcon className="h-3 w-3" />}
                        {pos.plText}
                      </span>
                    </td>
                    <td className={`px-4 py-3 text-right ${sm}`}>
                      <span className={`font-mono text-sm ${pos.dayText === '\u2014' ? 'text-foreground-muted' : signTextClass(pos.daySign)}`}>
                        {pos.dayText}
                      </span>
                    </td>
                    <td className={`px-4 py-3 ${sm}`}>
                      <Link
                        href={stockHref(pos.symbol, bucket)}
                        aria-label={`${pos.symbol} chart`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded text-foreground-muted transition-colors hover:bg-background-tertiary hover:text-foreground"
                      >
                        <ChartBarIcon className="h-4 w-4" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sector Breakdown (asset-type shares when dollar values are hidden) */}
      {!loading && bars && (
        <div className="card p-4">
          <h3 className="mb-4 font-medium text-foreground">
            {bars.source === 'assetType' ? 'Asset mix' : 'Sector Breakdown'}
          </h3>
          <div className="space-y-3">
            {bars.bars.map((b) => (
              <div key={b.label}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="text-foreground-muted">{b.label}</span>
                  <span className="text-foreground">{b.percentText}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-background-tertiary">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${Math.min(100, Math.max(0, b.percent))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
        </main>
      </div>
    </div>
  );
}
