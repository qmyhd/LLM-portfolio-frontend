'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { clsx } from 'clsx';
import { formatNumber } from '@/lib/format';
import { isHidden } from '@/lib/guest-view';
import { markerLabel } from '@/lib/stock-view';
import useSWR from 'swr';
import { useRouter } from 'next/navigation';
import {
  ArrowUpIcon,
  ArrowDownIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import { disposeHandle, makeChartHandle, setMarkersIfLive, type ChartHandle } from '@/lib/chart-handle';
import type { OHLCVSeries, OHLCVBar, ChartOrder } from '@/types/api';
import { useBucket, withBucket } from '@/contexts/BucketContext';
import { usePrivacy } from '@/hooks/usePrivacy';
import { useTradeStory } from '@/hooks/useTradeStory';
import { dateLabel, etDate } from '@/lib/trade-story/copy';
import { latestLevelNote, levelFactor, levelLines, levelsHint, resolveStoryTarget } from '@/lib/trade-story/entry';
import { storyPath } from '@/app/stock/[ticker]/story/story-path';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface StockChartProps {
  ticker: string;
  onOrderSelect?: (order: SelectedOrder | null) => void;
}

interface SelectedOrder extends ChartOrder {
  performanceSince?: {
    currentPrice: number;
    priceDiff: number;
    percentDiff: number;
    daysSince: number;
  };
}

type Period = '1W' | '1M' | '3M' | '6M' | '1Y' | '2Y';

const periods: Period[] = ['1W', '1M', '3M', '6M', '1Y', '2Y'];

// ---------------------------------------------------------------------------
// SWR fetcher (client-side, hits Next.js BFF route)
// ---------------------------------------------------------------------------

const fetcher = (url: string) =>
  fetch(url).then((r) => {
    if (!r.ok) throw new Error(`OHLCV fetch failed (${r.status})`);
    return r.json() as Promise<OHLCVSeries>;
  });

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Convert "YYYY-MM-DD" to UTC seconds (lightweight-charts wants UTCTimestamp). */
function dateToUTC(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 1000;
}

/** Check if user prefers reduced motion. */
function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Story colours: the owner's own notes, notes relayed from someone else, and levels. */
const NOTE_COLOR = '#F4B740';
const RELAYED_NOTE_COLOR = '#8A93A8';
const LEVEL_COLOR = '#A7B1FF';

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function StockChart({ ticker, onOrderSelect }: StockChartProps) {
  const [period, setPeriod] = useState<Period>('6M');
  const [showOrders, setShowOrders] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<SelectedOrder | null>(null);
  const [hoveredOrder, setHoveredOrder] = useState<ChartOrder | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [showLevels, setShowLevels] = useState(false);
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const { isOwner } = usePrivacy();
  // Notes are public on the story page, so their markers show for every viewer.
  // A story that fails to load just leaves the chart as it was.
  const { data: story } = useTradeStory(ticker);

  // Fetch real OHLCV data via BFF — bucket scopes the trade-marker overlay
  // (price bars themselves are stock-wide and unaffected).
  const bucket = useBucket();
  const { data: series, error, isLoading } = useSWR<OHLCVSeries>(
    withBucket(`/api/stocks/${encodeURIComponent(ticker)}/ohlcv?period=${period}`, bucket),
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 60_000 },
  );

  // "Show my levels" with nothing drawn: say why (the note's date is outside the chart period)
  const levelsMissing = useMemo(() => {
    if (!isOwner || !showLevels || !story || !series?.data) return null;
    const note = latestLevelNote(story.notes);
    return levelsHint(note, note ? levelFactor(series.data, story.bars, note.refDate) : null);
  }, [isOwner, showLevels, story, series]);

  // Derived stats
  const stats = useMemo(() => {
    if (!series?.data?.length) return null;
    const first = series.data[0];
    const last = series.data[series.data.length - 1];
    const change = last.close - first.close;
    const changePct = first.close > 0 ? (change / first.close) * 100 : 0;
    return { latestClose: last.close, change, changePct, isPositive: change >= 0 };
  }, [series]);

  // The handlers read the latest props and data through this ref, so the chart
  // itself is built once per series and is not torn down by a toggle or by the
  // story arriving.
  const latest = useRef({ series, story, stats, ticker, router, onOrderSelect });
  latest.current = { series, story, stats, ticker, router, onOrderSelect };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [api, setApi] = useState<ChartHandle | null>(null);

  // Build the chart (once per series)
  useEffect(() => {
    if (!chartContainerRef.current || !series?.data?.length) return;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let chart: any;
    let ro: ResizeObserver | null = null;
    let handle: ChartHandle | null = null;
    let cancelled = false;

    const init = async () => {
      const {
        createChart,
        ColorType,
        CrosshairMode,
      } = await import('lightweight-charts');

      if (cancelled || !chartContainerRef.current) return;

      // Clear any previous chart
      chartContainerRef.current.innerHTML = '';

      chart = createChart(chartContainerRef.current, {
        layout: {
          background: { type: ColorType.Solid, color: '#1a1a1a' },
          textColor: '#a0a0a0',
          fontFamily: "'Inter', sans-serif",
        },
        grid: {
          vertLines: { visible: false },
          horzLines: { color: '#2a2d3120' },
        },
        crosshair: { mode: CrosshairMode.Normal },
        rightPriceScale: { borderColor: '#2a2d31' },
        timeScale: { borderColor: '#2a2d31', timeVisible: false },
        width: chartContainerRef.current.clientWidth,
        height: chartContainerRef.current.clientHeight,
      });

      // ---- Candlestick series ----
      const candleSeries = chart.addCandlestickSeries({
        upColor: '#3ba55d',
        downColor: '#ed4245',
        borderUpColor: '#3ba55d',
        borderDownColor: '#ed4245',
        wickUpColor: '#3ba55d',
        wickDownColor: '#ed4245',
      });

      candleSeries.setData(
        series.data.map((bar: OHLCVBar) => ({
          time: dateToUTC(bar.date),
          open: bar.open,
          high: bar.high,
          low: bar.low,
          close: bar.close,
        })),
      );

      // ---- Volume histogram ----
      const volumeSeries = chart.addHistogramSeries({
        color: '#5865f2',
        priceFormat: { type: 'volume' },
        priceScaleId: '',
      });
      volumeSeries.priceScale().applyOptions({
        scaleMargins: { top: 0.8, bottom: 0 },
      });
      volumeSeries.setData(
        series.data.map((bar: OHLCVBar) => ({
          time: dateToUTC(bar.date),
          value: bar.volume,
          color:
            bar.close >= bar.open
              ? 'rgba(59, 165, 93, 0.35)'
              : 'rgba(237, 66, 69, 0.35)',
        })),
      );

      // ---- Click → select order ----
      chart.subscribeClick((param: { point?: { x: number; y: number }; time?: number; hoveredObjectId?: unknown }) => {
        if (!param.point || param.time == null) return;
        const { series: cur, story: curStory, stats: curStats, ticker: sym, router: nav, onOrderSelect: notify } = latest.current;
        if (!cur) return;
        const hit = typeof param.hoveredObjectId === 'string' ? param.hoveredObjectId : '';
        // A note marker opens the trade whose note it is, or else the nearest trade.
        if (hit.startsWith('note:')) {
          nav.push(`${storyPath(sym)}?note=${encodeURIComponent(hit.slice(5))}`);
          return;
        }
        const markerOrder = hit.startsWith('order:') ? cur.orders?.[Number(hit.slice(6))] : undefined;
        const clicked = markerOrder ?? cur.orders?.find(
          (o) => dateToUTC(o.date) === param.time,
        );
        // An order marker opens that order's story when it is one of the story's trades.
        if (clicked && curStory) {
          const trade = resolveStoryTarget(curStory.trades, { at: clicked.date, side: clicked.action });
          if (trade) {
            nav.push(`${storyPath(sym)}/${encodeURIComponent(trade.id)}`);
            return;
          }
        }
        if (clicked && curStats && clicked.price > 0) {
          const priceDiff = curStats.latestClose - clicked.price;
          const percentDiff = (priceDiff / clicked.price) * 100;
          const daysSince = Math.floor(
            (Date.now() - dateToUTC(clicked.date) * 1000) / 86_400_000,
          );
          const enriched: SelectedOrder = {
            ...clicked,
            performanceSince: {
              currentPrice: curStats.latestClose,
              priceDiff,
              percentDiff,
              daysSince,
            },
          };
          setSelectedOrder(enriched);
          notify?.(enriched);
        }
      });

      // ---- Crosshair hover → tooltip ----
      chart.subscribeCrosshairMove(
        (param: { point?: { x: number; y: number }; time?: number }) => {
          if (param.point && param.time != null) {
            const hovered = latest.current.series?.orders?.find(
              (o) => dateToUTC(o.date) === param.time,
            );
            if (hovered) {
              setHoveredOrder(hovered);
              setTooltipPos({ x: param.point.x, y: param.point.y });
              return;
            }
          }
          setHoveredOrder(null);
        },
      );

      chart.timeScale().fitContent();

      // ---- Resize observer (disconnected in the effect cleanup) ----
      ro = new ResizeObserver(() => {
        if (!cancelled && chartContainerRef.current && chart) {
          chart.applyOptions({
            width: chartContainerRef.current.clientWidth,
            height: chartContainerRef.current.clientHeight,
          });
        }
      });
      ro.observe(chartContainerRef.current);

      handle = makeChartHandle(chart, candleSeries);
      setApi(handle);

      // ---- Fade-in animation (Anime.js) ----
      if (!prefersReducedMotion()) {
        try {
          const { animate } = await import('animejs');
          if (cancelled || !chartContainerRef.current) return;
          animate(chartContainerRef.current, {
            opacity: [0, 1],
            duration: 500,
            easing: 'easeOutCubic',
          });
        } catch {
          // Anime.js optional — silently degrade
          if (chartContainerRef.current) chartContainerRef.current.style.opacity = '1';
        }
      } else if (chartContainerRef.current) {
        chartContainerRef.current.style.opacity = '1';
      }
    };

    init();

    return () => {
      cancelled = true;
      if (handle) disposeHandle(handle);
      ro?.disconnect();
      chart?.remove();
      setApi(null);
    };
  }, [series]);

  // Order and note markers, and the owner's level lines. Re-applied on a toggle
  // or when the story lands, without rebuilding the chart.
  useEffect(() => {
    if (!api || api.disposed || !series?.data?.length) return; // a removed chart is rebuilt, then this runs again
    const { candle } = api;

    // ---- Order and note markers (one sorted list) ----
    const markers: {
      time: number;
      position: 'aboveBar' | 'belowBar';
      color: string;
      shape: 'arrowUp' | 'arrowDown' | 'circle';
      text?: string;
      id: string;
    }[] = [];
    if (showOrders && series.orders?.length) {
      series.orders.forEach((o: ChartOrder, i: number) => {
        markers.push({
          time: dateToUTC(o.date),
          position: o.action === 'BUY' ? 'belowBar' : 'aboveBar',
          color: o.action === 'BUY' ? '#3ba55d' : '#ef5350',
          shape: o.action === 'BUY' ? 'arrowUp' : 'arrowDown',
          text: markerLabel(o),
          id: `order:${i}`,
        });
      });
    }
    // A note sits on the last bar on or before its Eastern posting day. No text: a marker never carries dollars.
    for (const n of story?.notes ?? []) {
      const day = etDate(n.postedAt);
      let bar: string | null = null;
      for (const b of series.data) {
        if (b.date <= day) bar = b.date;
        else break;
      }
      if (!bar) continue;
      markers.push({
        time: dateToUTC(bar),
        position: 'aboveBar',
        color: n.self ? NOTE_COLOR : RELAYED_NOTE_COLOR,
        shape: 'circle',
        id: `note:${n.id}`,
      });
    }
    markers.sort((a, b) => a.time - b.time);
    setMarkersIfLive(api, markers);

    // ---- Owner's levels from the latest scored note (off by default) ----
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const lines: any[] = [];
    if (isOwner && showLevels) {
      // Story prices are split-adjusted, the chart's are raw: rescale, or skip the levels.
      const note = latestLevelNote(story?.notes ?? []);
      const factor = note && story ? levelFactor(series.data, story.bars, note.refDate) : null;
      for (const l of factor != null ? levelLines(note) : []) {
        lines.push(
          candle.createPriceLine({
            price: l.price * (factor ?? 1),
            color: LEVEL_COLOR,
            lineWidth: 1,
            lineStyle: 2, // dashed
            axisLabelVisible: false,
            title: l.title,
          }),
        );
      }
    }
    return () => {
      for (const ln of lines) {
        try {
          candle.removePriceLine(ln);
        } catch {
          /* the chart was already removed */
        }
      }
    };
  }, [api, series, showOrders, story, showLevels, isOwner]);

  // -----------------------------------------------------------------------
  // Render
  // -----------------------------------------------------------------------

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 border-b border-border">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {/* Period selector */}
          <div className="flex rounded-lg bg-background-tertiary p-1">
            {periods.map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={clsx(
                  'px-3 py-1.5 text-sm font-medium rounded-md transition-colors',
                  period === p
                    ? 'bg-primary text-white'
                    : 'text-foreground-muted hover:text-foreground',
                )}
              >
                {p}
              </button>
            ))}
          </div>

          {/* Toggle orders */}
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showOrders}
              onChange={(e) => setShowOrders(e.target.checked)}
              className="w-4 h-4 rounded border-border bg-background-tertiary text-primary focus:ring-accent"
            />
            <span className="text-sm text-foreground-muted">Orders</span>
          </label>

          {/* Toggle levels (owner only): the latest scored note's levels as dashed lines */}
          {isOwner && (
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showLevels}
                onChange={(e) => setShowLevels(e.target.checked)}
                className="w-4 h-4 rounded border-border bg-background-tertiary text-primary focus:ring-accent"
              />
              <span className="text-sm text-foreground-muted whitespace-nowrap">Show my levels</span>
            </label>
          )}
          {levelsMissing && (
            <span role="status" className="text-xs text-foreground-muted">
              {levelsMissing}
            </span>
          )}
        </div>

        {/* Price change summary */}
        {stats && (
          <div
            className={clsx(
              'text-sm font-mono font-medium',
              stats.isPositive ? 'text-profit' : 'text-loss',
            )}
          >
            {stats.isPositive ? '+' : ''}
            {formatNumber(stats.change)} ({stats.isPositive ? '+' : ''}
            {formatNumber(stats.changePct)}%)
          </div>
        )}
      </div>

      {/* Chart area */}
      <div className="flex-1 relative min-h-[300px] lg:min-h-0">
        {/* The actual chart mounts here */}
        <div ref={chartContainerRef} className="absolute inset-0" style={{ opacity: 0 }} />

        {/* Loading skeleton */}
        {isLoading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-background-secondary gap-3">
            <div className="w-10 h-10 rounded-full border-2 border-accent border-t-transparent animate-spin" />
            <span className="text-sm text-foreground-muted">Loading chart data&hellip;</span>
          </div>
        )}

        {/* Error state */}
        {error && !isLoading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-background-secondary gap-2">
            <span className="text-sm text-loss font-medium">Failed to load chart</span>
            <span className="text-xs text-foreground-muted">{(error as Error).message}</span>
          </div>
        )}

        {/* Empty state (no data) */}
        {!isLoading && !error && series && series.data.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-background-secondary gap-2">
            <span className="text-sm text-foreground-muted">No OHLCV data for {ticker}</span>
            <span className="text-xs text-foreground-muted">Try a different period or check the backfill.</span>
          </div>
        )}

        {/* Hover tooltip */}
        {hoveredOrder && (
          <div
            className="absolute z-20 pointer-events-none"
            style={{
              left: Math.min(
                tooltipPos.x,
                (chartContainerRef.current?.clientWidth || 300) - 160,
              ),
              top: tooltipPos.y - 60,
            }}
          >
            <div className="bg-background-secondary border border-border rounded-lg shadow-lg p-2 text-xs">
              <div
                className={clsx(
                  'flex items-center gap-1 font-medium',
                  hoveredOrder.action === 'BUY' ? 'text-profit' : 'text-loss',
                )}
              >
                {hoveredOrder.action === 'BUY' ? (
                  <ArrowUpIcon className="h-3 w-3" />
                ) : (
                  <ArrowDownIcon className="h-3 w-3" />
                )}
                {markerLabel(hoveredOrder, 'long')}
              </div>
              {!isHidden(hoveredOrder.quantity) && (
                <div className="text-foreground-muted mt-1">
                  @ ${formatNumber(hoveredOrder.price)}
                </div>
              )}
              <div className="text-foreground-muted">
                {dateLabel(hoveredOrder.date)}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Selected Order Detail Panel */}
      {selectedOrder && (
        <div className="border-t border-border bg-background-secondary p-4">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div
                className={clsx(
                  'p-2 rounded-lg',
                  selectedOrder.action === 'BUY' ? 'bg-profit/20' : 'bg-loss/20',
                )}
              >
                {selectedOrder.action === 'BUY' ? (
                  <ArrowUpIcon className="h-5 w-5 text-profit" />
                ) : (
                  <ArrowDownIcon className="h-5 w-5 text-loss" />
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={clsx(
                      'font-medium',
                      selectedOrder.action === 'BUY' ? 'text-profit' : 'text-loss',
                    )}
                  >
                    {selectedOrder.action}
                  </span>
                  <span className="text-foreground font-medium">
                    {markerLabel(selectedOrder, 'detail')}
                  </span>
                </div>
                <div className="text-sm text-foreground-muted">
                  {new Date(dateToUTC(selectedOrder.date) * 1000).toLocaleDateString('en-US', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    timeZone: 'UTC',
                  })}
                </div>
              </div>
            </div>
            <button
              onClick={() => {
                setSelectedOrder(null);
                onOrderSelect?.(null);
              }}
              className="p-1 rounded hover:bg-background-tertiary text-foreground-muted hover:text-foreground"
            >
              <XMarkIcon className="h-4 w-4" />
            </button>
          </div>

          {/* Performance since order */}
          {selectedOrder.performanceSince && (
            <div className="mt-3 grid grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-foreground-muted">Current Price</p>
                <p className="text-sm font-mono font-medium text-foreground">
                  ${formatNumber(selectedOrder.performanceSince.currentPrice)}
                </p>
              </div>
              <div>
                <p className="text-xs text-foreground-muted">P/L per Share</p>
                <p
                  className={clsx(
                    'text-sm font-mono font-medium',
                    selectedOrder.performanceSince.priceDiff >= 0
                      ? 'text-profit'
                      : 'text-loss',
                  )}
                >
                  {selectedOrder.performanceSince.priceDiff >= 0 ? '+' : ''}$
                  {formatNumber(selectedOrder.performanceSince.priceDiff)} (
                  {selectedOrder.performanceSince.percentDiff >= 0 ? '+' : ''}
                  {formatNumber(selectedOrder.performanceSince.percentDiff)}%)
                </p>
              </div>
              <div>
                <p className="text-xs text-foreground-muted">Days Held</p>
                <p className="text-sm font-mono font-medium text-foreground">
                  {selectedOrder.performanceSince.daysSince}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
