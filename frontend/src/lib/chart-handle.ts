/**
 * A chart and its candle series, with a flag that says the chart was removed.
 * The marker effect can run once more with the old handle when the series
 * changes under the same key; it must not touch a removed chart.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface ChartHandle<C = any, S = any> {
  chart: C;
  candle: S;
  disposed: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function makeChartHandle<C = any, S = any>(chart: C, candle: S): ChartHandle<C, S> {
  return { chart, candle, disposed: false };
}

export function disposeHandle(handle: ChartHandle): void {
  handle.disposed = true;
}

/** Apply markers unless the chart is gone. Returns whether they were applied. */
export function setMarkersIfLive(handle: ChartHandle, markers: unknown[]): boolean {
  if (handle.disposed) return false;
  try {
    handle.candle.setMarkers(markers);
    return true;
  } catch {
    return false; // the chart was removed
  }
}
