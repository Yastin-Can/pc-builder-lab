import * as THREE from 'three';
import { ComponentCategoryId } from '../types/hardware';
import {
  createAioScreenTexture,
  createBrushedMetalTexture,
  createCpuIhsTexture,
  createGpuBackplateTexture,
  createMeshTexture,
  createPcbTexture,
  createPostCodeTexture,
  createPsuLabelTexture,
  createStorageLabelTexture,
} from './textures';

export interface FanSpinner {
  object: THREE.Object3D;
  axis: 'x' | 'y' | 'z';
  direction: number;
  baseRpm: number;
}

export interface BuiltPart {
  group: THREE.Group;
  fans: FanSpinner[];
  cables: THREE.Object3D[];
  subGroups?: Record<string, THREE.Object3D>;
  basePos: THREE.Vector3;
  explodeOffset: THREE.Vector3;
  guideStart?: THREE.Vector3;
  guideEnd?: THREE.Vector3;
}

export function tagComponent(root: THREE.Object3D, id: ComponentCategoryId): void {
  root.userData.componentId = id;
  root.traverse((obj) => {
    obj.userData.componentId = id;
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
}

function createCable(
  points: THREE.Vector3[],
  radius: number,
  color: number,
  tubularSegments = 26
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, 8, false);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.82,
    metalness: 0.1,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.userData.excludeFromBounds = true;
  return mesh;
}

/**
 * Multi-strand combed braided power cable (looks like real sleeved ATX/PCIe cables with cable combs).
 */
function createCombedCable(
  points: THREE.Vector3[],
  strands: number,
  strandRadius: number,
  spacing: number,
  spreadAxis: 'x' | 'y' | 'z',
  color: number
): THREE.Group {
  const group = new THREE.Group();
  const baseCurve = new THREE.CatmullRomCurve3(points);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.84,
    metalness: 0.12,
  });

  for (let i = 0; i < strands; i++) {
    const offset = (i - (strands - 1) / 2) * spacing;
    const shifted = points.map((p) => {
      const v = p.clone();
      v[spreadAxis] += offset;
      return v;
    });
    const curve = new THREE.CatmullRomCurve3(shifted);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 24, strandRadius, 7, false),
      mat
    );
    tube.castShadow = true;
    tube.userData.excludeFromBounds = true;
    group.add(tube);
  }

  // 2 Crisp plastic cable combs along the bundle
  const combMat = new THREE.MeshStandardMaterial({
    color: 0x0b0e13,
    roughness: 0.45,
    metalness: 0.25,
  });
  const combSpan = strands * spacing + strandRadius * 2;
  for (const t of [0.32, 0.68]) {
    const pos = baseCurve.getPointAt(t);
    const tan = baseCurve.getTangentAt(t);
    const comb = new THREE.Mesh(
      new THREE.BoxGeometry(
        spreadAxis === 'x' ? combSpan : strandRadius * 3.2,
        spreadAxis === 'y' ? combSpan : strandRadius * 3.2,
        spreadAxis === 'z' ? combSpan : strandRadius * 3.2
      ),
      combMat
    );
    comb.position.copy(pos);
    comb.lookAt(pos.clone().add(tan));
    comb.userData.excludeFromBounds = true;
    group.add(comb);
  }

  return group;
}

/**
 * Builds a single curved sickle-shaped aerodynamic fan blade geometry.
 */
function createCurvedBladeGeometry(innerR: number, outerR: number, thickness: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const len = outerR - innerR;
  shape.moveTo(innerR * 0.85, -len * 0.12);
  shape.quadraticCurveTo(
    innerR + len * 0.48,
    -len * 0.24,
    outerR,
    -len * 0.04
  );
  shape.quadraticCurveTo(
    outerR + len * 0.03,
    len * 0.14,
    outerR * 0.94,
    len * 0.22
  );
  shape.quadraticCurveTo(
    innerR + len * 0.42,
    len * 0.16,
    innerR * 0.85,
    len * 0.11
  );
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 8,
  });
  geo.translate(0, 0, -thickness / 2);
  return geo;
}

/**
 * High-detail axial fan with curved 9-blade sickle impeller, rubber anti-vibration pads, and machined motor cap.
 */
export function createAxialFan(opts: {
  size: number;
  thickness?: number;
  frameColor?: number;
  bladeColor?: number;
  ringGlowColor?: number;
  blades?: number;
}): { group: THREE.Group; rotor: THREE.Group } {
  const {
    size,
    thickness = 0.16,
    frameColor = 0x161a21,
    bladeColor = 0x262d38,
    ringGlowColor,
    blades = 9,
  } = opts;

  const group = new THREE.Group();
  const half = size / 2;
  const wall = size * 0.082;

  const frameMat = new THREE.MeshStandardMaterial({
    color: frameColor,
    roughness: 0.48,
    metalness: 0.3,
  });
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d11,
    roughness: 0.92,
    metalness: 0.05,
  });

  // Outer 4 frame bars
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(size, wall, thickness), frameMat);
  topBar.position.y = half - wall / 2;
  const botBar = topBar.clone();
  botBar.position.y = -half + wall / 2;
  const leftBar = new THREE.Mesh(new THREE.BoxGeometry(wall, size - wall * 2, thickness), frameMat);
  leftBar.position.x = -half + wall / 2;
  const rightBar = leftBar.clone();
  rightBar.position.x = half - wall / 2;
  group.add(topBar, botBar, leftBar, rightBar);

  // 4 Rubber anti-vibration corner pads + metallic mounting screw heads
  const screwMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.85,
    roughness: 0.25,
  });
  const padSize = size * 0.13;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(padSize, padSize, thickness * 1.06),
        padMat
      );
      pad.position.set(sx * (half - padSize * 0.5), sy * (half - padSize * 0.5), 0);
      group.add(pad);

      const screw = new THREE.Mesh(
        new THREE.CylinderGeometry(size * 0.028, size * 0.028, thickness * 1.12, 10),
        screwMat
      );
      screw.rotation.x = Math.PI / 2;
      screw.position.set(sx * (half - padSize * 0.52), sy * (half - padSize * 0.52), 0);
      group.add(screw);
    }
  }

  // Inner circular aerodynamic cowling shroud
  const ringRadius = half - wall * 0.72;
  const ringMesh = new THREE.Mesh(
    new THREE.TorusGeometry(ringRadius, wall * 0.48, 10, 32),
    frameMat
  );
  group.add(ringMesh);

  if (ringGlowColor !== undefined) {
    const glowMat = new THREE.MeshStandardMaterial({
      color: ringGlowColor,
      emissive: ringGlowColor,
      emissiveIntensity: 0.75,
      roughness: 0.28,
    });
    const glowRing = new THREE.Mesh(
      new THREE.TorusGeometry(ringRadius * 0.96, wall * 0.14, 8, 32),
      glowMat
    );
    glowRing.position.z = thickness * 0.48;
    group.add(glowRing);
  }

  // Rear stator struts (swept 4-arm spider frame)
  const strutGeo = new THREE.BoxGeometry(size * 0.86, wall * 0.28, thickness * 0.18);
  const strut1 = new THREE.Mesh(strutGeo, frameMat);
  strut1.position.z = -thickness * 0.38;
  strut1.rotation.z = Math.PI / 4;
  const strut2 = strut1.clone();
  strut2.rotation.z = -Math.PI / 4;
  group.add(strut1, strut2);

  // Spinning rotor hub + curved 9-blade sickle impeller
  const rotor = new THREE.Group();
  const bladeMat = new THREE.MeshStandardMaterial({
    color: bladeColor,
    roughness: 0.34,
    metalness: 0.38,
  });
  const hubRadius = size * 0.19;
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(hubRadius, hubRadius * 1.04, thickness * 0.68, 22),
    bladeMat
  );
  hub.rotation.x = Math.PI / 2;
  rotor.add(hub);

  // Concentric brushed-aluminum center motor medallion
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(hubRadius * 0.62, hubRadius * 0.62, thickness * 0.74, 20),
    new THREE.MeshStandardMaterial({ color: 0x7c8798, metalness: 0.88, roughness: 0.22 })
  );
  cap.rotation.x = Math.PI / 2;
  rotor.add(cap);

  const bladeGeo = createCurvedBladeGeometry(hubRadius * 0.9, ringRadius * 0.93, thickness * 0.085);
  for (let i = 0; i < blades; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.z = (i / blades) * Math.PI * 2;
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.rotation.x = 0.52; // realistic aerodynamic pitch angle
    pivot.add(blade);
    rotor.add(pivot);
  }

  group.add(rotor);
  return { group, rotor };
}

/* ============================================================================
   1. CASE & AIRFLOW ASSEMBLY (Industrial Mid-Tower + Top I/O + Beveled Frame)
   ============================================================================ */
