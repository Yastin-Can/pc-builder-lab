import { LAPTOP_PART_MAP } from '../data/laptopCatalog';
import {
  BuildConfig,
  DiagnosticAlert,
  PartOption,
  SimulationResult,
} from '../types/hardware';

function clamp(v: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

function getLaptopPart(id: string | undefined, fallbackId: string): PartOption {
  return LAPTOP_PART_MAP[id ?? fallbackId] ?? LAPTOP_PART_MAP[fallbackId];
}

export function simulateLaptopBuild(config: BuildConfig): SimulationResult {
  const cpu = getLaptopPart(config.cpu, 'lap_cpu_u');
  const gpu = getLaptopPart(config.gpu, 'lap_gpu_igpu');
  const ram = getLaptopPart(config.ram, 'lap_ram_16');
  const storage = getLaptopPart(config.storage, 'lap_ssd_1tb');
  const cooling = getLaptopPart(config.cooling, 'lap_cool_single');
  const battery = getLaptopPart(config.battery, 'lap_bat_75');
  const chassis = getLaptopPart(config.chassis, 'lap_body_slim');

  const parts = [cpu, gpu, ram, storage, cooling, battery, chassis];
  const totalPriceUsd = parts.reduce((sum, p) => sum + p.priceUsd, 0);

  // 1. Power draw & External Charger adequacy
  const totalWatts =
    cpu.metrics.watts +
    gpu.metrics.watts +
    ram.metrics.watts +
    storage.metrics.watts +
    cooling.metrics.watts +
    chassis.metrics.watts;

  const chargerWatts = battery.metrics.chargerWatts ?? 65;
  const batteryWh = battery.metrics.batteryWh ?? 45;
  const chargerLoadRatio = totalWatts / chargerWatts;
  const psuLoadPercent = Math.round(chargerLoadRatio * 100);
  const isChargerDeficit = chargerLoadRatio > 0.98;

  // 2. Weight & Portability (grams -> kg, laptop + charger)
  const totalWeightGrams = parts.reduce((s, p) => s + (p.metrics.weightGrams ?? 0), 0);
  const weightKg = Math.round((totalWeightGrams / 1000) * 100) / 100;
  const thicknessMm = chassis.metrics.chassisThicknessMm ?? 19;

  // 3. Thermal density (laptops have tight envelopes!)
  const totalHeat =
    cpu.metrics.heatOutput +
    gpu.metrics.heatOutput +
    ram.metrics.heatOutput +
    storage.metrics.heatOutput +
    battery.metrics.heatOutput;

  const coolingBudget = cooling.metrics.coolingCapacity + chassis.metrics.coolingCapacity;
  const heatOverflow = Math.max(0, totalHeat - coolingBudget * 0.72);

  // Slim chassis traps high GPU/CPU wattage aggressively
  const slimPenalty =
    thicknessMm <= 16 && totalHeat >= 75 ? (totalHeat - 55) * 0.48 : 0;

  const rawThermal =
    18 + (totalHeat / Math.max(44, coolingBudget + 18)) * 42 + heatOverflow * 0.55 + slimPenalty;
  const thermalRisk = clamp(rawThermal, 16, 98);
  const estimatedTempC = Math.round(40 + (thermalRisk / 100) * 57); // 49°C to 96°C
  const isThrottling = thermalRisk >= 75;

  // 4. Battery Life (estimated mixed everyday use hours on battery)
  // Average unplugged draw is much lower than full wall-plugged gaming peak,
  // but HX CPUs + dedicated GPUs + 165Hz panels draw noticeably more idle/mixed power.
  const idleMixedWatts =
    3.6 +
    cpu.metrics.watts * 0.085 +
    (gpu.id === 'lap_gpu_igpu' ? 0 : 3.2 + gpu.metrics.watts * 0.035) +
    chassis.metrics.watts * 0.22 +
    storage.metrics.watts * 0.14;
  const batteryHours = Math.round(Math.min(16, Math.max(1.4, batteryWh / idleMixedWatts)) * 10) / 10;

  // Battery & Charger score (0-100)
  let batteryScore = clamp((batteryHours / 11.0) * 88 + 10, 12, 98);
  if (isChargerDeficit) {
    batteryScore = clamp(batteryScore - 42, 8, 50);
  } else if (chargerLoadRatio > 0.90) {
    batteryScore = clamp(batteryScore - 10, 18, 86);
  }

  // 5. Portability & Silence score (0-100)
  // 1.30 kg -> super portable (~94), 2.90 kg -> heavy desktop replacement (~32)
  const weightPenalty = Math.max(0, (weightKg - 1.25) * 34);
  const thicknessPenalty = Math.max(0, (thicknessMm - 15) * 2.1);
  const noisePenalty =
    (cpu.metrics.baseNoise + gpu.metrics.baseNoise + cooling.metrics.baseNoise) * 0.35 +
    Math.max(0, thermalRisk - 48) * 0.55;
  const portability = clamp(100 - weightPenalty - thicknessPenalty - noisePenalty * 0.55, 12, 96);

  // 6. Gaming / 3D Graphics (0-100)
  const screenHz = chassis.metrics.screenHz ?? 60;
  let gaming =
    gpu.metrics.gamingPower * 0.64 +
    cpu.metrics.gamingPower * 0.22 +
    ram.metrics.gamingPower * 0.10 +
    storage.metrics.gamingPower * 0.04;

  if (gpu.id === 'lap_gpu_igpu') {
    gaming = Math.min(gaming, 28 + cpu.metrics.gamingPower * 0.06);
  }
  if (ram.metrics.ramGb === 8) gaming -= 10;
  if (isThrottling) gaming -= thermalRisk >= 88 ? 18 : 10;
  if (isChargerDeficit) gaming -= 22;
  // 60Hz screen caps perceived smoothness for strong dedicated GPUs
  const screenBottleneck = gpu.metrics.gamingPower >= 74 && screenHz <= 60;
  if (screenBottleneck) gaming -= 8;
  gaming = clamp(gaming, 10, 98);

  // 7. Multitasking / Productivity (0-100)
  let multitasking =
    cpu.metrics.multiPower * 0.50 +
    ram.metrics.multiPower * 0.32 +
    storage.metrics.multiPower * 0.10 +
    gpu.metrics.multiPower * 0.08;
  if (isThrottling) multitasking -= thermalRisk >= 88 ? 16 : 9;
  if (isChargerDeficit) multitasking -= 14;
  multitasking = clamp(multitasking, 14, 99);

  // 8. I/O Speed (0-100)
  const ioSpeed = clamp(
    storage.metrics.ioPower * 0.78 + cpu.metrics.ioPower * 0.12 + ram.metrics.ioPower * 0.10,
    25,
    99
  );

  // 9. Laptop-specific Diagnostic Alerts & Bottlenecks
  const alerts: DiagnosticAlert[] = [];

  if (isChargerDeficit) {
    alerts.push({
      id: 'lap_charger_deficit',
      severity: 'critical',
      title: 'Cargador insuficiente para esta CPU + GPU',
      detail: `El equipo pide hasta ${totalWatts} W bajo exigencia, pero el cargador entrega ${chargerWatts} W (${psuLoadPercent}%). Se descargará enchufado y recortará potencia.`,
      relatedComponents: ['battery', 'gpu', 'cpu'],
    });
  } else if (chargerLoadRatio > 0.90) {
    alerts.push({
      id: 'lap_charger_tight',
      severity: 'warning',
      title: 'Cargador trabajando casi al límite',
      detail: `Consumo pico de ${totalWatts} W sobre adaptador de ${chargerWatts} W (${psuLoadPercent}%). Cargará lento mientras juegas o renderizas.`,
      relatedComponents: ['battery'],
    });
  }

  if (thermalRisk >= 75) {
    alerts.push({
      id: 'lap_thermal_throttle',
      severity: 'critical',
      title: 'Chasis/enfriamiento superado → Thermal Throttling',
      detail: `Estimado de ~${estimatedTempC} °C. En un notebook tan compacto (${thicknessMm} mm), ${cooling.shortName} no alcanza a evacuar el calor de esta CPU/GPU.`,
      relatedComponents: ['cooling', 'chassis', 'gpu'],
    });
  } else if (thermalRisk >= 62) {
    alerts.push({
      id: 'lap_warm',
      severity: 'warning',
      title: 'Calor elevado en el teclado y turbinas ruidosas',
      detail: `Rondando ~${estimatedTempC} °C bajo carga sostenida. Subir a doble turbina o cámara de vapor mejora mucho la estabilidad.`,
      relatedComponents: ['cooling', 'chassis'],
    });
  }

  if (ram.metrics.isSoldered && (ram.metrics.ramGb ?? 16) <= 8) {
    alerts.push({
      id: 'lap_ram_soldered_8',
      severity: 'warning',
      title: '8 GB soldados: imposible de ampliar a futuro',
      detail: 'Al venir soldada sin ranuras SO-DIMM, esta memoria limita la multitarea actual y acorta la vida útil del notebook.',
      relatedComponents: ['ram'],
    });
  }

  if (screenBottleneck) {
    alerts.push({
      id: 'lap_screen_60hz',
      severity: 'warning',
      title: 'Pantalla de 60 Hz desaprovecha tu GPU dedicada',
      detail: 'Tu gráfica puede generar muchos más cuadros por segundo, pero el panel 60 Hz del chasis ultrafino pone un techo visual.',
      relatedComponents: ['chassis', 'gpu'],
    });
  }

  if (batteryHours < 3.6) {
    alerts.push({
      id: 'lap_low_battery',
      severity: 'warning',
      title: `Autonomía corta (~${batteryHours} h lejos del enchufe)`,
      detail: `Con ${batteryWh} Wh y hardware exigente tendrás que andar casi siempre con el cargador encima.`,
      relatedComponents: ['battery', 'cpu'],
    });
  }

  if (battery.id === 'lap_bat_99' && totalWatts < 65) {
    alerts.push({
      id: 'lap_heavy_brick',
      severity: 'warning',
      title: 'Cargador 240 W innecesariamente pesado para uso liviano',
      detail: `Tu equipo usa apenas ${totalWatts} W. El bloque de 240 W añade peso extra en la mochila que no necesitas.`,
      relatedComponents: ['battery'],
    });
  }

  if (alerts.length === 0) {
    alerts.push({
      id: 'lap_balanced_ok',
      severity: 'ok',
      title: 'Notebook equilibrado para su propósito',
      detail: `Buen balance térmico (~${estimatedTempC} °C), ~${batteryHours} h de autonomía estimada y ${weightKg.toFixed(2)} kg con cargador.`,
      relatedComponents: [],
    });
  }

  const rank: Record<DiagnosticAlert['severity'], number> = {
    critical: 0,
    warning: 1,
    ok: 2,
  };
  alerts.sort((a, b) => rank[a.severity] - rank[b.severity]);

  // 10. Value / Calidad-Precio (0-100)
  const effectivePerf =
    gaming * 0.30 + multitasking * 0.32 + ioSpeed * 0.16 + batteryScore * 0.12 + portability * 0.10;
  const expectedPerf = Math.min(96, 20 + Math.sqrt(Math.max(250, totalPriceUsd)) * 1.65);
  const critPen = alerts.filter((a) => a.severity === 'critical').length * 14;
  const warnPen = alerts.filter((a) => a.severity === 'warning').length * 4.5;
  const value = clamp(76 + (effectivePerf - expectedPerf) * 1.15 - critPen - warnPen, 14, 96);

  return {
    mode: 'laptop',
    stats: {
      gaming,
      multitasking,
      ioSpeed,
      thermalRisk,
      batteryLife: batteryScore,
      portability,
      value,
    },
    totalPriceUsd,
    totalWatts,
    psuWatts: chargerWatts,
    psuLoadPercent,
    estimatedTempC,
    fanSpeedFactor: 0.7 + (thermalRisk / 100) * 1.85,
    thermalRatio: Math.max(0, Math.min(1, (thermalRisk - 25) / 65)),
    postCode: 'A0',
    batteryHours,
    weightKg,
    screenHz,
    alerts,
  };
}
