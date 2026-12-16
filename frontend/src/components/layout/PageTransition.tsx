'use client';

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';

/** Longest the old page is frozen while the new one gets ready. */
const HOLD_MS = 250;

type Navigate = (href: string, opts?: { replace?: boolean }) => void;
type WithTransitions = Document & {
  startViewTransition?: (update: () => Promise<void>) => { ready: Promise<void>; finished: Promise<void> };
};

const NavigateContext = createContext<Navigate | null>(null);
const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Cross-fades between pages.
 *
 * The old page stays up until the new one has rendered. Where the browser has
 * view transitions, the two are cross-faded; if the new page takes longer than
 * HOLD_MS the old page is simply live again until it arrives, then the new one
 * fades in. Nothing slides, and a second click is never blocked.
 *
 * Used through <AppLink> and useNavigate(). Back and forward are left alone:
 * the browser (and the iOS swipe) already animates those.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const box = useRef<HTMLDivElement>(null);
  const release = useRef<(() => void) | null>(null);
  const shown = useRef(pathname);

  useIsoLayoutEffect(() => {
    if (shown.current === pathname) return;
    shown.current = pathname;
    if (release.current) release.current();
    else box.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
  }, [pathname]);

  const navigate = useCallback<Navigate>(
    (href, opts) => {
      const go = () => (opts?.replace ? router.replace(href) : router.push(href));
      const doc = document as WithTransitions;
      const samePage = new URL(href, window.location.href).pathname === window.location.pathname;
      if (samePage || !doc.startViewTransition || document.visibilityState !== 'visible') return go();

      release.current?.();
      const change = doc.startViewTransition(
        () =>
          new Promise<void>((resolve) => {
            const done = () => {
              clearTimeout(timer);
              release.current = null;
              resolve();
            };
            const timer = setTimeout(done, HOLD_MS);
            release.current = done;
            go();
          }),
      );
      // A newer navigation skips this one; that is expected, not an error.
      change.ready.catch(() => {});
      change.finished.catch(() => {});
    },
    [router],
  );

  return (
    <NavigateContext.Provider value={navigate}>
      <div ref={box}>{children}</div>
    </NavigateContext.Provider>
  );
}

/** Go to a page from code, with the same cross-fade as <AppLink>. */
export function useNavigate(): Navigate {
  const navigate = useContext(NavigateContext);
  const router = useRouter();
  return navigate ?? ((href, opts) => (opts?.replace ? router.replace(href) : router.push(href)));
}
