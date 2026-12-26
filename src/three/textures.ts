import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeat?: [number, number],
  isData = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isData ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Subtle brushed aluminum / anodized steel micro-grain texture for realistic metallic highlights.
 */
export function createBrushedMetalTexture(
  baseHex = '#2a303b',
  streakAlpha = 0.08
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y++) {
    const v = Math.sin(y * 1.7) * 0.5 + 0.5;
    const isBright = (y * 17) % 5 === 0;
    ctx.fillStyle = isBright
      ? `rgba(255,255,255,${(streakAlpha * (0.5 + v * 0.5)).toFixed(3)})`
      : `rgba(0,0,0,${(streakAlpha * 0.65 * v).toFixed(3)})`;
    ctx.fillRect(0, y, 256, 1);
  }
  return finalizeTexture(canvas, [2, 2]);
}

/**
 * Soft contact ambient-occlusion shadow directly beneath the PC tower feet.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  ctx.clearRect(0, 0, 512, 256);

  const grad = ctx.createRadialGradient(256, 128, 40, 256, 128, 235);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
  grad.addColorStop(0.62, 'rgba(0, 0, 0, 0.30)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  return finalizeTexture(canvas);
}

/**
 * High-resolution 1024x1280 motherboard PCB silkscreen + multilayer bus trace texture.
 */
