import * as THREE from 'three';
import { BuiltPart, FanSpinner, tagComponent } from './geometryBuilders';
import {
  createBatteryLabelTexture,
  createChargerLabelTexture,
  createKeyboardDeckTexture,
  createLaptopMoboTexture,
  createLaptopScreenTexture,
} from './laptopTextures';
import { createBrushedMetalTexture, createStorageLabelTexture } from './textures';

/**
 * Helper to get physical laptop footprint dimensions from chassis variant.
 */
export function getLaptopChassisDims(chassisVariant: string) {
  if (chassisVariant === 'lap_slim') {
    return { W: 4.15, D: 2.86, baseH: 0.26, lidH: 2.55, isGamer: false, metalHex: '#6c7584' };
  }
  if (chassisVariant === 'lap_gamer') {
    return { W: 4.65, D: 3.18, baseH: 0.42, lidH: 2.82, isGamer: true, metalHex: '#1b2029' };
  }
  return { W: 4.42, D: 3.02, baseH: 0.33, lidH: 2.68, isGamer: false, metalHex: '#2e3542' };
}

const BASE_FLOOR_Y = -2.38;
const BASE_CENTER_Z = 0.25;
const MOBO_Y = -2.30;

function createPowerCord(points: THREE.Vector3[], radius: number): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 24, radius, 8, false),
    new THREE.MeshStandardMaterial({ color: 0x151820, roughness: 0.85 })
  );
  mesh.castShadow = true;
  mesh.userData.excludeFromBounds = true;
  return mesh;
}

/**
 * Centrifugal radial laptop blower fan (spins around local Y axis!).
 */
function createRadialBlower(radius: number, height: number, isPro: boolean): { group: THREE.Group; rotor: THREE.Group } {
  const group = new THREE.Group();
  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x171b23,
    metalness: 0.55,
    roughness: 0.42,
  });

  // Outer blower scroll casing
  const outerRing = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 1.03, height, 28, 1, true),
    housingMat
  );
  const topLip = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.68, radius * 1.02, 28),
    housingMat
  );
  topLip.rotation.x = -Math.PI / 2;
  topLip.position.y = height / 2;
  const botPlate = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.02, radius * 1.02, 0.015, 28),
    housingMat
  );
  botPlate.position.y = -height / 2;
  group.add(outerRing, topLip, botPlate);

  // High-density thin radial blower impeller blades (spins around Y)
  const rotor = new THREE.Group();
  const bladeMat = new THREE.MeshStandardMaterial({
    color: isPro ? 0x94a3b8 : 0x2c3444,
    metalness: isPro ? 0.85 : 0.35,
    roughness: 0.3,
  });
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.32, radius * 0.32, height * 0.72, 18),
    bladeMat
  );
  rotor.add(hub);

  const bladeCount = isPro ? 22 : 16;
  const bladeGeo = new THREE.BoxGeometry(radius * 0.58, height * 0.62, 0.014);
  for (let i = 0; i < bladeCount; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (i / bladeCount) * Math.PI * 2;
    const b = new THREE.Mesh(bladeGeo, bladeMat);
    b.position.x = radius * 0.58;
    b.rotation.y = 0.34;
    pivot.add(b);
    rotor.add(pivot);
  }

  group.add(rotor);
  return { group, rotor };
}

/* ============================================================================
   1. LAPTOP CHASSIS + DISPLAY LID + INTERNAL MAINBOARD + KEYBOARD DECK
   ============================================================================ */