export function buildCaseAssembly(
  variant: string,
  hasTopAio: boolean
): BuiltPart {
  const group = new THREE.Group();
  const fans: FanSpinner[] = [];
  const cables: THREE.Object3D[] = [];

  const isClosed = variant === 'closed';
  const isPro = variant === 'pro';

  const brushedSteelTex = createBrushedMetalTexture(
    isClosed ? '#22262e' : isPro ? '#161a22' : '#1b2029',
    0.06
  );
  const steelMat = new THREE.MeshStandardMaterial({
    map: brushedSteelTex,
    roughness: isPro ? 0.4 : 0.52,
    metalness: 0.56,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: isPro ? 0x2b3342 : 0x222834,
    roughness: 0.34,
    metalness: 0.72,
  });
  const trayMat = new THREE.MeshStandardMaterial({
    color: 0x12161d,
    roughness: 0.58,
    metalness: 0.42,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d11,
    roughness: 0.92,
    metalness: 0.05,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xb8c2d0,
    metalness: 0.9,
    roughness: 0.2,
  });

  const W = 4.4;
  const H = 4.5;
  const D = 2.2;
  const thick = 0.095;

  // Bottom steel deck
  const bottom = new THREE.Mesh(new THREE.BoxGeometry(W, thick, D), steelMat);
  bottom.position.set(0, -H / 2, 0);
  group.add(bottom);

  // Top frame with magnetic recessed dust filter bay
  const topLeft = new THREE.Mesh(new THREE.BoxGeometry(W, thick, 0.34), steelMat);
  topLeft.position.set(0, H / 2, -D / 2 + 0.17);
  const topRight = topLeft.clone();
  topRight.position.z = D / 2 - 0.17;
  const topRear = new THREE.Mesh(new THREE.BoxGeometry(0.65, thick, D - 0.68), steelMat);
  topRear.position.set(-W / 2 + 0.325, H / 2, 0);
  const topFront = new THREE.Mesh(new THREE.BoxGeometry(0.65, thick, D - 0.68), steelMat);
  topFront.position.set(W / 2 - 0.325, H / 2, 0);
  group.add(topLeft, topRight, topRear, topFront);

  // Chamfered architectural top edge trim rails
  const topRailFront = new THREE.Mesh(new THREE.BoxGeometry(W + 0.04, 0.045, 0.055), trimMat);
  topRailFront.position.set(0, H / 2 + 0.03, D / 2 - 0.01);
  const topRailBack = topRailFront.clone();
  topRailBack.position.z = -D / 2 + 0.01;
  group.add(topRailFront, topRailBack);

  // Top perforated magnetic dust filter + rubber pull-tab
  const topMeshTex = createMeshTexture(isPro ? 'pro' : 'mesh', [5, 3]);
  const topFilterMat = new THREE.MeshStandardMaterial({
    map: topMeshTex,
    color: isClosed ? 0x252b36 : 0xffffff,
    roughness: 0.55,
    metalness: 0.45,
    transparent: !isClosed,
    opacity: isClosed ? 1 : 0.88,
  });
  const topVent = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.03, 1.48), topFilterMat);
  topVent.position.set(0, H / 2 + 0.04, 0);
  group.add(topVent);

  if (!isClosed) {
    // Magnetic border frame around top dust filter + rear pull tab
    const filterRim = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.038, 0.05), rubberMat);
    filterRim.position.set(0, H / 2 + 0.045, 0.74);
    const filterRim2 = filterRim.clone();
    filterRim2.position.z = -0.74;
    const pullTab = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.22), trimMat);
    pullTab.position.set(-1.58, H / 2 + 0.05, 0);
    group.add(filterRim, filterRim2, pullTab);
  }

  // ---- Top-Front Case I/O Panel (Power Button + LED ring, Reset, 2x USB-A, USB-C, Audio) ----
  const ioPlate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 1.15), rubberMat);
  ioPlate.position.set(W / 2 - 0.32, H / 2 + 0.055, 0.05);
  group.add(ioPlate);

  // Power button with subtle ring LED
  const pwrRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.068, 0.014, 8, 20),
    new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.9,
    })
  );
  pwrRing.rotation.x = Math.PI / 2;
  pwrRing.position.set(W / 2 - 0.32, H / 2 + 0.075, 0.42);
  const pwrCap = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.025, 16), chromeMat);
  pwrCap.position.set(W / 2 - 0.32, H / 2 + 0.072, 0.42);
  group.add(pwrRing, pwrCap);

  // 2x Blue USB 3.0 ports + 1x USB-C + 2x 3.5mm Audio jacks
  const usbBlue = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 });
  for (const uz of [0.15, -0.02]) {
    const portOuter = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.12), chromeMat);
    portOuter.position.set(W / 2 - 0.32, H / 2 + 0.072, uz);
    const portTongue = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.024, 0.09), usbBlue);
    portTongue.position.set(W / 2 - 0.32, H / 2 + 0.074, uz);
    group.add(portOuter, portTongue);
  }
  const usbC = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.022, 0.09), chromeMat);
  usbC.position.set(W / 2 - 0.32, H / 2 + 0.072, -0.18);
  const audio1 = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.024, 12), chromeMat);
  audio1.position.set(W / 2 - 0.32, H / 2 + 0.072, -0.32);
  const audio2 = audio1.clone();
  audio2.position.z = -0.41;
  group.add(usbC, audio1, audio2);

  // ---- Rear Chassis Wall (-X) with Exact Fan Cutout, I/O Frame & PCIe Covers ----
  const rearBackStrip = new THREE.Mesh(new THREE.BoxGeometry(thick, H, 0.34), steelMat);
  rearBackStrip.position.set(-W / 2, 0, -D / 2 + 0.17);
  const rearFrontStrip = new THREE.Mesh(new THREE.BoxGeometry(thick, H, 0.56), steelMat);
  rearFrontStrip.position.set(-W / 2, 0, D / 2 - 0.28);
  const rearTopStrip = new THREE.Mesh(new THREE.BoxGeometry(thick, 0.64, D - 0.90), steelMat);
  rearTopStrip.position.set(-W / 2, H / 2 - 0.32, -0.11);
  // Divider panel between Rear Exhaust Fan (z ≈ 0.02) and Motherboard Rear I/O (z ≈ -0.56)
  const rearIoDivider = new THREE.Mesh(new THREE.BoxGeometry(thick, 1.62, 0.16), steelMat);
  rearIoDivider.position.set(-W / 2, 0.80, -0.44);
  // Solid plate below Rear Exhaust Fan down to PCIe area
  const rearBelowFan = new THREE.Mesh(new THREE.BoxGeometry(thick, 0.56, 1.04), steelMat);
  rearBelowFan.position.set(-W / 2, 0.24, 0.04);
  const rearMidPanel = new THREE.Mesh(new THREE.BoxGeometry(thick, 1.15, D - 0.90), steelMat);
  rearMidPanel.position.set(-W / 2, -0.58, -0.11);
  const rearPsuFrame = new THREE.Mesh(new THREE.BoxGeometry(thick, 0.24, D - 0.90), steelMat);
  rearPsuFrame.position.set(-W / 2, -H / 2 + 0.12, -0.11);
  group.add(
    rearBackStrip,
    rearFrontStrip,
    rearTopStrip,
    rearIoDivider,
    rearBelowFan,
    rearMidPanel,
    rearPsuFrame
  );

  // Hex perforated rear exhaust grille right behind rear fan
  const rearGrilleMat = new THREE.MeshStandardMaterial({
    map: createMeshTexture('pro', [2, 2]),
    roughness: 0.5,
    metalness: 0.55,
    transparent: true,
    opacity: 0.92,
  });
  const rearGrille = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.08, 1.08), rearGrilleMat);
  rearGrille.position.set(-W / 2 - 0.03, 1.05, 0.02);
  group.add(rearGrille);

  // Ventilated PCIe expansion slot covers + individual knurled thumbscrews
  for (let i = 0; i < 6; i++) {
    const sy = -0.14 - i * 0.17;
    const slotBar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.11, 0.96), trimMat);
    slotBar.position.set(-W / 2 - 0.025, sy, -0.04);
    const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.06, 10), chromeMat);
    thumb.rotation.z = Math.PI / 2;
    thumb.position.set(-W / 2 - 0.055, sy, 0.42);
    group.add(slotBar, thumb);
  }

  // Front vertical structural corner pillars (+X)
  const frontRailBack = new THREE.Mesh(new THREE.BoxGeometry(0.18, H, 0.24), trimMat);
  frontRailBack.position.set(W / 2 - 0.09, 0, -D / 2 + 0.12);
  const frontRailFront = frontRailBack.clone();
  frontRailFront.position.z = D / 2 - 0.12;
  group.add(frontRailBack, frontRailFront);

  // Solid rear panel (-Z) & internal motherboard tray
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.07), steelMat);
  backPanel.position.set(0, 0, -D / 2);
  group.add(backPanel);

  const moboTray = new THREE.Mesh(new THREE.BoxGeometry(W - 0.25, H - 0.22, 0.05), trayMat);
  moboTray.position.set(0, 0, -0.84);
  group.add(moboTray);

  // Sculpted rubber cable-management grommets (vertical + top EPS pass-through)
  for (const gy of [1.22, 0.28, -0.62]) {
    const grommet = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, 0.085), rubberMat);
    grommet.position.set(0.68, gy, -0.82);
    const slit = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.44, 0.092),
      new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.95 })
    );
    slit.position.set(0.68, gy, -0.82);
    group.add(grommet, slit);
  }
  // Top CPU 8-pin EPS pass-through grommet
  const epsGrommet = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.085), rubberMat);
  epsGrommet.position.set(-1.38, 2.02, -0.82);
  group.add(epsGrommet);

  // ---- Perforated Slotted PSU Basement Shroud ----
  const shroudTopTex = createMeshTexture('shroud', [4, 2]);
  const shroudTopMat = new THREE.MeshStandardMaterial({
    map: shroudTopTex,
    roughness: 0.52,
    metalness: 0.48,
  });
  const shroudTop = new THREE.Mesh(new THREE.BoxGeometry(W - 0.22, 0.065, 1.88), shroudTopMat);
  shroudTop.position.set(-0.02, -1.23, 0.08);
  group.add(shroudTop);

  // GPU power pass-through rubber grommet right on top of the PSU shroud
  const gpuShroudGrommet = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.24), rubberMat);
  gpuShroudGrommet.position.set(-0.22, -1.23, 0.22);
  group.add(gpuShroudGrommet);

  // Shroud front viewing window divider (separating PSU bay & HDD bay)
  const shroudMidPillar = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.0, 0.075), steelMat);
  shroudMidPillar.position.set(0.18, -1.73, 0.96);
  const shroudTopLip = new THREE.Mesh(new THREE.BoxGeometry(W - 0.22, 0.11, 0.085), trimMat);
  shroudTopLip.position.set(-0.02, -1.27, 0.96);
  const shroudBotLip = new THREE.Mesh(new THREE.BoxGeometry(W - 0.22, 0.10, 0.085), trimMat);
  shroudBotLip.position.set(-0.02, -2.18, 0.96);
  group.add(shroudMidPillar, shroudTopLip, shroudBotLip);

  if (isPro) {
    // Subtle machined brushed-aluminum accent trim along PSU shroud edge
    const trimLine = new THREE.Mesh(new THREE.BoxGeometry(3.85, 0.024, 0.03), chromeMat);
    trimLine.position.set(0, -1.21, 0.985);
    group.add(trimLine);
  }

  // ---- 4 Machined Hi-Fi Style Rubberized Feet with Metallic Bevel Rings ----
  for (const fx of [-1.72, 1.72]) {
    for (const fz of [-0.74, 0.74]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.16, 20), rubberMat);
      foot.position.set(fx, -H / 2 - 0.09, fz);
      const footRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.042, 20),
        isPro ? chromeMat : trimMat
      );
      footRing.position.set(fx, -H / 2 - 0.035, fz);
      group.add(foot, footRing);
    }
  }

  // Rear Exhaust Fan (9-blade curved impeller!)
  const rearFanSize = isClosed ? 0.78 : 1.04;
  const rearFan = createAxialFan({
    size: rearFanSize,
    thickness: 0.16,
    ringGlowColor: isPro ? 0x38bdf8 : undefined,
  });
  rearFan.group.rotation.y = Math.PI / 2;
  rearFan.group.position.set(-W / 2 + 0.15, 1.05, 0.02);
  group.add(rearFan.group);
  fans.push({ object: rearFan.rotor, axis: 'z', direction: 1, baseRpm: isClosed ? 1.15 : 1.0 });

  // Top Exhaust Fans on High-Airflow Pro (when AIO is not occupying top bay)
  if (isPro && !hasTopAio) {
    for (const tx of [-0.75, 0.42]) {
      const topFan = createAxialFan({
        size: 1.04,
        thickness: 0.16,
        ringGlowColor: 0x38bdf8,
      });
      topFan.group.rotation.x = Math.PI / 2;
      topFan.group.position.set(tx, H / 2 - 0.16, 0.02);
      group.add(topFan.group);
      fans.push({ object: topFan.rotor, axis: 'z', direction: 1, baseRpm: 0.92 });
    }
  }

  // ---- Front Panel & Intake Fans SubGroup (separates along +X in Exploded View) ----
  const frontPanelGroup = new THREE.Group();

  if (isClosed) {
    // Closed matte anodized office panel with narrow side intake slits
    const solidFront = new THREE.Mesh(new THREE.BoxGeometry(0.16, H, D), steelMat);
    solidFront.position.set(W / 2 + 0.08, 0, 0);
    const chamferTrim = new THREE.Mesh(new THREE.BoxGeometry(0.04, H - 0.16, D - 0.16), trimMat);
    chamferTrim.position.set(W / 2 + 0.165, 0, 0);
    frontPanelGroup.add(solidFront, chamferTrim);
  } else {
    const meshTex = createMeshTexture(isPro ? 'pro' : 'mesh', [3, 5]);
    const meshMat = new THREE.MeshStandardMaterial({
      map: meshTex,
      roughness: 0.42,
      metalness: 0.58,
      transparent: true,
      opacity: 0.88,
    });

    const bezelTop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, D), trimMat);
    bezelTop.position.set(W / 2 + 0.09, H / 2 - 0.12, 0);
    const bezelBot = bezelTop.clone();
    bezelBot.position.y = -H / 2 + 0.12;
    const bezelL = new THREE.Mesh(new THREE.BoxGeometry(0.18, H - 0.48, 0.22), trimMat);
    bezelL.position.set(W / 2 + 0.09, 0, -D / 2 + 0.11);
    const bezelR = bezelL.clone();
    bezelR.position.z = D / 2 - 0.11;

    const frontMeshPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, H - 0.48, D - 0.44),
      meshMat
    );
    frontMeshPlate.position.set(W / 2 + 0.13, 0, 0);
    frontPanelGroup.add(bezelTop, bezelBot, bezelL, bezelR, frontMeshPlate);

    // Sculpted horizontal airflow slats on High-Airflow Pro front bezel
    if (isPro) {
      for (let i = 0; i < 6; i++) {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, D - 0.44), trimMat);
        rib.position.set(W / 2 + 0.175, -1.65 + i * 0.66, 0);
        frontPanelGroup.add(rib);
      }
    }

    // Front Intake Fans (2 on mesh, 3 on pro)
    const fanYs = isPro ? [1.22, 0.06, -1.10] : [0.85, -0.35];
    for (const fy of fanYs) {
      const intake = createAxialFan({
        size: 1.06,
        thickness: 0.16,
        ringGlowColor: isPro ? 0x38bdf8 : undefined,
      });
      intake.group.rotation.y = Math.PI / 2;
      intake.group.position.set(W / 2 - 0.12, fy, 0.02);
      frontPanelGroup.add(intake.group);
      fans.push({ object: intake.rotor, axis: 'z', direction: -1, baseRpm: 1.0 });
    }
  }
  group.add(frontPanelGroup);

  // ---- Tempered Glass Side Panel (+Z) with Clearcoat & Knurled Thumbscrews ----
  const glassGroup = new THREE.Group();
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xaac0d8,
    transparent: true,
    opacity: 0.13,
    roughness: 0.06,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    reflectivity: 0.9,
    depthWrite: false,
  });
  const glassPane = new THREE.Mesh(new THREE.BoxGeometry(W - 0.18, H - 0.18, 0.032), glassMat);
  glassPane.position.set(0, 0, D / 2 + 0.02);
  glassPane.castShadow = false;
  glassGroup.add(glassPane);

  const borderMat = new THREE.MeshStandardMaterial({
    color: 0x0b0e14,
    roughness: 0.3,
    metalness: 0.45,
  });
  const bTop = new THREE.Mesh(new THREE.BoxGeometry(W - 0.14, 0.11, 0.038), borderMat);
  bTop.position.set(0, H / 2 - 0.115, D / 2 + 0.02);
  const bBot = bTop.clone();
  bBot.position.y = -H / 2 + 0.115;
  const bLeft = new THREE.Mesh(new THREE.BoxGeometry(0.11, H - 0.14, 0.038), borderMat);
  bLeft.position.set(-W / 2 + 0.115, 0, D / 2 + 0.02);
  const bRight = bLeft.clone();
  bRight.position.x = W / 2 - 0.115;
  glassGroup.add(bTop, bBot, bLeft, bRight);

  // 4 Knurled thumbscrews + black rubber damper washers
  for (const sx of [-W / 2 + 0.24, W / 2 - 0.24]) {
    for (const sy of [-H / 2 + 0.24, H / 2 - 0.24]) {
      const washer = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.025, 16), rubberMat);
      washer.rotation.x = Math.PI / 2;
      washer.position.set(sx, sy, D / 2 + 0.042);
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.085, 16), chromeMat);
      screw.rotation.x = Math.PI / 2;
      screw.position.set(sx, sy, D / 2 + 0.062);
      glassGroup.add(washer, screw);
    }
  }
  group.add(glassGroup);

  tagComponent(group, 'case');
  glassGroup.traverse((o) => {
    o.userData.ignoreRaycast = true;
  });

  return {
    group,
    fans,
    cables,
    subGroups: {
      frontPanel: frontPanelGroup,
      glassPanel: glassGroup,
    },
    basePos: new THREE.Vector3(0, 0, 0),
    explodeOffset: new THREE.Vector3(0, 0, 0),
  };
}

