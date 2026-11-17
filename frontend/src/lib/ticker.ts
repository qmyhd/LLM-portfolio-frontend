/**
 * Turn whatever arrived as a ticker into the bare symbol the app uses.
 *
 * Next 14 hands dynamic route params over still percent-encoded, so a link
 * to `/stock/$CRWV` arrives as "%24CRWV". Discord cashtags carry the `$`
 * too. Both used to reach the stock page as-is and load a symbol that
 * doesn't exist.
 *
 *   normalizeTicker('%24crwv')  -> 'CRWV'
 *   normalizeTicker('$CBRS')    -> 'CBRS'
 *   normalizeTicker('BRK.B')    -> 'BRK.B'
 */
export function normalizeTicker(raw: string): string {
  let s = raw ?? '';
  // Decode up to twice: a value encoded by a link and again by the router.
  for (let i = 0; i < 2 && /%[0-9a-f]{2}/i.test(s); i++) {
    try {
      s = decodeURIComponent(s);
    } catch {
      break;
    }
  }
  return s.trim().replace(/^\$+/, '').trim().toUpperCase();
}
