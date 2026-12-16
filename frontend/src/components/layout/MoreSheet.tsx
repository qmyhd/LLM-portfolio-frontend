'use client';

import { usePathname } from 'next/navigation';
import { clsx } from 'clsx';
import { ChevronRightIcon } from '@heroicons/react/24/outline';
import { AppLink } from '@/components/ui/AppLink';
import { Change } from '@/components/ui/Change';
import { Sheet } from '@/components/ui/Sheet';
import { TickerLink } from '@/components/ui/TickerLink';
import { useFavoriteQuotes, useFavorites } from '@/hooks/useFavorites';
import { usePrivacy } from '@/hooks/usePrivacy';
import { MORE_NAV, PRIMARY_NAV, visibleTo } from '@/lib/nav';

/** The phone's More tab: every page the tab bar has no room for, and the favorites. */
export function MoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const pathname = usePathname();
  const { isOwner } = usePrivacy();
  const { favorites } = useFavorites();
  const quotes = useFavoriteQuotes(favorites, open);
  const pages = [...PRIMARY_NAV.filter((i) => i.href === '/profiles'), ...visibleTo(MORE_NAV, isOwner)];

  return (
    <Sheet open={open} onClose={onClose} title="More">
      <ul className="-my-1">
        {pages.map((i) => (
          <li key={i.href} className="border-t border-line first:border-t-0">
            <AppLink href={i.href} onClick={onClose} aria-current={pathname === i.href ? 'page' : undefined} className={clsx('press flex min-h-[48px] items-center justify-between text-[16px]', pathname === i.href && 'text-cyan')}>
              {i.name}
              <ChevronRightIcon className="h-4 w-4 text-foreground-subtle" aria-hidden="true" />
            </AppLink>
          </li>
        ))}
      </ul>
      <h3 className="section-heading mb-1 mt-6">Favorites</h3>
      {favorites.length === 0 ? (
        <p className="text-sm text-foreground-muted">Star a ticker in search and it shows up here.</p>
      ) : (
        <ul>
          {favorites.map((t) => (
            <li key={t} className="border-t border-line first:border-t-0" onClick={onClose}>
              <TickerLink symbol={t} className="flex min-h-[48px] items-center justify-between">
                <span className="font-mono font-semibold text-cyan">{t}</span>
                {quotes.has(t) && <Change value={quotes.get(t)!.changePercent} />}
              </TickerLink>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
