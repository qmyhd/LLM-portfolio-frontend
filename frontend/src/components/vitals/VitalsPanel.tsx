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
  if (error || !vitals) return <div className="card p-4 text-xs text-foreground-muted">Vitals unavailable right now.</div>;
  if (!vitals.enough) return <div className="card p-4 text-xs text-foreground-muted">{vitals.reason ?? 'Vitals unavailable right now.'}</div>;
  const groups = buildGroups(vitals);
  return (
    <div className="card p-4 font-mono text-xs" aria-label="Stock vitals">
      {vitals.cautions.length > 0 && (
        <div className="mb-3 space-y-1 text-status-warning" data-testid="vitals-caution">
          {vitals.cautions.map((c) => <p key={c}>{c}</p>)}
        </div>
      )}
      {groups.map((g, gi) => (
        <section key={g.title} className={gi ? 'mt-3 pt-3 border-t border-border/40' : ''}>
          <h3 className="mb-1.5 text-2xs uppercase tracking-wider text-foreground-subtle">{g.title}</h3>
          <dl className="space-y-1">
            {g.rows.map((r) => (
              <div key={r.key} className="grid grid-cols-[auto_1fr] items-baseline gap-x-3">
                <dt className="text-foreground-muted">{r.label}</dt>
                <dd className={`text-right ${TONE[r.tone]}`}>
                  {r.value}
                  <span className="inline-block w-3 ml-1 text-center" aria-hidden="true">{r.marker}</span>
                </dd>
                {r.note && <dd className="col-span-2 text-2xs text-foreground-subtle">{r.note}</dd>}
              </div>
            ))}
          </dl>
        </section>
      ))}
      <p className="mt-3 text-2xs text-foreground-subtle">
        As of {vitals.asOf}.{vitals.rs?.rating != null && ` RS ranks ${vitals.rs.universe} tracked symbols, not the whole market.`}
      </p>
    </div>
  );
}
