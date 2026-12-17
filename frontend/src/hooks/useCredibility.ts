/**
 * Credibility-feature data hooks.
 *
 * SWR wrappers over the /api/people, /api/identities, /api/credibility, and
 * /api/stocks/{ticker}/topic-tags proxy routes. Each hook returns a
 * destructured slice plus `{ error, isLoading, refresh }`, mirroring the
 * shape used by useThesisProfile.
 */

import useSWR from 'swr';
import type {
  PersonListItem,
  PersonDetail,
  PersonRevision,
  UnmatchedIdentity,
  CredibilityCategory,
} from '@/types/credibility';
import { apiFetcher } from '@/lib/api-fetcher';
import { usePrivacy } from '@/hooks/usePrivacy';

const fetcher = apiFetcher;

/** One array for every "nothing yet", so effects that depend on a list do not rerun each render. */
const NONE: never[] = [];

const swrConfig = { revalidateOnFocus: false, dedupingInterval: 30000 } as const;

export function usePeople(opts?: { status?: string; category?: string; tier?: string }) {
  const qs = new URLSearchParams();
  if (opts?.status) qs.set('status', opts.status);
  if (opts?.category) qs.set('category', opts.category);
  if (opts?.tier) qs.set('tier', opts.tier);
  const s = qs.toString();
  // Owner only: a null key means no fetch (guests would get a 403).
  const { isOwner } = usePrivacy();
  const url = isOwner ? `/api/people${s ? `?${s}` : ''}` : null;

  const { data, error, isLoading, mutate } = useSWR<{ people: PersonListItem[] }>(
    url,
    fetcher,
    swrConfig,
  );

  return { people: data?.people ?? NONE, error, isLoading, refresh: () => mutate() };
}

export function usePerson(id: number | null) {
  const { isOwner } = usePrivacy();
  const url = isOwner && id != null ? `/api/people/${id}` : null;

  const { data, error, isLoading, mutate } = useSWR<PersonDetail>(url, fetcher, swrConfig);

  return { person: data, error, isLoading, refresh: () => mutate() };
}

export function usePersonRevisions(id: number | null) {
  const { isOwner } = usePrivacy();
  const url = isOwner && id != null ? `/api/people/${id}/revisions` : null;

  const { data, error, isLoading, mutate } = useSWR<{ id: number; revisions: PersonRevision[] }>(
    url,
    fetcher,
    swrConfig,
  );

  return { revisions: data?.revisions ?? NONE, error, isLoading, refresh: () => mutate() };
}

export function useUnmatchedIdentities() {
  const { isOwner } = usePrivacy();
  const { data, error, isLoading, mutate } = useSWR<{ unmatched: UnmatchedIdentity[] }>(
    isOwner ? '/api/identities/unmatched' : null,
    fetcher,
    swrConfig,
  );

  return { unmatched: data?.unmatched ?? NONE, error, isLoading, refresh: () => mutate() };
}

export function useCredibilityCategories() {
  const { data, error, isLoading, mutate } = useSWR<{ categories: CredibilityCategory[] }>(
    '/api/credibility/categories',
    fetcher,
    swrConfig,
  );

  return { categories: data?.categories ?? NONE, error, isLoading, refresh: () => mutate() };
}

export function useTierMultipliers() {
  const { data, error, isLoading, mutate } = useSWR<{ multipliers: Record<string, number> }>(
    '/api/credibility/tier-multipliers',
    fetcher,
    swrConfig,
  );

  return { multipliers: data?.multipliers ?? {}, error, isLoading, refresh: () => mutate() };
}

