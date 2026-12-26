# Laboratorio de Hardware 3D (`pc-builder-lab`)

Aplicación web interactiva en 3D (100 % en español y sin dependencias pagas) para aprender qué hace cada componente de un computador, por qué existe y qué **trade-offs y cuellos de botella reales** aparecen al combinar piezas desbalanceadas.

- **Demo en vivo (GitHub Pages):** https://yastin-can.github.io/pc-builder-lab/

## Qué incluye

- **Dos equipos 3D interactivos construidos con geometría procedural y texturas canvas:**
  - **Torre PC ATX:** CPU + disipador (de stock, torre, doble torre o refrigeración líquida AIO 240 mm con pantalla de temperatura), Placa Madre AM5 (A620 / B650 / X870E), RAM DDR5, GPU NVIDIA RTX serie 40 (con soporte anti-sag en 4090), almacenamiento (HDD, SSD SATA, NVMe Gen4 y Gen5), fuente de poder (400 W a 1000 W) y gabinete con flujo de aire dinámico.
  - **Notebook 3D (Ultrabook / Laptop Gamer):** chasis de aluminio o gamer con cubierta traslúcida inspeccionable, dies expuestos de CPU/GPU, RAM soldada vs. SO-DIMM, SSD M.2 simple o doble, refrigeración (1 ventilador, doble ventilador + heatpipes o cámara de vapor), batería interna y cargador externo en el escritorio.
- **Vista previa 3D en vivo al pasar el mouse:** al situar el cursor sobre cualquier componente del catálogo, el modelo 3D y las barras comparativas (`+` verde / `-` rojo) muestran al instante el cambio antes de fijarlo con clic.
- **Modo vista explotada y flujo de aire 3D:** separa suavemente cada pieza en el espacio con líneas guía y visualiza el aire frío → caliente con velocidad proporcional a la carga térmica.
- **Simulación física de trade-offs y alertas reales:** consumo pico vs. capacidad de fuente/cargador, throttling térmico, cuellos de botella CPU/GPU (incluyendo líneas PCIe limitadas en APUs), RAM en single-channel o saturación de ranuras, HDD frenando arranque y autonomía/peso total en laptops.
- **Datos técnicos verificados:** especificaciones de TDP/TGP, ranuras, velocidades secuenciales y formatos basadas en fichas oficiales de AMD, Intel, NVIDIA, ASUS, MSI, Crucial, Kingston, Corsair, Western Digital y Seasonic.
- **Botón `Copiar ficha`:** exporta al portapapeles el resumen técnico estructurado de piezas, métricas y diagnóstico listo para compartir o guardar.
- **Modo oscuro y modo claro instantáneos** (sin parpadeo al recargar) y diseño responsivo para escritorio y móvil.

## Stack técnico

- **Frontend:** React 19 + TypeScript + Vite 8
- **Motor 3D:** Three.js (`OrbitControls`, `RoomEnvironment`, sombras `PCFShadowMap`, geometría procedural y `CanvasTexture` sin assets externos de pago)
- **Estilos e iconos:** Tailwind CSS 4 + Lucide React

## Ejecución local

Requisitos: Node.js 20+.

```bash
npm install
npm run dev
```

Para compilar y previsualizar la versión de producción:

```bash
npm run typecheck
npm run build
npm run preview
```

## Estructura del proyecto

```text
src/
├── components/   # Panel de piezas, visor 3D, estadísticas flotantes, alertas y dock inferior
├── data/         # Catálogos verificados (Torre ATX y Laptop), presets, dispositivos y créditos
├── engine/       # Motores de simulación térmica, eléctrica y de cuellos de botella
├── three/        # Gestor de escena 3D, constructores procedurales y generadores de texturas
├── types/        # Tipos TypeScript de hardware y simulación
└── utils/        # Exportación y copiado de ficha técnica
```

## Autoría y créditos

- **Autor:** Yastin Villarroel Cancino — [Portafolio](https://yastin-can.github.io/) · [GitHub](https://github.com/Yastin-Can)
- **Desarrollo asistido con IA:** Gemini Neon (Google Antigravity)
- **Licencia:** [MIT](./LICENSE)