export function buildLaptopChassisAssembly(
  variant: string,
  screenHz: number,
  tempC: number,
  batteryHours: number,
  totalWatts: number
): BuiltPart {
  const group = new THREE.Group();
  const { W, D, baseH, lidH, isGamer, metalHex } = getLaptopChassisDims(variant);

  const aluMat = new THREE.MeshStandardMaterial({
    map: createBrushedMetalTexture(metalHex, 0.07),
    metalness: 0.72,
    roughness: 0.34,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: isGamer ? 0x13171f : 0x475161,
    metalness: 0.78,
    roughness: 0.3,
  });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x0b0d11, roughness: 0.92 });

  // --- SubGroup A: Bottom Aluminum Shell + Rubber Bar Feet + Side Ports ---
  const bottomShellGroup = new THREE.Group();
  const bottomPlate = new THREE.Mesh(new THREE.BoxGeometry(W, 0.045, D), aluMat);
  bottomPlate.position.set(0, BASE_FLOOR_Y + 0.025, BASE_CENTER_Z);
  bottomShellGroup.add(bottomPlate);

  // Rear & Front long rubber anti-slip feet bars lifting laptop slightly for bottom intake
  const footRear = new THREE.Mesh(new THREE.BoxGeometry(W * 0.78, 0.038, 0.12), rubberMat);
  footRear.position.set(0, BASE_FLOOR_Y - 0.015, BASE_CENTER_Z - D / 2 + 0.24);
  const footFront = footRear.clone();
  footFront.position.z = BASE_CENTER_Z + D / 2 - 0.24;
  bottomShellGroup.add(footRear, footFront);

  // Perimeter chassis side walls (left, right, front, rear exhaust bezel)
  const wallH = baseH - 0.05;
  const wallY = BASE_FLOOR_Y + 0.045 + wallH / 2;
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.08, wallH, D), aluMat);
  sideL.position.set(-W / 2 + 0.04, wallY, BASE_CENTER_Z);
  const sideR = sideL.clone();
  sideR.position.x = W / 2 - 0.04;
  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(W - 0.16, wallH, 0.08), aluMat);
  frontLip.position.set(0, wallY, BASE_CENTER_Z + D / 2 - 0.04);
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(W - 0.16, wallH, 0.10), trimMat);
  rearWall.position.set(0, wallY, BASE_CENTER_Z - D / 2 + 0.05);
  bottomShellGroup.add(sideL, sideR, frontLip, rearWall);

  // Side I/O Ports (Left: USB-C power + HDMI + Audio | Right: 2x USB-A)
  const portDark = new THREE.MeshStandardMaterial({ color: 0x090c11, roughness: 0.6 });
  for (const pz of [-0.55, -0.25, 0.08]) {
    const portL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.16), portDark);
    portL.position.set(-W / 2 + 0.03, wallY, pz);
    bottomShellGroup.add(portL);
  }
  for (const pz of [-0.35, 0.02]) {
    const portR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.065, 0.18), portDark);
    portR.position.set(W / 2 - 0.03, wallY, pz);
    bottomShellGroup.add(portR);
  }

  // Rear Exhaust Vent Fin Grille slots (more prominent on Balanced / Gamer chassis)
  const ventCount = isGamer ? 16 : 10;
  for (let i = 0; i < ventCount; i++) {
    const vx = -W * 0.36 + (i / (ventCount - 1)) * (W * 0.72);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.025, wallH * 0.62, 0.12), portDark);
    fin.position.set(vx, wallY, BASE_CENTER_Z - D / 2 + 0.03);
    bottomShellGroup.add(fin);
  }

  group.add(bottomShellGroup);

  // --- Stationary Internal Laptop Mainboard PCB (Anchor inside chassis!) ---
  const moboTex = createLaptopMoboTexture();
  const moboTopMat = new THREE.MeshStandardMaterial({
    map: moboTex,
    roughness: 0.45,
    metalness: 0.25,
  });
  const moboEdgeMat = new THREE.MeshStandardMaterial({ color: 0x0e1520, roughness: 0.7 });
  const moboW = W - 0.36;
  const moboD = D * 0.50;
  const moboZ = BASE_CENTER_Z - D * 0.20;

  const mobo = new THREE.Mesh(
    new THREE.BoxGeometry(moboW, 0.038, moboD),
    [moboEdgeMat, moboEdgeMat, moboTopMat, moboEdgeMat, moboEdgeMat, moboEdgeMat]
  );
  mobo.position.set(0, MOBO_Y, moboZ);
  group.add(mobo);

  // Small M.2 Wi-Fi 6E card on far-left edge of motherboard
  const wifiCard = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.03, 0.42),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.4 })
  );
  wifiCard.position.set(-moboW / 2 + 0.26, MOBO_Y + 0.03, moboZ + 0.42);
  group.add(wifiCard);

  // --- SubGroup B: Semi-Transparent Inspection Keyboard Deck (toggled via 'Cubierta' button) ---
  const topDeckGroup = new THREE.Group();
  const deckTex = createKeyboardDeckTexture(isGamer);
  const deckMat = new THREE.MeshPhysicalMaterial({
    map: deckTex,
    transparent: true,
    opacity: 0.28,
    roughness: 0.22,
    metalness: 0.25,
    clearcoat: 0.6,
    depthWrite: false,
  });
  const topDeck = new THREE.Mesh(new THREE.BoxGeometry(W - 0.04, 0.028, D - 0.04), deckMat);
  topDeck.position.set(0, BASE_FLOOR_Y + baseH, BASE_CENTER_Z);
  topDeck.castShadow = false;
  topDeckGroup.add(topDeck);

  // Crisp perimeter aluminum rim around keyboard deck
  const deckRimF = new THREE.Mesh(new THREE.BoxGeometry(W, 0.03, 0.06), trimMat);
  deckRimF.position.set(0, BASE_FLOOR_Y + baseH, BASE_CENTER_Z + D / 2 - 0.03);
  const deckRimB = deckRimF.clone();
  deckRimB.position.z = BASE_CENTER_Z - D / 2 + 0.03;
  topDeckGroup.add(deckRimF, deckRimB);

  group.add(topDeckGroup);

  // --- SubGroup C: Hinged Display Lid with Live Screen ---
  const lidGroup = new THREE.Group();
  const hingeY = BASE_FLOOR_Y + baseH + 0.02;
  const hingeZ = BASE_CENTER_Z - D / 2 + 0.14;

  // Dual machined hinge barrels
  for (const hx of [-W * 0.30, W * 0.30]) {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.56, 16), trimMat);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(hx, hingeY, hingeZ);
    lidGroup.add(barrel);
  }

  // Angled Screen Pivot tilted cleanly open at ~108 degrees
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, hingeY, hingeZ);
  lidPivot.rotation.x = -0.30;

  const lidBack = new THREE.Mesh(new THREE.BoxGeometry(W, lidH, 0.065), aluMat);
  lidBack.position.set(0, lidH / 2 + 0.04, -0.02);
  lidPivot.add(lidBack);

  // Thin black screen bezel frame
  const bezel = new THREE.Mesh(
    new THREE.BoxGeometry(W - 0.06, lidH - 0.06, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x0b0e14, roughness: 0.35 })
  );
  bezel.position.set(0, lidH / 2 + 0.04, 0.015);
  lidPivot.add(bezel);

  // Live glowing display panel
  const screenTex = createLaptopScreenTexture(screenHz, tempC, batteryHours, totalWatts);
  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.24, lidH - 0.26),
    new THREE.MeshBasicMaterial({ map: screenTex })
  );
  screenMesh.position.set(0, lidH / 2 + 0.06, 0.028);
  lidPivot.add(screenMesh);

  // Webcam dot top-center of bezel
  const cam = new THREE.Mesh(
    new THREE.CircleGeometry(0.026, 12),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  cam.position.set(0, lidH - 0.02, 0.029);
  lidPivot.add(cam);

  lidGroup.add(lidPivot);
  group.add(lidGroup);

  tagComponent(group, 'chassis');
  // Keyboard inspection deck should never block clicking internal components underneath!
  topDeckGroup.traverse((o) => {
    o.userData.ignoreRaycast = true;
  });

  return {
    group,
    fans: [],
    cables: [],
    subGroups: {
      bottomShell: bottomShellGroup,
      glassPanel: topDeckGroup,
      displayLid: lidGroup,
    },
    basePos: new THREE.Vector3(0, 0, 0),
    explodeOffset: new THREE.Vector3(0, 0, 0),
  };
}

