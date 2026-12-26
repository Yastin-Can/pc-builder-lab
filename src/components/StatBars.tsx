import { getStatsForMode } from '../data/deviceLookup';
import { SimulationResult, StatKey } from '../types/hardware';

interface StatBarsProps {
  current: SimulationResult;
  preview: SimulationResult | null;
  previous: SimulationResult | null;
}

export function StatBars({ current, preview, previous }: StatBarsProps) {
  const statDefs = getStatsForMode(current.mode);
  const isPreview = preview !== null;
  // Only compare previous when same device mode
  const validPrev = previous && previous.mode === current.mode ? previous : null;
  const baseSim = isPreview ? current : validPrev ?? current;
  const targetSim = isPreview ? preview : current;

  const hasAnyDiff = statDefs.some(
    (def) => (targetSim.stats[def.key] ?? 0) !== (baseSim.stats[def.key] ?? 0)
  );

  const getRightMeta = (key: StatKey): string | null => {
    if (key === 'thermalRisk') {
      return `${targetSim.estimatedTempC}°C · +peor`;
    }
    if (key === 'powerStability') {
      return `${targetSim.totalWatts}/${targetSim.psuWatts}W`;
    }
    if (key === 'batteryLife') {
      return `~${(targetSim.batteryHours ?? 0).toFixed(1)}h · ${targetSim.psuWatts}W`;
    }
    if (key === 'portability') {
      return `${(targetSim.weightKg ?? 0).toFixed(2)} kg`;
    }
    if (key === 'value') {
      return `$${targetSim.totalPriceUsd}`;
    }
    return null;
  };

  return (
    <section className="border-b border-[var(--border-subtle)] px-3 py-2">
      <div className="mb-1.5 flex items-center justify-between gap-2 text-[10.5px]">
        <span className="font-medium text-[var(--text-muted)]">Métricas (0–100)</span>
        {isPreview ? (
          <span className="font-semibold text-[var(--text-accent)]">
            Vista previa al cambiar
          </span>
        ) : hasAnyDiff ? (
          <span className="text-[var(--text-secondary)]">Antes → Después</span>
        ) : (
          <span className="text-[var(--text-muted)]">Pasa el mouse por una pieza</span>
        )}
      </div>

      <div className="space-y-1.5">
        {statDefs.map((def) => {
          const baseVal = baseSim.stats[def.key] ?? 0;
          const nextVal = targetSim.stats[def.key] ?? 0;
          const delta = nextVal - baseVal;

          const minVal = Math.min(baseVal, nextVal);
          const diffWidth = Math.abs(delta);

          const isImprovement = def.higherIsBetter ? delta > 0 : delta < 0;
          const deltaBarClass = isImprovement ? 'bg-emerald-600' : 'bg-red-600';
          const deltaTextClass = isImprovement
            ? 'text-emerald-600 dark:text-emerald-400'
            : 'text-red-600 dark:text-red-400';

          let baseBarColor = 'var(--text-secondary)';
          if (def.key === 'thermalRisk') {
            baseBarColor =
              nextVal >= 75 ? '#dc2626' : nextVal >= 58 ? '#d97706' : '#0284c7';
          } else if (
            (def.key === 'powerStability' || def.key === 'batteryLife') &&
            nextVal < 55
          ) {
            baseBarColor = nextVal < 30 ? '#dc2626' : '#d97706';
          }

          const rightMeta = getRightMeta(def.key);
          const metaDanger =
            (def.key === 'thermalRisk' && (targetSim.stats.thermalRisk ?? 0) >= 75) ||
            ((def.key === 'powerStability' || def.key === 'batteryLife') &&
              targetSim.psuLoadPercent > 85);

          return (
            <div key={def.key} title={def.shortHint}>
              <div className="mb-0.5 flex items-baseline justify-between gap-1.5 text-[11px]">
                <span className="truncate font-medium text-[var(--text-primary)]">
                  {def.label}
                </span>
                <div className="flex shrink-0 items-baseline gap-1.5 font-mono-num">
                  {rightMeta && (
                    <span
                      className={`text-[10px] ${
                        metaDanger
                          ? 'font-semibold text-[var(--alert-crit-text)]'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {rightMeta}
                    </span>
                  )}
                  <span className="w-5 text-right font-semibold text-[var(--text-primary)]">
                    {nextVal}
                  </span>
                  <span
                    className={`w-7 text-right text-[10.5px] font-semibold ${
                      delta === 0 ? 'text-[var(--text-muted)]' : deltaTextClass
                    }`}
                  >
                    {delta === 0 ? '—' : delta > 0 ? `+${delta}` : `${delta}`}
                  </span>
                </div>
              </div>

              <div className="relative h-1.5 w-full overflow-hidden bg-[var(--bg-track)]">
                <div className="pointer-events-none absolute inset-y-0 left-1/4 z-10 w-px bg-[var(--bg-panel)]/70" />
                <div className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-px bg-[var(--bg-panel)]/70" />
                <div className="pointer-events-none absolute inset-y-0 left-3/4 z-10 w-px bg-[var(--bg-panel)]/70" />

                <div
                  className="absolute inset-y-0 left-0 transition-all duration-200"
                  style={{ width: `${minVal}%`, backgroundColor: baseBarColor }}
                />

                {diffWidth > 0 && (
                  <div
                    className={`absolute inset-y-0 transition-all duration-200 ${deltaBarClass}`}
                    style={{ left: `${minVal}%`, width: `${diffWidth}%` }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