export function createPcbTexture(variant: 'basic' | 'mid' | 'high'): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 1280);

  const bg =
    variant === 'basic'
      ? '#153428'
      : variant === 'mid'
        ? '#14181f'
        : '#0e1117';
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle FR-4 fiberglass micro-grid
  ctx.strokeStyle =
    variant === 'basic'
      ? 'rgba(72, 165, 120, 0.09)'
      : variant === 'mid'
        ? 'rgba(148, 163, 184, 0.05)'
        : 'rgba(180, 195, 220, 0.045)';
  ctx.lineWidth = 1;
  for (let x = 0; x < canvas.width; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += 24) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Parallel high-speed copper memory bus traces (CPU -> RAM DIMMs)
  const traceColor =
    variant === 'basic'
      ? 'rgba(110, 205, 150, 0.32)'
      : variant === 'mid'
        ? 'rgba(148, 163, 184, 0.24)'
        : 'rgba(196, 166, 108, 0.28)';
  ctx.strokeStyle = traceColor;
  ctx.lineWidth = 2.5;

  for (let i = 0; i < 24; i++) {
    const y = 210 + i * 16;
    ctx.beginPath();
    ctx.moveTo(470, y);
    ctx.lineTo(545 + (i % 4) * 8, y);
    ctx.lineTo(585 + (i % 4) * 8, y + (i % 2 === 0 ? 12 : -12));
    ctx.lineTo(745, y + (i % 2 === 0 ? 12 : -12));
    ctx.stroke();
  }

  // Parallel PCIe differential lanes (CPU -> M.2 -> PCIe x16)
  for (let i = 0; i < 18; i++) {
    const x = 285 + i * 14;
    ctx.beginPath();
    ctx.moveTo(x, 470);
    ctx.lineTo(x, 590 + (i % 3) * 14);
    ctx.lineTo(x - 36, 635 + (i % 3) * 14);
    ctx.lineTo(x - 36, 860);
    ctx.stroke();
  }

  // Chipset & SATA traces (bottom-right)
  for (let i = 0; i < 14; i++) {
    const x = 620 + i * 16;
    ctx.beginPath();
    ctx.moveTo(x, 790);
    ctx.lineTo(x, 940 + i * 6);
    ctx.lineTo(940, 940 + i * 6);
    ctx.stroke();
  }

  // Audio isolation trace path (bottom-left glowing/amber PCB separation line)
  ctx.strokeStyle =
    variant === 'high'
      ? 'rgba(217, 155, 38, 0.52)'
      : variant === 'mid'
        ? 'rgba(59, 130, 246, 0.35)'
        : 'rgba(130, 195, 155, 0.25)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(42, 875);
  ctx.lineTo(145, 875);
  ctx.lineTo(195, 935);
  ctx.lineTo(195, 1235);
  ctx.stroke();

  // Tiny SMD solder pads & micro-resistor arrays across PCB
  for (let i = 0; i < 120; i++) {
    const sx = 64 + ((i * 89) % 890);
    const sy = 64 + ((i * 137) % 1140);
    ctx.fillStyle = '#9aa6b8';
    ctx.fillRect(sx, sy, 6, 3);
    ctx.fillStyle = '#252b36';
    ctx.fillRect(sx + 6, sy, 6, 3);
    ctx.fillStyle = '#9aa6b8';
    ctx.fillRect(sx + 12, sy, 6, 3);
  }

  // White technical silkscreen outline & zone labels
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.24)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

  // Diagonal architectural stripe graphic on Mid & Pro boards
  if (variant !== 'basic') {
    ctx.strokeStyle =
      variant === 'high' ? 'rgba(226, 232, 240, 0.08)' : 'rgba(148, 163, 184, 0.07)';
    ctx.lineWidth = 18;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(520 + i * 48, 1240);
      ctx.lineTo(860 + i * 48, 900);
      ctx.stroke();
    }
  }

  // 9 ATX Brass-ringed mounting holes with ground solder pads
  const holes = [
    [48, 48],
    [512, 48],
    [976, 48],
    [48, 640],
    [512, 640],
    [976, 640],
    [48, 1232],
    [512, 1232],
    [976, 1232],
  ];
  for (const [hx, hy] of holes) {
    ctx.fillStyle = '#090b0f';
    ctx.beginPath();
    ctx.arc(hx, hy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c8ab68';
    ctx.lineWidth = 4;
    ctx.stroke();
    // 8 solder bumps around hole
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      ctx.fillStyle = '#d4dde8';
      ctx.beginPath();
      ctx.arc(hx + Math.cos(ang) * 20, hy + Math.sin(ang) * 20, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Silkscreen technical zone texts
  ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('M2_1 PCIe', 215, 588);
  ctx.fillText('PCIEX16', 180, 795);
  ctx.fillText('AUDIO', 66, 1210);
  ctx.fillText('ATX_24P', 858, 560);
  ctx.fillText(variant === 'basic' ? 'DIMM_A1  B1' : 'DIMM A1 A2 B1 B2', 715, 168);

  // Main silkscreen model branding
  ctx.fillStyle = variant === 'high' ? '#e2e8f0' : 'rgba(226, 232, 240, 0.72)';
  ctx.font = 'bold 34px monospace';
  const modelText =
    variant === 'basic'
      ? 'ASUS PRIME A620M-K'
      : variant === 'mid'
        ? 'MSI B650 GAMING PLUS'
        : 'ROG STRIX X870E-E WIFI';
  ctx.fillText(modelText, 225, 1142);

  ctx.fillStyle = 'rgba(200, 210, 225, 0.48)';
  ctx.font = '20px monospace';
  ctx.fillText(
    variant === 'basic'
      ? 'AM5 · 2x DDR5 · 1x M.2 PCIe 4.0'
      : variant === 'mid'
        ? 'AM5 · 4x DDR5 · 2x M.2 PCIe 4.0'
        : 'AM5 · 4x DDR5 · PCIe 5.0 · 5x M.2',
    225,
    1182
  );

  return finalizeTexture(canvas);
}

/**
 * Die-cast GPU top backplate texture with brushed aluminum grain, geometric vents, and branding.
 */
export function createGpuBackplateTexture(
  variant: 'entry' | 'mid' | 'high' | 'ultra'
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);

  const bg =
    variant === 'entry'
      ? '#162821'
      : variant === 'mid'
        ? '#262d39'
        : variant === 'high'
          ? '#1e242f'
          : '#161a22';
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  // Brushed horizontal grain
  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(0, y, 512, 1);
  }

  // Outer machined border groove
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 492, 236);

  // Exposed GPU Die rear X-bracket & SMD cutout (left-center)
  const coreX = 165;
  const coreY = 128;
  ctx.fillStyle = '#0c1017';
  ctx.fillRect(coreX - 44, coreY - 44, 88, 88);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3;
  ctx.strokeRect(coreX - 44, coreY - 44, 88, 88);

  // Metal X-clamp across GPU die cutout
  ctx.strokeStyle = '#9aa5b4';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(coreX - 38, coreY - 38);
  ctx.lineTo(coreX + 38, coreY + 38);
  ctx.moveTo(coreX + 38, coreY - 38);
  ctx.lineTo(coreX - 38, coreY + 38);
  ctx.stroke();

  // 4 Spring-loaded retention screws
  for (const [dx, dy] of [
    [-34, -34],
    [34, -34],
    [-34, 34],
    [34, 34],
  ]) {
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.arc(coreX + dx, coreY + dy, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Flow-through cooling vent slots on right end (for mid/high/ultra)
  if (variant !== 'entry') {
    ctx.fillStyle = '#090c11';
    const slots = variant === 'ultra' ? 7 : 5;
    for (let i = 0; i < slots; i++) {
      const sx = 315 + i * 24;
      ctx.fillRect(sx, 36, 13, 184);
      // Heatsink fin lines peeking inside the cutout!
      ctx.strokeStyle = 'rgba(148,163,184,0.35)';
      ctx.lineWidth = 1.5;
      for (let fy = 44; fy < 214; fy += 10) {
        ctx.beginPath();
        ctx.moveTo(sx + 1, fy);
        ctx.lineTo(sx + 12, fy);
        ctx.stroke();
      }
    }
  }

  // Subtle industrial silkscreen text
  ctx.fillStyle = variant === 'ultra' ? '#e2e8f0' : 'rgba(226, 232, 240, 0.58)';
  ctx.font = 'bold 20px monospace';
  const label =
    variant === 'entry'
      ? 'RTX 4060 · 8GB'
      : variant === 'mid'
        ? 'RTX 4070 SUPER · 12GB'
        : variant === 'high'
          ? 'RTX 4080 SUPER · 16GB'
          : 'RTX 4090 · 24GB';
  ctx.fillText(label, 28, 42);

  return finalizeTexture(canvas);
}

/**
 * Perforated hexagonal / circular ventilation mesh texture for front panels, top filters & rear grilles.
 */
export function createMeshTexture(
  style: 'mesh' | 'pro' | 'shroud',
  repeat: [number, number] = [3, 5]
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle =
    style === 'pro' ? '#171b22' : style === 'shroud' ? '#141820' : '#1c212b';
  ctx.fillRect(0, 0, 256, 256);

  if (style === 'shroud') {
    // Slotted PSU shroud top ventilation pattern
    ctx.fillStyle = '#07090d';
    for (let y = 16; y < 248; y += 22) {
      for (let x = 14; x < 246; x += 48) {
        ctx.fillRect(x, y, 32, 9);
      }
    }
    return finalizeTexture(canvas, repeat);
  }

  const step = style === 'pro' ? 14 : 18;
  const radius = style === 'pro' ? 4.9 : 5.2;

  for (let y = 0; y < 256 + step; y += step) {
    const offset = Math.floor(y / step) % 2 === 0 ? 0 : step / 2;
    for (let x = 0; x < 256 + step; x += step) {
      ctx.fillStyle = '#040608';
      ctx.beginPath();
      ctx.arc(x + offset, y, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(180, 195, 215, 0.16)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  return finalizeTexture(canvas, repeat);
}

export function createPsuLabelTexture(
  wattsText: string,
  certText: string,
  accentColor: string,
  bgColor: string
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle brushed texture lines
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1;
  for (let y = 0; y < 256; y += 4) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  ctx.fillStyle = accentColor;
  ctx.fillRect(20, 24, 12, 208);

  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, 492, 236);

  ctx.fillStyle = 'rgba(225,232,245,0.62)';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('FUENTE DE PODER · PSU', 52, 62);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 88px monospace';
  ctx.fillText(wattsText, 48, 155);

  ctx.fillStyle = accentColor;
  ctx.fillRect(52, 180, 265, 42);
  ctx.fillStyle = '#090b0f';
  ctx.font = 'bold 21px monospace';
  ctx.fillText(certText, 64, 209);

  ctx.fillStyle = 'rgba(220,230,245,0.45)';
  ctx.font = '15px monospace';
  ctx.fillText('+12V SINGLE RAIL', 345, 108);
  ctx.fillText('+5V / +3.3V DC-DC', 345, 136);
  ctx.fillText('OVP · OCP · SCP', 345, 206);

  return finalizeTexture(canvas);
}

export function createStorageLabelTexture(
  title: string,
  subtitle: string,
  accentColor: string,
  bgColor: string
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, 512, 24);

  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 38, 484, 204);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 54px monospace';
  ctx.fillText(title, 34, 128);

  ctx.fillStyle = accentColor;
  ctx.font = 'bold 30px monospace';
  ctx.fillText(subtitle, 34, 188);

  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  for (let i = 0; i < 18; i++) {
    const bw = i % 3 === 0 ? 5 : 2;
    ctx.fillRect(365 + i * 7, 175, bw, 46);
  }

  return finalizeTexture(canvas);
}

export function createCpuIhsTexture(title: string, coresLabel: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#bec6d1';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, y, 256, 2);
  }

  ctx.strokeStyle = '#6b7585';
  ctx.lineWidth = 8;
  ctx.strokeRect(14, 14, 228, 228);

  ctx.fillStyle = '#d99b26';
  ctx.beginPath();
  ctx.moveTo(26, 230);
  ctx.lineTo(54, 230);
  ctx.lineTo(26, 202);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1f2530';
  ctx.font = 'bold 28px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(title, 128, 108);

  ctx.font = 'bold 22px monospace';
  ctx.fillText(coresLabel, 128, 148);

  ctx.font = '14px monospace';
  ctx.fillStyle = '#475061';
  ctx.fillText('PROCESADOR CPU', 128, 186);

  return finalizeTexture(canvas);
}