/* ============================================================================
   2. MOTHERBOARD ASSEMBLY (1024px PCB + Stacked Rear I/O + Finned VRM + Audio)
   ============================================================================ */
export function buildMotherboardAssembly(
  variant: string,
  postCode: string,
  isError: boolean
): BuiltPart {
  const group = new THREE.Group();
  const cables: THREE.Object3D[] = [];

  const pcbVariant = variant === 'basic' ? 'basic' : variant === 'high' ? 'high' : 'mid';
  const isBasic = pcbVariant === 'basic';
  const isHigh = pcbVariant === 'high';

  const pcbWidth = isBasic ? 2.32 : 2.44;
  const pcbHeight = isBasic ? 2.34 : 2.94;
  const pcbCenterX = isBasic ? -0.82 : -0.76;
  const pcbCenterY = isBasic ? 0.72 : 0.43;

  const pcbTex = createPcbTexture(pcbVariant);
  const pcbMat = new THREE.MeshStandardMaterial({
    map: pcbTex,
    roughness: 0.44,
    metalness: 0.24,
  });
  const pcbEdgeMat = new THREE.MeshStandardMaterial({
    color: isBasic ? 0x153428 : 0x10141c,
    roughness: 0.7,
  });

  const pcb = new THREE.Mesh(
    new THREE.BoxGeometry(pcbWidth, pcbHeight, 0.062),
    [pcbEdgeMat, pcbEdgeMat, pcbEdgeMat, pcbEdgeMat, pcbMat, pcbEdgeMat]
  );
  pcb.position.set(pcbCenterX, pcbCenterY, -0.71);
  group.add(pcb);

  // Brass mounting standoffs visible at corners
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc9a857,
    metalness: 0.88,
    roughness: 0.26,
  });
  for (const [sx, sy] of [
    [-1.88, 1.80],
    [0.36, 1.80],
    [-1.88, isBasic ? -0.34 : -0.94],
    [0.36, isBasic ? -0.34 : -0.94],
  ]) {
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 10), brassMat);
    screw.rotation.x = Math.PI / 2;
    screw.position.set(sx, sy, -0.66);
    group.add(screw);
  }

  // ---- Detailed Rear I/O Port Cluster (-X) + Integrated Rear I/O Shield Plate ----
  const ioMetalMat = new THREE.MeshStandardMaterial({
    color: 0xa2acb8,
    metalness: 0.85,
    roughness: 0.26,
  });
  const ioShieldPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.035, 1.56, 0.36),
    new THREE.MeshStandardMaterial({
      color: isHigh ? 0x171c24 : 0x7b8594,
      metalness: 0.82,
      roughness: 0.3,
    })
  );
  ioShieldPlate.position.set(-1.99, 1.08, -0.57);
  group.add(ioShieldPlate);
  // USB stack, HDMI, Ethernet RJ-45, Audio Jack Block
  const usbStack1 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.30, 0.24), ioMetalMat);
  usbStack1.position.set(-1.85, 1.54, -0.56);
  const usbStack2 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.24), ioMetalMat);
  usbStack2.position.set(-1.85, 1.18, -0.56);
  const ethStack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.26), ioMetalMat);
  ethStack.position.set(-1.84, 0.86, -0.55);
  const audioBlock = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.22), ioMetalMat);
  audioBlock.position.set(-1.86, 0.58, -0.57);
  group.add(usbStack1, usbStack2, ethStack, audioBlock);

  // Colored port details facing rear (-X)
  const portBlue = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.22, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 })
  );
  portBlue.position.set(-1.985, 1.18, -0.56);
  const portRed = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.16, 0.14),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 })
  );
  portRed.position.set(-1.985, 1.54, -0.56);
  group.add(portBlue, portRed);

  if (!isBasic) {
    // Gold SMA Wi-Fi antenna jacks protruding cleanly from rear I/O
    for (const wy of [0.74, 0.66]) {
      const sma = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.11, 10), brassMat);
      sma.rotation.z = Math.PI / 2;
      sma.position.set(-2.01, wy, -0.52);
      group.add(sma);
    }
  }

  if (isHigh) {
    // Sculpted anodized aluminum I/O cover shroud
    const shroudMat = new THREE.MeshStandardMaterial({
      map: createBrushedMetalTexture('#1a202b', 0.08),
      metalness: 0.68,
      roughness: 0.32,
    });
    const ioShroud = new THREE.Mesh(new THREE.BoxGeometry(0.40, 1.44, 0.36), shroudMat);
    ioShroud.position.set(-1.79, 1.14, -0.51);
    const shroudStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 1.18, 0.37),
      new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.85, roughness: 0.25 })
    );
    shroudStripe.position.set(-1.60, 1.14, -0.51);
    group.add(ioShroud, shroudStripe);
  }

  // ---- Detailed LGA / AM5 CPU Socket Retention Mechanism ----
  const socketMat = new THREE.MeshStandardMaterial({
    color: 0x28303c,
    metalness: 0.6,
    roughness: 0.38,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xbac3d0,
    metalness: 0.88,
    roughness: 0.22,
  });
  const socketBase = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.065), socketMat);
  socketBase.position.set(-0.88, 1.04, -0.66);
  const ilmFrame = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.08), steelMat);
  ilmFrame.position.set(-0.88, 1.04, -0.655);
  const ilmCutout = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.50, 0.088), socketMat);
  ilmCutout.position.set(-0.88, 1.04, -0.655);
  const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.68, 10), steelMat);
  lever.position.set(-0.48, 1.04, -0.635);
  const leverHook = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, 0.025), steelMat);
  leverHook.position.set(-0.52, 0.71, -0.635);
  group.add(socketBase, ilmFrame, ilmCutout, lever, leverHook);

  // ---- VRM Power Phases (Chokes, Caps & Sculpted Finned Heatsinks) ----
  const chokeMat = new THREE.MeshStandardMaterial({
    color: 0x2c3340,
    metalness: 0.72,
    roughness: 0.34,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: isHigh ? 0xd99b26 : 0xaab4c4,
    metalness: 0.88,
    roughness: 0.22,
  });

  for (let i = 0; i < 7; i++) {
    const choke = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.095), chokeMat);
    choke.position.set(-1.37, 1.52 - i * 0.155, -0.64);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.11, 12), capMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(-1.51, 1.52 - i * 0.155, -0.64);
    group.add(choke, cap);
  }
  for (let i = 0; i < 6; i++) {
    const choke = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.095), chokeMat);
    choke.position.set(-1.26 + i * 0.155, 1.55, -0.64);
    group.add(choke);
  }

  if (!isBasic) {
    const vrmMat = new THREE.MeshStandardMaterial({
      map: createBrushedMetalTexture(isHigh ? '#191f2a' : '#586478', 0.09),
      metalness: 0.82,
      roughness: 0.28,
    });

    // Left Finned VRM Heatsink (machined grooves!)
    const leftBase = new THREE.Mesh(
      new THREE.BoxGeometry(isHigh ? 0.26 : 0.18, 1.12, isHigh ? 0.16 : 0.14),
      vrmMat
    );
    leftBase.position.set(-1.56, 1.06, -0.61);
    group.add(leftBase);
    const finCountL = isHigh ? 8 : 5;
    for (let i = 0; i < finCountL; i++) {
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(isHigh ? 0.25 : 0.17, 0.055, isHigh ? 0.18 : 0.10),
        vrmMat
      );
      fin.position.set(-1.56, 0.58 + (i / (finCountL - 1)) * 0.96, isHigh ? -0.46 : -0.52);
      group.add(fin);
    }

    // Top Finned VRM Heatsink
    const topBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.98, isHigh ? 0.26 : 0.18, isHigh ? 0.16 : 0.12),
      vrmMat
    );
    topBase.position.set(-0.88, 1.72, -0.61);
    group.add(topBase);
    for (let i = 0; i < 7; i++) {
      const fin = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, isHigh ? 0.25 : 0.17, isHigh ? 0.16 : 0.09),
        vrmMat
      );
      fin.position.set(-1.30 + i * 0.14, 1.72, isHigh ? -0.47 : -0.53);
      group.add(fin);
    }

    if (isHigh) {
      // Bent copper VRM thermal bridge heatpipe
      const copperMat = new THREE.MeshStandardMaterial({
        color: 0xd97736,
        metalness: 0.92,
        roughness: 0.2,
      });
      const vrmCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.56, 0.72, -0.44),
        new THREE.Vector3(-1.56, 1.48, -0.44),
        new THREE.Vector3(-1.36, 1.72, -0.44),
        new THREE.Vector3(-0.55, 1.72, -0.44),
      ]);
      const vrmPipe = new THREE.Mesh(new THREE.TubeGeometry(vrmCurve, 24, 0.028, 10, false), copperMat);
      group.add(vrmPipe);
    }
  }

  // ---- RAM DIMM Slots with Articulated End Latches ----
  const slotCount = isBasic ? 2 : 4;
  const slotXs = isBasic ? [0.02, 0.16] : [-0.06, 0.06, 0.18, 0.30];
  const dimmMat = new THREE.MeshStandardMaterial({ color: 0x202631, roughness: 0.52, metalness: 0.28 });
  const latchMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.42, metalness: 0.35 });

  for (let i = 0; i < slotCount; i++) {
    const sx = slotXs[i];
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.062, 1.24, 0.095), dimmMat);
    slot.position.set(sx, 1.04, -0.64);
    const latchTop = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.075, 0.115), latchMat);
    latchTop.position.set(sx, 1.69, -0.63);
    const latchBot = latchTop.clone();
    latchBot.position.y = 0.39;
    group.add(slot, latchTop, latchBot);
  }

  // ---- Primary PCIe x16 Slot (Steel Armored on High) + Retention Clip ----
  const pcieMat = new THREE.MeshStandardMaterial({
    color: isHigh ? 0xb4c0d0 : 0x212732,
    metalness: isHigh ? 0.9 : 0.32,
    roughness: isHigh ? 0.2 : 0.54,
  });
  const pcieMain = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.115, 0.125), pcieMat);
  pcieMain.position.set(-1.30, -0.04, -0.63);
  const pcieLatch = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.15, 0.12), latchMat);
  pcieLatch.position.set(-0.74, -0.04, -0.63);
  group.add(pcieMain, pcieLatch);

  if (!isBasic) {
    const pcie2 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.095, 0.105), dimmMat);
    pcie2.position.set(-1.34, -0.62, -0.64);
    const pcieSmall = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.09), dimmMat);
    pcieSmall.position.set(-1.66, -0.34, -0.64);
    group.add(pcie2, pcieSmall);
  }

  // ---- M.2 NVMe Socket & Standoff ----
  const m2Header = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.22, 0.085), dimmMat);
  m2Header.position.set(-0.72, 0.28, -0.65);
  const m2Standoff = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.085, 10), steelMat);
  m2Standoff.rotation.x = Math.PI / 2;
  m2Standoff.position.set(-1.52, 0.28, -0.65);
  group.add(m2Header, m2Standoff);

  // ---- Chipset Heatsink (Chamfered Brushed Plate) ----
  const chipsetMat = new THREE.MeshStandardMaterial({
    map: createBrushedMetalTexture(isHigh ? '#1a202c' : isBasic ? '#495364' : '#2d3544', 0.1),
    metalness: 0.78,
    roughness: 0.3,
  });
  const chipset = new THREE.Mesh(
    new THREE.BoxGeometry(isBasic ? 0.44 : 0.66, isBasic ? 0.40 : 0.56, 0.13),
    chipsetMat
  );
  chipset.position.set(-0.08, isBasic ? -0.10 : -0.56, -0.62);
  group.add(chipset);

  // ---- Dedicated Audio Section (Bottom-Left): Gold Capacitors + Shielded Codec IC ----
  if (!isBasic) {
    const goldCapMat = new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      metalness: 0.9,
      roughness: 0.2,
    });
    for (let i = 0; i < 5; i++) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.09, 10), goldCapMat);
      cap.rotation.x = Math.PI / 2;
      cap.position.set(-1.84, -0.45 - i * 0.11, -0.64);
      group.add(cap);
    }
    const audioIc = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.05), chokeMat);
    audioIc.position.set(-1.66, -0.78, -0.66);
    group.add(audioIc);
  }

  // ---- Right-Angle SATA Ports Block & Internal USB 3.0 Header ----
  const sataBlock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.16), dimmMat);
  sataBlock.position.set(0.38, isBasic ? -0.22 : -0.64, -0.61);
  const usb3Header = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.22, 0.13),
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 })
  );
  usb3Header.position.set(0.39, 0.14, -0.62);
  group.add(sataBlock, usb3Header);

  // ---- CMOS CR2032 Battery in Retention Holder ----
  const cmosHolder = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.038, 20), dimmMat);
  cmosHolder.rotation.x = Math.PI / 2;
  cmosHolder.position.set(-0.72, -0.34, -0.665);
  const cmos = new THREE.Mesh(
    new THREE.CylinderGeometry(0.10, 0.10, 0.048, 20),
    new THREE.MeshStandardMaterial({ color: 0xdbe3ee, metalness: 0.94, roughness: 0.16 })
  );
  cmos.rotation.x = Math.PI / 2;
  cmos.position.set(-0.72, -0.34, -0.658);
  group.add(cmosHolder, cmos);

  // ---- 24-Pin ATX Power Header + Combed Multi-Strand Braided Cable ----
  const atx24 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.58, 0.155), dimmMat);
  atx24.position.set(0.39, 0.74, -0.61);
  group.add(atx24);

  const atxCable = createCombedCable(
    [
      new THREE.Vector3(0.42, 0.74, -0.53),
      new THREE.Vector3(0.58, 0.74, -0.42),
      new THREE.Vector3(0.68, 0.66, -0.64),
      new THREE.Vector3(0.70, 0.56, -0.82),
    ],
    4,
    0.022,
    0.054,
    'y',
    isHigh ? 0x1e2532 : 0x151820
  );
  group.add(atxCable);
  cables.push(atxCable);

  // ---- 8-Pin EPS CPU Power Header (Top-Left) + Braided Cable ----
  const eps8 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.14), dimmMat);
  eps8.position.set(-1.38, 1.82, -0.62);
  group.add(eps8);

  const epsCable = createCombedCable(
    [
      new THREE.Vector3(-1.38, 1.85, -0.54),
      new THREE.Vector3(-1.38, 1.98, -0.58),
      new THREE.Vector3(-1.38, 2.02, -0.82),
    ],
    2,
    0.02,
    0.052,
    'x',
    isHigh ? 0x1e2532 : 0x151820
  );
  group.add(epsCable);
  cables.push(epsCable);

  // ---- 2-Digit POST Diagnostic LED on ATX Pro ----
  if (isHigh) {
    const postTex = createPostCodeTexture(postCode, isError);
    const postMat = new THREE.MeshBasicMaterial({ map: postTex });
    const postScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.13), postMat);
    postScreen.position.set(0.24, 1.74, -0.635);
    group.add(postScreen);
  }

  tagComponent(group, 'motherboard');

  return {
    group,
    fans: [],
    cables,
    basePos: new THREE.Vector3(0, 0, 0),
    explodeOffset: new THREE.Vector3(0, 0, -0.22),
  };
}

