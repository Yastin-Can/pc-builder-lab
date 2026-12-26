export type DeviceMode = 'desktop' | 'laptop';

export type DesktopCategoryId =
  | 'cpu'
  | 'motherboard'
  | 'ram'
  | 'gpu'
  | 'storage'
  | 'psu'
  | 'case';

export type LaptopCategoryId =
  | 'cpu'
  | 'gpu'
  | 'ram'
  | 'storage'
  | 'cooling'
  | 'battery'
  | 'chassis';

export type ComponentCategoryId = DesktopCategoryId | LaptopCategoryId;

export type TierBadge =
  | 'Entrada'
  | 'Media'
  | 'Alta'
  | 'Entusiasta'
  | 'Desbalanceada';

export interface PartOption {
  id: string;
  category: ComponentCategoryId;
  name: string;
  shortName: string;
  tier: TierBadge;
  priceUsd: number;
  brand: string;
  /** Fuente oficial verificada de las especificaciones técnicas */
  verifiedSource: string;
  summary: string;
  realWorldRef: string;
  formFactor: string;
  specs: string[];
  visualVariant: string;
  /** Physical & simulation attributes */
  metrics: {
    gamingPower: number;
    multiPower: number;
    ioPower: number;
    watts: number;
    psuCapacityWatts?: number;
    psuQuality?: number;
    heatOutput: number;
    coolingCapacity: number;
    baseNoise: number;
    ramGb?: number;
    ramSticks?: number;
    isDualChannel?: boolean;
    isSoldered?: boolean;
    moboRamSlots?: number;
    moboVrmCapacity?: number;
    moboSupportsGen5?: boolean;
    storageType?: 'hdd' | 'sata' | 'nvme4' | 'nvme5';
    caseFans?: number;
    // Laptop-specific physical attributes
    batteryWh?: number;
    chargerWatts?: number;
    weightGrams?: number;
    screenHz?: number;
    chassisThicknessMm?: number;
  };
}

export interface ComponentEducation {
  analogy: string;
  job: string;
  problemSolved: string;
  unbalancedRisk: string;
  connectedTo: {
    id: ComponentCategoryId;
    reason: string;
  }[];
}

export interface ComponentCategory {
  id: ComponentCategoryId;
  name: string;
  shortName: string;
  subtitle: string;
  education: ComponentEducation;
  options: PartOption[];
}

export type BuildConfig = Partial<Record<ComponentCategoryId, string>>;

export type StatKey =
  | 'gaming'
  | 'multitasking'
  | 'ioSpeed'
  | 'thermalRisk'
  | 'powerStability'
  | 'acoustics'
  | 'batteryLife'
  | 'portability'
  | 'value';

export interface StatDefinition {
  key: StatKey;
  label: string;
  shortHint: string;
  higherIsBetter: boolean;
}

export type AlertSeverity = 'critical' | 'warning' | 'ok';

export interface DiagnosticAlert {
  id: string;
  severity: AlertSeverity;
  title: string;
  detail: string;
  relatedComponents: ComponentCategoryId[];
}

export interface SimulationResult {
  mode: DeviceMode;
  stats: Partial<Record<StatKey, number>>;
  totalPriceUsd: number;
  totalWatts: number;
  psuWatts: number; // PSU capacity on desktop OR external charger capacity on laptop
  psuLoadPercent: number;
  estimatedTempC: number;
  fanSpeedFactor: number;
  thermalRatio: number;
  postCode: string;
  // Laptop telemetry extras
  batteryHours?: number;
  weightKg?: number;
  screenHz?: number;
  alerts: DiagnosticAlert[];
}

export interface BuildPreset {
  id: string;
  name: string;
  tagline: string;
  badge: string;
  config: BuildConfig;
}