/* ============================================================================
   2. MOBILE CPU (Exposed Bare Mirror Silicon Die on BGA Substrate!)
   ============================================================================ */
export function buildLaptopCpuAssembly(variant: string): BuiltPart {
  const group = new THREE.Group();
  const cx = -0.58;
  const cy = MOBO_Y + 0.032;
  const cz = -0.40;

  const isHx = variant === 'lap_hx';
  const isHs = variant === 'lap_hs';
  const subW = isHx ? 0.62 : isHs ? 0.54 : 0.46;
  const subD = isHx ? 0.52 : 0.44;

  // Teal BGA organic substrate
  const substrate = new THREE.Mesh(
    new THREE.BoxGeometry(subW, 0.024, subD),
    new THREE.MeshStandardMaterial({ color: 0x125447, roughness: 0.42, metalness: 0.28 })
  );
  substrate.position.set(cx, cy, cz);
  group.add(substrate);

  // Bare mirror-finish exposed silicon CPU die (authentic laptop direct-die engineering!)
  const dieMat = new THREE.MeshStandardMaterial({
    color: 0x3b485e,
    metalness: 0.96,
    roughness: 0.12,
  });
  const die = new THREE.Mesh(
    new THREE.BoxGeometry(subW * 0.58, 0.034, subD * 0.46),
    dieMat
  );
  die.position.set(cx, cy + 0.022, cz);
  group.add(die);

  // Tiny perimeter MLCC gold capacitors around bare die
  const capMat = new THREE.MeshStandardMaterial({ color: 0xd9a438, metalness: 0.88, roughness: 0.22 });
  for (let i = -2; i <= 2; i++) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.015, 0.02), capMat);
    cap.position.set(cx + i * (subW * 0.16), cy + 0.018, cz + subD * 0.36);
    const cap2 = cap.clone();
    cap2.position.z = cz - subD * 0.36;
    group.add(cap, cap2);
  }

  // Surrounding VRM power chokes next to CPU
  const vrmMat = new THREE.MeshStandardMaterial({ color: 0x262c38, metalness: 0.65, roughness: 0.38 });
  const phases = isHx ? 5 : isHs ? 4 : 3;
  for (let i = 0; i < phases; i++) {
    const choke = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.045, 0.085), vrmMat);
    choke.position.set(cx - subW / 2 - 0.11, cy + 0.015, cz - 0.20 + i * 0.105);
    group.add(choke);
  }

  tagComponent(group, 'cpu');

  return {
    group,
    fans: [],
    cables: [],
    basePos: new THREE.Vector3(0, 0, 0),
    explodeOffset: new THREE.Vector3(-0.12, 0.42, 0),
    guideStart: new THREE.Vector3(cx, cy, cz),
    guideEnd: new THREE.Vector3(cx - 0.12, cy + 0.42, cz),
  };
}

