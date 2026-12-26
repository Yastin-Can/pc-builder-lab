export type DeviceCategoryId = 'desktop' | 'laptops' | 'compact' | 'network';

export interface DeviceItem {
  id: string;
  category: DeviceCategoryId;
  name: string;
  shortLabel: string;
  available: boolean;
  comingSoonHint: string;
  iconType:
    | 'tower'
    | 'mini_itx'
    | 'workstation'
    | 'ultrabook'
    | 'gaming_laptop'
    | 'handheld'
    | 'console'
    | 'setup_monitor'
    | 'rack_server';
}

export interface DeviceCategory {
  id: DeviceCategoryId;
  label: string;
  shortLabel: string;
}

export const DEVICE_CATEGORIES: DeviceCategory[] = [
  { id: 'desktop', label: 'PC Escritorio', shortLabel: 'PC' },
  { id: 'laptops', label: 'Laptops', shortLabel: 'Laptops' },
  { id: 'compact', label: 'Consolas / Mini', shortLabel: 'Consolas' },
  { id: 'network', label: 'Red y Servidores', shortLabel: 'Servidores' },
];

export const DEVICE_CATALOG: DeviceItem[] = [
  // PC Escritorio
  {
    id: 'pc_tower_atx',
    category: 'desktop',
    name: 'Torre PC ATX',
    shortLabel: 'Torre ATX',
    available: true,
    comingSoonHint: 'Disponible ahora',
    iconType: 'tower',
  },
  {
    id: 'mini_pc_itx',
    category: 'desktop',
    name: 'Mini-PC ITX',
    shortLabel: 'Mini-PC ITX',
    available: false,
    comingSoonHint: 'Próximamente · Fuente SFX, 2 slots RAM y límite térmico compacto',
    iconType: 'mini_itx',
  },
  {
    id: 'workstation_dual',
    category: 'desktop',
    name: 'Workstation Multi-GPU',
    shortLabel: 'Workstation',
    available: false,
    comingSoonHint: 'Próximamente · Doble GPU para IA local, VRAM y fuente 1600W',
    iconType: 'workstation',
  },

  // Laptops (NOW UNLOCKED!)
  {
    id: 'laptop_ultrabook',
    category: 'laptops',
    name: 'Notebook Ultrabook',
    shortLabel: 'Ultrabook',
    available: true,
    comingSoonHint: 'Disponible ahora · Chasis delgado, batería larga y RAM compacta',
    iconType: 'ultrabook',
  },
  {
    id: 'laptop_gamer',
    category: 'laptops',
    name: 'Notebook Gamer',
    shortLabel: 'Laptop Gamer',
    available: true,
    comingSoonHint: 'Disponible ahora · Doble turbina, GPU móvil dedicada y 165 Hz',
    iconType: 'gaming_laptop',
  },

  // Consolas / Mini
  {
    id: 'handheld_pc',
    category: 'compact',
    name: 'Portátil PC (APU)',
    shortLabel: 'PC Portátil',
    available: false,
    comingSoonHint: 'Próximamente · Chip APU unificado, límite 15W–30W y batería',
    iconType: 'handheld',
  },
  {
    id: 'home_console',
    category: 'compact',
    name: 'Consola Sobremesa',
    shortLabel: 'Consola',
    available: false,
    comingSoonHint: 'Próximamente · Memoria unificada GDDR y disipador de cámara',
    iconType: 'console',
  },

  // Red y Servidores
  {
    id: 'setup_peripherals',
    category: 'network',
    name: 'Monitor y Red',
    shortLabel: 'Setup + Red',
    available: false,
    comingSoonHint: 'Próximamente · Hz del monitor vs FPS, Wi-Fi vs Ethernet y UPS',
    iconType: 'setup_monitor',
  },
  {
    id: 'rack_server',
    category: 'network',
    name: 'Servidor Rack / NAS',
    shortLabel: 'Servidor NAS',
    available: false,
    comingSoonHint: 'Próximamente · RAID de discos, memoria ECC y fuentes redundantes',
    iconType: 'rack_server',
  },
];
