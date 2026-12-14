/** GET /stocks/{ticker}/vitals (public numbers only; same payload for every viewer). */
export interface VitalsTrend { state: 'bullish' | 'bearish' | 'choppy'; strength: number | null; strengthLabel: string | null; ageBars: number }
export interface VitalsSma { n: number; value: number | null; pctAbove: number | null }
export interface VitalsStretch { atrMultiple: number | null; label: string | null }
export interface VitalsGrade { grade: 'A' | 'B' | 'C'; count: number; winRate: number | null }
export interface VitalsStratTf { tf: 'D' | 'W' | 'M'; type: string; sequence: string[]; color: 'green' | 'red' | null }

export interface Vitals {
  ticker: string;
  enough: boolean;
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
    dollarToday: number | null; dollarAvg: number | null; buyPressure: number | null;
  } | null;
  pctFromHigh52w: number | null;
  pastYear: { ret: number | null; spyRet: number | null; vsMarket: number | null } | null;
  rs: { rating: number | null; score: number | null; universe: number } | null;
  pullbacks: {
    horizonBars: number; count: number; pending: number; winRate: number | null; lowSample: boolean;
    byGrade: VitalsGrade[]; today: { grade: string; level: number } | null;
  } | null;
  patterns: {
    timeframes: VitalsStratTf[]; ftfc: 'bullish' | 'bearish' | null;
    threeLineStrike: { kind: 'bullish' | 'bearish'; barsAgo: number; date: string } | null;
  } | null;
  earnings: { days: number; date: string } | null;
}
