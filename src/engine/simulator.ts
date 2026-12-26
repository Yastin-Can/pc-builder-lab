import { PART_MAP } from '../data/catalog';
import {
  BuildConfig,
  DiagnosticAlert,
  PartOption,
  SimulationResult,
} from '../types/hardware';

function clamp(v: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

function getPart(id: string | undefined, fallback: string): PartOption {
  const part = PART_MAP[id ?? fallback] ?? PART_MAP[fallback];
  if (!part) {
    throw new Error(`Parte desconocida en configuración: ${id}`);
  }
  return part;
}

export function simulateBuild(config: BuildConfig): SimulationResult {
  const cpu = getPart(config.cpu, 'cpu_mid');
  const mobo = getPart(config.motherboard, 'mobo_mid');
  const ram = getPart(config.ram, 'ram_16_dual');
  const gpu = getPart(config.gpu, 'gpu_mid');
  const storage = getPart(config.storage, 'storage_nvme4');
  const psu = getPart(config.psu, 'psu_750');
  const pcCase = getPart(config.case, 'case_mesh');

  const parts = [cpu, mobo, ram, gpu, storage, psu, pcCase];
  const totalPriceUsd = parts.reduce((sum, p) => sum + p.priceUsd, 0);

  // 1. Power consumption & PSU stability
  const totalWatts =
    cpu.metrics.watts +
    mobo.metrics.watts +
    ram.metrics.watts +
    gpu.metrics.watts +
    storage.metrics.watts +
    pcCase.metrics.watts;

  const psuWatts = psu.metrics.psuCapacityWatts ?? 500;
  const psuQuality = psu.metrics.psuQuality ?? 75;
  const psuLoadRatio = totalWatts / psuWatts;
  const psuLoadPercent = Math.round(psuLoadRatio * 100);

  let powerStability = 95;
  if (psuLoadRatio > 1.0) {
    powerStability = clamp(18 - (psuLoadRatio - 1.0) * 45, 4, 18);
  } else if (psuLoadRatio > 0.85) {
    powerStability = clamp(54 - (psuLoadRatio - 0.85) * 200, 22, 54);
  } else if (psuLoadRatio > 0.72) {
    powerStability = clamp(82 - (psuLoadRatio - 0.72) * 180, 56, 82);
  } else {
    // Sweet spot: quality influences ripple/stability
    powerStability = clamp(72 + psuQuality * 0.28 - Math.max(0, psuLoadRatio - 0.55) * 40, 55, 99);
  }

  // Generic PSU gets a stability penalty under mid/high draw
  if (psu.id === 'psu_400' && totalWatts > 220) {
    powerStability = clamp(powerStability - 16, 4, 99);
  }

  // 2. Thermal load & cooling capacity (HIGHER thermalRisk = WORSE!)
  const totalHeat =
    cpu.metrics.heatOutput +
    gpu.metrics.heatOutput +
    mobo.metrics.heatOutput +
    ram.metrics.heatOutput +
    storage.metrics.heatOutput +
    psu.metrics.heatOutput;

  // CPU cooler handles CPU directly, case airflow evacuates everything
  const cpuCoolMismatch = Math.max(0, cpu.metrics.heatOutput - cpu.metrics.coolingCapacity);
  const effectiveCooling =
    cpu.metrics.coolingCapacity * 0.65 +
    pcCase.metrics.coolingCapacity * 1.15 +
    gpu.metrics.coolingCapacity * 0.55 +
    mobo.metrics.coolingCapacity * 0.45;

  // VRM stress heat when high-wattage CPU sits on weak motherboard
  const vrmOverloadWatts = Math.max(
    0,
    cpu.metrics.watts - (mobo.metrics.moboVrmCapacity ?? 120)
  );
  const vrmHeatPenalty = vrmOverloadWatts * 0.2;

  const rawThermalLoad =
    14 +
    (totalHeat / Math.max(52, effectiveCooling + 24)) * 36 +
    cpuCoolMismatch * 0.72 +
    vrmHeatPenalty;

  // Closed case with high GPU heat traps hot air badly
  const trappedGpuHeat =
    pcCase.id === 'case_closed' && gpu.metrics.heatOutput >= 55
      ? (gpu.metrics.heatOutput - 32) * 0.48
      : 0;

  const thermalRisk = clamp(rawThermalLoad + trappedGpuHeat, 14, 98);
  const estimatedTempC = Math.round(38 + (thermalRisk / 100) * 58); // 46°C to 95°C

  const isThermalThrottling = thermalRisk >= 76 || cpuCoolMismatch >= 28;
  const isVrmThrottling = vrmOverloadWatts >= 35;
  const isPsuOverloaded = psuLoadRatio > 0.96;

  // 3. RAM & Motherboard compatibility checks
  const moboRamSlots = mobo.metrics.moboRamSlots ?? 4;
  const ramSticks = ram.metrics.ramSticks ?? 2;
  const ramExceedsSlots = ramSticks > moboRamSlots;
  const effectiveRamPower = ramExceedsSlots
    ? Math.round(ram.metrics.multiPower * 0.58) // Only half sticks fit!
    : ram.metrics.multiPower;
  const effectiveRamGaming = ramExceedsSlots
    ? Math.round(ram.metrics.gamingPower * 0.72)
    : ram.metrics.gamingPower;

  // 4. Gaming / Graphics score (0-100)
  const gpuScore = gpu.metrics.gamingPower;
  const cpuGameScore = cpu.metrics.gamingPower;
  // CPU bottleneck: GPU way ahead of CPU caps real frame rates
  const cpuBottleneckGap = Math.max(0, gpuScore - cpuGameScore - 18);
  const cpuBottleneckPenalty = gpu.id === 'gpu_integrated' ? 0 : cpuBottleneckGap * 0.42;

  let gaming =
    gpuScore * 0.68 +
    cpuGameScore * 0.21 +
    effectiveRamGaming * 0.07 +
    storage.metrics.gamingPower * 0.04 -
    cpuBottleneckPenalty;

  if (gpu.id === 'gpu_integrated') {
    // Integrated graphics hard ceiling regardless of monster CPU
    gaming = Math.min(gaming, 24 + cpuGameScore * 0.08);
  }
  if (!ram.metrics.isDualChannel) gaming -= 9;
  if (storage.metrics.storageType === 'hdd') gaming -= 6;
  if (isThermalThrottling) gaming -= thermalRisk >= 88 ? 14 : 7;
  if (isVrmThrottling) gaming -= 6;
  if (isPsuOverloaded) gaming -= 26;

  gaming = clamp(gaming, 6, 99);

  // 5. Multitasking / Productivity score (0-100)
  let multitasking =
    cpu.metrics.multiPower * 0.52 +
    effectiveRamPower * 0.30 +
    storage.metrics.multiPower * 0.10 +
    gpu.metrics.multiPower * 0.08;

  if (!ram.metrics.isDualChannel) multitasking -= 10;
  if (storage.metrics.storageType === 'hdd') multitasking -= 10;
  if (isThermalThrottling) multitasking -= thermalRisk >= 88 ? 18 : 10;
  if (isVrmThrottling) multitasking -= 11;
  if (isPsuOverloaded) multitasking -= 24;

  multitasking = clamp(multitasking, 8, 99);

  // 6. I/O & Load speed score (0-100)
  const gen5Capped =
    storage.metrics.storageType === 'nvme5' && !mobo.metrics.moboSupportsGen5;
  const effectiveStorageIo = gen5Capped ? 82 : storage.metrics.ioPower;

  let ioSpeed =
    effectiveStorageIo * 0.78 +
    cpu.metrics.ioPower * 0.12 +
    ram.metrics.ioPower * 0.10;

  if (storage.metrics.storageType === 'hdd') {
    ioSpeed = Math.min(ioSpeed, 26);
  }
  if (isPsuOverloaded) ioSpeed -= 14;
  ioSpeed = clamp(ioSpeed, 10, 99);

  // 7. Acoustics / Silence score (0-100, higher = quieter)
  const baseNoiseLoad =
    cpu.metrics.baseNoise * 0.32 +
    gpu.metrics.baseNoise * 0.28 +
    storage.metrics.baseNoise * 0.18 +
    psu.metrics.baseNoise * 0.14 +
    pcCase.metrics.baseNoise * 0.16;

  // Fans spin aggressively when thermalRisk is high
  const thermalNoisePenalty = Math.max(0, thermalRisk - 42) * 0.78;
  const psuStrainNoise = psuLoadRatio > 0.78 ? (psuLoadRatio - 0.78) * 65 : 0;
  const acoustics = clamp(100 - baseNoiseLoad - thermalNoisePenalty - psuStrainNoise, 8, 96);

  // 8. Alerts & Bottleneck Diagnostics (plain, direct Spanish)
  const alerts: DiagnosticAlert[] = [];

  if (psuLoadRatio > 0.96) {
    alerts.push({
      id: 'psu_overload',
      severity: 'critical',
      title: 'Sobrecarga eléctrica: la fuente no da abasto',
      detail: `Tu equipo pide hasta ${totalWatts} W pero la fuente entrega ${psuWatts} W (${psuLoadPercent}%). El PC se apagará o dañará bajo carga.`,
      relatedComponents: ['psu', 'gpu', 'cpu'],
    });
  } else if (psuLoadRatio > 0.80) {
    alerts.push({
      id: 'psu_tight',
      severity: 'warning',
      title: 'La fuente de poder va justa para esta combinación',
      detail: `Consumo estimado de ${totalWatts} W sobre una PSU de ${psuWatts} W (${psuLoadPercent}%). Conviene subir a mayor capacidad para estabilidad y menor ruido.`,
      relatedComponents: ['psu', 'gpu'],
    });
  } else if (psu.id === 'psu_400' && gpu.id !== 'gpu_integrated') {
    alerts.push({
      id: 'psu_generic_risk',
      severity: 'warning',
      title: 'Fuente genérica con tarjeta gráfica dedicada',
      detail: 'Aunque los watts alcancen en papel, una fuente sin certificación 80+ entrega voltaje menos estable ante picos de la GPU.',
      relatedComponents: ['psu', 'gpu'],
    });
  }

  if (ramExceedsSlots) {
    alerts.push({
      id: 'ram_slots_mismatch',
      severity: 'critical',
      title: 'Incompatibilidad física: faltan ranuras de RAM',
      detail: `Elegiste ${ramSticks} módulos de memoria, pero la placa Micro-ATX básica solo tiene ${moboRamSlots} ranuras. Solo entraría la mitad.`,
      relatedComponents: ['ram', 'motherboard'],
    });
  }

  if (cpuCoolMismatch >= 28) {
    alerts.push({
      id: 'cpu_cooler_throttle',
      severity: 'critical',
      title: 'Disipador insuficiente → Thermal Throttling',
      detail: `Esta CPU genera demasiado calor (${cpu.metrics.watts} W) para un cooler básico (~${estimatedTempC} °C). Bajará su velocidad sola para protegerse.`,
      relatedComponents: ['cpu', 'case'],
    });
  } else if (thermalRisk >= 75) {
    alerts.push({
      id: 'case_overheat',
      severity: 'critical',
      title: 'Aire caliente atrapado en el gabinete',
      detail: `Temperatura estimada de ${estimatedTempC} °C. El gabinete ${pcCase.shortName} no renueva suficiente aire para esta GPU y CPU.`,
      relatedComponents: ['case', 'gpu', 'cpu'],
    });
  } else if (thermalRisk >= 62) {
    alerts.push({
      id: 'thermal_warm',
      severity: 'warning',
      title: 'Temperatura alta bajo exigencia',
      detail: `Rondando los ${estimatedTempC} °C. Los ventiladores acelerarán fuerte y generarán ruido; mejorar el gabinete o el disipador ayuda mucho.`,
      relatedComponents: ['case', 'cpu'],
    });
  }

  if (gpu.id !== 'gpu_integrated' && gpuScore - cpuGameScore >= 24) {
    const is8500g = cpu.id === 'cpu_entry';
    alerts.push({
      id: 'cpu_bottleneck',
      severity: gpuScore - cpuGameScore >= 42 ? 'critical' : 'warning',
      title: is8500g
        ? 'Ryzen 5 8500G frena a tu GPU (CPU + límite PCIe x4)'
        : 'Tu GPU subió los gráficos, pero tu CPU queda chica → cuello de botella',
      detail: is8500g
        ? 'El 8500G solo asigna 4 líneas PCIe 4.0 a la ranura gráfica y su procesador no alcanza a alimentar al 100% esta RTX.'
        : 'El procesador no alcanza a preparar suficientes cuadros para alimentar esta tarjeta gráfica: pagarás por potencia visual que quedará ociosa.',
      relatedComponents: ['cpu', 'gpu'],
    });
  }

  if (gpu.id === 'gpu_integrated' && cpu.metrics.gamingPower >= 70) {
    alerts.push({
      id: 'gpu_missing_for_strong_cpu',
      severity: 'warning',
      title: 'CPU potente sin tarjeta gráfica dedicada',
      detail: 'Para trabajo de oficina y código volará, pero los gráficos integrados limitan seriamente los videojuegos 3D y el renderizado.',
      relatedComponents: ['gpu', 'cpu'],
    });
  }

  if (storage.metrics.storageType === 'hdd' && (cpu.metrics.multiPower >= 50 || gpu.metrics.gamingPower >= 50)) {
    alerts.push({
      id: 'hdd_bottleneck',
      severity: 'warning',
      title: 'El HDD limita el arranque aunque tengas buena CPU',
      detail: 'El disco mecánico tarda mucho en leer programas y mapas. Cambiarlo por un SSD SATA o NVMe es la mejora más notoria del día a día.',
      relatedComponents: ['storage'],
    });
  }

  if (!ram.metrics.isDualChannel) {
    alerts.push({
      id: 'ram_single_channel',
      severity: 'warning',
      title: 'Memoria en Single Channel (solo 1 módulo de 8 GB)',
      detail: 'Al usar una sola barra se pierde el doble carril de datos y 8 GB se llenan rápido, causando tirones en juegos y multitarea.',
      relatedComponents: ['ram'],
    });
  }

  if (isVrmThrottling) {
    alerts.push({
      id: 'mobo_vrm_limit',
      severity: 'warning',
      title: 'Placa madre básica con procesador exigente',
      detail: `Los reguladores de energía (VRM) sin disipador sufren al alimentar una CPU de ${cpu.metrics.watts} W, recortando el rendimiento sostenido.`,
      relatedComponents: ['motherboard', 'cpu'],
    });
  }

  if (gen5Capped) {
    alerts.push({
      id: 'nvme_gen5_capped',
      severity: 'warning',
      title: 'SSD Gen5 limitado por la placa madre',
      detail: 'Este NVMe ultra rápido funcionará igual, pero a velocidad de generación anterior porque la placa no soporta PCIe Gen5.',
      relatedComponents: ['storage', 'motherboard'],
    });
  }

  if (psuWatts >= 1000 && totalWatts < 310) {
    alerts.push({
      id: 'psu_overspend',
      severity: 'warning',
      title: 'Fuente sobredimensionada para este consumo',
      detail: `Tu PC usa apenas ${totalWatts} W. Una PSU de 1000 W es segura, pero pagas capacidad de sobra que podrías invertir en GPU o almacenamiento.`,
      relatedComponents: ['psu'],
    });
  }

  // 9. Value / Calidad-Precio score (0-100)
  const effectivePerf = gaming * 0.40 + multitasking * 0.36 + ioSpeed * 0.24;
  // Expected cost curve: $350 => ~40 perf, $1100 => ~78 perf, $2200 => ~94 perf
  const expectedPerfForPrice = Math.min(97, 18 + Math.sqrt(Math.max(100, totalPriceUsd)) * 1.72);
  const efficiencyBonus = (effectivePerf - expectedPerfForPrice) * 1.15;
  const criticalPenalty = alerts.filter((a) => a.severity === 'critical').length * 14;
  const warningPenalty = alerts.filter((a) => a.severity === 'warning').length * 5;
  const diminishingReturnsPenalty = totalPriceUsd > 1900 ? (totalPriceUsd - 1900) * 0.018 : 0;

  const value = clamp(
    76 + efficiencyBonus - criticalPenalty - warningPenalty - diminishingReturnsPenalty,
    12,
    97
  );

  if (alerts.length === 0) {
    alerts.push({
      id: 'balanced_ok',
      severity: 'ok',
      title: 'Configuración equilibrada y saludable',
      detail: `Buen balance entre rendimiento, temperatura (~${estimatedTempC} °C) y margen eléctrico (${totalWatts} W de ${psuWatts} W). Ninguna pieza frena al resto.`,
      relatedComponents: [],
    });
  }

  // Sort alerts: critical first, then warning, then ok
  const severityRank: Record<DiagnosticAlert['severity'], number> = {
    critical: 0,
    warning: 1,
    ok: 2,
  };
  alerts.sort((a, b) => severityRank[a.severity] - severityRank[b.severity]);

  // 3D telemetry outputs
  const fanSpeedFactor = 0.65 + (thermalRisk / 100) * 1.75;
  const thermalRatio = Math.max(0, Math.min(1, (thermalRisk - 25) / 65));
  const postCode = isPsuOverloaded
    ? 'P9'
    : ramExceedsSlots
      ? 'C5'
      : isThermalThrottling
        ? 'H7'
        : 'A0';

  return {
    mode: 'desktop',
    stats: {
      gaming,
      multitasking,
      ioSpeed,
      thermalRisk,
      powerStability,
      acoustics,
      value,
    },
    totalPriceUsd,
    totalWatts,
    psuWatts,
    psuLoadPercent,
    estimatedTempC,
    fanSpeedFactor,
    thermalRatio,
    postCode,
    alerts,
  };
}
