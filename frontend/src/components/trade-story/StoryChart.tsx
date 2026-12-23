'use client';

/**
 * The story chart: an SVG drawn at its measured on-screen width (so text stays
 * 11px or more on any screen), ported from the approved mockup's drawChart.
 *
 * Price area and line split at price gaps (a dotted connector labelled "no
 * price data"), month ticks, the selected note's levels (bands and dashed
 * targets) with "target hit" markers, buy and sell triangles with a callout on
 * the selected trade, and note dots (filled: the owner's own call; hollow: a
 * relayed call). Every marker is keyboard-focusable and has a tooltip.
 */

import { memo, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { StoryBar, StoryNote, StoryTrade } from '@/types/api';
import { calloutBox, chartHeight, chartMargins, niceTicks, segments, type LevelBand } from '@/lib/trade-story/geometry';
import { dateLabel, etDate, etLabel, etMonthDay, money } from '@/lib/trade-story/copy';
import { dayMs, isBuy } from '@/lib/trade-story/view';
import { CHART_FONT, STORY } from './story-theme';

const DAY_MS = 86_400_000;
/** approximate advance of one character at the 11.5px label size */
const CHAR_PX = 6.4;

export interface StoryChartProps {
  symbol: string;
  bars: StoryBar[];
  gaps: string[][];
  trades: StoryTrade[];
  notes: StoryNote[];
  selTradeId: string;
  selNoteId: string | null;
  levels: LevelBand[];
  /** YYYY-MM-DD dates on which a target of the selected note was reached */
  hits: string[];
  /** window, as YYYY-MM-DD bar dates */
  from: string;
  to: string;
  isOwner: boolean;
  onNote: (id: string) => void;
  onTrade: (id: string) => void;
}

interface Tip {
  x: number;
  y: number;
  title: string;
  body: string;
}

function useMeasuredWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWidth(Math.round(el.clientWidth));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

function activateOnKey(fn: () => void) {
  return (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fn();
    }
  };
}

export function StoryChart(props: StoryChartProps) {
  const { ref, width } = useMeasuredWidth();
  const [tip, setTip] = useState<Tip | null>(null);

  return (
    <div ref={ref} className="relative w-full">
      {width > 0 && <ChartSvg {...props} width={width} onTip={setTip} />}
      {tip && (
        <div
          role="tooltip"
          className="pointer-events-none absolute z-10 max-w-[280px] rounded-[10px] border border-story-rule bg-story-tip px-2.5 py-2 text-[12.5px] leading-snug text-story-ink shadow-[0_8px_24px_rgba(0,0,0,.35)]"
          style={{ left: Math.max(0, Math.min(tip.x + 12, width - 280)), top: tip.y + 14 }}
        >
          <div className="mb-0.5 text-story-muted">{tip.title}</div>
          {tip.body}
        </div>
      )}
    </div>
  );
}

