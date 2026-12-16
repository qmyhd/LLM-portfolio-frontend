'use client';

import { useMemo, useState } from 'react';
import { Change } from '@/components/ui/Change';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Sheet } from '@/components/ui/Sheet';
import { TickerLink } from '@/components/ui/TickerLink';
import { moverRows, type MoveWindow } from '@/lib/dashboard/movers';
import { formatPrice } from '@/lib/format';
import type { Position } from '@/types/api';

const SORTS = [
  { value: 'day', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'open', label: 'Since purchase' },
] as const;

interface MoversSheetProps {
  open: boolean;
  onClose: () => void;
  positions: Position[];
  initial: MoveWindow;
}

/** Every holding, ranked by its move. */
export function MoversSheet({ open, onClose, positions, initial }: MoversSheetProps) {
  const [by, setBy] = useState<MoveWindow>(initial);
  const list = useMemo(() => moverRows(positions, by), [positions, by]);
  return (
    <Sheet open={open} onClose={onClose} title={`All ${positions.length} holdings`}>
      <SegmentedControl label="Rank by" options={SORTS} value={by} onChange={setBy} size="md" className="mb-3" />
      <ul>
        {list.map((r) => (
          <li key={r.symbol} className="border-t border-line first:border-t-0" onClick={onClose}>
            <TickerLink symbol={r.symbol} className="flex min-h-[52px] items-center gap-3">
              <span className="min-w-0 flex-1">
                <span className="block font-mono text-sm font-semibold text-cyan">{r.symbol}</span>
                {r.name && <span className="block truncate text-[13px] text-foreground-muted">{r.name}</span>}
              </span>
              <span className="text-sm text-foreground-muted">{r.pricePending ? 'Price pending' : <span className="font-mono">{formatPrice(r.price)}</span>}</span>
              <Change value={r.pct} className="w-24 text-right text-sm" />
            </TickerLink>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
