/** Geometry and facts for the equity curve. Pure, so the chart only draws. */

export interface CurvePoint {
  date: string;
  value: number;
}

/**
 * The deepest fall from a high within the series, as a percent (0 or
 * negative). `values` are cumulative percent returns, so they are compounded
 * from 100 before comparing: falling from +50% to +20% is a 20% dip, not 30.
 */
export function worstDip(values: number[]): number | null {
  if (values.length < 2) return null;
  let peak = -Infinity;
  let worst = 0;
  for (const v of values) {
    const level = 100 + v;
    peak = Math.max(peak, level);
    if (peak > 0) worst = Math.min(worst, (level / peak - 1) * 100);
  }
  return worst;
}

/** Round axis values covering min..max, about `count` of them. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!(max > min)) return [min];
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw * 0.999) ?? raw;
  const out: number[] = [];
  for (let k = Math.ceil(min / step - 1e-9); k * step <= max + step * 1e-9; k++) out.push(Number((k * step).toPrecision(12)));
  return out;
}

export interface CurveShape {
  line: string;
  area: string;
  x: (i: number) => number;
  y: (v: number) => number;
  ticks: number[];
  /** y of zero when the series is measured from it, else the bottom of the plot. */
  baseY: number;
}

/** Lays `values` out in a w by h box. `fromZero` keeps the 0 line in view and fills towards it. */
export function curveShape(values: number[], w: number, h: number, fromZero: boolean): CurveShape {
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (fromZero) {
    lo = Math.min(lo, 0);
    hi = Math.max(hi, 0);
  }
  if (hi === lo) {
    hi += 1;
    lo -= 1;
  }
  const pad = (hi - lo) * 0.08;
  if (hi !== 0 || !fromZero) hi += pad;
  if (lo !== 0 || !fromZero) lo -= pad;
  const x = (i: number) => (values.length < 2 ? 0 : (i / (values.length - 1)) * w);
  const y = (v: number) => h - ((v - lo) / (hi - lo)) * h;
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const baseY = fromZero ? y(0) : h;
  return { line, area: `${line}L${x(values.length - 1).toFixed(1)},${baseY.toFixed(1)}L0,${baseY.toFixed(1)}Z`, x, y, ticks: niceTicks(lo, hi), baseY };
}

/** The point nearest a pointer `px` from the left of a plot `w` wide. */
export function nearestIndex(px: number, w: number, n: number): number {
  if (n < 2 || w <= 0) return 0;
  return Math.max(0, Math.min(n - 1, Math.round((px / w) * (n - 1))));
}