// memo: a hover only changes the tooltip state in StoryChart, so the SVG (hundreds of nodes) is not rebuilt
export const ChartSvg = memo(function ChartSvg({
  symbol,
  bars,
  gaps,
  trades,
  notes,
  selTradeId,
  selNoteId,
  levels,
  hits,
  from,
  to,
  isOwner,
  onNote,
  onTrade,
  width: W,
  onTip,
}: StoryChartProps & { width: number; onTip: (t: Tip | null) => void }) {
  const H = chartHeight(W);
  const m = chartMargins(W);
  const fromMs = dayMs(from);
  const toMs = dayMs(to);

  const geo = useMemo(() => {
    const pts = bars.filter((b) => b.d >= from && b.d <= to);
    if (pts.length === 0) return null;
    let lo = Math.min(...pts.map((p) => p.l));
    let hi = Math.max(...pts.map((p) => p.h));
    for (const L of levels) {
      const a = L.value ?? L.low ?? L.high;
      const b = L.value ?? L.high ?? L.low;
      if (a == null || b == null) continue;
      if (a > lo * 0.75 && b < hi * 1.5) {
        lo = Math.min(lo, a);
        hi = Math.max(hi, b);
      }
    }
    const pad = (hi - lo) * 0.08 || 1;
    return { pts, lo: lo - pad, hi: hi + pad };
  }, [bars, from, to, levels]);

  if (!geo) return null;
  const { pts, lo, hi } = geo;
  const span = Math.max(toMs - fromMs, DAY_MS);
  const X = (t: number) => m.l + ((t - fromMs) / span) * (W - m.l - m.r);
  const Y = (v: number) => m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b);
  const plotRight = W - m.r;
  const barIdx = new Map(bars.map((b, i) => [b.d, i]));

  const show = (x: number, y: number, title: string, body: string) => () => onTip({ x, y, title, body });
  const hide = () => onTip(null);
  const out: ReactNode[] = [];

  // grid and price labels
  niceTicks(lo, hi).forEach((v) => {
    out.push(
      <line key={`g${v}`} x1={m.l} x2={plotRight} y1={Y(v)} y2={Y(v)} stroke={STORY.rule2} />,
      <text key={`gt${v}`} x={m.l - 8} y={Y(v) + 4} textAnchor="end" fill={STORY.faint} fontSize={CHART_FONT.axis}>
        {'$' + (v >= 100 ? v.toFixed(0) : v.toFixed(v % 1 ? 1 : 0))}
      </text>,
    );
  });

  // month ticks
  const months: number[] = [];
  const d = new Date(fromMs);
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + 1);
  while (d.getTime() <= toMs) {
    months.push(d.getTime());
    d.setUTCMonth(d.getUTCMonth() + 1);
  }
  const every = Math.max(1, Math.ceil(months.length / (W < 600 ? 4 : 9)));
  let lastYear: number | null = null;
  months.forEach((t, k) => {
    if (k % every) return;
    const dt = new Date(t);
    const yr = dt.getUTCFullYear();
    const label =
      dt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }) +
      (yr !== lastYear ? ' ’' + String(yr).slice(2) : '');
    lastYear = yr;
    out.push(
      <line key={`m${t}`} x1={X(t)} x2={X(t)} y1={H - m.b} y2={H - m.b + 4} stroke={STORY.rule} />,
      <text key={`mt${t}`} x={X(t)} y={H - m.b + 17} textAnchor="middle" fill={STORY.faint} fontSize={CHART_FONT.axis}>
        {label}
      </text>,
    );
  });

  // levels named in the selected note, from the post for the 3-month scoring window
  levels.forEach((L, k) => {
    const x0 = Math.max(X(dayMs(L.from)), m.l);
    const x1 = Math.min(X(dayMs(L.to)), plotRight);
    if (x1 <= x0) return;
    let mid: number;
    if (L.value != null && L.low == null && L.high == null) {
      mid = L.value;
      out.push(
        <line key={`lv${k}`} x1={x0} x2={x1} y1={Y(L.value)} y2={Y(L.value)} stroke={STORY.level} strokeDasharray="5 5" strokeWidth={1.3} />,
      );
    } else {
      const a = L.low ?? L.high!;
      const b = L.high ?? L.low!;
      mid = (a + b) / 2;
      const yA = Y(b);
      const h = Math.max(Y(a) - yA, 2);
      const zone = L.kind === 'zone';
      out.push(
        <rect
          key={`lv${k}`}
          x={x0}
          y={yA - (h < 3 ? 1 : 0)}
          width={x1 - x0}
          height={Math.max(h, 3)}
          fill={zone ? 'rgba(70,199,174,.10)' : 'rgba(167,177,255,.12)'}
          stroke={zone ? 'rgba(70,199,174,.55)' : 'rgba(167,177,255,.55)'}
          strokeWidth={1}
          strokeDasharray={zone ? '3 3' : undefined}
        />,
      );
    }
    const atEdge = x1 >= plotRight - 1;
    const lx = atEdge ? plotRight + 8 : x1 + 6;
    const room = W - lx - 2;
    let text = L.label;
    if (text.length * CHAR_PX > room) text = text.replace(/^\S+\s/, ''); // "support 40–42" -> "40–42"
    if (text.length * CHAR_PX <= room) {
      out.push(
        <text key={`lt${k}`} x={lx} y={Y(mid) + 4} fill={STORY.level} fontSize={CHART_FONT.label}>
          {text}
        </text>,
      );
    }
  });

  // price: area and line, split at gaps, joined by a labelled dotted connector
  const segs = segments(pts, gaps).filter((s) => s.length > 0);
  segs.forEach((sg, k) => {
    const line = sg.map((p, j) => `${j ? 'L' : 'M'}${X(dayMs(p.d)).toFixed(1)} ${Y(p.c).toFixed(1)}`).join(' ');
    const xa = X(dayMs(sg[0].d));
    const xb = X(dayMs(sg[sg.length - 1].d));
    out.push(
      <path key={`a${k}`} d={`${line} L${xb} ${H - m.b} L${xa} ${H - m.b} Z`} fill="url(#story-area)" />,
      <path key={`p${k}`} d={line} fill="none" stroke={STORY.price} strokeWidth={1.6} strokeLinejoin="round" />,
    );
    const next = segs[k + 1];
    if (next) {
      const a = sg[sg.length - 1];
      const b = next[0];
      const gx1 = X(dayMs(a.d));
      const gx2 = X(dayMs(b.d));
      out.push(
        <g key={`gap${k}`}>
          <title>{`No price data from ${dateLabel(a.d)} to ${dateLabel(b.d)}`}</title>
          <line x1={gx1} y1={Y(a.c)} x2={gx2} y2={Y(b.c)} stroke={STORY.faint} strokeDasharray="2 4" />
          <text x={(gx1 + gx2) / 2} y={H - m.b - 8} textAnchor="middle" fill={STORY.faint} fontSize={CHART_FONT.gap}>
            no price data
          </text>
        </g>,
      );
    }
  });

  // target-hit markers
  hits.forEach((date) => {
    const i = barIdx.get(date);
    if (i == null) return;
    const p = bars[i];
    if (p.d < from || p.d > to) return;
    const x = X(dayMs(p.d));
    const y = Y(p.h);
    const label = `target hit ${etMonthDay(p.d + 'T12:00:00Z')}`;
    out.push(
      <g key={`hit${date}`}>
        <path
          className="story-marker"
          d={`M${x} ${y - 7} L${x + 6} ${y} L${x} ${y + 7} L${x - 6} ${y} Z`}
          fill={STORY.level}
          tabIndex={0}
          role="img"
          aria-label={`Target reached on ${dateLabel(p.d)}`}
          onMouseEnter={show(x, y, dateLabel(p.d), `Target reached, high ${money(p.h)}`)}
          onFocus={show(x, y, dateLabel(p.d), `Target reached, high ${money(p.h)}`)}
          onMouseLeave={hide}
          onBlur={hide}
        />
        <text x={x} y={y - 12} textAnchor="middle" fill={STORY.level} fontSize={CHART_FONT.label}>
          {label}
        </text>
      </g>,
    );
  });

  // trades: small triangles, the selected one larger with a callout
  const tradeNodes: ReactNode[] = [];
  let callout: ReactNode = null;
  trades.forEach((tr) => {
    const day = etDate(tr.executedAt);
    let i = -1;
    for (let j = 0; j < bars.length && bars[j].d <= day; j++) i = j;
    if (i < 0) return;
    const p = bars[i];
    if (p.d < from || p.d > to) return;
    const x = X(dayMs(p.d));
    const y = Y(tr.price);
    const buy = isBuy(tr);
    const sel = tr.id === selTradeId;
    const colour = buy ? STORY.buy : STORY.sell;
    if (sel) {
      const label = `${buy ? 'Bought' : 'Sold'} ${money(tr.price)}`;
      const box = calloutBox(x, label.length, W, m);
      const by = buy ? Math.min(y + 18, H - m.b - 26) : Math.max(y - 44, m.t);
      tradeNodes.push(
        <line key={`sl${tr.id}`} x1={x} x2={x} y1={m.t} y2={H - m.b} stroke={colour} strokeOpacity={0.35} strokeDasharray="2 3" />,
      );
      callout = (
        <g key="callout" pointerEvents="none">
          <rect x={box.x} y={by} width={box.w} height={24} rx={7} fill={colour} />
          <text x={box.x + box.w / 2} y={by + 16} textAnchor="middle" fill={STORY.bg} fontSize={CHART_FONT.callout} fontWeight={600}>
            {label}
          </text>
        </g>
      );
    }
    const s = sel ? 8 : 5.5;
    const tri = buy
      ? `M${x} ${y + 3} L${x + s} ${y + 3 + s * 1.5} L${x - s} ${y + 3 + s * 1.5} Z`
      : `M${x} ${y - 3} L${x + s} ${y - 3 - s * 1.5} L${x - s} ${y - 3 - s * 1.5} Z`;
    const when = dateLabel(day);
    const body = `${buy ? 'Bought' : 'Sold'} at ${money(tr.price)}${isOwner && tr.usd != null ? `, ${money(tr.usd)}` : ''}`;
    tradeNodes.push(
      <path
        key={`t${tr.id}`}
        className="story-marker"
        d={tri}
        fill={colour}
        stroke={STORY.bg}
        strokeWidth={1.2}
        style={{ cursor: 'pointer' }}
        tabIndex={0}
        role="button"
        aria-label={`${body} on ${when}${sel ? ' (this trade)' : ''}`}
        aria-pressed={sel}
        onClick={() => onTrade(tr.id)}
        onKeyDown={activateOnKey(() => onTrade(tr.id))}
        onMouseEnter={show(x, y, when, body)}
        onFocus={show(x, y, when, body)}
        onMouseLeave={hide}
        onBlur={hide}
      />,
    );
  });
  out.push(...tradeNodes);

  // notes at their real post time, at the last close before the post
  notes.forEach((n) => {
    const tt = Date.parse(n.postedAt);
    if (tt < fromMs || tt > toMs + DAY_MS) return;
    if (n.refClose == null) return;
    const x = X(tt);
    const y = Y(n.refClose);
    const sel = n.id === selNoteId;
    const first = n.text.split('\n')[0];
    const body = first.slice(0, 120) + (first.length > 120 || n.text.length > first.length ? '…' : '');
    const when = etLabel(n.postedAt);
    if (sel) out.push(<circle key={`ns${n.id}`} cx={x} cy={y} r={13} fill="rgba(244,183,64,.16)" />);
    out.push(
      <circle
        key={`n${n.id}`}
        className="story-marker"
        cx={x}
        cy={y}
        r={sel ? 7 : 5.5}
        fill={n.self ? STORY.note : STORY.bg}
        stroke={n.self ? STORY.bg : STORY.note}
        strokeWidth={n.self ? 1.5 : 2}
        style={{ cursor: 'pointer' }}
        tabIndex={0}
        role="button"
        aria-label={`${n.self ? 'Note' : 'Relayed call'}, ${when}`}
        aria-pressed={sel}
        onClick={() => onNote(n.id)}
        onKeyDown={activateOnKey(() => onNote(n.id))}
        onMouseEnter={show(x, y, when, body)}
        onFocus={show(x, y, when, body)}
        onMouseLeave={hide}
        onBlur={hide}
      />,
    );
  });

  return (
    <svg
      width={W}
      height={H}
      viewBox={`0 0 ${W} ${H}`}
      className="block"
      role="group"
      aria-label={`${symbol} price with notes and trades`}
    >
      <defs>
        <linearGradient id="story-area" x1={0} y1={0} x2={0} y2={1}>
          <stop offset="0%" stopColor={STORY.price} stopOpacity={0.13} />
          <stop offset="100%" stopColor={STORY.price} stopOpacity={0} />
        </linearGradient>
      </defs>
      {out}
      {callout}
    </svg>
  );
});
