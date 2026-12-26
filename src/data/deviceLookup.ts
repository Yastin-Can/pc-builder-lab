import {
  CATEGORY_MAP,
  HARDWARE_CATALOG,
  PART_MAP,
  STAT_DEFINITIONS,
} from './catalog';
import {
  LAPTOP_CATALOG,
  LAPTOP_CATEGORY_MAP,
  LAPTOP_PART_MAP,
  LAPTOP_PRESETS,
  LAPTOP_STAT_DEFINITIONS,
} from './laptopCatalog';
import { BUILD_PRESETS } from './presets';
import {
  BuildPreset,
  ComponentCategory,
  ComponentCategoryId,
  DeviceMode,
  PartOption,
  StatDefinition,
} from '../types/hardware';

export function getCatalogForMode(mode: DeviceMode): ComponentCategory[] {
  return mode === 'laptop' ? LAPTOP_CATALOG : HARDWARE_CATALOG;
}

export function getPresetsForMode(mode: DeviceMode): BuildPreset[] {
  return mode === 'laptop' ? LAPTOP_PRESETS : BUILD_PRESETS;
}

export function getStatsForMode(mode: DeviceMode): StatDefinition[] {
  return mode === 'laptop' ? LAPTOP_STAT_DEFINITIONS : STAT_DEFINITIONS;
}

export function getCategoryForMode(
  mode: DeviceMode,
  id: ComponentCategoryId
): ComponentCategory {
  if (mode === 'laptop') {
    return (
      LAPTOP_CATEGORY_MAP[id as keyof typeof LAPTOP_CATEGORY_MAP] ??
      LAPTOP_CATALOG[0]
    );
  }
  return (
    CATEGORY_MAP[id as keyof typeof CATEGORY_MAP] ?? HARDWARE_CATALOG[0]
  );
}

export function getPartForMode(
  mode: DeviceMode,
  partId: string | undefined
): PartOption | undefined {
  if (!partId) return undefined;
  return mode === 'laptop' ? LAPTOP_PART_MAP[partId] : PART_MAP[partId];
}
