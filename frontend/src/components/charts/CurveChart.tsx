'use client';

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { clsx } from 'clsx';
import { curveShape, nearestIndex, type CurvePoint } from '@/lib/dashboard/curve';
import { formatDate } from '@/lib/format';

interface CurveChartProps {
  points: CurvePoint[];
  /** Keep zero in view and colour above it green, below it red. Off for a plain amount. */
  fromZero?: boolean;
  format: (v: number) => string;
  /** Axis labels, when they should be shorter than the readout. */
  formatTick?: (v: number) => string;
  /** The whole chart in one sentence. */
  label: string;
  className?: string;
}

type Band = 'up' | 'down' | 'plain';
const AXIS = 48;
const FOOT = 22;
const FILL: Record<Band, string> = { up: 'fill-up', down: 'fill-down', plain: 'fill-cyan' };
const STROKE: Record<Band, string> = { up: 'stroke-up', down: 'stroke-down', plain: 'stroke-cyan' };
const TOKEN: Record<Band, string> = { up: '--c-up', down: '--c-down', plain: '--c-cyan' };

/**
 * A line over time, with a readout that follows the pointer, finger or arrow
 * keys. Fills its parent, which sets the height. Plain SVG on the design tokens:
 * use it for one series. Candles and
 * overlays belong to lightweight-charts, loaded with next/dynamic.
 */
export function CurveChart({ points, fromZero = false, format, formatTick = format, label, className }: CurveChartProps) {
  const box = useRef<HTMLDivElement>(null);
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const [at, setAt] = useState<number | null>(null);
  const id = useId().replace(/:/g, '');

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ width: Math.round(e.contentRect.width), height: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = points.length;
  const plotW = Math.max(0, width - AXIS);
  const plotH = Math.max(0, height - FOOT);
  const shape = useMemo(
    () => (n > 1 && plotW > 0 ? curveShape(points.map((p) => p.value), plotW, plotH, fromZero) : null),
    [points, n, plotW, plotH, fromZero],
  );

  const follow = (e: PointerEvent<HTMLDivElement>) => {
    setAt(nearestIndex(e.clientX - e.currentTarget.getBoundingClientRect().left, plotW, n));
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step) {
      e.preventDefault();
      setAt((i) => Math.max(0, Math.min(n - 1, (i ?? n - 1) + step * (e.shiftKey ? 5 : 1))));
    } else if (e.key === 'Escape') setAt(null);
  };

  const picked = at !== null && at < n ? points[at] : null;
  const last = points[n - 1];
  const bandOf = (v: number): Band => (!fromZero ? 'plain' : v >= 0 ? 'up' : 'down');
  const bands: [Band, number, number][] = !shape ? [] : fromZero ? [['up', -8, shape.baseY], ['down', shape.baseY, plotH + 4]] : [['plain', -8, plotH + 4]];
  const dateMarks = n > 1 ? [...new Set([0, Math.round((n - 1) / 3), Math.round(((n - 1) * 2) / 3), n - 1])] : [];

  return (
    <div
      ref={box}
      role="img"
      aria-label={label}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onBlur={() => setAt(null)}
      onPointerMove={follow}
      onPointerDown={follow}
      onPointerLeave={() => setAt(null)}
      onPointerCancel={() => setAt(null)}
      className={clsx('relative h-full touch-pan-y select-none rounded-control', className)}
    >
      {shape && (
        <svg width={width} height={height} aria-hidden="true" className="absolute inset-0 overflow-visible">
          <defs>
            <clipPath id={`${id}-draw`}>
              <rect x={-4} y={-8} width={plotW + 12} height={plotH + 16} className="curve-draw" />
            </clipPath>
            {bands.map(([band, top, bottom]) => (
              <clipPath key={band} id={`${id}-${band}`}>
                <rect x={-4} y={top} width={plotW + 12} height={Math.max(0, bottom - top)} />
              </clipPath>
            ))}
            {bands.map(([band]) => (
              <linearGradient key={band} id={`${id}-g-${band}`} x1="0" x2="0" y1={band === 'down' ? 1 : 0} y2={band === 'down' ? 0 : 1}>
                <stop offset="0" style={{ stopColor: `rgb(var(${TOKEN[band]}))`, stopOpacity: 0.34 }} />
                <stop offset="1" style={{ stopColor: `rgb(var(${TOKEN[band]}))`, stopOpacity: 0 }} />
              </linearGradient>
            ))}
          </defs>

          {shape.ticks.map((t) => (
            <g key={t}>
              <line x1={0} x2={plotW} y1={shape.y(t)} y2={shape.y(t)} className={fromZero && t === 0 ? 'stroke-white/35' : 'stroke-white/[0.13]'} />
              <text x={width} y={shape.y(t) + 4} textAnchor="end" className="fill-foreground-subtle font-mono text-2xs">{formatTick(t)}</text>
            </g>
          ))}
          {dateMarks.map((i, k) => (
            <text key={i} x={shape.x(i)} y={height - 4} textAnchor={k === 0 ? 'start' : k === dateMarks.length - 1 ? 'end' : 'middle'} className="fill-foreground-subtle font-mono text-2xs">
              {formatDate(points[i].date, 'short')}
            </text>
          ))}

          <g clipPath={`url(#${id}-draw)`}>
            {bands.map(([band]) => (
              <g key={band} clipPath={`url(#${id}-${band})`}>
                <path d={shape.area} fill={`url(#${id}-g-${band})`} />
                <path d={shape.line} fill="none" strokeWidth={2.2} strokeLinejoin="round" strokeLinecap="round" className={STROKE[band]} />
              </g>
            ))}
            {!picked && <circle cx={shape.x(n - 1)} cy={shape.y(last.value)} r={4.5} className={FILL[bandOf(last.value)]} />}
          </g>

          {picked && at !== null && (
            <g>
              <line x1={shape.x(at)} x2={shape.x(at)} y1={0} y2={plotH} className="stroke-white/50" />
              <circle cx={shape.x(at)} cy={shape.y(picked.value)} r={5} className={FILL[bandOf(picked.value)]} />
            </g>
          )}
        </svg>
      )}
      {picked && shape && at !== null && (
        <div
          role="status"
          className="pointer-events-none absolute left-0 top-0 whitespace-nowrap rounded-chip bg-overlay px-2.5 py-1 text-xs shadow-float"
          style={{ transform: `translateX(${shape.x(at)}px) translateX(${at > n / 2 ? 'calc(-100% - 10px)' : '10px'})` }}
        >
          <span className="text-foreground-muted">{formatDate(picked.date)}</span>{' '}
          <span className={clsx('font-mono font-medium', !fromZero ? 'text-foreground' : picked.value >= 0 ? 'text-up' : 'text-down')}>{format(picked.value)}</span>
        </div>
      )}
    </div>
  );
}
