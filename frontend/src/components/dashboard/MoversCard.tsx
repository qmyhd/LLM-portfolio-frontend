'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { Card, SectionHeading } from '@/components/ui/Card';
import { Change } from '@/components/ui/Change';
import { EmptyState } from '@/components/ui/EmptyState';
import { LoadError } from '@/components/ui/LoadError';
import { Meter } from '@/components/ui/Meter';
import { MiniSparkline } from '@/components/ui/MiniSparkline';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { TickerLink } from '@/components/ui/TickerLink';
import { usePortfolio } from '@/hooks/usePortfolio';
import { useSparklines } from '@/hooks/useSparklines';
import { hasDayMoves, moverRows, type MoveWindow } from '@/lib/dashboard/movers';

const MoversSheet = dynamic(() => import('./MoversSheet').then((m) => m.MoversSheet), { ssr: false });

const WINDOWS = [
  { value: 'day', label: 'Day', title: 'Today' },
  { value: 'week', label: 'Week', title: 'This week' },
  { value: 'open', label: 'Cost', title: 'Since purchase' },
] as const;
const ROW = 46;

/**
 * Holdings by the size of their move. When nothing has moved today it opens on
 * return since purchase instead of a column of zeros. "See all" lists every
 * holding with its price.
 */
export function MoversCard({ rows = 6 }: { rows?: number }) {
  const { data, error, isLoading, isValidating, refresh } = usePortfolio();
  const { sparklinesMap } = useSparklines('1M');
  const [picked, setPicked] = useState<MoveWindow | null>(null);
  const [sheet, setSheet] = useState(false);
  const [sheetLoaded, setSheetLoaded] = useState(false);
  const positions = useMemo(() => data?.positions ?? [], [data?.positions]);
  const over: MoveWindow = picked ?? (positions.length === 0 || hasDayMoves(positions) ? 'day' : 'open');
  const list = useMemo(() => moverRows(positions, over), [positions, over]);

  return (
    <Card className="flex flex-col">
      <SectionHeading title="Movers" action={<SegmentedControl label="Move over" options={WINDOWS} value={over} onChange={setPicked} />} />
      {isLoading && !data ? (
        <>
          <Skeleton.Rows rows={rows} height={ROW} />
          <div className="h-[48px]" />
        </>
      ) : error && !data ? (
        <LoadError what="the movers" onRetry={refresh} retrying={isValidating} className="flex-1" />
      ) : list.length === 0 ? (
        <EmptyState title="No holdings yet" description="Positions show up here after the next brokerage sync." className="flex-1" />
      ) : (
        <>
          <ul>
            {list.slice(0, rows).map((r) => (
              <li key={r.symbol} className="border-t border-line first:border-t-0">
                <TickerLink
                  symbol={r.symbol}
                  className="-mx-2 grid h-[45px] grid-cols-[52px_minmax(0,1fr)_72px_80px] items-center gap-2.5 rounded-control px-2 hover:bg-white/[0.06] sm:grid-cols-[52px_minmax(0,1fr)_60px_44px_80px]"
                >
                  <span className="font-mono text-sm font-semibold text-cyan">{r.symbol}</span>
                  <span className="truncate text-sm text-foreground-muted max-sm:hidden">{r.name}</span>
                  <MiniSparkline data={sparklinesMap[r.symbol] ?? []} width={60} height={22} className="max-sm:w-full" />
                  <Meter value={r.bar} tone={(r.pct ?? 0) < 0 ? 'down' : 'up'} track={false} className="w-full" />
                  <span className="text-right text-sm">
                    {r.pricePending ? <span className="text-xs text-foreground-muted">— Pending</span> : <Change value={r.pct} decimals={1} live />}
                  </span>
                </TickerLink>
              </li>
            ))}
          </ul>
          <div className="mt-auto flex h-[48px] items-end justify-between text-[13px] text-foreground-muted">
            <span className="pb-2">{Math.min(rows, list.length)} of {list.length}</span>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => { setSheetLoaded(true); setSheet(true); }}
              className="-mr-2 flex min-h-[36px] items-center rounded-control px-2 font-medium text-cyan hover:bg-white/[0.06] max-md:min-h-[44px]"
            >
              See all
            </button>
          </div>
        </>
      )}
      {sheetLoaded && <MoversSheet open={sheet} onClose={() => setSheet(false)} positions={positions} initial={over} />}
    </Card>
  );
}
