'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { clsx } from 'clsx';
import { BriefcaseIcon, ClockIcon, EllipsisHorizontalIcon, LightBulbIcon, NewspaperIcon } from '@heroicons/react/24/outline';
import {
  BriefcaseIcon as BriefcaseSolid,
  ClockIcon as ClockSolid,
  EllipsisHorizontalIcon as EllipsisSolid,
  LightBulbIcon as LightBulbSolid,
  NewspaperIcon as NewspaperSolid,
} from '@heroicons/react/24/solid';
import { AppLink } from '@/components/ui/AppLink';
import { PRIMARY_NAV, isActive } from '@/lib/nav';

const loadMore = () => import('./MoreSheet').then((m) => m.MoreSheet);
const MoreSheet = dynamic(loadMore, { ssr: false });

const ICONS: Record<string, [typeof ClockIcon, typeof ClockSolid]> = {
  '/': [NewspaperIcon, NewspaperSolid],
  '/ideas': [LightBulbIcon, LightBulbSolid],
  '/timeline': [ClockIcon, ClockSolid],
  '/portfolio': [BriefcaseIcon, BriefcaseSolid],
};
const TABS = PRIMARY_NAV.filter((i) => ICONS[i.href]);

/** Phones only. Four main places and More, which holds every other page. */
export function TabBar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const elsewhere = !TABS.some((i) => isActive(i, pathname));

  const tab = (on: boolean) => clsx('press flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-2xs font-medium', on ? 'text-cyan' : 'text-foreground-muted');

  return (
    <nav aria-label="Main" className="surface fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-[rgb(var(--c-header)/0.94)] pb-[env(safe-area-inset-bottom,0px)] md:hidden">
      <div className="flex">
        {TABS.map((i) => {
          const on = isActive(i, pathname);
          const Icon = ICONS[i.href][on ? 1 : 0];
          return (
            <AppLink key={i.href} href={i.href} aria-current={on ? (pathname === i.href ? 'page' : 'true') : undefined} className={tab(on)}>
              <Icon className="h-6 w-6" aria-hidden="true" />
              {i.name}
            </AppLink>
          );
        })}
        <button type="button" aria-haspopup="dialog" onPointerDown={() => void loadMore()} onClick={() => { setLoaded(true); setOpen(true); }} className={tab(elsewhere)}>
          {elsewhere ? <EllipsisSolid className="h-6 w-6" aria-hidden="true" /> : <EllipsisHorizontalIcon className="h-6 w-6" aria-hidden="true" />}
          More
        </button>
      </div>
      {loaded && <MoreSheet open={open} onClose={() => setOpen(false)} />}
    </nav>
  );
}
