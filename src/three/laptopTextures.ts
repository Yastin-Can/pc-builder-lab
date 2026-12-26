import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function toTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-density compact dark-slate/navy laptop motherboard PCB texture.
 */
export function createLaptopMoboTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 512);

  ctx.fillStyle = '#111a26';
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle circuit grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 1024; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y < 512; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Dense copper bus traces linking CPU -> GPU -> RAM -> M.2
  ctx.strokeStyle = 'rgba(180, 198, 224, 0.24)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 20; i++) {
    const y = 130 + i * 11;
    ctx.beginPath();
    ctx.moveTo(350, y);
    ctx.lineTo(490, y);
    ctx.lineTo(525, y + (i % 2 === 0 ? 10 : -10));
    ctx.lineTo(680, y + (i % 2 === 0 ? 10 : -10));
    ctx.stroke();
  }

  // SMD pads across compact board
  for (let i = 0; i < 140; i++) {
    const sx = 40 + ((i * 73) % 940);
    const sy = 36 + ((i * 59) % 440);
    ctx.fillStyle = '#9aa6b8';
    ctx.fillRect(sx, sy, 5, 3);
    ctx.fillStyle = '#1f2633';
    ctx.fillRect(sx + 5, sy, 6, 3);
  }

  // Silkscreen zone outlines
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, 984, 472);

  ctx.fillStyle = 'rgba(226, 232, 240, 0.6)';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('CPU_BGA', 295, 118);
  ctx.fillText('GPU_BGA', 625, 118);
  ctx.fillText('SO-DIMM / LPDDR', 240, 445);
  ctx.fillText('M.2_NVMe_1/2', 640, 445);
  ctx.fillText('MAINBOARD MOBILE REV 2.4', 36, 476);

  return toTexture(canvas);
}

/**
 * Clean translucent/solid laptop keyboard deck + chiclet keycaps + trackpad outline.
 */
