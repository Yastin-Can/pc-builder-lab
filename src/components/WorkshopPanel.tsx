import { Check } from 'lucide-react';
import {
  getCatalogForMode,
  getCategoryForMode,
  getPartForMode,
} from '../data/deviceLookup';
import {
  BuildConfig,
  ComponentCategoryId,
  DeviceMode,
  SimulationResult,
  TierBadge,
} from '../types/hardware';
import { PartThumbnail } from './PartThumbnail';

interface WorkshopPanelProps {
  mode: DeviceMode;
  config: BuildConfig;
  selectedId: ComponentCategoryId;
  currentSim: SimulationResult;
  onSelectCategory: (id: ComponentCategoryId) => void;
  onEquipPart: (category: ComponentCategoryId, partId: string) => void;
  onHoverPart: (partId: string | null) => void;
}

const TIER_TEXT_COLOR: Record<TierBadge, string> = {
  Entrada: 'text-[var(--text-muted)]',
  Media: 'text-[var(--text-accent)]',
  Alta: 'text-emerald-600 dark:text-emerald-400',
  Entusiasta: 'text-emerald-700 dark:text-emerald-300',
  Desbalanceada: 'text-[var(--alert-crit-text)]',
};

export function WorkshopPanel({
  mode,
  config,
  selectedId,
  currentSim,
  onSelectCategory,
  onEquipPart,
  onHoverPart,
}: WorkshopPanelProps) {
  const catalog = getCatalogForMode(mode);
  const category = getCategoryForMode(mode, selectedId);
  const equippedPartId = config[selectedId];

  const componentStatus = (cid: ComponentCategoryId): 'critical' | 'warning' | null => {
    let hasWarn = false;
    for (const alert of currentSim.alerts) {
      if (!alert.relatedComponents.includes(cid)) continue;
      if (alert.severity === 'critical') return 'critical';
      if (alert.severity === 'warning') hasWarn = true;
    }
    return hasWarn ? 'warning' : null;
  };

  return (
    <aside className="flex w-full min-w-0 shrink-0 flex-col border-t border-[var(--border-subtle)] bg-[var(--bg-panel)] lg:h-full lg:w-[388px] lg:flex-row lg:border-t-0 lg:border-r xl:w-[418px]">
      {/* Left Vertical Column: Component Categories ('CPU' ... 'Gabinete') */}
      <nav
        aria-label="Categorías de piezas"
        className="flex shrink-0 flex-row overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-panel-alt)] lg:w-[116px] lg:flex-col lg:overflow-x-visible lg:overflow-y-auto lg:border-r lg:border-b-0"
      >
        <div className="hidden border-b border-[var(--border-subtle)] px-3 py-2 text-[10px] font-semibold tracking-wider text-[var(--text-muted)] uppercase lg:block">
          Piezas
        </div>

        {catalog.map((cat) => {
          const active = cat.id === selectedId;
          const status = componentStatus(cat.id);
          const equipped = getPartForMode(mode, config[cat.id]) ?? cat.options[0];

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className={`relative flex shrink-0 cursor-pointer flex-col justify-center border-r border-[var(--border-subtle)] px-3 py-2 text-left transition-colors lg:w-full lg:border-r-0 lg:border-b ${
                active
                  ? 'border-l-2 border-l-[var(--border-active)] bg-[var(--bg-active)] text-[var(--text-primary)]'
                  : 'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-card-hover)] hover:text-[var(--text-primary)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[12px] font-semibold whitespace-nowrap">
                  {cat.shortName}
                </span>
                {status && (
                  <span
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      status === 'critical' ? 'bg-red-500' : 'bg-amber-500'
                    }`}
                    title={
                      status === 'critical'
                        ? 'Alerta crítica relacionada'
                        : 'Advertencia de equilibrio'
                    }
                  />
                )}
              </div>
              <span className="mt-0.5 hidden truncate text-[10px] text-[var(--text-muted)] lg:block">
                {equipped.shortName}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Right Column of Piezas Panel: Visual Object Cards + Descriptions */}
      <div
        className="workshop-scroll flex-1 overflow-y-auto"
        onMouseLeave={() => onHoverPart(null)}
      >
        <div className="sticky top-0 z-10 border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3.5 py-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-[13px] font-semibold text-[var(--text-primary)]">
              {category.name}
            </h2>
            <span className="font-mono-num text-[10.5px] text-[var(--text-muted)]">
              {category.options.length} opciones
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
            {category.subtitle}
          </p>
        </div>

        <div className="space-y-2.5 p-3">
          {category.options.map((opt) => {
            const isEquipped = opt.id === equippedPartId;
            return (
              <button
                key={opt.id}
                type="button"
                onMouseEnter={() => onHoverPart(opt.id)}
                onFocus={() => onHoverPart(opt.id)}
                onBlur={() => onHoverPart(null)}
                onClick={() => {
                  onEquipPart(selectedId, opt.id);
                  onHoverPart(null);
                }}
                className={`group flex w-full cursor-pointer flex-col overflow-hidden border text-left transition-colors ${
                  isEquipped
                    ? 'border-[var(--border-active)] bg-[var(--bg-active)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-card)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-card-hover)]'
                }`}
              >
                {/* Reference Hardware Visual Object */}
                <div className="relative h-[86px] w-full border-b border-[var(--border-subtle)] bg-[var(--bg-thumb)]">
                  <PartThumbnail
                    category={opt.category}
                    variant={opt.visualVariant}
                    active={isEquipped}
                  />

                  {isEquipped && (
                    <span className="absolute top-1.5 left-1.5 flex items-center gap-1 bg-[var(--accent-solid)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent-solid-fg)]">
                      <Check className="h-3 w-3 shrink-0" />
                      <span>Instalada</span>
                    </span>
                  )}

                  <span className="absolute top-1.5 right-1.5 border border-[var(--border-subtle)] bg-[var(--bg-bar)] px-1.5 py-0.5 font-mono-num text-[10.5px] font-semibold text-[var(--text-primary)]">
                    {opt.priceUsd === 0 ? '$0' : `USD $${opt.priceUsd}`}
                  </span>
                </div>

                {/* Clean Technical Description Underneath */}
                <div className="p-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-[12.5px] leading-snug font-semibold text-[var(--text-primary)]">
                      {opt.name}
                    </h3>
                    <span
                      className={`shrink-0 text-[10.5px] font-semibold ${TIER_TEXT_COLOR[opt.tier]}`}
                    >
                      {opt.tier}
                    </span>
                  </div>

                  <p className="mt-0.5 truncate text-[10.5px] font-medium text-[var(--text-accent)]">
                    {opt.realWorldRef}
                  </p>

                  <p className="mt-1 text-[11.5px] leading-snug text-[var(--text-secondary)]">
                    {opt.summary}
                  </p>

                  <p className="mt-1.5 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-1.5 font-mono-num text-[10px] text-[var(--text-muted)]">
                    <span className="truncate">{opt.specs.join(' · ')}</span>
                    <span
                      className="shrink-0 text-[9.5px] opacity-80"
                      title={`Fuente verificada: ${opt.verifiedSource}`}
                    >
                      {opt.brand}
                    </span>
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
