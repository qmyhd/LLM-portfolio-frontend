'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import { useSWRConfig } from 'swr';
import { clsx } from 'clsx';
import { ArrowPathIcon, ArrowRightOnRectangleIcon, ChevronDownIcon, Cog6ToothIcon, MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { AppLink } from '@/components/ui/AppLink';
import { Menu, menuItem } from '@/components/ui/Menu';
import { usePrivacy } from '@/hooks/usePrivacy';
import { MORE_NAV, PRIMARY_NAV, isActive, visibleTo } from '@/lib/nav';

const loadSearch = () => import('./SearchPanel').then((m) => m.SearchPanel);
const SearchPanel = dynamic(loadSearch, { ssr: false });

const READ_ONLY_TEXT = 'Read-only access. Portfolio sizes are hidden; you see research, timing and percentages.';

export function Header() {
  const pathname = usePathname();
  const { isOwner } = usePrivacy();
  const [searching, setSearching] = useState(false);
  const [searchLoaded, setSearchLoaded] = useState(false);
  const closeSearch = useCallback(() => setSearching(false), []);

  const openSearch = useCallback(() => {
    setSearchLoaded(true);
    setSearching(true);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSearch();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [openSearch]);

  const more = visibleTo(MORE_NAV, isOwner);
  const link = (on: boolean) =>
    clsx('press flex h-9 items-center rounded-control px-3 text-[15px]', on ? 'bg-white/[0.13] text-foreground' : 'text-foreground-muted hover:text-foreground');

  return (
    <header className="surface sticky top-0 z-40 border-b border-white/[0.06] bg-[rgb(var(--c-header)/0.62)] backdrop-blur-xl backdrop-saturate-150">
      <div className="flex h-[var(--header-h)] items-center gap-2 px-4 md:px-6">
        <AppLink href="/" className="press mr-2 flex h-11 items-center whitespace-nowrap text-[17px] font-bold tracking-[-0.01em] lg:mr-4">
          LLM Journal
        </AppLink>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {PRIMARY_NAV.map((i) => {
            const on = isActive(i, pathname);
            return (
              <AppLink key={i.href} href={i.href} aria-current={on ? (pathname === i.href ? 'page' : 'true') : undefined} className={link(on)}>
                {i.name}
              </AppLink>
            );
          })}
          <Menu
            label="More pages"
            align="left"
            buttonClassName={clsx(link(!PRIMARY_NAV.some((i) => isActive(i, pathname)) && more.some((i) => isActive(i, pathname))), 'gap-1')}
            button={<>More <ChevronDownIcon className="h-3.5 w-3.5" aria-hidden="true" /></>}
          >
            {(close) =>
              more.map((i) => (
                <AppLink key={i.href} href={i.href} onClick={close} aria-current={pathname === i.href ? 'page' : undefined} className={clsx(menuItem, pathname === i.href && 'text-foreground')}>
                  {i.name}
                </AppLink>
              ))
            }
          </Menu>
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={openSearch}
            onPointerEnter={() => void loadSearch()}
            onFocus={() => void loadSearch()}
            aria-label="Search tickers"
            aria-keyshortcuts="Control+K Meta+K"
            className="icon-btn max-md:h-11 max-md:w-11 lg:h-9 lg:w-auto lg:gap-2 lg:bg-white/[0.07] lg:px-3"
          >
            <MagnifyingGlassIcon className="h-5 w-5 lg:h-4 lg:w-4" aria-hidden="true" />
            <span className="hidden text-sm lg:inline">Search</span>
            <kbd className="hidden text-2xs text-foreground-subtle lg:inline">Ctrl K</kbd>
          </button>
          <RefreshButton />
          <AccountMenu />
        </div>
      </div>
      {searchLoaded && <SearchPanel open={searching} onClose={closeSearch} />}
    </header>
  );
}

/** Asks again for everything on screen. What is shown stays up until the answers arrive. */
function RefreshButton() {
  const { mutate } = useSWRConfig();
  const [busy, setBusy] = useState(false);
  const refresh = async () => {
    setBusy(true);
    try {
      await mutate((key: unknown) => typeof key === 'string' && key.startsWith('/api/'));
    } catch {
      /* each section shows its own error */
    } finally {
      setBusy(false);
    }
  };
  return (
    <button type="button" onClick={refresh} disabled={busy} aria-label="Refresh data" title="Refresh data" className="icon-btn max-md:h-11 max-md:w-11">
      <ArrowPathIcon className={clsx('h-5 w-5', busy && 'animate-spin')} aria-hidden="true" />
    </button>
  );
}

function AccountMenu() {
  const { data: session } = useSession();
  const email = session?.user?.email ?? '';
  const role = session?.user?.role ?? 'pending';
  return (
    <Menu
      label="Account"
      className="w-64"
      buttonClassName="ml-1 flex h-11 w-11 items-center justify-center md:h-9 md:w-9"
      button={
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-cyan text-sm font-semibold text-on-bright">
          {(email.trim()[0] || 'U').toUpperCase()}
        </span>
      }
    >
      {(close) => (
        <>
          <div className="px-3 pb-2.5 pt-1.5">
            <p className="truncate text-sm font-medium" title={email}>{email || 'Signed in'}</p>
            <p className="text-[13px] capitalize text-foreground-muted">{role}</p>
            {(role === 'guest' || role === 'family') && <p className="mt-1 text-xs leading-snug text-foreground-muted">{READ_ONLY_TEXT}</p>}
          </div>
          <div className="border-t border-edge pt-1.5">
            <AppLink href="/settings" onClick={close} className={menuItem}>
              <Cog6ToothIcon className="h-4 w-4" aria-hidden="true" /> Settings
            </AppLink>
            <button type="button" onClick={() => signOut({ callbackUrl: '/login' })} className={menuItem}>
              <ArrowRightOnRectangleIcon className="h-4 w-4" aria-hidden="true" /> Sign out
            </button>
          </div>
        </>
      )}
    </Menu>
  );
}
