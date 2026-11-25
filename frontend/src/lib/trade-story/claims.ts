/** Claim-editor drafts: form state <-> the PUT /trade-calls body (backend ClaimIn rules). */

import { MAX_CLAIMS, type ClaimIn, type ClaimKind, type StoryNote } from "@/types/api";

export const KINDS: ClaimKind[] = ['direction', 'target', 'zone', 'support', 'resistance', 'stop'];
export const KIND_LABEL: Record<ClaimKind, string> = {
  direction: 'Direction',
  target: 'Target',
  zone: 'Buy zone',
  support: 'Support',
  resistance: 'Resistance',
  stop: 'Stop',
};

export interface Draft {
  kind: ClaimKind;
  dir: '1' | '-1';
  low: string;
  high: string;
  value: string;
  label: string;
}

/**
 * The story sends levels split-adjusted; the editor shows and saves them as written in
 * the note (level / splitFactor), which is how the backend stores them.
 */
export function toDrafts(note: StoryNote): Draft[] {
  const f = note.splitFactor > 0 ? note.splitFactor : 1;
  const str = (v: number | null) => (v == null ? '' : String(Number((v / f).toPrecision(12))));
  return note.claims.map((c) => ({
    kind: (KINDS as string[]).includes(c.kind) ? (c.kind as ClaimKind) : 'direction',
    dir: c.dir === -1 ? '-1' : '1',
    low: str(c.low),
    high: str(c.high),
    value: str(c.value),
    label: c.label,
  }));
}

/** Another claim fits under the backend's MAX_CLAIMS. */
export function canAddClaim(count: number): boolean {
  return count < MAX_CLAIMS;
}

const num = (s: string) => (s.trim() === '' ? null : Number(s));

/** A draft as the API body, or the reason it can't be saved. */
export function draftToClaim(d: Draft): ClaimIn | string {
  const label = d.label.trim();
  if (!label) return 'Every claim needs a label';
  if (label.length > 200) return 'Labels are 200 characters at most';
  const low = num(d.low);
  const high = num(d.high);
  const value = num(d.value);
  if ([low, high, value].some((v) => v != null && !(Number.isFinite(v) && v > 0))) return 'Prices must be positive numbers';
  switch (d.kind) {
    case 'direction':
      return { kind: 'direction', dir: d.dir === '-1' ? -1 : 1, label };
    case 'target':
    case 'stop':
      if (value == null) return `A ${d.kind} needs a price`;
      return { kind: d.kind, value, label };
    case 'zone':
      if (low == null || high == null || low > high) return 'A buy zone needs low ≤ high';
      return { kind: 'zone', low, high, label };
    case 'support':
      if (low == null) return 'Support needs a low';
      return { kind: 'support', low, high, label };
    case 'resistance':
      if (high == null) return 'Resistance needs a high';
      return { kind: 'resistance', low, high, label };
  }
}

