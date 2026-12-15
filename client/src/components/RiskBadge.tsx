import type { RiskLevel } from '../../../shared/types';

export function RiskBadge({
  level,
  score,
  readinessScore,
}: {
  level: RiskLevel;
  score?: number;
  readinessScore?: number;
}) {
  const styles: Record<RiskLevel, string> = {
    Low: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    Medium: 'bg-amber-50 text-amber-700 ring-amber-600/20',
    High: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  };

  const displayReadiness =
    typeof readinessScore === 'number'
      ? readinessScore
      : typeof score === 'number'
        ? Math.max(5, Math.min(95, 100 - score))
        : undefined;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${styles[level]}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          level === 'Low' ? 'bg-emerald-500' : level === 'Medium' ? 'bg-amber-500' : 'bg-rose-500'
        }`}
      />
      {level} Risk
      {typeof displayReadiness === 'number' ? ` · ${displayReadiness}/100 Readiness` : ''}
    </span>
  );
}
