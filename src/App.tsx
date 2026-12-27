import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Moon, Sun } from 'lucide-react';
import { DeviceDock } from './components/DeviceDock';
import { FloatingStatsPanel } from './components/FloatingStatsPanel';
import { Viewport3D } from './components/Viewport3D';
import { WorkshopPanel } from './components/WorkshopPanel';
import { getCatalogForMode, getPartForMode, getPresetsForMode } from './data/deviceLookup';
import { DEVICE_CATALOG, DeviceCategoryId, DeviceItem } from './data/devices';
import { DEFAULT_LAPTOP_BUILD, LAPTOP_PRESETS } from './data/laptopCatalog';
import { DEFAULT_BUILD } from './data/presets';
import { PROJECT_META } from './data/projectMeta';
import { simulateLaptopBuild } from './engine/laptopSimulator';
import { simulateBuild } from './engine/simulator';
import {
  GPU_PROFILE_STORAGE_KEY,
  GpuPerformanceProfile,
  getInitialGpuProfile,
} from './three/gpuProfile';
import { BuildConfig, ComponentCategoryId, DeviceMode } from './types/hardware';
import { copyTextToClipboard, formatBuildSummary } from './utils/exportBuild';

type ThemeMode = 'dark' | 'light';

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem('pc-lab-theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore storage errors
    }
    return 'dark';
  });

  // Active device mode: Torre PC ATX (desktop) or Notebook 3D (laptop)
  const [deviceCategory, setDeviceCategory] = useState<DeviceCategoryId>('desktop');
  const [activeDeviceId, setActiveDeviceId] = useState<string>('pc_tower_atx');
  const deviceMode: DeviceMode = activeDeviceId.startsWith('laptop_') ? 'laptop' : 'desktop';

  // Separate persistent configs per device type so switching back remembers your build
  const [desktopConfig, setDesktopConfig] = useState<BuildConfig>(DEFAULT_BUILD);
  const [laptopConfig, setLaptopConfig] = useState<BuildConfig>(DEFAULT_LAPTOP_BUILD);
  const [previousConfig, setPreviousConfig] = useState<{
    mode: DeviceMode;
    config: BuildConfig;
  } | null>(null);

  const [selectedId, setSelectedId] = useState<ComponentCategoryId>('gpu');
  const [hoveredPartId, setHoveredPartId] = useState<string | null>(null);
  const [exploded, setExploded] = useState(false);
  const [showAirflow, setShowAirflow] = useState(true);
  const [showGlass, setShowGlass] = useState(true);
  const [statsCollapsed, setStatsCollapsed] = useState(false);
  const [gpuProfileState, setGpuProfileState] = useState<{
    profile: GpuPerformanceProfile;
    autoDetected: boolean;
  }>(() => {
    const initial = getInitialGpuProfile();
    return { profile: initial.profile, autoDetected: initial.autoDetected };
  });
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  const handleTogglePerformanceProfile = useCallback(() => {
    setGpuProfileState((prev) => {
      const next: GpuPerformanceProfile = prev.profile === 'eco' ? 'high' : 'eco';
      try {
        window.localStorage.setItem(GPU_PROFILE_STORAGE_KEY, next);
      } catch {
        // ignore storage errors
      }
      return { profile: next, autoDetected: false };
    });
  }, []);

  const activeConfig = deviceMode === 'laptop' ? laptopConfig : desktopConfig;
  const presets = useMemo(() => getPresetsForMode(deviceMode), [deviceMode]);

  const handleToggleTheme = useCallback(() => {
    const root = document.documentElement;
    root.classList.add('theme-switching');
    setTheme((t) => (t === 'dark' ? 'light' : 'dark'));
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        root.classList.remove('theme-switching');
      });
    });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.classList.toggle('dark', theme === 'dark');
    root.style.backgroundColor = '';
    try {
      window.localStorage.setItem('pc-lab-theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const simulateForMode = useCallback(
    (mode: DeviceMode, cfg: BuildConfig) =>
      mode === 'laptop' ? simulateLaptopBuild(cfg) : simulateBuild(cfg),
    []
  );

  const currentSim = useMemo(
    () => simulateForMode(deviceMode, activeConfig),
    [deviceMode, activeConfig, simulateForMode]
  );

  const previousSim = useMemo(() => {
    if (!previousConfig || previousConfig.mode !== deviceMode) return null;
    return simulateForMode(previousConfig.mode, previousConfig.config);
  }, [previousConfig, deviceMode, simulateForMode]);

  const previewConfig = useMemo(() => {
    if (!hoveredPartId || hoveredPartId === activeConfig[selectedId]) return null;
    return {
      ...activeConfig,
      [selectedId]: hoveredPartId,
    };
  }, [activeConfig, hoveredPartId, selectedId]);

  const previewSim = useMemo(() => {
    if (!previewConfig) return null;
    return simulateForMode(deviceMode, previewConfig);
  }, [previewConfig, deviceMode, simulateForMode]);

  const displayConfig = previewConfig ?? activeConfig;
  const displaySim = previewSim ?? currentSim;
  const previewPartName = useMemo(() => {
    if (!previewConfig || !hoveredPartId) return null;
    return getPartForMode(deviceMode, hoveredPartId)?.name ?? null;
  }, [previewConfig, hoveredPartId, deviceMode]);

  const activePresetId = useMemo(() => {
    const catalogIds = getCatalogForMode(deviceMode).map((c) => c.id);
    const match = presets.find((preset) =>
      catalogIds.every((key) => preset.config[key] === activeConfig[key])
    );
    return match ? match.id : null;
  }, [presets, activeConfig, deviceMode]);

  const handleEquipPart = useCallback(
    (category: ComponentCategoryId, partId: string) => {
      if (activeConfig[category] === partId) return;
      setPreviousConfig({ mode: deviceMode, config: activeConfig });
      if (deviceMode === 'laptop') {
        setLaptopConfig((prev) => ({ ...prev, [category]: partId }));
      } else {
        setDesktopConfig((prev) => ({ ...prev, [category]: partId }));
      }
    },
    [activeConfig, deviceMode]
  );

  const handleApplyPreset = useCallback(
    (presetId: string) => {
      const preset = presets.find((p) => p.id === presetId);
      if (!preset) return;
      setPreviousConfig({ mode: deviceMode, config: activeConfig });
      if (deviceMode === 'laptop') {
        setLaptopConfig({ ...preset.config });
        if (presetId === 'laptop_ultrabook') setActiveDeviceId('laptop_ultrabook');
        else if (presetId === 'laptop_gamer') setActiveDeviceId('laptop_gamer');
      } else {
        setDesktopConfig({ ...preset.config });
      }
      setHoveredPartId(null);
    },
    [presets, deviceMode, activeConfig]
  );

  const handleSelectCategory = useCallback((id: ComponentCategoryId) => {
    setSelectedId(id);
    setHoveredPartId(null);
  }, []);

  const handleSelectDevice = useCallback(
    (device: DeviceItem) => {
      if (!device.available) return;
      setActiveDeviceId(device.id);
      setHoveredPartId(null);
      setPreviousConfig(null);

      const nextMode: DeviceMode = device.id.startsWith('laptop_') ? 'laptop' : 'desktop';
      // Ensure selected component exists in the target device's catalog
      const validIds = getCatalogForMode(nextMode).map((c) => c.id);
      if (!validIds.includes(selectedId)) {
        setSelectedId(nextMode === 'laptop' ? 'cooling' : 'gpu');
      }

      // Apply matching starting preset when choosing Ultrabook vs Laptop Gamer
      if (device.id === 'laptop_ultrabook') {
        setLaptopConfig({ ...LAPTOP_PRESETS[0].config });
      } else if (device.id === 'laptop_gamer') {
        setLaptopConfig({ ...LAPTOP_PRESETS[3].config });
      }
    },
    [selectedId]
  );

  const activeDeviceName =
    DEVICE_CATALOG.find((d) => d.id === activeDeviceId)?.name ?? 'Torre PC ATX';

  const handleCopyBuild = useCallback(async () => {
    const summary = formatBuildSummary(
      deviceMode,
      activeDeviceName,
      activeConfig,
      currentSim
    );
    const ok = await copyTextToClipboard(summary);
    if (ok) {
      setCopied(true);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopied(false), 2200);
    }
  }, [deviceMode, activeDeviceName, activeConfig, currentSim]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  return (
    <div className="flex min-h-screen w-full flex-col bg-[var(--bg-app)] text-[var(--text-primary)] lg:h-screen lg:overflow-hidden">
      {/* Slim Engineering Top Bar */}
      <header className="z-30 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-bar)] px-4 py-2">
        <div className="flex items-center gap-3">
          <h1 className="text-[14px] font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
            {PROJECT_META.appName}
          </h1>
          <span className="hidden border-l border-[var(--border-subtle)] pl-3 text-[11.5px] font-medium text-[var(--text-accent)] sm:inline">
            {activeDeviceName}
          </span>
        </div>

        {/* Presets + Light/Dark Theme Switch */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1">
            <span className="mr-1 hidden text-[11px] text-[var(--text-muted)] xl:inline">
              Ejemplos:
            </span>
            {presets.map((preset) => {
              const isActive = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  title={preset.tagline}
                  onClick={() => handleApplyPreset(preset.id)}
                  className={`cursor-pointer border px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'border-[var(--border-active)] bg-[var(--bg-active)] text-[var(--text-accent)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {preset.name}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleCopyBuild}
            title="Copiar resumen completo de piezas, características y diagnóstico al portapapeles"
            className={`flex h-7 cursor-pointer items-center gap-1.5 border px-2.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
              copied
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--border-active)] hover:text-[var(--text-accent)]'
            }`}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 shrink-0" />
                <span>¡Copiado!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 shrink-0" />
                <span>Copiar ficha</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleToggleTheme}
            title={theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            className="flex h-7 cursor-pointer items-center gap-1.5 border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 text-[11px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-active)] whitespace-nowrap"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="h-3.5 w-3.5 shrink-0" />
                <span>Modo claro</span>
              </>
            ) : (
              <>
                <Moon className="h-3.5 w-3.5 shrink-0" />
                <span>Modo oscuro</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Workbench Area */}
      <main className="flex flex-1 flex-col lg:min-h-0 lg:flex-row lg:overflow-hidden">
        <div className="order-3 flex w-full min-w-0 lg:order-1 lg:h-full lg:w-auto">
          <WorkshopPanel
            mode={deviceMode}
            config={activeConfig}
            selectedId={selectedId}
            currentSim={currentSim}
            onSelectCategory={handleSelectCategory}
            onEquipPart={handleEquipPart}
            onHoverPart={setHoveredPartId}
          />
        </div>

        <div className="order-1 flex flex-1 lg:order-2 lg:min-w-0">
          <Viewport3D
            mode={deviceMode}
            displayConfig={displayConfig}
            displaySimulation={displaySim}
            equippedSimulation={currentSim}
            previewSim={previewSim}
            previousSim={previousSim}
            previewPartName={previewPartName}
            selectedId={selectedId}
            exploded={exploded}
            showAirflow={showAirflow}
            showGlass={showGlass}
            statsCollapsed={statsCollapsed}
            theme={theme}
            performanceProfile={gpuProfileState.profile}
            gpuAutoDetected={gpuProfileState.autoDetected}
            onSelectComponent={handleSelectCategory}
            onToggleExploded={() => setExploded((v) => !v)}
            onToggleAirflow={() => setShowAirflow((v) => !v)}
            onToggleGlass={() => setShowGlass((v) => !v)}
            onToggleStatsCollapsed={() => setStatsCollapsed((v) => !v)}
            onTogglePerformanceProfile={handleTogglePerformanceProfile}
          />
        </div>

        {/* Mobile-only docked Stats & Education right below 3D viewport */}
        <div className="order-2 border-t border-[var(--border-subtle)] bg-[var(--bg-panel-alt)] p-2.5 lg:hidden">
          <FloatingStatsPanel
            mode={deviceMode}
            selectedId={selectedId}
            current={currentSim}
            preview={previewSim}
            previous={previousSim}
            collapsed={statsCollapsed}
            onToggleCollapsed={() => setStatsCollapsed((v) => !v)}
            onSelectComponent={handleSelectCategory}
          />
        </div>
      </main>

      {/* Bottom Dock: Cisco Packet Tracer style Device Selector */}
      <DeviceDock
        activeCategory={deviceCategory}
        activeDeviceId={activeDeviceId}
        onSelectCategory={setDeviceCategory}
        onSelectDevice={handleSelectDevice}
      />
    </div>
  );
}
