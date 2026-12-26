import { ArrowUpRight, Lock } from 'lucide-react';
import {
  DEVICE_CATALOG,
  DEVICE_CATEGORIES,
  DeviceCategoryId,
  DeviceItem,
} from '../data/devices';
import { PROJECT_META } from '../data/projectMeta';

interface DeviceDockProps {
  activeCategory: DeviceCategoryId;
  activeDeviceId: string;
  onSelectCategory: (cat: DeviceCategoryId) => void;
  onSelectDevice: (device: DeviceItem) => void;
}

function DeviceIcon({ type }: { type: DeviceItem['iconType'] }) {
  return (
    <svg viewBox="0 0 44 32" className="h-7 w-10 shrink-0" aria-hidden="true">
      {type === 'tower' && (
        <g>
          <rect x="13" y="3" width="18" height="26" fill="#1e2430" stroke="#64748b" strokeWidth="1.2" />
          <rect x="16" y="6" width="10" height="14" fill="#2b3444" stroke="#475569" strokeWidth="0.8" />
          <rect x="16" y="22" width="12" height="4" fill="#141820" />
          <circle cx="28" cy="7" r="1.2" fill="#3b82f6" />
        </g>
      )}
      {type === 'mini_itx' && (
        <g>
          <rect x="11" y="9" width="22" height="18" fill="#1e2430" stroke="#64748b" strokeWidth="1.2" />
          <line x1="14" y1="13" x2="30" y2="13" stroke="#475569" strokeWidth="1.2" strokeDasharray="2 2" />
          <line x1="14" y1="17" x2="30" y2="17" stroke="#475569" strokeWidth="1.2" strokeDasharray="2 2" />
          <line x1="14" y1="21" x2="30" y2="21" stroke="#475569" strokeWidth="1.2" strokeDasharray="2 2" />
        </g>
      )}
      {type === 'workstation' && (
        <g>
          <rect x="9" y="3" width="26" height="26" fill="#181d26" stroke="#64748b" strokeWidth="1.2" />
          <rect x="12" y="13" width="20" height="4" fill="#334155" stroke="#94a3b8" strokeWidth="0.7" />
          <rect x="12" y="19" width="20" height="4" fill="#334155" stroke="#94a3b8" strokeWidth="0.7" />
          <rect x="12" y="6" width="10" height="5" fill="#252e3d" />
        </g>
      )}
      {type === 'ultrabook' && (
        <g>
          <rect x="10" y="6" width="24" height="16" fill="#1e2430" stroke="#64748b" strokeWidth="1.2" />
          <rect x="12" y="8" width="20" height="12" fill="#2e394a" />
          <polygon points="5,25 39,25 35,22 9,22" fill="#94a3b8" />
        </g>
      )}
      {type === 'gaming_laptop' && (
        <g>
          <rect x="9" y="5" width="26" height="17" fill="#171c24" stroke="#64748b" strokeWidth="1.3" />
          <rect x="11" y="7" width="22" height="13" fill="#242e3d" />
          <polygon points="4,26 40,26 36,22 8,22" fill="#334155" stroke="#64748b" strokeWidth="0.8" />
          <line x1="12" y1="24" x2="32" y2="24" stroke="#ef4444" strokeWidth="1.2" />
        </g>
      )}
      {type === 'handheld' && (
        <g>
          <rect x="5" y="9" width="34" height="15" rx="4" fill="#1c212b" stroke="#64748b" strokeWidth="1.2" />
          <rect x="14" y="11" width="16" height="11" fill="#2c3748" />
          <circle cx="9.5" cy="15" r="2" fill="#475569" />
          <circle cx="34.5" cy="15" r="2" fill="#475569" />
        </g>
      )}
      {type === 'console' && (
        <g>
          <rect x="15" y="4" width="14" height="24" fill="#1d222c" stroke="#94a3b8" strokeWidth="1.2" />
          <line x1="22" y1="5" x2="22" y2="27" stroke="#3b82f6" strokeWidth="1.2" />
        </g>
      )}
      {type === 'setup_monitor' && (
        <g>
          <rect x="7" y="4" width="22" height="15" fill="#1b212b" stroke="#64748b" strokeWidth="1.2" />
          <rect x="16" y="19" width="4" height="4" fill="#64748b" />
          <rect x="12" y="23" width="12" height="2" fill="#94a3b8" />
          <rect x="32" y="11" width="7" height="14" fill="#1e2430" stroke="#64748b" strokeWidth="1" />
        </g>
      )}
      {type === 'rack_server' && (
        <g>
          <rect x="7" y="5" width="30" height="7" fill="#1d222c" stroke="#64748b" strokeWidth="1" />
          <rect x="7" y="13" width="30" height="7" fill="#1d222c" stroke="#64748b" strokeWidth="1" />
          <rect x="7" y="21" width="30" height="7" fill="#1d222c" stroke="#64748b" strokeWidth="1" />
          <circle cx="33" cy="8.5" r="1.2" fill="#22c55e" />
          <circle cx="33" cy="16.5" r="1.2" fill="#22c55e" />
          <circle cx="33" cy="24.5" r="1.2" fill="#3b82f6" />
        </g>
      )}
    </svg>
  );
}

