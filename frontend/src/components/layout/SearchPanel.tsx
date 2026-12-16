'use client';

import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import { usePathname } from 'next/navigation';
import useSWR from 'swr';
import { clsx } from 'clsx';
import { MagnifyingGlassIcon, StarIcon } from '@heroicons/react/24/outline';
import { StarIcon as StarSolid } from '@heroicons/react/24/solid';
import { useNavigate } from '@/components/layout/PageTransition';
import { Change } from '@/components/ui/Change';
import { Chip } from '@/components/ui/Chip';
import { useFavoriteQuotes, useFavorites } from '@/hooks/useFavorites';
import { useModal } from '@/hooks/useModal';
import { apiFetcher } from '@/lib/api-fetcher';
import { parseBucket, stockHref } from '@/lib/bucket';

interface SearchResult {
  symbol: string;
  name: string;
  type: 'stock' | 'etf';
}

/** Find a ticker, or open any symbol by typing it. Starred tickers wait here before you type. */
export function SearchPanel({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { mounted, dialogProps } = useModal(open, onClose, 200);
  if (!mounted) return null;
  return (
    <dialog {...dialogProps} aria-label="Search tickers" className="search-dialog" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <Search onClose={onClose} active={open} />
    </dialog>
  );
}

function Search({ onClose, active }: { onClose: () => void; active: boolean }) {
  const navigate = useNavigate();
  const pathname = usePathname();
  const { favorites, toggle } = useFavorites();
  const quotes = useFavoriteQuotes(favorites, active);
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const [chosen, setChosen] = useState(false); // moved with the arrow keys

  useEffect(() => {
    const t = setTimeout(() => setQuery(text.trim()), 150);
    return () => clearTimeout(t);
  }, [text]);

  // The previous answers stay up while the next ones load (keepPreviousData).
  const { data, isLoading } = useSWR<{ results?: SearchResult[] }>(query ? `/api/search?q=${encodeURIComponent(query)}&limit=8` : null, apiFetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 60_000,
  });

  const typed = text.trim().toUpperCase();
  const settled = text.trim() === query && !isLoading;
  const found = typed ? [...(data?.results ?? [])].sort((a, b) => Number(b.symbol === typed) - Number(a.symbol === typed)) : [];
  const rows: { symbol: string; name?: string; etf?: boolean; open?: boolean }[] = typed
    ? [
        ...found.map((r) => ({ symbol: r.symbol, name: r.name, etf: r.type === 'etf' })),
        ...(found.some((r) => r.symbol === typed) ? [] : [{ symbol: typed, open: true }]),
      ]
    : favorites.map((symbol) => ({ symbol }));
  const selected = Math.min(at, rows.length - 1);

  const go = (symbol: string) => {
    // Only Portfolio and stock pages carry a bucket.
    const scoped = pathname.startsWith('/portfolio') || pathname.startsWith('/stock');
    const bucket = scoped ? parseBucket(new URLSearchParams(window.location.search).get('bucket')) : null;
    onClose();
    navigate(stockHref(symbol, bucket));
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    // Enter opens the highlighted row. Pressed before the answers are in, it opens what was typed.
    if (rows[selected]) go(chosen || settled || !typed ? rows[selected].symbol : typed);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    setChosen(true);
    setAt(Math.max(0, Math.min(rows.length - 1, selected + (e.key === 'ArrowDown' ? 1 : -1))));
  };

  return (
    <div data-panel data-fade className="search-panel surface">
      <form onSubmit={submit} className="flex items-center gap-3 border-b border-edge px-4">
        <MagnifyingGlassIcon className="h-5 w-5 shrink-0 text-foreground-subtle" aria-hidden="true" />
        <input
          data-autofocus
          type="text"
          inputMode="search"
          enterKeyHint="go"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          role="combobox"
          aria-expanded={rows.length > 0}
          aria-controls="search-results"
          aria-activedescendant={rows[selected] ? `search-${rows[selected].symbol}` : undefined}
          aria-label="Ticker or company"
          placeholder="Ticker or company"
          value={text}
          onChange={(e) => { setText(e.target.value); setAt(0); setChosen(false); }}
          onKeyDown={onKeyDown}
          className="h-14 min-w-0 flex-1 bg-transparent text-[17px] text-foreground outline-none placeholder:text-foreground-subtle"
        />
        <button type="button" onClick={onClose} className="btn-ghost -mr-3 px-3">Cancel</button>
      </form>

      <div className="min-h-[72px] overflow-y-auto overscroll-contain p-2">
        {!typed && <p className="section-heading px-3 pb-1 pt-2">Favorites</p>}
        {rows.length === 0 && <p className="px-3 py-2 text-sm text-foreground-muted">Star a ticker in the results and it waits here.</p>}
        <ul id="search-results" role="listbox" aria-label={typed ? 'Results' : 'Favorites'}>
          {rows.map((r, i) => {
            const starred = favorites.includes(r.symbol);
            return (
              <li
                key={r.symbol}
                id={`search-${r.symbol}`}
                role="option"
                aria-selected={i === selected}
                onPointerMove={() => setAt(i)}
                onClick={() => go(r.symbol)}
                className={clsx('flex min-h-[44px] cursor-pointer items-center gap-3 rounded-control px-3', i === selected && 'bg-white/10')}
              >
                <span className="font-mono text-sm font-semibold text-cyan">{r.symbol}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-foreground-muted">{r.open ? 'Open this ticker' : r.name}</span>
                {r.etf && <Chip>ETF</Chip>}
                {!typed && quotes.has(r.symbol) && <Change value={quotes.get(r.symbol)!.changePercent} className="text-sm" />}
                {!r.open && (
                  <button
                    type="button"
                    aria-label={starred ? `Remove ${r.symbol} from favorites` : `Add ${r.symbol} to favorites`}
                    aria-pressed={starred}
                    onClick={(e) => { e.stopPropagation(); toggle(r.symbol); }}
                    className="icon-btn -mr-2 max-md:h-11 max-md:w-11"
                  >
                    {starred ? <StarSolid className="h-4 w-4 text-amber" /> : <StarIcon className="h-4 w-4" />}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