/* ============================================================================
   3. CPU + COOLER ASSEMBLY (Stepped IHS + Radial 24-Fin / U-Heatpipes / AIO)
   ============================================================================ */
export function buildCpuAssembly(
  variant: string,
  tempC: number,
  isHot: boolean
): BuiltPart {
  const group = new THREE.Group();
  const fans: FanSpinner[] = [];
  const cables: THREE.Object3D[] = [];

  const cx = -0.88;
  const cy = 1.04;
  const cz = -0.63;

  // --- SubGroup A: Precision Stepped CPU Package ---
  const cpuChipGroup = new THREE.Group();
  const subMat = new THREE.MeshStandardMaterial({
    color: 0x115244,
    roughness: 0.42,
    metalness: 0.28,
  });
  const substrate = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.47, 0.032), subMat);
  substrate.position.set(cx, cy, cz);
  cpuChipGroup.add(substrate);

  // Perimeter micro-capacitors around the CPU IHS
  const smdMat = new THREE.MeshStandardMaterial({ color: 0xd9a438, metalness: 0.85, roughness: 0.25 });
  for (let i = -2; i <= 2; i++) {
    const capT = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.015, 0.014), smdMat);
    capT.position.set(cx + i * 0.075, cy + 0.21, cz + 0.02);
    const capB = capT.clone();
    capB.position.y = cy - 0.21;
    cpuChipGroup.add(capT, capB);
  }

  const coresText =
    variant === 'entry'
      ? 'RYZEN 8500G'
      : variant === 'mid'
        ? 'RYZEN 7600'
        : variant === 'high'
          ? 'RYZEN 7800X3D'
          : 'RYZEN 9950X';
  const ihsTex = createCpuIhsTexture('AMD AM5', coresText);
  const ihsFrontMat = new THREE.MeshStandardMaterial({
    map: ihsTex,
    metalness: 0.82,
    roughness: 0.22,
  });
  const ihsSideMat = new THREE.MeshStandardMaterial({
    color: 0xb9c2cf,
    metalness: 0.88,
    roughness: 0.22,
  });
  // Stepped base lip + main nickel IHS cap
  const ihsLip = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.41, 0.02), ihsSideMat);
  ihsLip.position.set(cx, cy, cz + 0.02);
  const ihs = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.36, 0.048),
    [ihsSideMat, ihsSideMat, ihsSideMat, ihsSideMat, ihsFrontMat, ihsSideMat]
  );
  ihs.position.set(cx, cy, cz + 0.035);
  cpuChipGroup.add(ihsLip, ihs);

  // Thermal paste X + center dot (visible in Exploded View!)
  const pasteMat = new THREE.MeshStandardMaterial({ color: 0x8994a4, roughness: 0.55, metalness: 0.35 });
  const paste = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.015, 16), pasteMat);
  paste.rotation.x = Math.PI / 2;
  paste.position.set(cx, cy, cz + 0.062);
  cpuChipGroup.add(paste);

  group.add(cpuChipGroup);

  // --- SubGroup B: Precision Cooler ---
  const coolerGroup = new THREE.Group();
  let aioRadiatorGroup: THREE.Group | undefined;

  const aluMat = new THREE.MeshStandardMaterial({
    map: createBrushedMetalTexture('#9aa4b4', 0.07),
    metalness: 0.86,
    roughness: 0.26,
  });
  const darkAluMat = new THREE.MeshStandardMaterial({
    map: createBrushedMetalTexture('#1b212b', 0.07),
    metalness: 0.76,
    roughness: 0.3,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xd97736,
    metalness: 0.92,
    roughness: 0.2,
  });
  const bracketMat = new THREE.MeshStandardMaterial({
    color: 0xaab4c2,
    metalness: 0.88,
    roughness: 0.24,
  });

  if (variant === 'entry' || variant === 'hot_stock') {
    // Authentic 24-fin Sunburst Radial Aluminum Cooler around Copper Core!
    const isUnbalancedHot = variant === 'hot_stock';
    const radialFinMat = new THREE.MeshStandardMaterial({
      color: isUnbalancedHot ? 0x452725 : 0x2a313d,
      emissive: isUnbalancedHot && isHot ? 0x7f1d1d : 0x000000,
      emissiveIntensity: isUnbalancedHot && isHot ? 0.5 : 0,
      metalness: 0.78,
      roughness: 0.32,
    });

    // Machined copper slug core
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.31, 20), copperMat);
    core.rotation.x = Math.PI / 2;
    core.position.set(cx, cy, cz + 0.20);
    coolerGroup.add(core);

    // 24 distinct radial extruded aluminum fins
    const finGeo = new THREE.BoxGeometry(0.24, 0.024, 0.27);
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2;
      const fin = new THREE.Mesh(finGeo, radialFinMat);
      fin.position.set(
        cx + Math.cos(ang) * 0.29,
        cy + Math.sin(ang) * 0.29,
        cz + 0.21
      );
      fin.rotation.z = ang;
      coolerGroup.add(fin);
    }

    // 4 Corner push-pin mounting legs
    for (const [lx, ly] of [
      [-0.36, -0.36],
      [0.36, -0.36],
      [-0.36, 0.36],
      [0.36, 0.36],
    ]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 10), bracketMat);
      leg.rotation.x = Math.PI / 2;
      leg.position.set(cx + lx, cy + ly, cz + 0.14);
      coolerGroup.add(leg);
    }

    // Top-down 90mm curved-blade fan
    const stockFan = createAxialFan({
      size: 0.84,
      thickness: 0.14,
      ringGlowColor: isUnbalancedHot && isHot ? 0xef4444 : undefined,
    });
    stockFan.group.position.set(cx, cy, cz + 0.42);
    coolerGroup.add(stockFan.group);
    fans.push({
      object: stockFan.rotor,
      axis: 'z',
      direction: 1,
      baseRpm: isUnbalancedHot ? 1.85 : 1.05,
    });
  } else if (variant === 'mid') {
    // Single-Tower 18-Fin Brushed Aluminum Cooler + 4 Real Bent U-Heatpipes!
    const coldPlate = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.11), copperMat);
    coldPlate.position.set(cx, cy, cz + 0.09);
    const mountBridge = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.10, 0.05), bracketMat);
    mountBridge.position.set(cx, cy, cz + 0.14);
    coolerGroup.add(coldPlate, mountBridge);

    // 18 thin stacked aluminum cooling fins
    for (let i = 0; i < 18; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.98, 0.018), aluMat);
      fin.position.set(cx, cy, cz + 0.24 + i * 0.046);
      coolerGroup.add(fin);
    }
    // Matte-black brushed top dress plate
    const topPlate = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.00, 0.045), darkAluMat);
    topPlate.position.set(cx, cy, cz + 1.08);
    coolerGroup.add(topPlate);

    // 4 Real U-shaped bent copper heatpipes curving out of baseplate through fin stack!
    for (const py of [-0.30, -0.10, 0.10, 0.30]) {
      const pipeCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx - 0.14, cy + py, cz + 1.12),
        new THREE.Vector3(cx - 0.14, cy + py * 0.9, cz + 0.32),
        new THREE.Vector3(cx - 0.12, cy + py * 0.42, cz + 0.12),
        new THREE.Vector3(cx, cy + py * 0.36, cz + 0.09),
        new THREE.Vector3(cx + 0.12, cy + py * 0.42, cz + 0.12),
        new THREE.Vector3(cx + 0.14, cy + py * 0.9, cz + 0.32),
        new THREE.Vector3(cx + 0.14, cy + py, cz + 1.12),
      ]);
      const pipe = new THREE.Mesh(new THREE.TubeGeometry(pipeCurve, 26, 0.026, 8, false), copperMat);
      coolerGroup.add(pipe);
    }

    // Side-mounted 120mm curved-blade fan
    const towerFan = createAxialFan({ size: 0.96, thickness: 0.16 });
    towerFan.group.rotation.y = Math.PI / 2;
    towerFan.group.position.set(cx + 0.38, cy, cz + 0.64);
    coolerGroup.add(towerFan.group);
    fans.push({ object: towerFan.rotor, axis: 'z', direction: 1, baseRpm: 0.95 });
  } else if (variant === 'high') {
    // Massive Dual-Tower 2x18 Fin Matte-Black Pro Heatsink + 6 Bent Copper Heatpipes + 2 Fans
    const coldPlate = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.11), copperMat);
    coldPlate.position.set(cx, cy, cz + 0.09);
    const mountBridge = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.11, 0.05), bracketMat);
    mountBridge.position.set(cx, cy, cz + 0.14);
    coolerGroup.add(coldPlate, mountBridge);

    for (const tx of [-0.30, 0.28]) {
      for (let i = 0; i < 18; i++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.06, 0.018), darkAluMat);
        fin.position.set(cx + tx, cy, cz + 0.26 + i * 0.048);
        coolerGroup.add(fin);
      }
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.08, 0.05), trimSteelMat());
      cap.position.set(cx + tx, cy, cz + 1.14);
      coolerGroup.add(cap);
    }

    // 6 Real U-bent copper heatpipes linking both towers!
    for (const py of [-0.36, -0.22, -0.07, 0.07, 0.22, 0.36]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(cx - 0.30, cy + py, cz + 1.18),
        new THREE.Vector3(cx - 0.30, cy + py * 0.92, cz + 0.34),
        new THREE.Vector3(cx - 0.14, cy + py * 0.42, cz + 0.11),
        new THREE.Vector3(cx, cy + py * 0.35, cz + 0.09),
        new THREE.Vector3(cx + 0.14, cy + py * 0.42, cz + 0.11),
        new THREE.Vector3(cx + 0.28, cy + py * 0.92, cz + 0.34),
        new THREE.Vector3(cx + 0.28, cy + py, cz + 1.18),
      ]);
      const pipe = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.024, 8, false), copperMat);
      coolerGroup.add(pipe);
    }

    for (const fx of [-0.01, 0.56]) {
      const fan = createAxialFan({ size: 0.98, thickness: 0.15 });
      fan.group.rotation.y = Math.PI / 2;
      fan.group.position.set(cx + fx, cy, cz + 0.69);
      coolerGroup.add(fan.group);
      fans.push({ object: fan.rotor, axis: 'z', direction: 1, baseRpm: 0.85 });
    }
  } else if (variant === 'aio') {
    // AIO Liquid Cooler: Machined Pump Block + Copper Coldplate + Swivel Fittings + Top 240mm Radiator
    const coldPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 24), copperMat);
    coldPlate.rotation.x = Math.PI / 2;
    coldPlate.position.set(cx, cy, cz + 0.085);
    coolerGroup.add(coldPlate);

    const mountRing = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.03), bracketMat);
    mountRing.position.set(cx, cy, cz + 0.11);
    coolerGroup.add(mountRing);

    const pumpBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.37, 0.34, 32),
      darkAluMat
    );
    pumpBody.rotation.x = Math.PI / 2;
    pumpBody.position.set(cx, cy, cz + 0.27);
    coolerGroup.add(pumpBody);

    // Metallic bevel rim around LCD display
    const pumpBezel = new THREE.Mesh(
      new THREE.TorusGeometry(0.33, 0.022, 10, 32),
      bracketMat
    );
    pumpBezel.position.set(cx, cy, cz + 0.44);
    coolerGroup.add(pumpBezel);

    const screenTex = createAioScreenTexture(tempC, isHot);
    const screen = new THREE.Mesh(
      new THREE.CircleGeometry(0.30, 32),
      new THREE.MeshBasicMaterial({ map: screenTex })
    );
    screen.position.set(cx, cy, cz + 0.448);
    coolerGroup.add(screen);

    // 90-degree swivel metal barb fittings on side of pump
    for (const fy of [0.11, -0.11]) {
      const barb = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.14, 12), bracketMat);
      barb.rotation.z = Math.PI / 2;
      barb.position.set(cx + 0.34, cy + fy, cz + 0.28);
      coolerGroup.add(barb);
    }

    // Top-mounted Louvered 240mm Radiator + End Tanks + Dual Curved-Blade Fans
    aioRadiatorGroup = new THREE.Group();
    const radFrame = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.25, 1.08), darkAluMat);
    radFrame.position.set(-0.22, 2.04, 0.02);
    aioRadiatorGroup.add(radFrame);

    // End coolant chambers + visible louvered core
    const endTankL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 1.10), trimSteelMat());
    endTankL.position.set(-1.32, 2.04, 0.02);
    const endTankR = endTankL.clone();
    endTankR.position.x = 0.88;
    aioRadiatorGroup.add(endTankL, endTankR);

    for (const rx of [-0.76, 0.32]) {
      const radFan = createAxialFan({
        size: 1.02,
        thickness: 0.16,
        ringGlowColor: isHot ? 0xef4444 : 0x38bdf8,
      });
      radFan.group.rotation.x = Math.PI / 2;
      radFan.group.position.set(rx, 1.83, 0.02);
      aioRadiatorGroup.add(radFan.group);
      fans.push({ object: radFan.rotor, axis: 'z', direction: 1, baseRpm: 0.92 });
    }
    group.add(aioRadiatorGroup);

    // Twin thick braided coolant hoses curving cleanly from swivel barbs to radiator end-tank
    const tube1 = createCable(
      [
        new THREE.Vector3(cx + 0.38, cy + 0.11, cz + 0.28),
        new THREE.Vector3(cx + 0.92, cy + 0.22, 0.30),
        new THREE.Vector3(0.66, 1.48, 0.24),
        new THREE.Vector3(0.84, 1.98, 0.15),
      ],
      0.05,
      0x141820,
      32
    );
    const tube2 = createCable(
      [
        new THREE.Vector3(cx + 0.38, cy - 0.11, cz + 0.28),
        new THREE.Vector3(cx + 0.98, cy + 0.04, 0.38),
        new THREE.Vector3(0.78, 1.40, 0.32),
        new THREE.Vector3(0.84, 1.98, -0.07),
      ],
      0.05,
      0x141820,
      32
    );
    group.add(tube1, tube2);
    cables.push(tube1, tube2);
  }

  group.add(coolerGroup);
  tagComponent(group, 'cpu');

  const subGroups: Record<string, THREE.Object3D> = {
    cpuChip: cpuChipGroup,
    cooler: coolerGroup,
  };
  if (aioRadiatorGroup) {
    subGroups.aioRadiator = aioRadiatorGroup;
  }

  return {
    group,
    fans,
    cables,
    subGroups,
    basePos: new THREE.Vector3(0, 0, 0),
    explodeOffset: new THREE.Vector3(0, 0, 0),
    guideStart: new THREE.Vector3(cx, cy, cz),
    guideEnd: new THREE.Vector3(cx, cy, cz + 1.55),
  };
}

