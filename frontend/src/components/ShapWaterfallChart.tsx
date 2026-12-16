import type { V2FeatureContribution } from '../types/api';

export function ShapWaterfallChart({
  contributions,
}: {
  contributions: V2FeatureContribution[];
}) {
  const maxAbs = Math.max(...contributions.map((c) => Math.abs(c.shap_value)), 0.01);

  return (
    <div className="space-y-3" role="region" aria-label="SHAP Feature Contributions Chart">
      {contributions.map((c) => {
        const widthPct = Math.min(100, (Math.abs(c.shap_value) / maxAbs) * 100);
        const isPos = c.direction === 'increases_score';
        const isNeg = c.direction === 'decreases_score';
        const barColor = isPos ? 'bg-teal-600' : isNeg ? 'bg-rose-500' : 'bg-slate-300';
        const textColor = isPos ? 'text-teal-700' : isNeg ? 'text-rose-700' : 'text-slate-500';

        return (
          <div key={c.feature} className="space-y-1">
            <div className="flex items-center justify-between text-xs sm:text-sm gap-2">
              <span className="font-medium text-slate-800 truncate">
                {c.label} <span className="text-slate-400 font-mono text-xs">({c.value})</span>
              </span>
              <span className={`font-mono text-xs font-bold shrink-0 ${textColor}`}>
                {c.shap_value >= 0 ? `+${c.shap_value.toFixed(4)}` : c.shap_value.toFixed(4)}
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div className={`h-full rounded-full ${barColor}`} style={{ width: `${widthPct}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