export function DeviceDock({
  activeCategory,
  activeDeviceId,
  onSelectCategory,
  onSelectDevice,
}: DeviceDockProps) {
  const devicesInCategory = DEVICE_CATALOG.filter((d) => d.category === activeCategory);

  return (
    <footer className="relative z-30 flex shrink-0 flex-col border-t border-[var(--border-subtle)] bg-[var(--bg-bar)] lg:flex-row lg:items-stretch">
      {/* Left: Cisco Packet Tracer style Category Matrix */}
      <div className="flex shrink-0 flex-col justify-center border-b border-[var(--border-subtle)] bg-[var(--bg-panel-alt)] px-3 py-2 lg:w-[270px] lg:border-r lg:border-b-0">
        <span className="mb-1 text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
          Dispositivos
        </span>
        <div className="grid grid-cols-2 gap-1">
          {DEVICE_CATEGORIES.map((cat) => {
            const isActive = cat.id === activeCategory;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className={`cursor-pointer border px-2 py-1 text-left text-[11px] font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'border-[var(--border-active)] bg-[var(--bg-active)] text-[var(--text-accent)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Center: Devices inside selected category */}
      <div className="flex flex-1 flex-wrap items-center gap-2 px-3 py-2">
        {devicesInCategory.map((device) => {
          const isSelected = device.available && device.id === activeDeviceId;
          const locked = !device.available;

          return (
            <div key={device.id} className="group relative">
              <button
                type="button"
                title={locked ? 'Próximamente' : device.name}
                onClick={() => onSelectDevice(device)}
                className={`relative flex h-[62px] min-w-[116px] flex-col items-center justify-center gap-1 border px-3 py-1.5 text-center transition-colors ${
                  isSelected
                    ? 'cursor-pointer border-[var(--border-active)] bg-[var(--bg-active)] text-[var(--text-primary)]'
                    : locked
                      ? 'cursor-not-allowed border-[var(--border-subtle)] bg-[var(--bg-panel)] text-[var(--text-muted)] opacity-80 hover:border-[var(--border-strong)] hover:opacity-100'
                      : 'cursor-pointer border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                }`}
              >
                {locked && (
                  <Lock
                    className="absolute top-1.5 right-1.5 h-3 w-3 text-[var(--text-muted)]"
                    aria-label="Bloqueado"
                  />
                )}
                <DeviceIcon type={device.iconType} />
                <span className="text-[11px] leading-none font-medium whitespace-nowrap">
                  {device.shortLabel}
                </span>
              </button>

              {/* Hover & focus tooltip strictly showing "Próximamente" for locked future devices */}
              {locked && (
                <div
                  role="tooltip"
                  className="pointer-events-none absolute right-0 bottom-full z-50 mb-2 hidden w-56 border border-[var(--border-strong)] bg-[var(--bg-bar)] px-2.5 py-1.5 shadow-sm group-focus-within:block group-hover:block sm:right-auto sm:left-1/2 sm:-translate-x-1/2"
                >
                  <p className="flex items-center gap-1 text-[11px] font-semibold text-[var(--text-primary)]">
                    <Lock className="h-3 w-3 shrink-0 text-[var(--text-muted)]" />
                    <span>Próximamente</span>
                  </p>
                  <p className="mt-0.5 text-[10.5px] leading-snug text-[var(--text-secondary)]">
                    {device.comingSoonHint.replace(/^Próximamente\s*·\s*/i, '')}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Right: Technical Title Block — Author & AI Model Credits */}
      <div className="flex shrink-0 flex-col justify-center gap-1 border-t border-[var(--border-subtle)] bg-[var(--bg-panel-alt)] px-3.5 py-2 lg:w-[328px] lg:border-t-0 lg:border-l">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase">
            Créditos
          </span>
          <div className="flex items-center gap-2 text-[10.5px]">
            <a
              href={PROJECT_META.author.portfolioUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-[var(--text-accent)] transition-colors hover:underline"
            >
              <span>{PROJECT_META.author.portfolioLabel}</span>
              <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
            </a>
            <span className="text-[var(--border-strong)]" aria-hidden="true">
              /
            </span>
            <a
              href={PROJECT_META.author.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-0.5 font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] hover:underline"
            >
              <span>{PROJECT_META.author.githubLabel}</span>
              <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </div>

        <p className="flex items-baseline justify-between gap-2 text-[11.5px] leading-tight">
          <span className="shrink-0 text-[var(--text-muted)]">Autor</span>
          <span className="truncate font-semibold text-[var(--text-primary)]">
            {PROJECT_META.author.name}
          </span>
        </p>

        <p className="flex items-baseline justify-between gap-2 text-[11px] leading-tight">
          <span className="shrink-0 text-[var(--text-muted)]">Modelo IA</span>
          <span
            className="font-mono-num truncate text-[10.5px] text-[var(--text-secondary)]"
            title={`${PROJECT_META.aiModel.name} (${PROJECT_META.aiModel.platform})`}
          >
            {PROJECT_META.aiModel.name} · {PROJECT_META.aiModel.platform}
          </span>
        </p>
      </div>
    </footer>
  );
}