function trimSteelMat(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0x2b3341,
    metalness: 0.76,
    roughness: 0.28,
  });
}

/* ============================================================================
   4. RAM ASSEMBLY (Sculpted Heatspreaders + BGA Chips + Gold Contact Fingers)
   ============================================================================ */
export function buildRamAssembly(variant: string, moboSlots: number): BuiltPart {
  const group = new THREE.Group();
  const isTwoSlotBoard = moboSlots === 2;

  const slotXs = isTwoSlotBoard
    ? [0.02, 0.16, 0.30, 0.44]
    : [-0.06, 0.06, 0.18, 0.30];

  let activeIndices: number[] = [1, 3];
  if (variant === 'single8') activeIndices = [0];
  else if (variant === 'dual16' || variant === 'dual32') {
    activeIndices = isTwoSlotBoard ? [0, 1] : [1, 3];
  } else if (variant === 'quad64') {
    activeIndices = [0, 1, 2, 3];
  }

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd9a438,
    metalness: 0.92,
    roughness: 0.2,
  });

  activeIndices.forEach((slotIdx, order) => {
    const sx = slotXs[slotIdx];
    const incompatible = isTwoSlotBoard && slotIdx >= 2;

    const stick = new THREE.Group();
    const depth = variant === 'single8' ? 0.24 : variant === 'dual16' ? 0.31 : 0.37;

    if (incompatible) {
      const warnMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 0.42,
        transparent: true,
        opacity: 0.42,
        roughness: 0.35,
      });
      const ghost = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.18, depth), warnMat);
      ghost.position.set(sx, 1.04, -0.62 + depth / 2 + 0.12);
      stick.add(ghost);
    } else if (variant === 'single8') {
      const greenPcb = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 1.18, depth),
        new THREE.MeshStandardMaterial({ color: 0x155237, roughness: 0.5 })
      );
      greenPcb.position.set(sx, 1.04, -0.62 + depth / 2);
      stick.add(greenPcb);

      const icMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.35, metalness: 0.2 });
      for (let c = 0; c < 8; c++) {
        const chip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.105, 0.095), icMat);
        chip.position.set(sx, 0.56 + c * 0.135, -0.62 + depth * 0.58);
        stick.add(chip);
      }
    } else {
      const bodyHex =
        variant === 'dual16' ? '#1e2430' : variant === 'dual32' ? '#2c3546' : '#161b24';
      const bodyMat = new THREE.MeshStandardMaterial({
        map: createBrushedMetalTexture(bodyHex, 0.08),
        metalness: 0.78,
        roughness: 0.28,
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.054, 1.22, depth), bodyMat);
      body.position.set(sx, 1.04, -0.62 + depth / 2);
      stick.add(body);

      // Machined metallic side accent rib
      const bevel = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.88, 0.065),
        new THREE.MeshStandardMaterial({
          color: variant === 'dual16' ? 0x64748b : 0xb0bac8,
          metalness: 0.88,
          roughness: 0.22,
        })
      );
      bevel.position.set(sx, 1.04, -0.62 + depth * 0.68);
      stick.add(bevel);

      if (variant === 'dual32' || variant === 'quad64') {
        const ledColor = variant === 'quad64' ? 0x93c5fd : 0xf1f5f9;
        const led = new THREE.Mesh(
          new THREE.BoxGeometry(0.046, 1.16, 0.048),
          new THREE.MeshStandardMaterial({
            color: ledColor,
            emissive: ledColor,
            emissiveIntensity: 0.65,
            roughness: 0.18,
          })
        );
        led.position.set(sx, 1.04, -0.62 + depth + 0.015);
        stick.add(led);
      }
    }

    // Gold edge contact fingers (split by center keying notch!)
    const pinsTop = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.52, 0.042), goldMat);
    pinsTop.position.set(sx, 1.32, -0.635);
    const pinsBot = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.54, 0.042), goldMat);
    pinsBot.position.set(sx, 0.74, -0.635);
    stick.add(pinsTop, pinsBot);

    stick.userData.stickOrder = order;
    group.add(stick);
  });

  tagComponent(group, 'ram');

  return {
    group,
    fans: [],
    cables: [],
    basePos: new THREE.Vector3(0, 0, 0),
    explodeOffset: new THREE.Vector3(0.45, 0.25, 1.35),
    guideStart: new THREE.Vector3(0.12, 1.04, -0.58),
    guideEnd: new THREE.Vector3(0.57, 1.29, 0.77),
  };
}

