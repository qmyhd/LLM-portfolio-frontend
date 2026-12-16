import type { Position } from '@/types/api';

export interface Slice {
  key: string;
  /** Ticker, or null for everything that did not make the list. */
  symbol: string | null;
  /** Percent of the holdings. */
  pct: number;
  /** How many holdings it stands for. */
  count: number;
}

/** The biggest holdings by the server's own weight, and the rest as one slice. One leftover is shown by name. */
export function allocation(positions: Position[], top = 5): Slice[] {
  const bySymbol = new Map<string, number>();
  for (const p of positions) {
    const w = p.portfolioDiversity;
    if (w == null || !Number.isFinite(w) || w <= 0) continue;
    bySymbol.set(p.symbol, (bySymbol.get(p.symbol) ?? 0) + w);
  }
  const all = [...bySymbol].sort((a, b) => b[1] - a[1]);
  const cut = all.length === top + 1 ? top + 1 : top;
  const named: Slice[] = all.slice(0, cut).map(([symbol, pct]) => ({ key: symbol, symbol, pct, count: 1 }));
  const rest = all.slice(cut);
  if (rest.length > 0) named.push({ key: 'other', symbol: null, pct: rest.reduce((s, [, w]) => s + w, 0), count: rest.length });
  return named;
}
