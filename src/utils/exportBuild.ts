import {
  getCatalogForMode,
  getPartForMode,
  getStatsForMode,
} from '../data/deviceLookup';
import { PROJECT_META } from '../data/projectMeta';
import { BuildConfig, DeviceMode, SimulationResult } from '../types/hardware';

export function formatBuildSummary(
  mode: DeviceMode,
  deviceName: string,
  config: BuildConfig,
  sim: SimulationResult
): string {
  const catalog = getCatalogForMode(mode);
  const statsDefs = getStatsForMode(mode);

  const lines: string[] = [];
  lines.push(`${deviceName}`);
  lines.push('========================================');
  lines.push('Componentes y características:');

  for (const cat of catalog) {
    const part = getPartForMode(mode, config[cat.id]) ?? cat.options[0];
    const priceLabel = part.priceUsd === 0 ? 'Incluido ($0)' : `USD $${part.priceUsd}`;
    lines.push(
      `- ${cat.shortName}: ${part.name} (${part.specs.join(' · ')}) — ${priceLabel}`
    );
  }

  lines.push('');
  lines.push('Resumen técnico estimado:');
  lines.push(`- Costo referencial total: USD $${sim.totalPriceUsd}`);
  if (mode === 'laptop') {
    lines.push(
      `- Consumo pico: ${sim.totalWatts} W / Cargador ${sim.psuWatts} W (${sim.psuLoadPercent}%)`
    );
    lines.push(`- Temperatura estimada bajo carga: ~${sim.estimatedTempC} °C`);
    lines.push(
      `- Autonomía estimada: ~${(sim.batteryHours ?? 0).toFixed(1)} h | Peso aprox. con cargador: ${(sim.weightKg ?? 0).toFixed(2)} kg`
    );
  } else {
    lines.push(
      `- Consumo pico: ${sim.totalWatts} W / Fuente ${sim.psuWatts} W (${sim.psuLoadPercent}% de carga)`
    );
    lines.push(`- Temperatura estimada bajo carga: ~${sim.estimatedTempC} °C`);
  }

  lines.push('');
  lines.push('Métricas (0–100):');
  for (const def of statsDefs) {
    const val = sim.stats[def.key] ?? 0;
    const note = def.higherIsBetter ? '' : ' (menos es mejor)';
    lines.push(`- ${def.label}: ${val}/100${note}`);
  }

  lines.push('');
  lines.push('Diagnóstico:');
  for (const alert of sim.alerts) {
    const prefix =
      alert.severity === 'critical'
        ? '[CRÍTICO]'
        : alert.severity === 'warning'
          ? '[AVISO]'
          : '[OK]';
    lines.push(`- ${prefix} ${alert.title}: ${alert.detail}`);
  }

  lines.push('');
  lines.push('----------------------------------------');
  lines.push(
    `${PROJECT_META.appName} · Creado por ${PROJECT_META.author.name} (${PROJECT_META.author.portfolioUrl})`
  );
  lines.push(
    `Desarrollado con IA: ${PROJECT_META.aiModel.name} (${PROJECT_META.aiModel.platform})`
  );

  return lines.join('\n');
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