/* ============================================================================
   3. MOBILE GPU (Empty iGPU Pad vs. Dedicated BGA Die + GDDR6 VRAM Chips)
   ============================================================================ */
export function buildLaptopGpuAssembly(variant: string): BuiltPart {
  const group = new THREE.Group();
  const gx = 0.58;
  const gy = MOBO_Y + 0.032;
  const gz = -0.40;

  if (variant === 'lap_igpu') {
    // Empty silkscreen footprint showing space saved without dedicated GPU!
    const padGeo = new THREE.BoxGeometry(0.76, 0.03, 0.62);
    const padMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
    });
    const ghost = new THREE.Mesh(padGeo, padMat);
    ghost.position.set(gx, gy + 0.01, gz);
    ghost.castShadow = false;
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(padGeo),
      new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.55 })
    );
    edges.position.copy(ghost.position);
    group.add(ghost, edges);

    tagComponent(group, 'gpu');
    return {
      group,
      fans: [],
      cables: [],
      basePos: new THREE.Vector3(0, 0, 0),
      explodeOffset: new THREE.Vector3(0.12, 0.35, 0),
      guideStart: new THREE.Vector3(gx, gy, gz),
      guideEnd: new THREE.Vector3(gx + 0.12, gy + 0.35, gz),
    };
  }

  const isHigh = variant === 'lap_gpu_high';
  const subW = isHigh ? 0.64 : 0.52;
  const subD = isHigh ? 0.64 : 0.52;

  // Dedicated GPU BGA package + mirror silicon die
  const substrate = new THREE.Mesh(
    new THREE.BoxGeometry(subW, 0.026, subD),
    new THREE.MeshStandardMaterial({ color: 0x164e3f, roughness: 0.42, metalness: 0.28 })
  );
  substrate.position.set(gx, gy, gz);
  const die = new THREE.Mesh(
    new THREE.BoxGeometry(subW * 0.56, 0.036, subD * 0.56),
    new THREE.MeshStandardMaterial({ color: 0x45536b, metalness: 0.96, roughness: 0.11 })
  );
  die.position.set(gx, gy + 0.024, gz);
  group.add(substrate, die);

  // Surrounding GDDR6 VRAM IC chips (4 on Mid, 6 on High!)
  const vramMat = new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.35, metalness: 0.25 });
  const vramPositions: [number, number][] = isHigh
    ? [
        [-0.44, -0.18],
        [-0.44, 0.18],
        [0.44, -0.18],
        [0.44, 0.18],
        [-0.18, -0.44],
        [0.18, -0.44],
      ]
    : [
        [-0.38, 0],
        [0.38, 0],
        [-0.16, -0.38],
        [0.16, -0.38],
      ];
  for (const [dx, dz] of vramPositions) {
    const vram = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.032, 0.18), vramMat);
    vram.position.set(gx + dx, gy + 0.015, gz + dz);
    group.add(vram);
  }

  // Extra GPU VRM phases on right flank
  const chokeMat = new THREE.MeshStandardMaterial({ color: 0x2a313e, metalness: 0.7, roughness: 0.35 });
  const chokeCount = isHigh ? 6 : 4;
  for (let i = 0; i < chokeCount; i++) {
    const ch = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.048, 0.085), chokeMat);
    ch.position.set(gx + 0.62, gy + 0.02, gz - 0.28 + i * 0.11);
    group.add(ch);
  }

  tagComponent(group, 'gpu');

  return {
    group,
    fans: [],
    cables: [],
    basePos: new THREE.Vector3(0, 0, 0),
    explodeOffset: new THREE.Vector3(0.15, 0.42, 0),
    guideStart: new THREE.Vector3(gx, gy, gz),
    guideEnd: new THREE.Vector3(gx + 0.15, gy + 0.42, gz),
  };
}

