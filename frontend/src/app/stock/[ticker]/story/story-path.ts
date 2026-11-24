/** Path helpers shared by the two story page shells. */

export function storyPath(symbol: string): string {
  return `/stock/${encodeURIComponent(symbol)}/story`;
}

/** Rebuild "?a=1&b=2" from Next's searchParams object ("" when empty). */
export function queryString(sp: Record<string, string | string[] | undefined>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (Array.isArray(v)) v.forEach((x) => qs.append(k, x));
    else if (v != null) qs.set(k, v);
  }
  const q = qs.toString();
  return q ? `?${q}` : '';
}