/* ============================================================================
   5. GPU ASSEMBLY (Flow-Through Backplate + Dense Fins + Copper Pipes + Combs)
   ============================================================================ */
export function buildGpuAssembly(variant: string): BuiltPart {
  const group = new THREE.Group();
  const fans: FanSpinner[] = [];
  const cables: THREE.Object3D[] = [];

  if (variant === 'integrated') {
    const ghostGeo = new THREE.BoxGeometry(1.45, 0.26, 0.78);
    const ghostMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x3b82f6,
      emissiveIntensity: 0.12,
      transparent: true,
      opacity: 0.08,
      roughness: 0.4,
      depthWrite: false,
    });
    const ghostBox = new THREE.Mesh(ghostGeo, ghostMat);
    ghostBox.position.set(-1.35, -0.10, -0.22);
    ghostBox.castShadow = false;
    group.add(ghostBox);

    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(ghostGeo),
      new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.6 })
    );
    edges.position.copy(ghostBox.position);
    group.add(edges);

    tagComponent(group, 'gpu');
    return {
      group,
      fans,
      cables,
      basePos: new THREE.Vector3(0, 0, 0),
      explodeOffset: new THREE.Vector3(0, -0.15, 0.9),
      guideStart: new THREE.Vector3(-1.30, -0.04, -0.60),
      guideEnd: new THREE.Vector3(-1.30, -0.19, 0.30),
    };
  }

  const key = (variant === 'entry' || variant === 'mid' || variant === 'high' || variant === 'ultra'
    ? variant
    : 'mid') as 'entry' | 'mid' | 'high' | 'ultra';

  const specs = {
    entry: { len: 1.66, height: 0.29, depth: 0.86, fanCount: 1, accent: undefined, sagStand: false },
    mid: { len: 2.38, height: 0.37, depth: 0.98, fanCount: 2, accent: 0x94a3b8, sagStand: false },
    high: { len: 3.04, height: 0.47, depth: 1.08, fanCount: 3, accent: 0x60a5fa, sagStand: false },
    ultra: { len: 3.34, height: 0.59, depth: 1.18, fanCount: 3, accent: 0xe2e8f0, sagStand: true },
  }[key];

  const startX = -2.10;
  const centerX = startX + specs.len / 2;
  const topY = -0.02;
  const centerY = topY - specs.height / 2;
  const centerZ = -0.62 + specs.depth / 2;

  const shroudMat = new THREE.MeshStandardMaterial({
    map: createBrushedMetalTexture(key === 'ultra' ? '#171c24' : '#202632', 0.08),
    metalness: 0.68,
    roughness: 0.3,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: key === 'ultra' ? 0x3b4455 : 0x2f3847,
    metalness: 0.82,
    roughness: 0.26,
  });
  const finMat = new THREE.MeshStandardMaterial({
    color: 0xa4b0c0,
    metalness: 0.88,
    roughness: 0.24,
  });
  const copperMat = new THREE.MeshStandardMaterial({
    color: 0xd97736,
    metalness: 0.92,
    roughness: 0.2,
  });

  // Inner GPU PCB board sitting directly below backplate
  const gpuPcb = new THREE.Mesh(
    new THREE.BoxGeometry(specs.len * 0.72, 0.03, specs.depth * 0.92),
    new THREE.MeshStandardMaterial({ color: 0x10141c, roughness: 0.5 })
  );
  gpuPcb.position.set(startX + specs.len * 0.38, topY - 0.045, centerZ);
  group.add(gpuPcb);

  // Main Sculpted Lower Shroud Frame (leaves open breathing channel along +Z for fins!)
  const shroudCore = new THREE.Mesh(
    new THREE.BoxGeometry(specs.len, specs.height * 0.76, specs.depth * 0.84),
    shroudMat
  );
  shroudCore.position.set(centerX, centerY - specs.height * 0.06, centerZ - specs.depth * 0.05);
  group.add(shroudCore);

  // Front chamfered top & bottom shroud rails framing the open heatsink fins
  const railTop = new THREE.Mesh(
    new THREE.BoxGeometry(specs.len, specs.height * 0.24, 0.14),
    trimMat
  );
  railTop.position.set(centerX, topY - specs.height * 0.14, centerZ + specs.depth / 2 - 0.05);
  const railBot = new THREE.Mesh(
    new THREE.BoxGeometry(specs.len, specs.height * 0.22, 0.16),
    shroudMat
  );
  railBot.position.set(centerX, topY - specs.height * 0.88, centerZ + specs.depth / 2 - 0.06);
  group.add(railTop, railBot);

  // Die-Cast Flow-Through Top Backplate (with GPU X-bracket & flow vents!)
  const bpTex = createGpuBackplateTexture(key);
  const bpTopMat = new THREE.MeshStandardMaterial({
    map: bpTex,
    metalness: key === 'entry' ? 0.35 : 0.78,
    roughness: key === 'entry' ? 0.48 : 0.28,
  });
  const backplate = new THREE.Mesh(
    new THREE.BoxGeometry(specs.len - 0.02, 0.042, specs.depth - 0.01),
    [trimMat, trimMat, bpTopMat, trimMat, trimMat, trimMat]
  );
  backplate.position.set(centerX, topY, centerZ);
  group.add(backplate);

  // Dense Visible Aluminum Heatsink Fin Stack along front (+Z) side
  const finCount = Math.floor(specs.len * 13);
  for (let i = 0; i < finCount; i++) {
    const fx = startX + 0.12 + (i / finCount) * (specs.len - 0.24);
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.018, specs.height * 0.56, 0.12),
      finMat
    );
    fin.position.set(fx, centerY - 0.03, centerZ + specs.depth / 2 - 0.04);
    group.add(fin);
  }

  // Real Bent Copper Heatpipes running visibly along the fin array
  if (key !== 'entry') {
    const pipeCount = key === 'ultra' ? 2 : 1;
    for (let p = 0; p < pipeCount; p++) {
      const py = centerY + (p === 0 ? specs.height * 0.14 : -specs.height * 0.16);
      const hpCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(startX + 0.24, py, centerZ + specs.depth * 0.34),
        new THREE.Vector3(startX + 0.38, py, centerZ + specs.depth / 2 + 0.015),
        new THREE.Vector3(startX + specs.len - 0.38, py, centerZ + specs.depth / 2 + 0.015),
        new THREE.Vector3(startX + specs.len - 0.22, py, centerZ + specs.depth * 0.34),
      ]);
      const pipe = new THREE.Mesh(new THREE.TubeGeometry(hpCurve, 22, 0.022, 8, false), copperMat);
      group.add(pipe);
    }
  }

  // Subtle Machined Accent Telemetry Bar on top rail (+Z)
  if (specs.accent !== undefined) {
    const barMat = new THREE.MeshStandardMaterial({
      color: specs.accent,
      emissive: specs.accent,
      emissiveIntensity: key === 'mid' ? 0.3 : 0.72,
      roughness: 0.25,
    });
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(specs.len * 0.36, 0.035, 0.025),
      barMat
    );
    bar.position.set(centerX - 0.15, topY - specs.height * 0.14, centerZ + specs.depth / 2 + 0.028);
    group.add(bar);
  }

  // Rear Machined Dual/Triple-Slot Metallic I/O Bracket (-X) with HDMI/DP ports
  const ioBracket = new THREE.Mesh(
    new THREE.BoxGeometry(0.048, specs.height + 0.12, specs.depth * 0.86),
    finMat
  );
  ioBracket.position.set(startX - 0.025, centerY, centerZ);
  group.add(ioBracket);

  // Gold PCIe x16 edge connector tab
  const edgeTab = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.055, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xd9a438, metalness: 0.92, roughness: 0.2 })
  );
  edgeTab.position.set(-1.30, topY - 0.03, -0.63);
  group.add(edgeTab);

  // Downward-facing Curved-Blade Axial Fans on underside of GPU
  const fanSize = Math.min(specs.depth * 0.84, (specs.len - 0.24) / specs.fanCount);
  for (let i = 0; i < specs.fanCount; i++) {
    const frac = specs.fanCount === 1 ? 0.5 : (i + 0.5) / specs.fanCount;
    const fx = startX + 0.12 + frac * (specs.len - 0.24);
    const gpuFan = createAxialFan({
      size: fanSize * 0.92,
      thickness: 0.085,
      frameColor: 0x11151d,
      bladeColor: 0x2a3344,
    });
    gpuFan.group.rotation.x = Math.PI / 2;
    gpuFan.group.position.set(fx, topY - specs.height - 0.005, centerZ);
    group.add(gpuFan.group);
    fans.push({
      object: gpuFan.rotor,
      axis: 'z',
      direction: i % 2 === 0 ? 1 : -1,
      baseRpm: key === 'entry' ? 1.35 : 1.0,
    });
  }

  // Combed Multi-Strand Braided PCIe Power Cable(s) curving down into PSU shroud grommet
  const powerX = startX + specs.len - 0.48;
  const is12vhpwr = key === 'ultra';
  const cableCount = key === 'entry' || key === 'mid' || is12vhpwr ? 1 : 2;
  for (let c = 0; c < cableCount; c++) {
    const px = powerX - c * 0.18;
    const connector = new THREE.Mesh(
      new THREE.BoxGeometry(is12vhpwr ? 0.16 : 0.13, 0.09, 0.11),
      new THREE.MeshStandardMaterial({ color: 0x101319, roughness: 0.55 })
    );
    connector.position.set(px, topY - 0.09, centerZ + specs.depth / 2 + 0.04);
    group.add(connector);

    const pwrCable = createCombedCable(
      [
        new THREE.Vector3(px, topY - 0.09, centerZ + specs.depth / 2 + 0.09),
        new THREE.Vector3(px + 0.04, topY - 0.36, centerZ + specs.depth / 2 + 0.19),
        new THREE.Vector3(px + 0.02, -0.92, centerZ + specs.depth / 2 - 0.06),
        new THREE.Vector3(Math.min(0.02, px), -1.24, 0.22),
      ],
      is12vhpwr ? 3 : 2,
      0.019,
      0.046,
      'x',
      key === 'ultra' ? 0x262f3e : 0x151820
    );
    group.add(pwrCable);
    cables.push(pwrCable);
  }

  // Telescopic Machined Aluminum Anti-Sag Support Pillar on Flagship GPU
  if (specs.sagStand) {
    const standTopY = topY - specs.height;
    const standBotY = -1.20;
    const standH = Math.max(0.2, standTopY - standBotY);
    const sx = startX + specs.len - 0.22;
    const sz = centerZ + 0.25;

    const standGroup = new THREE.Group();
    const baseFoot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.05, 16), trimMat);
    baseFoot.position.set(sx, standBotY + 0.025, sz);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, standH, 16), finMat);
    shaft.position.set(sx, standBotY + standH / 2, sz);
    const pad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.03, 16),
      new THREE.MeshStandardMaterial({ color: 0x0b0d11, roughness: 0.9 })
    );
    pad.position.set(sx, standTopY - 0.015, sz);
    standGroup.add(baseFoot, shaft, pad);
    standGroup.traverse((o) => {
      o.userData.excludeFromBounds = true;
    });
    group.add(standGroup);
    cables.push(standGroup);
  }

  tagComponent(group, 'gpu');

  return {
    group,
    fans,
    cables,
    basePos: new THREE.Vector3(0, 0, 0),
    explodeOffset: new THREE.Vector3(0.18, -0.35, 1.72),
    guideStart: new THREE.Vector3(-1.30, -0.04, -0.56),
    guideEnd: new THREE.Vector3(-1.12, -0.39, 1.16),
  };
}

