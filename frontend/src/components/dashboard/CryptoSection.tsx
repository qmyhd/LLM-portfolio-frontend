'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { clsx } from 'clsx';
import {
  ChevronDownIcon,
  ChevronUpIcon,
} from '@heroicons/react/24/outline';
import { usePortfolio } from '@/hooks';
import { useBucket } from '@/contexts/BucketContext';
import { stockHref } from '@/lib/bucket';
import { usePrivacy } from '@/hooks/usePrivacy';
import { cryptoHeader, signBgClass, signTextClass, toHoldingRow } from '@/lib/holdings-view';
import { CardSpotlight } from '@/components/ui/CardSpotlight';

const LS_SHOW_CRYPTO = 'show-crypto';

export function CryptoSection() {
  const { data } = usePortfolio();
  const [isOpen, setIsOpen] = useState(true);
  const bucket = useBucket();
  const { hideSizes } = usePrivacy();

  useEffect(() => {
    try {
      const stored = localStorage.getItem(LS_SHOW_CRYPTO);
      if (stored === 'false') setIsOpen(false);
    } catch { /* ignore */ }
  }, []);

  const toggle = () => {
    const next = !isOpen;
    setIsOpen(next);
    try { localStorage.setItem(LS_SHOW_CRYPTO, String(next)); } catch { /* ignore */ }
  };

  const cryptoPositions = useMemo(() => {
    return (data?.positions ?? []).filter(p => {
      const at = (p.assetType ?? '').toLowerCase();
      return at === 'crypto' || at === 'cryptocurrency';
    });
  }, [data?.positions]);

  const rows = useMemo(() => cryptoPositions.map(toHoldingRow), [cryptoPositions]);

  // Weight and P/L: from dollars when the server sent them, otherwise from
  // its percentages. Decided by the data, not by the browser's role.
  const header = useMemo(
    () => cryptoHeader(cryptoPositions, data?.summary),
    [cryptoPositions, data?.summary],
  );
  const showQty = !hideSizes && header.showQuantity;

  // Don't render if no crypto positions
  if (cryptoPositions.length === 0) return null;

  return (
    <CardSpotlight className="card overflow-hidden">
      {/* Header */}
      <button
        onClick={toggle}
        className="w-full min-h-[44px] flex items-center justify-between gap-2 px-4 py-3 text-left hover:bg-background-hover transition-colors"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 min-w-0">
          <h2 className="text-sm font-semibold">
            Crypto
            <span className="ml-1.5 text-xs font-normal text-foreground-muted">
              ({cryptoPositions.length})
            </span>
          </h2>
          {header.showWeight && (
            <span className="text-sm font-mono text-foreground-muted">
              {header.weightText} of portfolio
            </span>
          )}
          <span className={clsx('text-xs font-mono', signTextClass(header.pnlSign))}>
            {header.pnlText}
          </span>
        </div>
        {isOpen ? (
          <ChevronUpIcon className="w-4 h-4 flex-shrink-0 text-foreground-muted" />
        ) : (
          <ChevronDownIcon className="w-4 h-4 text-foreground-muted" />
        )}
      </button>

      {/* Table */}
      {isOpen && (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-t border-b border-border">
                <th className="px-3 py-2 text-[11px] font-medium uppercase tracking-wider text-foreground-muted text-left">
                  Symbol
                </th>
                {showQty && (
                  <th className="px-3 py-2 text-[11px] font-medium uppercase tracking-wider text-foreground-muted text-right">
                    Qty
                  </th>
                )}
                <th className={clsx('px-3 py-2 text-[11px] font-medium uppercase tracking-wider text-foreground-muted text-right', !showQty && 'hidden sm:table-cell')}>
                  Price
                </th>
                <th className="px-3 py-2 text-[11px] font-medium uppercase tracking-wider text-foreground-muted text-right">
                  Weight
                </th>
                <th className="px-3 py-2 text-[11px] font-medium uppercase tracking-wider text-foreground-muted text-right">
                  P/L %
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr
                  key={row.symbol}
                  className="hover:bg-background-hover transition-colors"
                >
                  <td className="px-3 py-2.5">
                    <Link
                      href={stockHref(row.symbol, bucket)}
                      className="flex flex-col justify-center min-h-[40px] hover:text-primary transition-colors"
                    >
                      <span className="font-mono font-semibold text-sm">{row.symbol}</span>
                      {!showQty && (
                        <span className="sm:hidden text-[11px] text-foreground-muted font-mono">
                          {row.priceText}
                        </span>
                      )}
                    </Link>
                  </td>
                  {showQty && (
                    <td className="px-3 py-2.5 text-right font-mono text-sm text-foreground-muted">
                      {row.quantityText ?? '—'}
                    </td>
                  )}
                  <td className={clsx('px-3 py-2.5 text-right font-mono text-sm', !showQty && 'hidden sm:table-cell')}>
                    {row.priceText}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-sm">
                    {row.weightText}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <span
                      className={clsx(
                        'inline-block px-2 py-0.5 rounded text-xs font-mono font-medium',
                        signTextClass(row.plSign),
                        signBgClass(row.plSign),
                      )}
                    >
                      {row.plText}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </CardSpotlight>
  );
}
