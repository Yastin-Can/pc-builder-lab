import { BuildPreset } from '../types/hardware';

export const BUILD_PRESETS: BuildPreset[] = [
  {
    id: 'balanced_gamer',
    name: 'Gamer Equilibrado',
    tagline: 'Sin cuellos de botella ni gastos innecesarios',
    badge: 'Recomendado',
    config: {
      cpu: 'cpu_mid',
      motherboard: 'mobo_mid',
      ram: 'ram_16_dual',
      gpu: 'gpu_mid',
      storage: 'storage_nvme4',
      psu: 'psu_750',
      case: 'case_mesh',
    },
  },
  {
    id: 'office_entry',
    name: 'Oficina / Estudio',
    tagline: 'Económico, fresco y ágil para tareas diarias',
    badge: 'Entrada',
    config: {
      cpu: 'cpu_entry',
      motherboard: 'mobo_basic',
      ram: 'ram_16_dual',
      gpu: 'gpu_integrated',
      storage: 'storage_sata',
      psu: 'psu_400',
      case: 'case_closed',
    },
  },
  {
    id: 'unbalanced_trap',
    name: 'Trampa Desbalanceada',
    tagline: 'GPU gigante con CPU chica, 1 RAM, HDD y PSU al límite',
    badge: 'Cuello de botella',
    config: {
      cpu: 'cpu_entry',
      motherboard: 'mobo_basic',
      ram: 'ram_8_single',
      gpu: 'gpu_ultra',
      storage: 'storage_hdd',
      psu: 'psu_550',
      case: 'case_closed',
    },
  },
  {
    id: 'pro_workstation',
    name: 'Estación Pro 3D',
    tagline: 'Máxima potencia con líquida AIO, 64 GB y alto flujo',
    badge: 'Entusiasta',
    config: {
      cpu: 'cpu_extreme',
      motherboard: 'mobo_high',
      ram: 'ram_64_quad',
      gpu: 'gpu_high',
      storage: 'storage_nvme5',
      psu: 'psu_1000',
      case: 'case_pro',
    },
  },
];

export const DEFAULT_BUILD = BUILD_PRESETS[0].config;