/* ============================================================================
   4. LAPTOP RAM (Soldered LPDDR5 Chips vs. Horizontal SO-DIMM Modules!)
   ============================================================================ */
export function buildLaptopRamAssembly(variant: string): BuiltPart {
  const group = new THREE.Group();
  const rx = -0.68;
  const ry = MOBO_Y + 0.036;
  const rz = 0.24;

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9a438, metalness: 0.92, roughness: 0.2 });
  const clipMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b2, metalness: 0.88, roughness: 0.24 });

  if (variant === 'lap_ram_soldered') {
    // 4 Low-profile soldered LPDDR5 BGA packages directly on motherboard (no slots!)
    const chipMat = new THREE.MeshStandardMaterial({ color: 0x12161f, roughness: 0.35, metalness: 0.25 });
    for (let i = 0; i < 4; i++) {
      const chip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.028, 0.28), chipMat);
      chip.position.set(rx - 0.42 + i * 0.28, ry, rz);
      group.add(chip);
    }
  } else {
    // Dual horizontal SO-DIMM modules clipped into metallic retention arms
    const is32 = variant === 'lap_ram_32';
    const pcbMat = new THREE.MeshStandardMaterial({
      color: is32 ? 0x141821 : 0x164e38,
      roughness: 0.45,
      metalness: 0.25,
    });
    const icMat = new THREE.MeshStandardMaterial({ color: 0x0e1118, roughness: 0.35 });

    for (let idx = 0; idx < 2; idx++) {
      const sz = rz - 0.16 + idx * 0.34;
      const stick = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.028, 0.28), pcbMat);
      stick.position.set(rx, ry + 0.015, sz);
      const pins = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.032, 0.04), goldMat);
      pins.position.set(rx, ry + 0.015, sz - 0.13);
      // Left & right spring metal clips
      const clipL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.24), clipMat);
      clipL.position.set(rx - 0.58, ry + 0.018, sz);
      const clipR = clipL.clone();
      clipR.position.x = rx + 0.58;
      group.add(stick, pins, clipL, clipR);

      // 4 visible DRAM ICs on each SO-DIMM
      for (let c = 0; c < 4; c++) {
        const ic = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.036, 0.15), icMat);
        ic.position.set(rx - 0.36 + c * 0.24, ry + 0.02, sz + 0.02);
        group.add(ic);
      }
    }
  }

  tagComponent(group, 'ram');

  return {
    group,
    fans: [],
    cables: [],
    basePos: new THREE.Vector3(0, 0, 0),
    explodeOffset: new THREE.Vector3(-0.18, 0.65, 0.22),
    guideStart: new THREE.Vector3(rx, ry, rz),
    guideEnd: new THREE.Vector3(rx - 0.18, ry + 0.65, rz + 0.22),
  };
}

/* ============================================================================
   5. LAPTOP NVMe M.2 STORAGE (1 Slot / Copper Foil / Dual M.2 Slots)
   ============================================================================ */