export function createKeyboardDeckTexture(isGamer: boolean): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 680);

  ctx.fillStyle = isGamer ? '#181c24' : '#2a303b';
  ctx.fillRect(0, 0, 1024, 680);

  // Subtle brushed aluminum palmrest sheen
  for (let y = 0; y < 680; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)';
    ctx.fillRect(0, y, 1024, 1);
  }

  // Speaker micro-perforations on left & right flanks
  ctx.fillStyle = 'rgba(8, 10, 14, 0.72)';
  for (const baseX of [36, 944]) {
    for (let y = 85; y < 345; y += 12) {
      for (let x = 0; x < 44; x += 10) {
        ctx.beginPath();
        ctx.arc(baseX + x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Recessed keyboard tray
  ctx.fillStyle = '#0f131a';
  ctx.fillRect(102, 72, 820, 294);
  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(102, 72, 820, 294);

  // 6 rows of crisp chiclet keys
  const rows = [14, 14, 13, 13, 12, 9];
  const keyStroke = isGamer ? 'rgba(96, 165, 250, 0.55)' : 'rgba(226, 232, 240, 0.32)';
  let curY = 82;
  rows.forEach((cols, rIdx) => {
    const rowH = rIdx === 0 ? 32 : 42;
    const gap = 8;
    const availW = 804 - gap * (cols + 1);
    const keyW = availW / cols;
    for (let c = 0; c < cols; c++) {
      let kx = 110 + c * (keyW + gap);
      let kw = keyW;
      // Spacebar wider on bottom row
      if (rIdx === 5 && c === 3) {
        kw = keyW * 2.8 + gap;
      } else if (rIdx === 5 && c > 3) {
        kx += keyW * 1.8 + gap;
        if (kx + kw > 912) continue;
      }
      ctx.fillStyle = '#1b2029';
      ctx.fillRect(kx, curY, kw, rowH - 6);
      ctx.strokeStyle = keyStroke;
      ctx.lineWidth = 1.2;
      ctx.strokeRect(kx, curY, kw, rowH - 6);
    }
    curY += rowH + 5;
  });

  // Precision Glass Trackpad centered in palmrest
  ctx.fillStyle = isGamer ? '#141820' : '#232833';
  ctx.fillRect(342, 410, 340, 215);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(342, 410, 340, 215);

  return toTexture(canvas);
}

/**
 * Clean technical telemetry display rendered on the open laptop screen.
 */
export function createLaptopScreenTexture(
  hz: number,
  tempC: number,
  batteryHours: number,
  totalWatts: number
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 600);

  // Clean technical dark desktop monitor UI
  ctx.fillStyle = '#0e131b';
  ctx.fillRect(0, 0, 1024, 600);

  // Subtle blueprint grid
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 1024; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 600);
    ctx.stroke();
  }
  for (let y = 0; y < 600; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Top OS status bar
  ctx.fillStyle = '#161d28';
  ctx.fillRect(0, 0, 1024, 42);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('MONITOR DE HARDWARE MÓVIL', 28, 27);
  ctx.fillStyle = hz >= 165 ? '#38bdf8' : hz >= 120 ? '#60a5fa' : '#cbd5e1';
  ctx.textAlign = 'right';
  ctx.fillText(`PANEL ${hz} Hz`, 996, 27);
  ctx.textAlign = 'left';

  // 3 Clean Telemetry Tiles on screen
  const tiles = [
    { label: 'TEMPERATURA', val: `${tempC} °C`, accent: tempC >= 82 ? '#ef4444' : '#38bdf8' },
    { label: 'AUTONOMÍA EST.', val: `${batteryHours.toFixed(1)} h`, accent: batteryHours < 3.5 ? '#f59e0b' : '#22c55e' },
    { label: 'CONSUMO PICO', val: `${totalWatts} W`, accent: '#60a5fa' },
  ];

  tiles.forEach((tile, idx) => {
    const tx = 58 + idx * 314;
    ctx.fillStyle = '#151c27';
    ctx.fillRect(tx, 128, 280, 180);
    ctx.strokeStyle = '#2b3648';
    ctx.lineWidth = 2;
    ctx.strokeRect(tx, 128, 280, 180);
    ctx.fillStyle = tile.accent;
    ctx.fillRect(tx, 128, 280, 6);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(tile.label, tx + 24, 178);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 56px monospace';
    ctx.fillText(tile.val, tx + 24, 260);
  });

  // Bottom bar graph visual representing frame pacing / Hz ceiling
  ctx.fillStyle = '#151c27';
  ctx.fillRect(58, 354, 908, 178);
  ctx.strokeStyle = '#2b3648';
  ctx.lineWidth = 2;
  ctx.strokeRect(58, 354, 908, 178);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(`TELEMETRÍA EN VIVO · FRECUENCIA DEL PANEL: ${hz} Hz`, 82, 392);

  for (let i = 0; i < 26; i++) {
    const h = 34 + Math.round((Math.sin(i * 0.55) * 0.5 + 0.5) * 62);
    ctx.fillStyle = i % 5 === 0 ? '#3b82f6' : '#334155';
    ctx.fillRect(82 + i * 33, 508 - h, 20, h);
  }

  return toTexture(canvas);
}

/**
 * Internal Lithium-Ion Battery Pack technical label texture.
 */
export function createBatteryLabelTexture(
  whLabel: string,
  cellsLabel: string,
  accent: string
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 180);
  ctx.fillStyle = '#12151c';
  ctx.fillRect(0, 0, 512, 180);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 14, 180);

  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 496, 164);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('BATERÍA LI-ION RECARGABLE · 15.4V', 34, 48);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 58px monospace';
  ctx.fillText(whLabel, 34, 118);

  ctx.fillStyle = accent;
  ctx.font = 'bold 22px monospace';
  ctx.fillText(cellsLabel, 240, 112);

  ctx.fillStyle = 'rgba(200,210,225,0.45)';
  ctx.font = '14px monospace';
  ctx.fillText('NO PERFORAR · LÍMITE AVIÓN 99.9 Wh', 34, 154);

  return toTexture(canvas);
}

/**
 * External Charger Adapter wattage label texture.
 */
export function createChargerLabelTexture(
  wattsText: string,
  subtitle: string,
  accent: string
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#151922';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 256, 18);

  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 28, 236, 218);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ADAPTADOR AC/DC', 128, 84);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 64px monospace';
  ctx.fillText(wattsText, 128, 162);

  ctx.fillStyle = accent;
  ctx.font = 'bold 22px monospace';
  ctx.fillText(subtitle, 128, 212);

  return toTexture(canvas);
}
