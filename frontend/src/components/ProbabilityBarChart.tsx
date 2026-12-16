import type { V2ClassScore } from '../types/api';
import { Badge } from './ui';

export function ProbabilityBarChart({
  scores,
  predictedClass,
}: {
  scores: V2ClassScore[];
  predictedClass: string | null;
}) {
  return (
    <div className="space-y-2.5" role="region" aria-label="7-Class Model Score Distribution">
      {scores.map((item) => {
        const pct = (item.score * 100).toFixed(1);
        const isTop = item.category === predictedClass;
        return (
          <div key={item.category} className="space-y-1">
            <div className="flex items-center justify-between text-xs sm:text-sm">
              <div className="flex items-center gap-2">
                <span className={isTop ? 'font-bold text-slate-900' : 'text-slate-700'}>
                  {item.label}
                </span>
                {item.is_obese_group && <Badge variant="rose">Obese Group</Badge>}
              </div>
              <span className={`font-mono text-xs ${isTop ? 'font-bold text-teal-700' : 'text-slate-600'}`}>
                {pct}%
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isTop ? 'bg-teal-600' : item.is_obese_group ? 'bg-rose-400' : 'bg-slate-400'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
