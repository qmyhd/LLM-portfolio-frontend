/** The starred tickers, kept in this browser (the key predates this file). */
export const FAVORITES_KEY = 'portfolio-watchlist';
/** Fired in the tab that made the change; `storage` covers the other tabs. */
export const FAVORITES_EVENT = 'favorites-changed';

export function parseFavorites(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? [...new Set(v.filter((t): t is string => typeof t === 'string' && t.length > 0))] : [];
  } catch {
    return [];
  }
}

export function toggled(list: string[], ticker: string): string[] {
  return list.includes(ticker) ? list.filter((t) => t !== ticker) : [...list, ticker];
}
