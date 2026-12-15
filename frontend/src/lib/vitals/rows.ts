/** Turn a Vitals payload into grouped display rows: label, value text, tone and marker. */
import type { Vitals } from './types';

export type Tone = 'good' | 'bad' | 'warn' | 'neutral';
export type Marker = '▲' | '!' | '•' | '';
/** `note` is one short line under the row saying how to read it. */
export interface Row { key: string; label: string; value: string; tone: Tone; marker: Marker; note?: string }
export interface Group { title: string; rows: Row[] }

const pct = (x: number | null | undefined, d = 1) => (x == null ? '–' : `${(x * 100).toFixed(d)}%`);
const signed = (x: number | null | undefined, d = 1) => (x == null ? '–' : `${x >= 0 ? '+' : ''}${(x * 100).toFixed(d)}%`);

export function compact(n: number | null | undefined, dollars = false): string {
  if (n == null) return '–';
  const a = Math.abs(n);
  const [v, s] = a >= 1e9 ? [n / 1e9, 'B'] : a >= 1e6 ? [n / 1e6, 'M'] : a >= 1e3 ? [n / 1e3, 'K'] : [n, ''];
  const t = s ? (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1)) : v.toFixed(0);
  return `${dollars ? '$' : ''}${t}${s}`;
}

const row = (key: string, label: string, value: string, tone: Tone = 'neutral', marker: Marker = '', note?: string): Row => ({ key, label, value, tone, marker, note });
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Win rate of the pullback dots next to the same rate for any day. Only a difference the backend
 *  found outside its 95% interval gets a colour: a rising stock wins often on any day. */
function dotRows(p: NonNullable<Vitals['pullbacks']>): Row[] {
  const out: Row[] = [];
  const signals = `${p.count} signal${p.count === 1 ? '' : 's'}${p.pending ? `, ${p.pending} pending` : ''}`;
  if (p.winRate == null) {
    out.push(row('dots', 'Pullback dots', `${signals}, too few for a win rate`));
  } else {
    const gap = p.edge
      ? `${p.edge === 'above' ? 'Better' : 'Worse'} than any day by more than chance usually explains`
      : 'No clear difference from any day';
    const range = p.ciLow != null && p.ciHigh != null ? ` (95% range ${(p.ciLow * 100).toFixed(0)}–${pct(p.ciHigh, 0)})` : '';
    out.push(row('dots', 'Pullback dots', `${pct(p.winRate, 0)} up after ${p.horizonBars} days vs ${pct(p.baseRate, 0)} any day (${signals})`,
      p.edge === 'above' ? 'good' : p.edge === 'below' ? 'bad' : 'neutral', '',
      `Up = closed higher than on the signal day. ${gap}${range}.`));
  }
  if (p.count > 0) {
    const hidden = p.byGrade.some((x) => x.winRate == null);
    out.push(row('grades', 'Dots by grade', p.byGrade.map((x) => `${x.grade} ${pct(x.winRate, 0)} (${x.count})`).join(' · '), 'neutral', '',
      `Signals in brackets.${hidden ? ' No rate under 20.' : ''}`));
  }
  if (p.today) out.push(row('dot-last', 'Dot last session', `Grade ${p.today.grade} at the ${p.today.level} SMA`, 'neutral', '•'));
  return out;
}

