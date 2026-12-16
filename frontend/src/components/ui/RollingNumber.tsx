'use client';

import { useEffect, useRef, useState } from 'react';

interface Frame {
  text: string;
  prev: string | null;
  up: boolean;
  /** Changes with every update, so an interrupted roll starts over from the new digits. */
  tick: number;
}

const digits = (s: string) => Number(s.replace(/[^\d.-]/g, '')) || 0;

/**
 * A formatted number whose changed characters roll to their new value, up for
 * a rise and down for a fall. The first value just appears. Pass the finished
 * text ("+24.8%"); screen readers get it whole.
 */
export function RollingNumber({ text, className }: { text: string; className?: string }) {
  const [frame, setFrame] = useState<Frame>({ text, prev: null, up: true, tick: 0 });
  const latest = useRef(text);

  useEffect(() => {
    if (latest.current === text) return;
    const from = latest.current;
    latest.current = text;
    // Arriving from a placeholder is not a change in value.
    const real = /\d/.test(from) && /\d/.test(text);
    setFrame((f) => ({ text, prev: real ? from : null, up: digits(text) >= digits(from), tick: f.tick + 1 }));
  }, [text]);

  const now = [...frame.text];
  const before = frame.prev === null ? null : [...frame.prev];
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" style={{ ['--roll' as string]: frame.up ? '100%' : '-100%' }}>
        {now.map((ch, i) => {
          const fromEnd = now.length - i; // line digits up from the right, where the units are
          const old = before ? before[before.length - fromEnd] ?? '' : ch;
          if (old === ch) return <span key={fromEnd}>{ch}</span>;
          return (
            <span key={`${fromEnd}-${frame.tick}`} className="roll-cell">
              <span className="roll-in">{ch}</span>
              {old && <span className="roll-out">{old}</span>}
            </span>
          );
        })}
      </span>
    </span>
  );
}
