import { getCategoryForMode } from '../data/deviceLookup';
import { ComponentCategory, ComponentCategoryId, DeviceMode } from '../types/hardware';

interface EducationCardProps {
  mode: DeviceMode;
  category: ComponentCategory;
  onSelectComponent: (id: ComponentCategoryId) => void;
}

export function EducationCard({ mode, category, onSelectComponent }: EducationCardProps) {
  const { education } = category;

  return (
    <section className="px-3 py-2.5">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <h2 className="text-[10.5px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
          ¿Por qué existe?
        </h2>
        <span className="truncate text-[11px] font-semibold text-[var(--text-accent)]">
          {category.name}
        </span>
      </div>

      {/* Analogy callout */}
      <p className="mb-2 border-l-2 border-[var(--border-active)] bg-[var(--bg-panel-alt)] px-2.5 py-1.5 text-[11.5px] leading-snug text-[var(--text-primary)]">
        <strong className="font-semibold">Analogía: </strong>
        {education.analogy}
      </p>

      <div className="space-y-1.5 text-[11.5px] leading-snug">
        <p className="text-[var(--text-secondary)]">
          <strong className="font-semibold text-[var(--text-primary)]">Qué resuelve: </strong>
          {education.job} {education.problemSolved}
        </p>

        <p className="text-[var(--text-secondary)]">
          <strong className="font-semibold text-[var(--alert-crit-text)]">Si desbalanceas: </strong>
          {education.unbalancedRisk}
        </p>

        <div className="pt-1">
          <span className="text-[10px] font-semibold tracking-wide text-[var(--text-muted)] uppercase">
            Conecta con:
          </span>
          <div className="mt-1 flex flex-wrap gap-1">
            {education.connectedTo.map((conn) => {
              const targetCat = getCategoryForMode(mode, conn.id);
              return (
                <button
                  key={conn.id}
                  type="button"
                  title={conn.reason}
                  onClick={() => onSelectComponent(conn.id)}
                  className="cursor-pointer border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-active)] hover:text-[var(--text-accent)]"
                >
                  {targetCat.shortName} →
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
