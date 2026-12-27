import { useEffect, useRef, useState } from 'react';
import {
  BatteryCharging,
  Eye,
  EyeOff,
  Flame,
  Layers,
  Leaf,
  RotateCcw,
  Wind,
  Zap,
} from 'lucide-react';
import { getCategoryForMode, getPartForMode } from '../data/deviceLookup';
import {
  GpuPerformanceProfile,
  HoverInfo,
  PCSceneManager,
} from '../three/PCSceneManager';
import {
  BuildConfig,
  ComponentCategoryId,
  DeviceMode,
  SimulationResult,
} from '../types/hardware';
import { FloatingStatsPanel } from './FloatingStatsPanel';

interface Viewport3DProps {
  mode: DeviceMode;
  /** Config currently rendered in 3D (updates live on hover preview, locks in on click) */
  displayConfig: BuildConfig;
  displaySimulation: SimulationResult;
  /** Equipped simulation baseline (used by FloatingStatsPanel for green/red GTA deltas) */
  equippedSimulation: SimulationResult;
  previewSim: SimulationResult | null;
  previousSim: SimulationResult | null;
  previewPartName: string | null;
  selectedId: ComponentCategoryId;
  exploded: boolean;
  showAirflow: boolean;
  showGlass: boolean;
  statsCollapsed: boolean;
  theme: 'dark' | 'light';
  performanceProfile: GpuPerformanceProfile;
  gpuAutoDetected: boolean;
  onSelectComponent: (id: ComponentCategoryId) => void;
  onToggleExploded: () => void;
  onToggleAirflow: () => void;
  onToggleGlass: () => void;
  onToggleStatsCollapsed: () => void;
  onTogglePerformanceProfile: () => void;
}

