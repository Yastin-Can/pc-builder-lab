import { AlertOctagon, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { getCategoryForMode } from '../data/deviceLookup';
import { ComponentCategoryId, DeviceMode, DiagnosticAlert } from '../types/hardware';

interface AlertsPanelProps {
  mode: DeviceMode;
  alerts: DiagnosticAlert[];
  onSelectComponent: (id: ComponentCategoryId) => void;
}

export function AlertsPanel({ mode, alerts, onSelectComponent }: AlertsPanelProps) {
  const issueCount = alerts.filter((a) => a.severity !== 'ok').length;

  return (
    <section className="border-b border-[var(--border-subtle)] px-3 py-2">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <h2 className="truncate text-[10.5px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
          Diagnóstico y Alertas
        </h2>
        <span className="shrink-0 font-mono-num text-[10.5px] text-[var(--text-muted)] whitespace-nowrap">
          {issueCount === 0 ? 'Sin conflictos' : `${issueCount} alerta(s)`}
        </span>
      </div>

      <div className="space-y-1.5">
        {alerts.map((alert) => {
          const isCrit = alert.severity === 'critical';
          const isWarn = alert.severity === 'warning';

          const styleVars = isCrit
            ? {
                bg: 'var(--alert-crit-bg)',
                border: 'var(--alert-crit-border)',
                accent: '#dc2626',
                titleColor: 'var(--alert-crit-text)',
                icon: <AlertOctagon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--alert-crit-text)]" />,
              }
            : isWarn
              ? {
                  bg: 'var(--alert-warn-bg)',
                  border: 'var(--alert-warn-border)',
                  accent: '#d97706',
                  titleColor: 'var(--alert-warn-text)',
                  icon: <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--alert-warn-text)]" />,
                }
              : {
                  bg: 'var(--alert-ok-bg)',
                  border: 'var(--alert-ok-border)',
                  accent: '#16a34a',
                  titleColor: 'var(--alert-ok-text)',
                  icon: <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--alert-ok-text)]" />,
                };

          return (
            <div
              key={alert.id}
              className="border border-l-2 px-2.5 py-1.5"
              style={{
                backgroundColor: styleVars.bg,
                borderColor: styleVars.border,
                borderLeftColor: styleVars.accent,
              }}
            >
              <div className="flex items-start gap-1.5">
                {styleVars.icon}
                <div className="min-w-0 flex-1">
                  <p
                    className="text-[11px] leading-snug font-semibold"
                    style={{ color: styleVars.titleColor }}
                  >
                    {alert.title}
                  </p>
                  <p className="mt-0.5 text-[10.5px] leading-snug text-[var(--text-secondary)]">
                    {alert.detail}
                  </p>
                  {alert.relatedComponents.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {alert.relatedComponents.map((cid) => (
                        <button
                          key={cid}
                          type="button"
                          onClick={() => onSelectComponent(cid)}
                          className="cursor-pointer border border-[var(--border-subtle)] bg-[var(--bg-card)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-active)] hover:text-[var(--text-accent)]"
                        >
                          Ir a {getCategoryForMode(mode, cid).shortName} →
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
