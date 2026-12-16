'use client';

import { useState, useMemo, useEffect } from 'react';
import { clsx } from 'clsx';
import {
  ChevronDownIcon,
  ChevronUpIcon,
} from '@heroicons/react/24/outline';
import { usePortfolio } from '@/hooks';
import { usePrivacy } from '@/hooks/usePrivacy';
import { cryptoHeader, signTextClass, toHoldingRow } from '@/lib/holdings-view';
import { Card } from '@/components/ui/Card';
import { TickerLink } from '@/components/ui/TickerLink';

const LS_SHOW_CRYPTO = 'show-crypto';

export function CryptoSection() {
  const { data } = usePortfolio();
  const [isOpen, setIsOpen] = useState(true);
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
    <Card pad={false} className="overflow-hidden">
      {/* Header */}
      <button
        onClick={toggle}
        aria-expanded={isOpen}
        className="flex min-h-[52px] w-full items-center justify-between gap-2 px-4 py-3 text-left hover:bg-white/[0.04] sm:px-[18px]"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 min-w-0">
          <h2 className="section-heading">
            Crypto
            <span className="ml-2 text-[13px] font-normal text-foreground-muted">{cryptoPositions.length}</span>
          </h2>
          {header.showWeight && (
            <span className="text-[13px] text-foreground-muted">
              {header.weightText} of portfolio
            </span>
          )}
          <span className={clsx('font-mono text-[13px]', signTextClass(header.pnlSign))}>
            {header.pnlText}
          </span>
        </div>
        {isOpen ? (
          <ChevronUpIcon className="w-4 h-4 flex-shrink-0 text-foreground-muted" />
        ) : (
          <ChevronDownIcon className="w-4 h-4 flex-shrink-0 text-foreground-muted" />
        )}
      </button>

      {/* Table */}
      {isOpen && (
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-t border-b border-border">
                <th className="px-3 py-2 first:pl-4 last:pr-4 sm:first:pl-[18px] sm:last:pr-[18px] text-xs font-medium text-foreground-muted text-left">
                  Symbol
                </th>
                {showQty && (
                  <th className="px-3 py-2 first:pl-4 last:pr-4 sm:first:pl-[18px] sm:last:pr-[18px] text-xs font-medium text-foreground-muted text-right">
                    Qty
                  </th>
                )}
                <th className={clsx('px-3 py-2 first:pl-4 last:pr-4 sm:first:pl-[18px] sm:last:pr-[18px] text-xs font-medium text-foreground-muted text-right', !showQty && 'hidden sm:table-cell')}>
                  Price
                </th>
                <th className="px-3 py-2 first:pl-4 last:pr-4 sm:first:pl-[18px] sm:last:pr-[18px] text-xs font-medium text-foreground-muted text-right">
                  Weight
                </th>
                <th className="px-3 py-2 first:pl-4 last:pr-4 sm:first:pl-[18px] sm:last:pr-[18px] text-xs font-medium text-foreground-muted text-right">
                  Return
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row) => (
                <tr
                  key={row.symbol}
                  className="hover:bg-background-hover"
                >
                  <td className="px-3 py-2 first:pl-4 last:pr-4 sm:first:pl-[18px] sm:last:pr-[18px].5">
                    <TickerLink symbol={row.symbol} className="flex min-h-[44px] flex-col justify-center">
                      <span className="font-mono text-sm font-semibold text-cyan">{row.symbol}</span>
                      {!showQty && (
                        <span className="sm:hidden text-[11px] text-foreground-muted font-mono">
                          {row.priceText}
                        </span>
                      )}
                    </TickerLink>
                  </td>
                  {showQty && (
                    <td className="px-3 py-2 first:pl-4 last:pr-4 sm:first:pl-[18px] sm:last:pr-[18px].5 text-right font-mono text-sm text-foreground-muted">
                      {row.quantityText ?? '—'}
                    </td>
                  )}
                  <td className={clsx('px-3 py-2 first:pl-4 last:pr-4 sm:first:pl-[18px] sm:last:pr-[18px].5 text-right font-mono text-sm', !showQty && 'hidden sm:table-cell')}>
                    {row.priceText}
                  </td>
                  <td className="px-3 py-2 first:pl-4 last:pr-4 sm:first:pl-[18px] sm:last:pr-[18px].5 text-right font-mono text-sm">
                    {row.weightText}
                  </td>
                  <td className="px-3 py-2 first:pl-4 last:pr-4 sm:first:pl-[18px] sm:last:pr-[18px].5 text-right">
                    {row.pricePending ? (
                      <span className="text-xs text-foreground-muted">Price pending</span>
                    ) : (
                      <span className={clsx('font-mono text-sm', signTextClass(row.plSign))}>{row.plText}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
