'use client';

import useSWR from 'swr';
import { Card, SectionHeading } from '@/components/ui/Card';
import { Tag, type Tone } from '@/components/ui/Chip';
import { LoadError } from '@/components/ui/LoadError';
import { Meter } from '@/components/ui/Meter';
import { Skeleton } from '@/components/ui/Skeleton';
import { useBucket, withBucket } from '@/contexts/BucketContext';
import { apiFetcher } from '@/lib/api-fetcher';
import { formatNumber, formatPercent } from '@/lib/format';
import { riskState } from '@/lib/stock-view';
import type { PortfolioRiskReport, PortfolioRiskResponse } from '@/types/api';

/** HHI bands: 0 is spread evenly, 1 is a single holding. */
function spread(hhi: number): [Tone, string] {
  if (hhi < 0.15) return ['up', 'Diversified'];
  return hhi < 0.25 ? ['amber', 'Moderate'] : ['down', 'Concentrated'];
}

/** The saved risk report: how much a bad day or week could cost, and how spread out the holdings are. */
export function PortfolioRiskCard() {
  const bucket = useBucket();
  const { data, error, isLoading, isValidating, mutate } = useSWR<PortfolioRiskResponse>(withBucket('/api/portfolio/risk', bucket), apiFetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 300_000,
  });

  if (isLoading && !data) {
    return (
      <Card>
        <SectionHeading title="Risk" />
        <Skeleton.Rows rows={4} height={34} />
        <Skeleton.Line className="mt-4 h-[100px] w-full" />
      </Card>
    );
  }
  if (error && !data) {
    return (
      <Card>
        <SectionHeading title="Risk" />
        <LoadError what="the risk report" onRetry={() => void mutate()} retrying={isValidating} />
      </Card>
    );
  }
  if (riskState(data) === 'unavailable') {
    return (
      <Card>
        <SectionHeading title="Risk" />
        <p className="text-sm text-foreground-muted">Not analysed yet.</p>
      </Card>
    );
  }

  // Narrow for the compiler: riskState checked the fields read below.
  const report = data as PortfolioRiskReport;
  const [tone, label] = spread(report.concentration_hhi);
  const sectors = Object.entries(report.sector_exposure || {}).sort(([, a], [, b]) => b - a).slice(0, 3);

  return (
    <Card>
      <SectionHeading title="Risk" action={<Tag tone={tone}>{label}</Tag>} />
      <dl className="text-sm">
        <Row name="Bad day (VaR 95%)" value={`−${formatPercent(report.var_95_1d_pct, 1)}`} tone="text-down" />
        <Row name="Bad week (VaR 95%)" value={`−${formatPercent(report.var_95_5d_pct, 1)}`} tone="text-down" />
        <Row name="Concentration (HHI)" value={formatNumber(report.concentration_hhi, 3)} />
        <Row name="Diversification" value={`${formatNumber(report.diversification_ratio, 2)}x`} />
      </dl>
      {sectors.length > 0 && (
        <div className="mt-3 border-t border-line pt-3">
          <h3 className="mb-1 text-[13px] text-foreground-muted">Top sectors</h3>
          <ul className="text-sm">
            {sectors.map(([sector, weight]) => (
              <li key={sector} className="flex min-h-[30px] items-center gap-3">
                <span className="min-w-0 flex-1 truncate">{sector}</span>
                <Meter value={weight * 100} tone="cyan" className="w-20" />
                <span className="w-10 text-right font-mono">{Math.round(weight * 100)}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

function Row({ name, value, tone }: { name: string; value: string; tone?: string }) {
  return (
    <div className="flex min-h-[34px] items-center justify-between gap-3">
      <dt className="text-foreground-muted">{name}</dt>
      <dd className={`font-mono ${tone ?? ''}`}>{value}</dd>
    </div>
  );
}