export function buildLaptopStorageAssembly(variant: string): BuiltPart {
  const group = new THREE.Group();
  const sx = 0.88;
  const sy = MOBO_Y + 0.036;
  const sz = 0.22;

  const isDual = variant === 'lap_ssd_dual';
  const hasCopper = variant === 'lap_ssd_copper' || isDual;

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9a438, metalness: 0.92, roughness: 0.2 });
  const screwMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ee, metalness: 0.9, roughness: 0.2 });

  const count = isDual ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const zPos = isDual ? sz - 0.16 + i * 0.34 : sz;
    const labelTex = createStorageLabelTexture(
      isDual ? `NVMe #${i + 1}` : hasCopper ? 'NVMe 1TB' : 'NVMe 256G',
      hasCopper ? 'PCIe GEN4' : 'PCIe GEN3',
      hasCopper ? '#d97736' : '#38bdf8',
      '#141a24'
    );
    const topMat = new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.35,
      metalness: hasCopper ? 0.55 : 0.25,
    });
    const sideMat = new THREE.MeshStandardMaterial({
      color: hasCopper ? 0xb45c26 : 0x162235,
      metalness: hasCopper ? 0.85 : 0.3,
      roughness: 0.32,
    });

    const ssd = new THREE.Mesh(
      new THREE.BoxGeometry(1.06, hasCopper ? 0.042 : 0.028, 0.25),
      [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]
    );
    ssd.position.set(sx, sy + 0.015, zPos);

    const pins = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.032, 0.21), goldMat);
    pins.position.set(sx - 0.54, sy + 0.014, zPos);

    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.04, 12), screwMat);
    screw.position.set(sx + 0.54, sy + 0.016, zPos);
    group.add(ssd, pins, screw);
  }

  tagComponent(group, 'storage');

  return {
    group,
    fans: [],
    cables: [],
    basePos: new THREE.Vector3(0, 0, 0),
    explodeOffset: new THREE.Vector3(0.24, 0.68, 0.22),
    guideStart: new THREE.Vector3(sx, sy, sz),
    guideEnd: new THREE.Vector3(sx + 0.24, sy + 0.68, sz + 0.22),
  };
}

/* ============================================================================
   6. LAPTOP COOLING SYSTEM (Radial Blowers + Flat Copper Heatpipes / Vapor Chamber)
   ============================================================================ */
