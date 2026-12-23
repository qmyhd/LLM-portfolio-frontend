/**
 * Safe formatting utilities for numbers, money, and percentages.
 *
 * Every function gracefully handles null | undefined | NaN so callers
 * never need to guard with `?? 0` before formatting.
 */

/** Return a safe number or the provided fallback (default 0). */
function safe(n: number | null | undefined, fallback = 0): number {
  if (n == null || Number.isNaN(n) || !Number.isFinite(n)) return fallback;
  return n;
}

/** Round to `decimals`; a result that rounds to zero is plain 0 (never "-0.00"). */
function roundedOrZero(v: number, decimals: number): number {
  const r = Number(v.toFixed(decimals));
  return r === 0 ? 0 : r;
}

const US = 'en-US';

/**
 * Format a number as USD currency string.
 * `formatMoney(1234.5)` → `"$1,234.50"`
 * `formatMoney(null)`   → `"—"`
 */
export function formatMoney(
  n: number | null | undefined,
  opts?: { placeholder?: string },
): string {
  const placeholder = opts?.placeholder ?? '—';
  if (n == null || Number.isNaN(n)) return placeholder;
  const v = roundedOrZero(safe(n), 2);
  const body = Math.abs(v).toLocaleString(US, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${v < 0 ? '-' : ''}$${body}`;
}

/**
 * Format a number with fixed decimal places.
 * `formatNumber(3.14159, 2)` → `"3.14"`
 * `formatNumber(null)`       → `"—"`
 */
export function formatNumber(
  n: number | null | undefined,
  decimals = 2,
  opts?: { placeholder?: string },
): string {
  const placeholder = opts?.placeholder ?? '—';
  if (n == null || Number.isNaN(n)) return placeholder;
  return roundedOrZero(safe(n), decimals).toFixed(decimals);
}

/**
 * Format a number as a percentage string.
 * `formatPercent(12.345)`  → `"12.35%"`
 * `formatPercent(-3.2, 1)` → `"-3.2%"`
 * `formatPercent(null)`    → `"—"`
 */
export function formatPercent(
  n: number | null | undefined,
  decimals = 2,
  opts?: { placeholder?: string; showSign?: boolean },
): string {
  const placeholder = opts?.placeholder ?? '—';
  if (n == null || Number.isNaN(n)) return placeholder;
  const v = roundedOrZero(safe(n), decimals);
  const sign = opts?.showSign && v > 0 ? '+' : '';
  return `${sign}${v.toFixed(decimals)}%`;
}

/**
 * Format a signed money value with +/- prefix.
 * `formatSignedMoney(250.5)` → `"+$250.50"`
 * `formatSignedMoney(-42)`   → `"-$42.00"`
 */
export function formatSignedMoney(
  n: number | null | undefined,
  opts?: { placeholder?: string },
): string {
  const placeholder = opts?.placeholder ?? '—';
  if (n == null || Number.isNaN(n)) return placeholder;
  const v = roundedOrZero(safe(n), 2);
  const sign = v >= 0 ? '+' : '-';
  return `${sign}$${Math.abs(v).toLocaleString(US, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Format a large number with K/M/B suffix.
 * `formatCompact(52_340_000)` → `"52.3M"`
 */
export function formatCompact(
  n: number | null | undefined,
  decimals = 1,
  opts?: { placeholder?: string },
): string {
  const placeholder = opts?.placeholder ?? '—';
  if (n == null || Number.isNaN(n)) return placeholder;
  const v = Math.abs(safe(n));
  if (v >= 1_000_000_000) return `${(safe(n) / 1_000_000_000).toFixed(decimals)}B`;
  if (v >= 1_000_000) return `${(safe(n) / 1_000_000).toFixed(decimals)}M`;
  if (v >= 1_000) return `${(safe(n) / 1_000).toFixed(decimals)}K`;
  return roundedOrZero(safe(n), decimals).toFixed(decimals);
}

/**
 * Format a signed percentage with explicit +/- sign.
 * `formatSignedPct(12.5)` → `"+12.50%"`
 * `formatSignedPct(-3.2)` → `"-3.20%"`
 */
export function formatSignedPct(
  n: number | null | undefined,
  decimals = 2,
  opts?: { placeholder?: string },
): string {
  return formatPercent(n, decimals, { ...opts, showSign: true });
}

/**
 * Format an ISO date string to a short human-readable date.
 * `formatDate('2024-03-15T10:30:00Z')`          → `"Mar 15, 2024"`
 * `formatDate('2024-03-15T10:30:00Z', 'short')` → `"Mar 15"`
 * `formatDate('2024-03-15T10:30:00Z', 'relative')` → `"3d ago"`
 */
export function formatDate(
  dateStr: string | null | undefined,
  style: 'full' | 'short' | 'relative' = 'full',
  opts?: { placeholder?: string },
): string {
  const placeholder = opts?.placeholder ?? '—';
  if (!dateStr) return placeholder;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return placeholder;

  if (style === 'relative') return formatRelativeTime(dateStr, { placeholder });

  const options: Intl.DateTimeFormatOptions =
    style === 'short'
      ? { month: 'short', day: 'numeric' }
      : { month: 'short', day: 'numeric', year: 'numeric' };
  // A bare YYYY-MM-DD is a calendar day, parsed as UTC midnight. Printing it in the
  // viewer's zone would show the day before for everyone west of Greenwich.
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) options.timeZone = 'UTC';
  return d.toLocaleDateString('en-US', options);
}

/**
 * Human-relative time: "just now", "5m ago", "3h ago", "2d ago",
 * then falls back to a short date.
 */
export function formatRelativeTime(
  dateStr: string | null | undefined,
  opts?: { placeholder?: string },
): string {
  const placeholder = opts?.placeholder ?? '—';
  if (!dateStr) return placeholder;
  const then = new Date(dateStr).getTime();
  if (isNaN(then)) return placeholder;
  const diff = Date.now() - then;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Plain-language relative time for "last seen" and "signed in" labels:
 * "just now", "5 minutes ago", "3 hours ago", "yesterday", "3 days ago",
 * then a short date ("12 Nov", with the year when it is not this one).
 * `now` is injectable for tests.
 */
export function formatTimeAgo(
  dateStr: string | null | undefined,
  now: number = Date.now(),
  opts?: { placeholder?: string },
): string {
  const placeholder = opts?.placeholder ?? '—';
  if (!dateStr) return placeholder;
  const then = new Date(dateStr);
  if (isNaN(then.getTime())) return placeholder;

  const diff = now - then.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} minute${mins === 1 ? '' : 's'} ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hour${hrs === 1 ? '' : 's'} ago`;

  const today = new Date(now);
  const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((dayStart(today) - dayStart(then)) / 86400000);
  if (days <= 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  const short = `${then.getDate()} ${MONTHS[then.getMonth()]}`;
  return then.getFullYear() === today.getFullYear() ? short : `${short} ${then.getFullYear()}`;
}

/** Exact local date and time, for a `title` attribute. */
export function formatExactDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? '' : d.toLocaleString();
}

/**
 * Format a share quantity — strips floating-point noise.
 * Whole numbers → 0 decimals, fractional → up to 4 decimals (trailing zeros stripped).
 * `formatQuantity(10)`              → `"10"`
 * `formatQuantity(1.7226000000001)` → `"1.7226"`
 * `formatQuantity(0.5)`             → `"0.5"`
 * `formatQuantity(null)`            → `"—"`
 */
export function formatQuantity(
  n: number | null | undefined,
  opts?: { placeholder?: string },
): string {
  const placeholder = opts?.placeholder ?? '—';
  if (n == null || Number.isNaN(n)) return placeholder;
  const v = safe(n);
  if (Number.isInteger(v)) return v === 0 ? '0' : v.toLocaleString(US);
  // Round to 4 decimals to strip IEEE 754 noise, then remove trailing zeros
  const r = parseFloat(v.toFixed(4));
  if (r !== 0) return r.toLocaleString(US, { maximumFractionDigits: 4 });
  // A real quantity that rounds to 0.0000 (sub-cent crypto) keeps its significant digits.
  const decimals = Math.min(12, -Math.floor(Math.log10(Math.abs(v))) + 3);
  const text = parseFloat(v.toFixed(decimals)).toLocaleString(US, { maximumFractionDigits: decimals });
  return text === '0' || text === '-0' ? 'under 0.0001' : text;
}

/**
 * Format a per-share price. Like `formatMoney`, but a nonzero price under one
 * cent keeps significant digits instead of printing "$0.00".
 * `formatPrice(0.00000891)` → `"$0.00000891"`
 */
export function formatPrice(
  n: number | null | undefined,
  opts?: { placeholder?: string },
): string {
  const placeholder = opts?.placeholder ?? '—';
  if (n == null || Number.isNaN(n)) return placeholder;
  const v = safe(n);
  const abs = Math.abs(v);
  if (abs === 0 || abs >= 0.01) return formatMoney(v, opts);
  const decimals = Math.min(12, -Math.floor(Math.log10(abs)) + 2); // three significant digits
  const body = parseFloat(abs.toFixed(decimals)).toLocaleString(US, {
    minimumFractionDigits: 2,
    maximumFractionDigits: decimals,
  });
  return `${v < 0 ? '-' : ''}$${body}`;
}
