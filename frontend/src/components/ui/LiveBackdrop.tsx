'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';

const LiquidGradientBackground = dynamic(() => import('./LiquidGradientBackground').then((m) => m.LiquidGradientBackground), { ssr: false });

/**
 * The moving gradient behind sign-in and the approval page. It is decoration,
 * so it waits: three.js is fetched only once the page is idle, and never on
 * small screens, on a data-saving connection or with reduced motion. Until
 * then, and without it, the page has its ordinary night sky.
 */
export function LiveBackdrop() {
  const [on, setOn] = useState(false);

  useEffect(() => {
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    const able = window.matchMedia('(min-width: 1024px) and (prefers-reduced-motion: no-preference)').matches;
    if (saving || !able) return;
    if (!('requestIdleCallback' in window)) {
      const t = setTimeout(() => setOn(true), 1500);
      return () => clearTimeout(t);
    }
    const id = requestIdleCallback(() => setOn(true), { timeout: 4000 });
    return () => cancelIdleCallback(id);
  }, []);

  return (
    <div aria-hidden="true" className={`pointer-events-none fixed inset-0 transition-opacity duration-sheet ${on ? 'opacity-30' : 'opacity-0'}`}>
      {on && <LiquidGradientBackground />}
    </div>
  );
}
