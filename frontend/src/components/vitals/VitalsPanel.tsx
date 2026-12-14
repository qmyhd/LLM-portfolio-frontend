'use client';

import { buildGroups, type Tone } from '@/lib/vitals/rows';
import type { Vitals } from '@/lib/vitals/types';

const TONE: Record<Tone, string> = {
  good: 'text-profit-light',
  bad: 'text-loss-light',
  warn: 'text-status-warning',
  neutral: 'text-foreground',
};

export function VitalsPanel({ vitals, isLoading, error }: { vitals?: Vitals; isLoading?: boolean; error?: unknown }) {
  if (isLoading) {
    return (
      <div className="card p-4 animate-pulse" data-testid="vitals-loading">
        {Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton h-3 w-full mb-2 rounded" />)}
      </div>
    );
  }
  if (error) return <div className="card p-4 text-xs text-foreground-muted">Vitals unavailable right now.</div>;
  if (!vitals || !vitals.enough) {
    return <div className="card p-4 text-xs text-foreground-muted">Not enough daily history for vitals ({vitals?.bars ?? 0} bars, need 60).</div>;
  }
  const groups = buildGroups(vitals);
  return (
    <div className="card p-4 font-mono text-xs" aria-label="Stock vitals">
      {groups.map((g, gi) => (
        <section key={g.title} className={gi ? 'mt-3 pt-3 border-t border-border/40' : ''}>
          <h3 className="mb-1.5 text-2xs uppercase tracking-wider text-foreground-subtle">{g.title}</h3>
          <dl className="space-y-1">
            {g.rows.map((r) => (
              <div key={r.key} className="flex items-baseline justify-between gap-3">
                <dt className="text-foreground-muted">{r.label}</dt>
                <dd className={`text-right ${TONE[r.tone]}`}>
                  {r.value}
                  <span className="inline-block w-3 ml-1 text-center" aria-hidden="true">{r.marker}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
      <p className="mt-3 text-2xs text-foreground-subtle">
        As of {vitals.asOf}. RS compares against {vitals.rs?.universe ?? 0} tracked symbols, not the whole market.
      </p>
    </div>
  );
}
