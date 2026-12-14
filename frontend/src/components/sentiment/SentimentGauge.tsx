import { clsx } from 'clsx';
import { CX, CY, R, ZONES, arcPath, polar, scoreToAngle, type Tone } from './gauge';

const ZONE_STROKE: Record<Tone, string> = {
  bullish: 'stroke-profit',
  bearish: 'stroke-loss',
  neutral: 'stroke-sentiment-neutral',
};

interface SentimentGaugeProps {
  score: number | null;
  /** Below the backend's evidence floor the needle is drawn faint and dashed. */
  lowEvidence?: boolean;
  /** Short text equivalent of the dial (the card carries the full sentence). */
  description: string;
  className?: string;
}

/**
 * Semicircle gauge, -100 at the left, +100 at the right. Five bands match the
 * labels (strongly bearish .. strongly bullish); no needle when there is no data.
 */
export function SentimentGauge({ score, lowEvidence = false, description, className }: SentimentGaugeProps) {
  const tip = score == null ? null : polar(scoreToAngle(score), R - 14);
  return (
    <svg viewBox="0 0 200 112" className={clsx('w-full max-w-[240px]', className)} role="img" aria-label={description}>
      {ZONES.map((z) => (
        <path
          key={z.label}
          d={arcPath(z.from + 0.6, z.to - 0.6)}
          className={clsx(ZONE_STROKE[z.tone], score == null && 'stroke-foreground-subtle')}
          strokeWidth={12}
          fill="none"
          opacity={score == null ? 0.25 : z.strong ? 0.9 : 0.45}
        />
      ))}
      {/* scale ticks at -100, 0, +100 */}
      {[-100, 0, 100].map((t) => {
        const a = polar(scoreToAngle(t), R + 9);
        return (
          <text
            key={t}
            x={a.x}
            y={t === 0 ? a.y - 1 : a.y + 10}
            textAnchor="middle"
            className="fill-foreground-subtle"
            fontSize={8}
          >
            {t > 0 ? '+100' : t}
          </text>
        );
      })}
      {tip && (
        <g className={lowEvidence ? 'opacity-50' : undefined}>
          <line
            x1={CX}
            y1={CY}
            x2={tip.x}
            y2={tip.y}
            className="stroke-foreground"
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray={lowEvidence ? '4 3' : undefined}
          />
          <circle cx={CX} cy={CY} r={5} className="fill-foreground" />
        </g>
      )}
    </svg>
  );
}