/* ============================================================================
   6. STORAGE ASSEMBLY (Torx-Screwed 3.5" HDD / 2.5" SSD / Finned NVMe M.2)
   ============================================================================ */
export function buildStorageAssembly(variant: string): BuiltPart {
  const group = new THREE.Group();
  const cables: THREE.Object3D[] = [];
  let explodeOffset = new THREE.Vector3(0, 0, 1.15);
  let guideStart = new THREE.Vector3(-1.12, 0.28, -0.64);
  let guideEnd = new THREE.Vector3(-1.12, 0.28, 0.51);

  if (variant === 'hdd') {
    const hx = 1.18;
    const hy = -1.73;
    const hz = 0.08;

    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x151920,
      metalness: 0.62,
      roughness: 0.44,
    });
    const lidMat = new THREE.MeshStandardMaterial({
      map: createBrushedMetalTexture('#b8c1ce', 0.09),
      metalness: 0.86,
      roughness: 0.24,
    });
    const screwMat = new THREE.MeshStandardMaterial({
      color: 0xdbe3ee,
      metalness: 0.92,
      roughness: 0.2,
    });
    const labelTex = createStorageLabelTexture(
      'BARRACUDA 2TB',
      '7200 RPM · 190 MB/s',
      '#f97316',
      '#1e232d'
    );
    const labelMat = new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.4,
      metalness: 0.2,
    });

    // Die-cast ribbed lower drive chassis + mounting sled rails
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.34, 0.88), bodyMat);
    body.position.set(hx, hy, hz);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.045, 0.84), lidMat);
    lid.position.set(hx, hy + 0.18, hz);
    group.add(body, lid);

    // Raised circular spindle motor hub + actuator pivot boss
    const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.03, 20), screwMat);
    spindle.position.set(hx - 0.22, hy + 0.205, hz);
    const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 14), bodyMat);
    pivot.position.set(hx + 0.34, hy + 0.205, hz + 0.22);
    group.add(spindle, pivot);

    // 6 Stainless Torx lid screws around perimeter
    for (const sx of [-0.50, 0, 0.50]) {
      for (const sz of [-0.35, 0.35]) {
        const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.025, 10), screwMat);
        screw.position.set(hx + sx, hy + 0.206, hz + sz);
        group.add(screw);
      }
    }

    const frontSticker = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 0.26), labelMat);
    frontSticker.position.set(hx, hy, hz + 0.445);
    const topSticker = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.46), labelMat);
    topSticker.rotation.x = -Math.PI / 2;
    topSticker.position.set(hx + 0.10, hy + 0.208, hz - 0.04);
    group.add(frontSticker, topSticker);

    // Orange SATA data cable + black SATA power cable
    const sataCable = createCable(
      [
        new THREE.Vector3(hx - 0.58, hy + 0.03, hz - 0.15),
        new THREE.Vector3(0.45, hy + 0.15, -0.45),
        new THREE.Vector3(0.55, -0.78, -0.68),
        new THREE.Vector3(0.32, -0.55, -0.66),
      ],
      0.024,
      0xea580c
    );
    const pwrCable = createCable(
      [
        new THREE.Vector3(hx - 0.58, hy - 0.05, hz + 0.10),
        new THREE.Vector3(0.32, hy - 0.04, -0.25),
        new THREE.Vector3(-0.22, hy - 0.04, -0.35),
      ],
      0.026,
      0x14171f
    );
    group.add(sataCable, pwrCable);
    cables.push(sataCable, pwrCable);

    explodeOffset = new THREE.Vector3(1.25, -0.25, 1.05);
    guideStart = new THREE.Vector3(hx, hy, hz);
    guideEnd = new THREE.Vector3(hx + 1.25, hy - 0.25, hz + 1.05);
  } else if (variant === 'sata') {
    const sx = 1.18;
    const sy = 0.08;
    const sz = -0.74;

    // Dedicated steel 2.5" mounting sled behind the SSD
    const sled = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 1.04, 0.035),
      new THREE.MeshStandardMaterial({ color: 0x141820, metalness: 0.65, roughness: 0.4 })
    );
    sled.position.set(sx, sy, sz - 0.055);
    group.add(sled);

    const labelTex = createStorageLabelTexture(
      'CRUCIAL MX500',
      '1 TB · 560 MB/s SATA',
      '#38bdf8',
      '#111827'
    );
    const frontMat = new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.34,
      metalness: 0.42,
    });
    const sideMat = new THREE.MeshStandardMaterial({
      map: createBrushedMetalTexture('#1c2536', 0.08),
      metalness: 0.72,
      roughness: 0.32,
    });

    const ssd = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.96, 0.095),
      [sideMat, sideMat, sideMat, sideMat, frontMat, sideMat]
    );
    ssd.position.set(sx, sy, sz);
    group.add(ssd);

    // 4 Corner sled screws
    const screwMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.2 });
    for (const dx of [-0.34, 0.34]) {
      for (const dy of [-0.48, 0.48]) {
        const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.04, 10), screwMat);
        sc.rotation.x = Math.PI / 2;
        sc.position.set(sx + dx, sy + dy, sz - 0.03);
        group.add(sc);
      }
    }

    const sataCable = createCable(
      [
        new THREE.Vector3(sx - 0.16, sy - 0.48, sz),
        new THREE.Vector3(0.88, sy - 0.65, sz + 0.08),
        new THREE.Vector3(0.68, -0.58, -0.82),
      ],
      0.024,
      0x181c24
    );
    group.add(sataCable);
    cables.push(sataCable);

    explodeOffset = new THREE.Vector3(0.95, 0.15, 1.25);
    guideStart = new THREE.Vector3(sx, sy, sz);
    guideEnd = new THREE.Vector3(sx + 0.95, sy + 0.15, sz + 1.25);
  } else {
    const isGen5 = variant === 'nvme5';
    const mx = -1.12;
    const my = 0.28;
    const mz = -0.63;

    // M.2 2280 PCB + Gold M-key fingers + thermal pad edge
    const pcb = new THREE.Mesh(
      new THREE.BoxGeometry(0.80, 0.21, 0.028),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.48 })
    );
    pcb.position.set(mx, my, mz);
    const goldKey = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.18, 0.032),
      new THREE.MeshStandardMaterial({ color: 0xd9a438, metalness: 0.92, roughness: 0.2 })
    );
    goldKey.position.set(mx + 0.38, my, mz);
    group.add(pcb, goldKey);

    const heatsinkDepth = isGen5 ? 0.21 : 0.082;
    const labelTex = createStorageLabelTexture(
      isGen5 ? 'CRUCIAL T705' : 'WD SN850X',
      isGen5 ? '2 TB · 14500 MB/s' : '1 TB · 7300 MB/s',
      isGen5 ? '#f59e0b' : '#22c55e',
      '#131822'
    );
    const topMat = new THREE.MeshStandardMaterial({
      map: labelTex,
      roughness: 0.34,
      metalness: 0.52,
    });
    const finSideMat = new THREE.MeshStandardMaterial({
      map: createBrushedMetalTexture(isGen5 ? '#262d3d' : '#1b212c', 0.08),
      metalness: 0.82,
      roughness: 0.28,
    });

    const shield = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.20, heatsinkDepth),
      [finSideMat, finSideMat, finSideMat, finSideMat, topMat, finSideMat]
    );
    shield.position.set(mx, my, mz + heatsinkDepth / 2 + 0.014);
    group.add(shield);

    if (isGen5) {
      // Micro-finned CNC grooves + twin copper heatpipes along Gen5 M.2 cooler!
      const copperMat = new THREE.MeshStandardMaterial({ color: 0xd97736, metalness: 0.92, roughness: 0.2 });
      for (const dy of [-0.105, 0.105]) {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 10), copperMat);
        pipe.rotation.z = Math.PI / 2;
        pipe.position.set(mx, my + dy, mz + heatsinkDepth * 0.5);
        group.add(pipe);
      }
      for (let i = 0; i < 8; i++) {
        const groove = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.22, heatsinkDepth * 0.7), finSideMat);
        groove.position.set(mx - 0.30 + i * 0.086, my, mz + heatsinkDepth * 0.48);
        group.add(groove);
      }
    }

    const screw = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.026, 0.055, 12),
      new THREE.MeshStandardMaterial({ color: 0xdbe3ee, metalness: 0.92, roughness: 0.18 })
    );
    screw.rotation.x = Math.PI / 2;
    screw.position.set(mx - 0.40, my, mz + 0.02);
    group.add(screw);

    explodeOffset = new THREE.Vector3(-0.15, 0.08, 1.15);
    guideStart = new THREE.Vector3(mx, my, mz);
    guideEnd = new THREE.Vector3(mx - 0.15, my + 0.08, mz + 1.15);
  }

  tagComponent(group, 'storage');

  return {
    group,
    fans: [],
    cables,
    basePos: new THREE.Vector3(0, 0, 0),
    explodeOffset,
    guideStart,
    guideEnd,
  };
}

