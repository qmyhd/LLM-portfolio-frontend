import type { BucketName } from '@/lib/bucket';
import { hasRole } from '@/lib/roles';
import { normalizeTicker } from '@/lib/ticker';

/**
 * What a stock page asks for first. Every key here must be readable by a guest
 * and must match the hook's own key exactly, or the prefetch is wasted.
 */
export function stockKeys(ticker: string, bucket: BucketName | null): string[] {
  const t = normalizeTicker(ticker);
  if (!t) return [];
  return [`/api/stocks/${t}${bucket ? `?bucket=${encodeURIComponent(bucket)}` : ''}`];
}

/** No prefetch until the role is known, and none for an account that can read nothing. */
export function mayPrefetch(role: string | null | undefined): boolean {
  return hasRole(role, 'guest');
}