export function buildLaptopCoolingAssembly(variant: string, isHot: boolean): BuiltPart {
  const group = new THREE.Group();
  const fans: FanSpinner[] = [];

  const yPipe = MOBO_Y + 0.095;
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xd97736,
    emissive: isHot ? 0x7f1d1d : 0x000000,
    emissiveIntensity: isHot ? 0.35 : 0,
    metalness: 0.92,
    roughness: 0.22,
  });
  const finStackMat = new THREE.MeshStandardMaterial({
    color: 0x2b3240,
    metalness: 0.82,
    roughness: 0.32,
  });

  if (variant === 'lap_cool_single') {
    // 1 Left Radial Blower + 1 Flat Copper Heatpipe to Rear Fin Array
    const blower = createRadialBlower(0.42, 0.13, false);
    blower.group.position.set(-1.46, yPipe, -0.58);
    group.add(blower.group);
    fans.push({ object: blower.rotor, axis: 'y', direction: 1, baseRpm: 1.35 });

    // CPU Coldplate
    const coldCpu = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.04, 0.44), copperMat);
    coldCpu.position.set(-0.58, yPipe - 0.01, -0.40);
    group.add(coldCpu);

    // Single flat copper heatpipe curving to rear-left exhaust fins
    const pipeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.55, yPipe + 0.015, -0.40),
      new THREE.Vector3(-1.05, yPipe + 0.015, -0.48),
      new THREE.Vector3(-1.38, yPipe + 0.015, -0.96),
      new THREE.Vector3(-1.68, yPipe + 0.015, -1.04),
    ]);
    const pipe = new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 22, 0.042, 8, false), copperMat);
    pipe.scale.set(1, 0.52, 1); // flattened heatpipe profile!
    pipe.position.y = yPipe * (1 - 0.52);
    group.add(pipe);

    // Exhaust fin stack behind left blower
    const fins = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.11, 0.16), finStackMat);
    fins.position.set(-1.35, yPipe, -1.04);
    group.add(fins);
  } else if (variant === 'lap_cool_dual') {
    // 2 Symmetrical Radial Blowers + 3 Shared Bent Flat Copper Heatpipes!
    for (const bx of [-1.52, 1.52]) {
      const blower = createRadialBlower(0.45, 0.145, false);
      blower.group.position.set(bx, yPipe, -0.60);
      group.add(blower.group);
      fans.push({ object: blower.rotor, axis: 'y', direction: bx < 0 ? 1 : -1, baseRpm: 1.05 });

      const fins = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.125, 0.17), finStackMat);
      fins.position.set(bx * 0.88, yPipe, -1.08);
      group.add(fins);
    }

    // CPU & GPU Copper Coldplates
    const coldCpu = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.045, 0.48), copperMat);
    coldCpu.position.set(-0.58, yPipe - 0.01, -0.40);
    const coldGpu = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.045, 0.64), copperMat);
    coldGpu.position.set(0.58, yPipe - 0.01, -0.40);
    group.add(coldCpu, coldGpu);

    // 3 Bent Copper Heatpipes bridging CPU + GPU out to BOTH rear exhaust stacks!
    const pipeDefs: [number, number][][] = [
      [
        [-1.68, -1.06],
        [-1.08, -0.96],
        [-0.58, -0.44],
        [0.58, -0.44],
        [1.08, -0.96],
        [1.68, -1.06],
      ],
      [
        [-1.55, -1.06],
        [-0.95, -0.78],
        [-0.58, -0.32],
        [0.58, -0.32],
        [0.95, -0.78],
        [1.55, -1.06],
      ],
      [
        [-0.64, -0.56],
        [0.0, -0.74],
        [0.58, -0.56],
        [1.22, -0.98],
        [1.76, -1.06],
      ],
    ];
    for (const pts of pipeDefs) {
      const curve = new THREE.CatmullRomCurve3(
        pts.map(([x, z]) => new THREE.Vector3(x, yPipe + 0.02, z))
      );
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.042, 8, false), copperMat);
      group.add(mesh);
    }
  } else {
    // Full-Span Stamped Copper Vapor Chamber + 2 High-Pressure Metal-Blade Pro Blowers!
    for (const bx of [-1.58, 1.58]) {
      const blower = createRadialBlower(0.49, 0.16, true);
      blower.group.position.set(bx, yPipe, -0.60);
      group.add(blower.group);
      fans.push({ object: blower.rotor, axis: 'y', direction: bx < 0 ? 1 : -1, baseRpm: 0.92 });

      // Rear + Side exhaust fin arrays
      const rearFin = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.14, 0.18), finStackMat);
      rearFin.position.set(bx * 0.88, yPipe, -1.12);
      const sideFin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.13, 0.68), finStackMat);
      sideFin.position.set(bx < 0 ? -2.06 : 2.06, yPipe, -0.58);
      group.add(rearFin, sideFin);
    }

    // Wide Stamped Copper Vapor Chamber plate unifying CPU + GPU + VRAM!
    const vcMat = new THREE.MeshStandardMaterial({
      map: createBrushedMetalTexture('#c86b32', 0.08),
      emissive: isHot ? 0x7f1d1d : 0x000000,
      emissiveIntensity: isHot ? 0.3 : 0,
      metalness: 0.92,
      roughness: 0.24,
    });
    const vcCenter = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.055, 0.92), vcMat);
    vcCenter.position.set(0, yPipe, -0.44);
    const vcRearBridge = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.045, 0.32), vcMat);
    vcRearBridge.position.set(0, yPipe + 0.01, -0.96);
    group.add(vcCenter, vcRearBridge);
  }

  tagComponent(group, 'cooling');

  return {
    group,
    fans,
    cables: [],
    basePos: new THREE.Vector3(0, 0, 0),
    explodeOffset: new THREE.Vector3(0, 0.96, -0.15),
    guideStart: new THREE.Vector3(0, yPipe, -0.52),
    guideEnd: new THREE.Vector3(0, yPipe + 0.96, -0.67),
  };
}

/* ============================================================================
   7. LAPTOP BATTERY PACK (45/75/99 Wh) + EXTERNAL CHARGER BRICK (65/140/240 W)
   ============================================================================ */