/* ============================================================================
   7. PSU ASSEMBLY (Honeycomb Rear + IEC C14 Socket + Top Grille + Modular Bank)
   ============================================================================ */
export function buildPsuAssembly(variant: string): BuiltPart {
  const group = new THREE.Group();
  const cables: THREE.Object3D[] = [];

  const configs: Record<
    string,
    {
      len: number;
      wattsText: string;
      certText: string;
      accent: string;
      bg: string;
      chassisHex: string;
      modular: boolean;
      cableColor: number;
    }
  > = {
    psu400: {
      len: 1.40,
      wattsText: '400W',
      certText: 'GENÉRICA · SIN 80+',
      accent: '#94a3b8',
      bg: '#3f4754',
      chassisHex: '#6c7482',
      modular: false,
      cableColor: 0xb45309,
    },
    psu550: {
      len: 1.52,
      wattsText: '550W',
      certText: '80+ BRONZE',
      accent: '#d97706',
      bg: '#161b24',
      chassisHex: '#1c212b',
      modular: false,
      cableColor: 0x161920,
    },
    psu750: {
      len: 1.66,
      wattsText: '750W',
      certText: '80+ GOLD MODULAR',
      accent: '#f59e0b',
      bg: '#12161e',
      chassisHex: '#171c25',
      modular: true,
      cableColor: 0x141820,
    },
    psu1000: {
      len: 1.86,
      wattsText: '1000W',
      certText: '80+ PLATINUM PRO',
      accent: '#e2e8f0',
      bg: '#10141c',
      chassisHex: '#1d2330',
      modular: true,
      cableColor: 0x1e2532,
    },
  };
  const cfg = configs[variant] ?? configs.psu750;

  const h = 0.86;
  const d = 1.42;
  const px = -2.12 + cfg.len / 2;
  const py = -1.73;
  const pz = -0.04;

  const bodyMat = new THREE.MeshStandardMaterial({
    map: createBrushedMetalTexture(cfg.chassisHex, 0.06),
    metalness: variant === 'psu400' ? 0.74 : 0.52,
    roughness: variant === 'psu400' ? 0.38 : 0.48,
  });

  const labelTex = createPsuLabelTexture(cfg.wattsText, cfg.certText, cfg.accent, cfg.bg);
  const labelMat = new THREE.MeshStandardMaterial({
    map: labelTex,
    roughness: 0.36,
    metalness: 0.28,
  });

  const rearHexMat = new THREE.MeshStandardMaterial({
    map: createMeshTexture('pro', [2, 2]),
    roughness: 0.48,
    metalness: 0.55,
  });

  // Main PSU steel housing: +Z wattage badge, -X honeycomb rear exhaust
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(cfg.len, h, d),
    [bodyMat, rearHexMat, bodyMat, bodyMat, labelMat, bodyMat]
  );
  box.position.set(px, py, pz);
  group.add(box);

  // Circular 135mm intake fan grille detail on top face (visible when exploded!)
  const grilleRingMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8, roughness: 0.3 });
  for (const r of [0.18, 0.34, 0.50]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 8, 28), grilleRingMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(px, py + h / 2 + 0.008, pz);
    group.add(ring);
  }

  // Authentic Rear IEC C14 3-Prong AC Inlet + Red/Black I/O Rocker Switch (-X)
  const inletHousing = new THREE.Mesh(
    new THREE.BoxGeometry(0.065, 0.24, 0.34),
    new THREE.MeshStandardMaterial({ color: 0x0b0e13, roughness: 0.65 })
  );
  inletHousing.position.set(-2.13, py - 0.14, pz + 0.24);
  group.add(inletHousing);

  const prongMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.2 });
  for (const [pyOff, pzOff] of [
    [0.04, 0],
    [-0.04, -0.07],
    [-0.04, 0.07],
  ]) {
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.025), prongMat);
    prong.position.set(-2.14, py - 0.14 + pyOff, pz + 0.24 + pzOff);
    group.add(prong);
  }

  const switchFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.18, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x0b0e13, roughness: 0.6 })
  );
  switchFrame.position.set(-2.13, py - 0.14, pz - 0.16);
  const switchBtn = new THREE.Mesh(
    new THREE.BoxGeometry(0.078, 0.13, 0.11),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 })
  );
  switchBtn.position.set(-2.14, py - 0.14, pz - 0.16);
  group.add(switchFrame, switchBtn);

  // Detailed Modular Connector Backplane (+X face on Gold & Platinum PSUs)
  if (cfg.modular) {
    const portMat = new THREE.MeshStandardMaterial({ color: 0x090c11, roughness: 0.55 });
    const pinTrim = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.35 });
    const backplane = new THREE.Mesh(new THREE.BoxGeometry(0.03, h - 0.16, d - 0.22), pinTrim);
    backplane.position.set(px + cfg.len / 2 + 0.01, py, pz);
    group.add(backplane);

    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4; col++) {
        const sock = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.16, 0.20), portMat);
        sock.position.set(px + cfg.len / 2 + 0.02, py - 0.15 + row * 0.28, pz - 0.38 + col * 0.25);
        group.add(sock);
      }
    }
  }

  // Combed Multi-Strand Cable Loom exiting right side (+X) toward rear cable space
  const exitX = px + cfg.len / 2;
  const bundle1 = createCombedCable(
    [
      new THREE.Vector3(exitX, py + 0.10, pz - 0.12),
      new THREE.Vector3(exitX + 0.26, py + 0.08, pz - 0.38),
      new THREE.Vector3(exitX + 0.22, py + 0.25, -0.78),
    ],
    3,
    0.022,
    0.052,
    'y',
    cfg.cableColor
  );
  const bundle2 = createCombedCable(
    [
      new THREE.Vector3(exitX, py - 0.12, pz + 0.12),
      new THREE.Vector3(exitX + 0.22, py - 0.10, pz - 0.22),
      new THREE.Vector3(exitX + 0.26, py + 0.05, -0.78),
    ],
    2,
    0.02,
    0.048,
    'y',
    variant === 'psu400' ? 0xd97706 : cfg.cableColor
  );
  group.add(bundle1, bundle2);
  cables.push(bundle1, bundle2);

  tagComponent(group, 'psu');

  return {
    group,
    fans: [],
    cables,
    basePos: new THREE.Vector3(0, 0, 0),
    explodeOffset: new THREE.Vector3(-1.12, -0.58, 1.15),
    guideStart: new THREE.Vector3(px, py, pz),
    guideEnd: new THREE.Vector3(px - 1.12, py - 0.58, pz + 1.15),
  };
}
