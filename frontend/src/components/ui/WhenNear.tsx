'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Holds a section back until it is about to scroll into view, so neither its
 * code nor its requests compete with the top of the page. `height` is the
 * space it will roughly take. Never use it for anything in the first screen.
 */
export function WhenNear({ height, children }: { height: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el || near) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: '600px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [near]);

  return <div ref={box} style={near ? undefined : { minHeight: height }}>{near && children}</div>;
}