export function createAioScreenTexture(tempC: number, isHot: boolean): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#090c12';
  ctx.fillRect(0, 0, 256, 256);

  const ringColor = isHot ? '#ef4444' : tempC > 68 ? '#f59e0b' : '#38bdf8';

  ctx.strokeStyle = '#1f2633';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(128, 128, 96, 0, Math.PI * 2);
  ctx.stroke();

  const pct = Math.max(0.15, Math.min(1, (tempC - 30) / 70));
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(128, 128, 96, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 18px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('CPU TEMP', 128, 94);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 54px monospace';
  ctx.fillText(`${tempC}°C`, 128, 152);

  ctx.fillStyle = ringColor;
  ctx.font = 'bold 16px monospace';
  ctx.fillText('AIO LIQUID', 128, 188);

  return finalizeTexture(canvas);
}

export function createPostCodeTexture(code: string, isError: boolean): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 64);
  ctx.fillStyle = '#07090d';
  ctx.fillRect(0, 0, 128, 64);

  ctx.strokeStyle = '#262d3a';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 122, 58);

  ctx.fillStyle = isError ? '#ef4444' : '#22c55e';
  ctx.font = 'bold 42px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(code, 64, 34);

  return finalizeTexture(canvas);
}

export function createFloorGridTexture(theme: 'dark' | 'light' = 'dark'): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 1024);
  const isLight = theme === 'light';

  ctx.fillStyle = isLight ? '#e4e9f0' : '#13161b';
  ctx.fillRect(0, 0, 1024, 1024);

  const grad = ctx.createRadialGradient(512, 512, 40, 512, 512, 500);
  if (isLight) {
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
    grad.addColorStop(0.6, 'rgba(232, 238, 246, 0.35)');
    grad.addColorStop(1, 'rgba(228, 233, 240, 0)');
  } else {
    grad.addColorStop(0, 'rgba(42, 48, 60, 0.45)');
    grad.addColorStop(0.6, 'rgba(22, 26, 33, 0.22)');
    grad.addColorStop(1, 'rgba(19, 22, 27, 0)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 1024);

  ctx.strokeStyle = isLight ? 'rgba(71, 85, 105, 0.11)' : 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 1024; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }

  ctx.strokeStyle = isLight ? 'rgba(37, 99, 235, 0.14)' : 'rgba(59, 130, 246, 0.13)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 1024; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }

  return finalizeTexture(canvas);
}