export function buildGroups(v: Vitals): Group[] {
  const g: Group[] = [];

  const trend: Row[] = [];
  if (v.trend) {
    const t = v.trend;
    const tone: Tone = t.state === 'bullish' ? 'good' : t.state === 'bearish' ? 'bad' : 'neutral';
    trend.push(row('trend', 'Trend (daily)', t.state.toUpperCase(), tone, t.state === 'bullish' ? '▲' : t.state === 'bearish' ? '!' : '•'));
    if (t.strength != null) trend.push(row('strength', 'Trend strength', `${t.strengthLabel} (${t.strength}/100)`, t.strength >= 40 ? tone : 'neutral'));
    trend.push(row('age', 'Trend age', `${t.ageBars} candles`));
  }
  if (v.market) {
    const m = v.market;
    trend.push(row('market', `Market (${m.symbol})`, m.state.toUpperCase(), m.state === 'bullish' ? 'good' : m.state === 'bearish' ? 'bad' : 'neutral', '•'));
  }
  if (v.rs?.rating != null) trend.push(row('rs', 'RS rating', `${v.rs.rating}${v.rs.rank != null ? ` (rank ${v.rs.rank} of ${v.rs.universe})` : ''}`, v.rs.rating >= 80 ? 'good' : v.rs.rating <= 30 ? 'bad' : 'neutral'));
  if (v.pastYear?.vsMarket != null) {
    const points = Math.round(v.pastYear.vsMarket * 100);
    const both = `(${signed(v.pastYear.ret, 0)} vs ${signed(v.pastYear.spyRet, 0)})`;
    trend.push(points === 0
      ? row('past', 'Past year', `Level with the market ${both}`)
      : row('past', 'Past year', `${points > 0 ? 'Beating' : 'Lagging'} the market by ${Math.abs(points)} point${Math.abs(points) === 1 ? '' : 's'} ${both}`, points > 0 ? 'good' : 'bad', points > 0 ? '▲' : '!'));
  }
  if (v.pctFromHigh52w != null) {
    const x = v.pctFromHigh52w;
    trend.push(row('high', v.highSince ? `From high since ${v.highSince}` : 'From 52-week high', x >= -0.01 ? 'At the high' : pct(x), x >= -0.01 ? 'good' : x < -0.3 ? 'bad' : 'neutral', x >= -0.01 ? '▲' : ''));
  }
  if (trend.length) g.push({ title: 'Trend', rows: trend });

  const mom: Row[] = [];
  const stretchRow = (key: string, label: string, s: Vitals['stretch20']) => {
    if (s?.atrMultiple == null) return;
    const hot = /stretched|extreme/.test(s.label ?? '');
    mom.push(row(key, label, `${Math.abs(s.atrMultiple).toFixed(1)}x ATR ${s.label ?? ''}`.trim(), hot ? 'warn' : 'neutral', hot ? '!' : ''));
  };
  stretchRow('st20', 'Stretch from 20', v.stretch20);
  stretchRow('st50', 'Stretch from 50', v.stretch50);
  if (v.atr?.value != null) mom.push(row('atr', 'ATR (14 days)', `$${v.atr.value.toFixed(2)} (${pct(v.atr.pct)})`));
  if (v.range?.avgPct != null) mom.push(row('adr', 'Avg daily range', pct(v.range.avgPct)));
  if (v.range?.todayPct != null) {
    const wide = v.range.label === 'wide';
    mom.push(row('rng', 'Last session low to high', `${pct(v.range.todayPct)} (normal ${pct(v.range.avgPct)})`, wide ? 'warn' : 'neutral', wide ? '!' : ''));
  }
  if (mom.length) g.push({ title: 'Momentum', rows: mom });

  const vol: Row[] = [];
  if (v.volume?.relative != null) {
    const heavy = v.volume.relative > 1.5;
    vol.push(row('rvol', 'Relative volume', `${(v.volume.relative * 100).toFixed(0)}% (${v.volume.label})`, heavy ? 'warn' : 'neutral', heavy ? '!' : ''));
  }
  if (v.volume?.closeLocation != null) {
    const x = v.volume.closeLocation;
    vol.push(row('loc', "Close in day's range", `${pct(x, 0)} of the way up`, x >= 0.55 ? 'good' : x <= 0.45 ? 'bad' : 'neutral', x >= 0.55 ? '▲' : '',
      'Average of 20 sessions, weighted by volume. 0% = closed at the low, 100% = at the high.'));
  }
  if (v.volume?.today != null) vol.push(row('vol', 'Volume', `Last session ${compact(v.volume.today)} · Avg ${compact(v.volume.avg)}`));
  if (v.volume?.dollarToday != null) vol.push(row('dvol', 'Dollar volume', `Last session ${compact(v.volume.dollarToday, true)} · Avg ${compact(v.volume.dollarAvg, true)}`));
  if (vol.length) g.push({ title: 'Volume', rows: vol });

  const pat: Row[] = [];
  if (v.pullbacks && v.pullbacks.count + v.pullbacks.pending > 0) pat.push(...dotRows(v.pullbacks));
  if (v.patterns) {
    for (const t of v.patterns.timeframes) pat.push(row(`strat-${t.tf}`, `Strat ${t.tf}`, `${t.type}${t.tf === 'D' ? '' : ' so far'}${t.color ? ` (${t.color})` : ''}  ${t.sequence.join('-')}`));
    if (v.patterns.ftfc) pat.push(row('ftfc', 'Timeframe continuity', `Full ${v.patterns.ftfc}`, v.patterns.ftfc === 'bullish' ? 'good' : 'bad', v.patterns.ftfc === 'bullish' ? '▲' : '!'));
    const s = v.patterns.threeLineStrike;
    if (s) {
      const [three, one, move] = s.kind === 'bullish' ? ['rising', 'down', 'rise'] : ['falling', 'up', 'fall'];
      pat.push(row('tls', 'Three-line strike', `${cap(s.kind)}, ${s.barsAgo === 0 ? 'last session' : `${s.barsAgo} bar${s.barsAgo === 1 ? '' : 's'} ago`}`, 'warn', '!',
        `Three ${three} days, then one ${one} day that erased them. Usually read as a pause in the ${move}; not tested here.`));
    }
  }
  if (v.earnings) pat.push(row('earn', 'Earnings', `in ${v.earnings.days} days (${v.earnings.date})`, v.earnings.days <= 7 ? 'warn' : 'neutral', v.earnings.days <= 7 ? '!' : ''));
  if (pat.length) g.push({ title: 'Patterns', rows: pat });

  const sma = v.sma
    .filter((s) => s.pctAbove != null)
    .map((s) => row(`sma${s.n}`, `${s.n} SMA`, `${Math.abs(s.pctAbove! * 100).toFixed(2)}% ${s.pctAbove! >= 0 ? 'above' : 'below'}`, s.pctAbove! >= 0 ? 'good' : 'bad', s.pctAbove! >= 0 ? '▲' : '!'));
  if (sma.length) g.push({ title: 'Price vs average', rows: sma });
  return g;
}

export { pct, signed };
