'use client';

import { Suspense, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { isBare, skyFor, type Sky } from '@/lib/nav';
import { Header } from './Header';
import { PageTransition } from './PageTransition';
import { TabBar } from './TabBar';
import { StripFrame, TickerStrip } from './TickerStrip';

const SKIES: Sky[] = ['sky', 'dusk', 'night'];

/**
 * Everything around a page: the background, header, ticker strip and phone tab
 * bar. It lives in the root layout, so it stays put while pages change. Pages
 * render a <Page> and nothing else.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const sky = skyFor(pathname);
  const bare = isBare(pathname);

  return (
    <div data-sky={sky}>
      <div className="page-sky" aria-hidden="true">
        {SKIES.map((s) => <i key={s} className={s} data-on={s === sky} data-fade />)}
      </div>
      {bare ? (
        <PageTransition>{children}</PageTransition>
      ) : (
        <>
          <a href="#main" className="sr-only z-[60] rounded-control bg-cyan px-4 py-2 text-on-bright focus:not-sr-only focus:fixed focus:left-4 focus:top-3">
            Skip to content
          </a>
          <Header />
          <Suspense fallback={<StripFrame />}>
            <TickerStrip />
          </Suspense>
          <PageTransition>{children}</PageTransition>
          <TabBar />
        </>
      )}
    </div>
  );
}