export function buildLaptopBatteryAssembly(variant: string, chassisVariant: string): BuiltPart {
  const group = new THREE.Group();
  const cables: THREE.Object3D[] = [];
  const { W } = getLaptopChassisDims(chassisVariant);

  const cfgMap: Record<
    string,
    {
      batW: number;
      batH: number;
      whText: string;
      cellsText: string;
      accent: string;
      brickW: number;
      brickH: number;
      brickD: number;
      wText: string;
      cSub: string;
    }
  > = {
    lap_bat_45: {
      batW: 2.35,
      batH: 0.11,
      whText: '45 Wh',
      cellsText: '3 CELDAS · LIGERA',
      accent: '#94a3b8',
      brickW: 0.48,
      brickH: 0.44,
      brickD: 0.48,
      wText: '65W',
      cSub: 'USB-C GaN',
    },
    lap_bat_75: {
      batW: 3.15,
      batH: 0.135,
      whText: '75 Wh',
      cellsText: '4 CELDAS · JORNADA',
      accent: '#38bdf8',
      brickW: 0.72,
      brickH: 0.34,
      brickD: 0.68,
      wText: '140W',
      cSub: 'GaN PRO',
    },
    lap_bat_99: {
      batW: 3.65,
      batH: 0.17,
      whText: '99 Wh',
      cellsText: '6 CELDAS · MÁX. VUELO',
      accent: '#22c55e',
      brickW: 1.12,
      brickH: 0.38,
      brickD: 0.92,
      wText: '280W',
      cSub: 'BLOQUE GAMER',
    },
  };
  const cfg = cfgMap[variant] ?? cfgMap.lap_bat_75;

  // Internal Multi-Cell Lithium-Ion Battery filling front palmrest bay!
  const batY = BASE_FLOOR_Y + 0.06 + cfg.batH / 2;
  const batZ = 1.08;
  const batLabelTex = createBatteryLabelTexture(cfg.whText, cfg.cellsText, cfg.accent);
  const batTopMat = new THREE.MeshStandardMaterial({
    map: batLabelTex,
    roughness: 0.42,
    metalness: 0.2,
  });
  const batSideMat = new THREE.MeshStandardMaterial({
    color: 0x101319,
    roughness: 0.55,
    metalness: 0.18,
  });

  const batPack = new THREE.Mesh(
    new THREE.BoxGeometry(cfg.batW, cfg.batH, 0.92),
    [batSideMat, batSideMat, batTopMat, batSideMat, batSideMat, batSideMat]
  );
  batPack.position.set(0, batY, batZ);
  group.add(batPack);

  // External Power Charger Brick resting on the studio mat to the left of the laptop!
  const brickX = -W / 2 - 0.92;
  const brickY = -2.42 + cfg.brickH / 2;
  const brickZ = -0.35;
  const chargerTex = createChargerLabelTexture(cfg.wText, cfg.cSub, cfg.accent);
  const chargerTopMat = new THREE.MeshStandardMaterial({
    map: chargerTex,
    roughness: 0.38,
    metalness: 0.25,
  });
  const brick = new THREE.Mesh(
    new THREE.BoxGeometry(cfg.brickW, cfg.brickH, cfg.brickD),
    [batSideMat, batSideMat, chargerTopMat, batSideMat, batSideMat, batSideMat]
  );
  brick.position.set(brickX, brickY, brickZ);
  group.add(brick);

  // Braided charging cord running cleanly from external charger into laptop's left power port
  const cord = createPowerCord(
    [
      new THREE.Vector3(brickX + cfg.brickW / 2, brickY, brickZ),
      new THREE.Vector3(brickX + cfg.brickW / 2 + 0.26, -2.35, brickZ - 0.08),
      new THREE.Vector3(-W / 2 - 0.18, -2.28, -0.52),
      new THREE.Vector3(-W / 2 + 0.02, -2.24, -0.55),
    ],
    0.026
  );
  group.add(cord);
  cables.push(cord);

  tagComponent(group, 'battery');

  return {
    group,
    fans: [],
    cables,
    basePos: new THREE.Vector3(0, 0, 0),
    explodeOffset: new THREE.Vector3(0, 0.22, 1.12),
    guideStart: new THREE.Vector3(0, batY, batZ),
    guideEnd: new THREE.Vector3(0, batY + 0.22, batZ + 1.12),
  };
}
