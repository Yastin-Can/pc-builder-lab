import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { getCategoryForMode } from '../data/deviceLookup';
import { ComponentCategoryId, DeviceMode, SimulationResult } from '../types/hardware';
import { AlertsPanel } from './AlertsPanel';
import { EducationCard } from './EducationCard';
import { StatBars } from './StatBars';

interface FloatingStatsPanelProps {
  mode: DeviceMode;
  selectedId: ComponentCategoryId;
  current: SimulationResult;
  preview: SimulationResult | null;
  previous: SimulationResult | null;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onSelectComponent: (id: ComponentCategoryId) => void;
}

export function FloatingStatsPanel({
  mode,
  selectedId,
  current,
  preview,
  previous,
  collapsed,
  onToggleCollapsed,
  onSelectComponent,
}: FloatingStatsPanelProps) {
  const activeSim = preview ?? current;
  const category = getCategoryForMode(mode, selectedId);
  const criticalCount = activeSim.alerts.filter((a) => a.severity === 'critical').length;
  const warningCount = activeSim.alerts.filter((a) => a.severity === 'warning').length;
  const totalIssues = criticalCount + warningCount;

  const statusIcon =
    criticalCount > 0 ? (
      <AlertOctagon className="h-3.5 w-3.5 shrink-0 text-[var(--alert-crit-text)]" />
    ) : warningCount > 0 ? (
      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[var(--alert-warn-text)]" />
    ) : (
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--alert-ok-text)]" />
    );

  return (
    <div
      className={`border border-[var(--border-strong)] bg-[var(--bg-panel)] lg:pointer-events-auto lg:flex lg:flex-col ${
        collapsed
          ? 'w-full lg:w-auto'
          : 'w-full lg:max-h-full lg:w-[330px] xl:w-[356px]'
      }`}
    >
      {/* Floating Header / Collapse Toggle */}
      <button
        type="button"
        onClick={onToggleCollapsed}
        className="flex w-full cursor-pointer items-center justify-between gap-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-bar)] px-3 py-2 text-left transition-colors hover:bg-[var(--bg-card-hover)]"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate text-[11px] font-semibold tracking-wider text-[var(--text-primary)] uppercase">
            Estadísticas y Guía
          </span>
          {preview && (
            <span className="border border-[var(--border-active)] bg-[var(--bg-active)] px-1.5 py-0 text-[10px] font-semibold text-[var(--text-accent)]">
              Preview
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2 font-mono-num text-[11px]">
          {collapsed ? (
            <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
              {statusIcon}
              <span>{activeSim.estimatedTempC}°C</span>
              <span>·</span>
              <span>{activeSim.totalWatts}W</span>
              {totalIssues > 0 && (
                <span
                  className={
                    criticalCount > 0
                      ? 'font-semibold text-[var(--alert-crit-text)]'
                      : 'font-semibold text-[var(--alert-warn-text)]'
                  }
                >
                  · {totalIssues} alerta(s)
                </span>
              )}
            </span>
          ) : (
            <span className="flex items-center gap-1 text-[10.5px] text-[var(--text-muted)]">
              {statusIcon}
              <span>{totalIssues === 0 ? 'Equilibrado' : `${totalIssues} alerta(s)`}</span>
            </span>
          )}
          {collapsed ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          ) : (
            <ChevronUp className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          )}
        </div>
      </button>

      {/* Body: Stats -> Diagnostics -> Why it exists (immediately visible without scrolling) */}
      {!collapsed && (
        <div className="workshop-scroll overflow-y-auto">
          <StatBars current={current} preview={preview} previous={previous} />
          <AlertsPanel
            mode={mode}
            alerts={activeSim.alerts}
            onSelectComponent={onSelectComponent}
          />
          <EducationCard
            mode={mode}
            category={category}
            onSelectComponent={onSelectComponent}
          />
        </div>
      )}
    </div>
  );
}
