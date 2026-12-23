/** GET /stocks/{ticker}/vitals (public numbers only; same payload for every viewer). */
export interface VitalsTrend { state: 'bullish' | 'bearish' | 'choppy'; strength: number | null; strengthLabel: string | null; ageBars: number }
export interface VitalsSma { n: number; value: number | null; pctAbove: number | null }
export interface VitalsStretch { atrMultiple: number | null; label: string | null }
export interface VitalsGrade { grade: 'A' | 'B' | 'C'; count: number; winRate: number | null }
export interface VitalsStratTf { tf: 'D' | 'W' | 'M'; type: string; sequence: string[]; color: 'green' | 'red' | null }

export interface Vitals {
  ticker: string;
  /** False = no numbers. `status` says why and `reason` is the sentence to show. */
  enough: boolean;
  status: 'ok' | 'short' | 'withheld' | 'unavailable';
  reason: string | null;
  stale: boolean;
  /** Plain sentences to show above the numbers; usually empty. */
  cautions: string[];
  bars: number;
  asOf: string | null;
  close: number | null;
  trend: VitalsTrend | null;
  market: { state: 'bullish' | 'bearish' | 'choppy'; symbol: string } | null;
  sma: VitalsSma[];
  atr: { value: number | null; pct: number | null } | null;
  stretch20: VitalsStretch | null;
  stretch50: VitalsStretch | null;
  range: { avgPct: number | null; todayPct: number | null; ratio: number | null; label: string | null } | null;
  volume: {
    relative: number | null; label: string | null; today: number | null; avg: number | null;
    dollarToday: number | null; dollarAvg: number | null;
    /** 0 = closes at the low of the day, 1 = at the high (20 sessions, volume-weighted). */
    closeLocation: number | null;
  } | null;
  pctFromHigh52w: number | null;
  /** Set when the history is shorter than a year: the date the high is measured from. */
  highSince: string | null;
  pastYear: { ret: number | null; spyRet: number | null; vsMarket: number | null } | null;
  rs: { rating: number | null; score: number | null; rank: number | null; universe: number } | null;
  pullbacks: {
    horizonBars: number; count: number; pending: number; winRate: number | null;
    /** 95% Wilson interval of winRate. */
    ciLow: number | null; ciHigh: number | null;
    /** The same share for any day; `edge` is null when it sits inside the interval. */
    baseRate: number | null; baseCount: number; edge: 'above' | 'below' | null;
    lowSample: boolean; byGrade: VitalsGrade[]; today: { grade: string; level: number } | null;
  } | null;
  patterns: {
    timeframes: VitalsStratTf[]; ftfc: 'bullish' | 'bearish' | null;
    threeLineStrike: { kind: 'bullish' | 'bearish'; barsAgo: number; date: string } | null;
  } | null;
  earnings: { days: number; date: string } | null;
}