export function Viewport3D({
  mode,
  displayConfig,
  displaySimulation,
  equippedSimulation,
  previewSim,
  previousSim,
  previewPartName,
  selectedId,
  exploded,
  showAirflow,
  showGlass,
  statsCollapsed,
  theme,
  performanceProfile,
  gpuAutoDetected,
  onSelectComponent,
  onToggleExploded,
  onToggleAirflow,
  onToggleGlass,
  onToggleStatsCollapsed,
  onTogglePerformanceProfile,
}: Viewport3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const managerRef = useRef<PCSceneManager | null>(null);
  const onSelectRef = useRef(onSelectComponent);
  onSelectRef.current = onSelectComponent;

  const initialThemeRef = useRef(theme);
  const initialProfileRef = useRef(performanceProfile);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    try {
      const manager = new PCSceneManager(
        el,
        {
          onSelect: (id) => onSelectRef.current(id),
          onHover: (info) => setHoverInfo(info),
          onContextLost: () => setContextLost(true),
          onContextRestored: () => setContextLost(false),
        },
        initialThemeRef.current,
        initialProfileRef.current
      );
      managerRef.current = manager;
      return () => {
        manager.dispose();
        managerRef.current = null;
      };
    } catch (err) {
      setWebglError(
        err instanceof Error
          ? err.message
          : 'No se pudo inicializar el motor gráfico WebGL 3D.'
      );
      return undefined;
    }
  }, []);

  useEffect(() => {
    managerRef.current?.updateBuild(mode, displayConfig, displaySimulation);
  }, [mode, displayConfig, displaySimulation]);

  useEffect(() => {
    managerRef.current?.setSelected(selectedId);
  }, [selectedId]);

  useEffect(() => {
    managerRef.current?.setExploded(exploded);
  }, [exploded]);

  useEffect(() => {
    managerRef.current?.setShowAirflow(showAirflow);
  }, [showAirflow]);

  useEffect(() => {
    managerRef.current?.setShowGlass(showGlass);
  }, [showGlass]);

  useEffect(() => {
    managerRef.current?.setTheme(theme);
  }, [theme]);

  useEffect(() => {
    managerRef.current?.setPerformanceProfile(performanceProfile);
  }, [performanceProfile]);

  useEffect(() => {
    managerRef.current?.setHorizontalOffset(statsCollapsed ? 0 : -168);
  }, [statsCollapsed]);

  const hoveredCat = hoverInfo ? getCategoryForMode(mode, hoverInfo.id) : null;
  const hoveredPart = hoverInfo ? getPartForMode(mode, displayConfig[hoverInfo.id]) : null;

  const psuDanger = displaySimulation.psuLoadPercent > 95;
  const psuWarn = displaySimulation.psuLoadPercent > 80;
  const tempDanger = displaySimulation.estimatedTempC >= 82;

  return (
    <div className="relative flex h-[430px] min-h-[380px] w-full flex-1 flex-col overflow-hidden bg-[var(--bg-stage)] lg:h-full">
      <div ref={containerRef} className="h-full w-full" />

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[var(--bg-stage)] p-6 text-center">
          <div className="max-w-md border border-[var(--alert-crit-border)] bg-[var(--alert-crit-bg)] p-4">
            <p className="text-sm font-semibold text-[var(--alert-crit-text)]">
              Error al cargar WebGL
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">{webglError}</p>
          </div>
        </div>
      )}

      {!webglError && contextLost && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[var(--bg-stage)]/90 p-6 text-center">
          <div className="max-w-sm border border-[var(--border-strong)] bg-[var(--bg-bar)] px-4 py-3">
            <p className="text-xs font-semibold text-[var(--text-primary)]">
              Contexto gráfico WebGL reiniciado
            </p>
            <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
              Recuperando la vista 3D automáticamente…
            </p>
          </div>
        </div>
      )}

      {/* Subtle interaction hint + live 3D hover preview indicator top-left */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 hidden flex-col gap-1.5 sm:flex">
        <div className="border border-[var(--border-subtle)] bg-[var(--bg-bar)]/95 px-2.5 py-1 text-[11px] text-[var(--text-muted)]">
          Clic en piezas para seleccionar · Arrastra para rotar · Rueda para zoom
        </div>
        {previewPartName && (
          <div className="w-fit border border-[var(--border-active)] bg-[var(--bg-active)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-accent)]">
            Vista previa 3D: {previewPartName} — clic para dejar fija
          </div>
        )}
        {exploded && (
          <div className="w-fit border border-[var(--border-active)] bg-[var(--bg-active)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-accent)]">
            Vista explotada activa — líneas indican dónde encaja cada pieza
          </div>
        )}
      </div>

      {/* RIGHT Floating Stats + Education Panel (Desktop overlay) */}
      <div className="pointer-events-none absolute top-3 right-3 bottom-3 z-20 hidden items-start lg:flex">
        <FloatingStatsPanel
          mode={mode}
          selectedId={selectedId}
          current={equippedSimulation}
          preview={previewSim}
          previous={previousSim}
          collapsed={statsCollapsed}
          onToggleCollapsed={onToggleStatsCollapsed}
          onSelectComponent={onSelectComponent}
        />
      </div>

      {/* Dynamic 3D Hover Label */}
      {hoverInfo && hoveredCat && hoveredPart && (
        <div
          className="pointer-events-none absolute z-30 max-w-[230px] border border-[var(--border-strong)] bg-[var(--bg-bar)] px-2.5 py-1.5"
          style={{
            left: `${Math.min(
              Math.max(hoverInfo.x + 14, 12),
              Math.max(12, (containerRef.current?.clientWidth ?? 800) - 245)
            )}px`,
            top: `${Math.max(hoverInfo.y - 48, 12)}px`,
          }}
        >
          <p className="text-[10.5px] font-semibold tracking-wide text-[var(--text-accent)] uppercase">
            {hoveredCat.name}
          </p>
          <p className="truncate text-[12px] font-medium text-[var(--text-primary)]">
            {hoveredPart.shortName}
          </p>
        </div>
      )}

      {/* Bottom-Left Stage Bar: Telemetry + 3D Action Controls */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-2 pr-3 lg:max-w-[calc(100%-365px)]">
        <div className="pointer-events-auto flex items-center gap-2.5 border border-[var(--border-subtle)] bg-[var(--bg-bar)] px-2.5 py-1.5 font-mono-num text-[11.5px]">
          {mode === 'laptop' ? (
            <>
              <div className="flex items-center gap-1">
                <BatteryCharging
                  className={`h-3.5 w-3.5 shrink-0 ${
                    psuDanger
                      ? 'text-[var(--alert-crit-text)]'
                      : (displaySimulation.batteryHours ?? 0) < 3.6
                        ? 'text-[var(--alert-warn-text)]'
                        : 'text-[var(--alert-ok-text)]'
                  }`}
                />
                <span className="text-[var(--text-primary)]">
                  ~{(displaySimulation.batteryHours ?? 0).toFixed(1)}h · {displaySimulation.psuWatts}W
                </span>
              </div>
              <span className="text-[var(--border-strong)]">|</span>
              <span className="hidden text-[var(--text-secondary)] md:inline">
                {(displaySimulation.weightKg ?? 0).toFixed(2)} kg
              </span>
              <span className="hidden text-[var(--border-strong)] md:inline">|</span>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1">
                <Zap
                  className={`h-3.5 w-3.5 shrink-0 ${
                    psuDanger
                      ? 'text-[var(--alert-crit-text)]'
                      : psuWarn
                        ? 'text-[var(--alert-warn-text)]'
                        : 'text-[var(--alert-ok-text)]'
                  }`}
                />
                <span
                  className={
                    psuDanger
                      ? 'font-semibold text-[var(--alert-crit-text)]'
                      : 'text-[var(--text-primary)]'
                  }
                >
                  {displaySimulation.totalWatts}W/{displaySimulation.psuWatts}W
                </span>
              </div>
              <span className="text-[var(--border-strong)]">|</span>
            </>
          )}

          <div className="flex items-center gap-1">
            <Flame
              className={`h-3.5 w-3.5 shrink-0 ${
                tempDanger ? 'text-[var(--alert-crit-text)]' : 'text-[var(--text-accent)]'
              }`}
            />
            <span
              className={
                tempDanger
                  ? 'font-semibold text-[var(--alert-crit-text)]'
                  : 'text-[var(--text-primary)]'
              }
            >
              ~{displaySimulation.estimatedTempC}°C
            </span>
          </div>
          <span className="hidden text-[var(--border-strong)] sm:inline">|</span>
          <span className="hidden font-semibold text-[var(--text-primary)] sm:inline">
            USD ${displaySimulation.totalPriceUsd}
          </span>
        </div>

        {/* 3D Controls */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={onToggleExploded}
            aria-pressed={exploded}
            className={`flex h-8 cursor-pointer items-center gap-1.5 border px-2.5 text-[11.5px] font-semibold transition-colors ${
              exploded
                ? 'border-[var(--accent-solid)] bg-[var(--accent-solid)] text-[var(--accent-solid-fg)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-bar)] text-[var(--text-primary)] hover:border-[var(--border-active)] hover:text-[var(--text-accent)]'
            }`}
          >
            <Layers className="h-3.5 w-3.5 shrink-0" />
            <span>{exploded ? 'Ensamblar' : 'Vista explotada'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleAirflow}
            aria-pressed={showAirflow}
            title="Mostrar u ocultar flujo de aire frío → caliente"
            className={`flex h-8 cursor-pointer items-center gap-1.5 border px-2.5 text-[11.5px] font-medium transition-colors ${
              showAirflow
                ? 'border-[var(--border-active)] bg-[var(--bg-active)] text-[var(--text-accent)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-bar)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Wind className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Flujo de aire</span>
          </button>

          <button
            type="button"
            onClick={onToggleGlass}
            aria-pressed={showGlass}
            title={
              mode === 'laptop'
                ? 'Mostrar u ocultar cubierta semitransparente del teclado'
                : 'Mostrar u ocultar panel lateral de vidrio templado'
            }
            className={`flex h-8 cursor-pointer items-center gap-1.5 border px-2 text-[11.5px] font-medium transition-colors ${
              showGlass
                ? 'border-[var(--border-subtle)] bg-[var(--bg-bar)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-panel-alt)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {showGlass ? (
              <Eye className="h-3.5 w-3.5 shrink-0" />
            ) : (
              <EyeOff className="h-3.5 w-3.5 shrink-0" />
            )}
            <span className="hidden xl:inline">
              {mode === 'laptop' ? 'Cubierta' : 'Vidrio'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => managerRef.current?.resetCamera()}
            title="Restablecer ángulo de cámara"
            className="flex h-8 cursor-pointer items-center gap-1 border border-[var(--border-subtle)] bg-[var(--bg-bar)] px-2 text-[11.5px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden xl:inline">Centrar</span>
          </button>

          <button
            type="button"
            onClick={onTogglePerformanceProfile}
            aria-pressed={performanceProfile === 'eco'}
            aria-label={
              performanceProfile === 'eco'
                ? 'Modo 3D liviano activo. Cambiar a modo normal'
                : 'Modo 3D normal activo. Cambiar a modo liviano'
            }
            title={
              performanceProfile === 'eco'
                ? `Modo liviano activo${gpuAutoDetected ? ' (auto)' : ''}: 30 fps y sombras ligeras para GPUs integradas — clic para modo normal`
                : 'Modo normal activo: 60 fps y sombras 1024px — clic para modo liviano (menor uso de GPU)'
            }
            className={`flex h-8 cursor-pointer items-center gap-1 border px-2 text-[11.5px] font-medium transition-colors ${
              performanceProfile === 'eco'
                ? 'border-[var(--border-active)] bg-[var(--bg-active)] text-[var(--text-accent)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-bar)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Leaf className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden 2xl:inline">
              {performanceProfile === 'eco' ? 'Liviano' : 'Normal'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
