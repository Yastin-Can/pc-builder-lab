import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { PART_MAP } from '../data/catalog';
import { LAPTOP_PART_MAP } from '../data/laptopCatalog';
import {
  BuildConfig,
  ComponentCategoryId,
  DeviceMode,
  SimulationResult,
} from '../types/hardware';
import {
  BuiltPart,
  FanSpinner,
  buildCaseAssembly,
  buildCpuAssembly,
  buildGpuAssembly,
  buildMotherboardAssembly,
  buildPsuAssembly,
  buildRamAssembly,
  buildStorageAssembly,
} from './geometryBuilders';
import {
  buildLaptopBatteryAssembly,
  buildLaptopChassisAssembly,
  buildLaptopCoolingAssembly,
  buildLaptopCpuAssembly,
  buildLaptopGpuAssembly,
  buildLaptopRamAssembly,
  buildLaptopStorageAssembly,
} from './laptopBuilders';
import { createContactShadowTexture, createFloorGridTexture } from './textures';
import {
  GpuPerformanceProfile,
  detectGpuPerformanceProfile,
} from './gpuProfile';

export type { GpuPerformanceProfile } from './gpuProfile';

export interface HoverInfo {
  id: ComponentCategoryId;
  x: number;
  y: number;
}

export interface PCSceneCallbacks {
  onSelect: (id: ComponentCategoryId) => void;
  onHover: (info: HoverInfo | null) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

const ECO_MAX_PIXEL_RATIO = 1.25;
const HIGH_MAX_PIXEL_RATIO = 1.5;
const ECO_SHADOW_MAP_SIZE = 512;
const HIGH_SHADOW_MAP_SIZE = 1024;
// ~30 fps cap on 60/90/120 Hz displays without skipping into 20 fps due to rAF jitter
const ECO_MIN_FRAME_MS = 30;
const PMREM_CUBE_SIZE = 256;

interface AirflowCurveSpec {
  curve: THREE.CatmullRomCurve3;
  speedMult: number;
  minCaseTier: number; // 0 = all cases, 1 = mesh+, 2 = pro only
}

const DEFAULT_CAM_POS = new THREE.Vector3(2.85, 1.05, 8.15);
const EXPLODED_CAM_POS = new THREE.Vector3(4.55, 1.65, 10.65);
const DEFAULT_TARGET = new THREE.Vector3(-0.08, -0.06, 0.05);

const LAPTOP_CAM_POS = new THREE.Vector3(2.45, 1.85, 6.45);
const LAPTOP_EXPLODED_CAM_POS = new THREE.Vector3(3.45, 2.85, 8.25);
const LAPTOP_TARGET = new THREE.Vector3(-0.25, -1.20, 0.05);
const LAPTOP_EXPLODED_TARGET = new THREE.Vector3(-0.25, -0.95, 0.05);

function disposeObject(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.LineSegments) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m) continue;
        const std = m as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        m.dispose();
      }
    }
  });
}

export class PCSceneManager {
  private container: HTMLElement;
  private callbacks: PCSceneCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private pmremEnv: THREE.WebGLRenderTarget | null = null;
  private envInitTimer: number | null = null;
  private performanceProfile: GpuPerformanceProfile;

  private pcRoot = new THREE.Group();
  private parts: Partial<Record<ComponentCategoryId, BuiltPart>> = {};
  private allFans: FanSpinner[] = [];
  private floorMesh!: THREE.Mesh;
  private contactShadowMesh!: THREE.Mesh;
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private currentTheme: 'dark' | 'light' = 'dark';
  private deviceMode: DeviceMode = 'desktop';

  private guideLinesGroup = new THREE.Group();
  private guideMaterial: THREE.LineDashedMaterial;

  // Selection & hover visual highlight boxes
  private selectedBoxHelper: THREE.Box3Helper;
  private hoveredBoxHelper: THREE.Box3Helper;
  private selectedBox = new THREE.Box3();
  private hoveredBox = new THREE.Box3();

  // Airflow streamlines using a single InstancedMesh
  private desktopAirflowCurves: AirflowCurveSpec[] = [];
  private laptopAirflowCurves: AirflowCurveSpec[] = [];
  private airflowMesh!: THREE.InstancedMesh;
  private airflowDummy = new THREE.Object3D();
  private readonly airflowCoolColor = new THREE.Color(0x38bdf8);
  private readonly airflowWarmColor = new THREE.Color(0xf59e0b);
  private readonly airflowHotColor = new THREE.Color(0xef4444);
  private readonly airflowTmpColor = new THREE.Color();
  private readonly airflowPos = new THREE.Vector3();
  private readonly airflowLookPt = new THREE.Vector3();
  private airflowCountPerCurve = 6;
  private airflowVisible = true;
  private caseTierIndex = 1;

  // State
  private currentConfig: BuildConfig | null = null;
  private currentSim: SimulationResult | null = null;
  private selectedId: ComponentCategoryId = 'cpu';
  private hoveredId: ComponentCategoryId | null = null;
  private showGlass = true;
  private horizontalOffsetPx = 0;
  private targetExplode = 0;
  private explodeProgress = 0;
  private camAnimGoal: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;

  // Interaction & render lifecycle
  private raycaster = new THREE.Raycaster();
  private pointerNdc = new THREE.Vector2();
  private downPoint = { x: 0, y: 0 };
  private isDisposed = false;
  private isPaused = false;
  private isContextLost = false;
  private forceNextFrame = true;
  private rafId = 0;
  private lastFrameMs = performance.now();
  private elapsedSeconds = 0;
  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    callbacks: PCSceneCallbacks,
    initialTheme: 'dark' | 'light' = 'dark',
    initialProfile?: GpuPerformanceProfile
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.currentTheme = initialTheme;
    this.performanceProfile = initialProfile ?? detectGpuPerformanceProfile().profile;
    this.isPaused = typeof document !== 'undefined' && document.hidden;

    const isEco = this.performanceProfile === 'eco';
    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 320);

    // 1. Renderer (adaptive powerPreference & capped pixelRatio for iGPU stability)
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: isEco ? 'default' : 'high-performance',
      alpha: false,
    });
    this.renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, isEco ? ECO_MAX_PIXEL_RATIO : HIGH_MAX_PIXEL_RATIO)
    );
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(this.renderer.domElement);

    // 2. Scene & Studio Environment (initialized directly in active theme to prevent reload flash)
    const isLight = initialTheme === 'light';
    const bgHex = isLight ? '#e4e9f0' : '#13161b';
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.Fog(bgHex, 13, 28);
    this.scene.environmentIntensity = isLight ? 0.72 : 0.62;

    // 3. Camera & OrbitControls
    this.camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 60);
    this.camera.position.copy(DEFAULT_CAM_POS);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(DEFAULT_TARGET);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = isEco ? 0.1 : 0.06;
    this.controls.enablePan = true;
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 13.5;
    this.controls.maxPolarAngle = Math.PI * 0.56;
    this.controls.minPolarAngle = 0.25;
    this.controls.update();

    // Cancel automatic camera glide if user grabs the camera manually
    this.controls.addEventListener('start', () => {
      this.camAnimGoal = null;
    });

    // 4. Workshop 3-Point Studio Lighting + Workbench Floor
    this.setupLightingAndStage();

    // 5. PC Assembly Root & Exploded Guide Lines
    this.scene.add(this.pcRoot);

    this.guideMaterial = new THREE.LineDashedMaterial({
      color: 0x3b82f6,
      dashSize: 0.12,
      gapSize: 0.08,
      transparent: true,
      opacity: 0,
    });
    this.scene.add(this.guideLinesGroup);

    // 6. Bounding Box Highlight Helpers
    this.selectedBoxHelper = new THREE.Box3Helper(this.selectedBox, new THREE.Color(0x3b82f6));
    this.selectedBoxHelper.visible = false;
    this.scene.add(this.selectedBoxHelper);

    this.hoveredBoxHelper = new THREE.Box3Helper(this.hoveredBox, new THREE.Color(0x64748b));
    this.hoveredBoxHelper.visible = false;
    this.scene.add(this.hoveredBoxHelper);

    // 7. Thermal Airflow Particle Streamlines
    this.initAirflowSystem();

    // 8. Events, Visibility Pause, WebGL Context Resilience & ResizeObserver
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointerleave', this.handlePointerLeave);
    dom.addEventListener('webglcontextlost', this.handleContextLost, false);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored, false);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    // Defer lightweight RoomEnvironment PMREM slightly so initial compile & PMREM do not spike iGPU together
    if (!this.isPaused) {
      this.scheduleEnvironmentBuild(isEco ? 120 : 16);
      this.startLoop();
    }
  }

  private setupLightingAndStage(): void {
    const isLight = this.currentTheme === 'light';
    this.hemiLight = new THREE.HemisphereLight(
      0xdbeafe,
      isLight ? 0xcbd5e1 : 0x1e293b,
      isLight ? 0.82 : 0.6
    );
    this.scene.add(this.hemiLight);

    // Primary soft studio key light (front-top-right)
    const isEco = this.performanceProfile === 'eco';
    const shadowSize = isEco ? ECO_SHADOW_MAP_SIZE : HIGH_SHADOW_MAP_SIZE;
    this.keyLight = new THREE.DirectionalLight(0xfffaf3, 2.05);
    this.keyLight.position.set(5.2, 7.6, 6.8);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 22;
    const d = 4.6;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = isEco ? 0.02 : 0.012;
    this.scene.add(this.keyLight);

    // Cool fill light illuminating internal motherboard & components cleanly
    const fill = new THREE.DirectionalLight(0xbfdbfe, 0.96);
    fill.position.set(-4.5, 2.4, 5.8);
    this.scene.add(fill);

    // Subtle studio rim light from behind-top to sculpt chamfered edges
    const rim = new THREE.DirectionalLight(0xe2e8f0, 0.65);
    rim.position.set(-3.0, 4.8, -5.5);
    this.scene.add(rim);

    // Workshop mat floor plane sitting directly beneath PC rubber feet
    const floorTex = createFloorGridTexture(this.currentTheme);
    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.88,
      metalness: 0.06,
    });
    this.floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), floorMat);
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.position.y = -2.42;
    this.floorMesh.receiveShadow = true;
    this.scene.add(this.floorMesh);

    // Soft grounded contact ambient-occlusion shadow directly beneath the PC tower
    const contactMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    this.contactShadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3.2), contactMat);
    this.contactShadowMesh.rotation.x = -Math.PI / 2;
    this.contactShadowMesh.position.set(0, -2.412, 0);
    this.contactShadowMesh.userData.ignoreRaycast = true;
    this.scene.add(this.contactShadowMesh);
  }

  /**
   * Switches only the studio stage backdrop/floor between light and dark mode.
   * All physical 3D hardware components retain their authentic real-world colors.
   */
  public setTheme(theme: 'dark' | 'light'): void {
    if (this.currentTheme === theme) return;
    this.currentTheme = theme;
    const isLight = theme === 'light';
    const bgHex = isLight ? '#e4e9f0' : '#13161b';

    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.Fog(bgHex, 13, 28);
    this.hemiLight.groundColor.set(isLight ? 0xcbd5e1 : 0x1e293b);
    this.hemiLight.intensity = isLight ? 0.82 : 0.6;
    this.scene.environmentIntensity = isLight ? 0.72 : 0.62;

    const floorMat = this.floorMesh.material as THREE.MeshStandardMaterial;
    if (floorMat.map) floorMat.map.dispose();
    floorMat.map = createFloorGridTexture(theme);
    floorMat.needsUpdate = true;

    const accentHex = isLight ? 0x2563eb : 0x3b82f6;
    this.guideMaterial.color.setHex(accentHex);
    (this.selectedBoxHelper.material as THREE.LineBasicMaterial).color.setHex(accentHex);
    this.forceNextFrame = true;
  }

  private scheduleEnvironmentBuild(delayMs: number): void {
    if (this.envInitTimer !== null) {
      window.clearTimeout(this.envInitTimer);
      this.envInitTimer = null;
    }
    if (this.isDisposed || this.isPaused || this.isContextLost) return;
    if (delayMs <= 0) {
      this.buildEnvironment();
      return;
    }
    this.envInitTimer = window.setTimeout(() => {
      this.envInitTimer = null;
      this.buildEnvironment();
    }, delayMs);
  }

  private buildEnvironment(): void {
    if (this.isDisposed || this.isPaused || this.isContextLost) return;
    const isEco = this.performanceProfile === 'eco';
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    try {
      // In eco mode, sigma=0 skips the extra 6-face 20-sample Gaussian blur pass while keeping metallic IBL crisp
      const nextEnv = pmrem.fromScene(roomEnv, isEco ? 0 : 0.04, 0.1, 100, {
        size: PMREM_CUBE_SIZE,
      });
      this.pmremEnv?.dispose();
      this.pmremEnv = nextEnv;
      this.scene.environment = nextEnv.texture;
      this.scene.environmentIntensity = this.currentTheme === 'light' ? 0.72 : 0.62;
      this.forceNextFrame = true;
    } finally {
      roomEnv.dispose();
      pmrem.dispose();
    }
  }

  public getPerformanceProfile(): GpuPerformanceProfile {
    return this.performanceProfile;
  }

  public setPerformanceProfile(profile: GpuPerformanceProfile): void {
    if (this.performanceProfile === profile || this.isDisposed) return;
    this.performanceProfile = profile;
    const isEco = profile === 'eco';

    this.controls.dampingFactor = isEco ? 0.1 : 0.06;

    const shadowSize = isEco ? ECO_SHADOW_MAP_SIZE : HIGH_SHADOW_MAP_SIZE;
    this.keyLight.shadow.normalBias = isEco ? 0.02 : 0.012;
    if (this.keyLight.shadow.mapSize.x !== shadowSize) {
      this.keyLight.shadow.mapSize.set(shadowSize, shadowSize);
      this.keyLight.shadow.dispose();
      this.keyLight.shadow.map = null;
      this.keyLight.shadow.mapPass = null;
      this.keyLight.shadow.needsUpdate = true;
      this.renderer.shadowMap.needsUpdate = true;
    }

    this.handleResize();
    this.forceNextFrame = true;
  }

  private initAirflowSystem(): void {
    // Realistic front-to-rear & front-to-top curved airflow streamlines
    const defs: { pts: [number, number, number][]; speed: number; minTier: number }[] = [
      // Core rear exhaust path (exists on all cases, sluggish on closed)
      {
        pts: [
          [1.6, 0.65, 0.15],
          [0.3, 0.85, 0.12],
          [-0.85, 1.02, 0.18],
          [-2.55, 1.05, 0.05],
        ],
        speed: 0.52,
        minTier: 0,
      },
      {
        pts: [
          [1.5, -0.35, 0.2],
          [0.1, -0.25, 0.25],
          [-1.1, 0.15, 0.22],
          [-2.55, 0.95, 0.02],
        ],
        speed: 0.48,
        minTier: 0,
      },
      // Mid-tower Mesh intake streams
      {
        pts: [
          [2.45, 0.92, 0.12],
          [1.15, 0.98, 0.18],
          [-0.45, 1.08, 0.25],
          [-2.55, 1.12, 0.04],
        ],
        speed: 0.62,
        minTier: 1,
      },
      {
        pts: [
          [2.45, 0.55, -0.15],
          [1.05, 0.68, 0.02],
          [-0.65, 0.95, 0.14],
          [-2.55, 1.02, -0.06],
        ],
        speed: 0.58,
        minTier: 1,
      },
      {
        pts: [
          [2.45, -0.28, 0.15],
          [1.05, -0.32, 0.28],
          [-0.55, -0.18, 0.35],
          [-1.35, 0.45, 0.28],
          [-2.55, 0.98, 0.05],
        ],
        speed: 0.56,
        minTier: 1,
      },
      {
        pts: [
          [2.45, -0.58, -0.12],
          [0.95, -0.52, 0.18],
          [-0.85, -0.32, 0.32],
          [-0.95, 1.35, 0.12],
          [-0.65, 2.55, 0.04],
        ],
        speed: 0.54,
        minTier: 1,
      },
      // High-Airflow Pro extra front + top exhaust streams
      {
        pts: [
          [2.45, 1.32, 0.08],
          [1.2, 1.38, 0.12],
          [0.35, 1.65, 0.08],
          [0.35, 2.58, 0.02],
        ],
        speed: 0.66,
        minTier: 2,
      },
      {
        pts: [
          [2.45, 1.15, -0.18],
          [0.85, 1.32, -0.05],
          [-0.55, 1.62, 0.04],
          [-0.75, 2.58, 0.02],
        ],
        speed: 0.64,
        minTier: 2,
      },
      {
        pts: [
          [2.45, -0.95, 0.18],
          [1.15, -0.82, 0.32],
          [-0.45, -0.45, 0.42],
          [-0.78, 1.15, 0.35],
          [-0.78, 2.58, 0.1],
        ],
        speed: 0.6,
        minTier: 2,
      },
      {
        pts: [
          [2.45, 0.15, 0.28],
          [1.0, 0.25, 0.36],
          [-0.35, 0.55, 0.42],
          [-2.55, 1.08, 0.12],
        ],
        speed: 0.63,
        minTier: 2,
      },
    ];

    this.desktopAirflowCurves = defs.map((d) => ({
      curve: new THREE.CatmullRomCurve3(d.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))),
      speedMult: d.speed,
      minCaseTier: d.minTier,
    }));

    // Laptop bottom-intake -> radial blower -> rear & side exhaust airflow streams
    const laptopDefs: { pts: [number, number, number][]; speed: number; minTier: number }[] = [
      // Left blower stream (always active on single/dual/vapor)
      {
        pts: [
          [-1.45, -2.35, -0.15],
          [-1.48, -2.22, -0.58],
          [-1.35, -2.18, -1.05],
          [-1.35, -2.06, -1.95],
        ],
        speed: 0.62,
        minTier: 0,
      },
      {
        pts: [
          [-0.75, -2.35, -0.25],
          [-1.15, -2.20, -0.62],
          [-1.55, -2.18, -1.12],
          [-1.72, -2.02, -1.95],
        ],
        speed: 0.56,
        minTier: 0,
      },
      // Right blower streams (active on dual-fan & vapor chamber)
      {
        pts: [
          [1.45, -2.35, -0.15],
          [1.52, -2.22, -0.58],
          [1.38, -2.18, -1.05],
          [1.38, -2.06, -1.95],
        ],
        speed: 0.64,
        minTier: 1,
      },
      {
        pts: [
          [0.72, -2.35, -0.25],
          [1.18, -2.20, -0.62],
          [1.58, -2.18, -1.12],
          [1.76, -2.02, -1.95],
        ],
        speed: 0.58,
        minTier: 1,
      },
      // Side exhaust streams (active on Vapor Chamber Pro!)
      {
        pts: [
          [-1.55, -2.32, -0.45],
          [-1.75, -2.20, -0.58],
          [-2.35, -2.16, -0.58],
          [-2.95, -2.06, -0.58],
        ],
        speed: 0.66,
        minTier: 2,
      },
      {
        pts: [
          [1.55, -2.32, -0.45],
          [1.75, -2.20, -0.58],
          [2.35, -2.16, -0.58],
          [2.95, -2.06, -0.58],
        ],
        speed: 0.66,
        minTier: 2,
      },
    ];
    this.laptopAirflowCurves = laptopDefs.map((d) => ({
      curve: new THREE.CatmullRomCurve3(d.pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))),
      speedMult: d.speed,
      minCaseTier: d.minTier,
    }));

    const maxCurves = Math.max(this.desktopAirflowCurves.length, this.laptopAirflowCurves.length);
    const totalInstances = maxCurves * this.airflowCountPerCurve;
    // Sleek arrow-like tapered cone pointing along +Y (we orient along tangent)
    const geo = new THREE.ConeGeometry(0.036, 0.24, 6);
    geo.rotateX(Math.PI / 2); // align tip along +Z so lookAt() works naturally!
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.airflowMesh = new THREE.InstancedMesh(geo, mat, totalInstances);
    this.airflowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.airflowMesh.frustumCulled = false;
    this.airflowMesh.userData.ignoreRaycast = true;
    this.scene.add(this.airflowMesh);
  }

  private clearAllParts(): void {
    for (const [id, part] of Object.entries(this.parts) as [ComponentCategoryId, BuiltPart][]) {
      if (!part) continue;
      this.pcRoot.remove(part.group);
      disposeObject(part.group);
      delete this.parts[id];
    }
    this.allFans = [];
    this.hoveredId = null;
    this.selectedBoxHelper.visible = false;
    this.hoveredBoxHelper.visible = false;
  }

  private getDefaultCam() {
    if (this.deviceMode === 'laptop') {
      const exploded = this.targetExplode > 0.5;
      return {
        pos: (exploded ? LAPTOP_EXPLODED_CAM_POS : LAPTOP_CAM_POS).clone(),
        target: (exploded ? LAPTOP_EXPLODED_TARGET : LAPTOP_TARGET).clone(),
      };
    }
    return {
      pos: (this.targetExplode > 0.5 ? EXPLODED_CAM_POS : DEFAULT_CAM_POS).clone(),
      target: DEFAULT_TARGET.clone(),
    };
  }

  public updateBuild(
    mode: DeviceMode,
    config: BuildConfig,
    simulation: SimulationResult
  ): void {
    const modeChanged = this.deviceMode !== mode || this.currentConfig === null;
    if (modeChanged) {
      this.clearAllParts();
      this.deviceMode = mode;
      this.currentConfig = null;
      if (mode === 'laptop') {
        this.contactShadowMesh.scale.set(1.25, 1.35, 1);
        this.contactShadowMesh.position.set(-0.42, -2.412, 0.20);
      } else {
        this.contactShadowMesh.scale.set(1, 1, 1);
        this.contactShadowMesh.position.set(0, -2.412, 0);
      }
      this.camAnimGoal = this.getDefaultCam();
    }

    const prev = this.currentConfig;
    const prevTemp = this.currentSim?.estimatedTempC;
    const prevPost = this.currentSim?.postCode;
    const prevHours = this.currentSim?.batteryHours;
    const prevWatts = this.currentSim?.totalWatts;

    this.currentConfig = { ...config };
    this.currentSim = simulation;

    if (mode === 'laptop') {
      const cpuPart = LAPTOP_PART_MAP[config.cpu ?? 'lap_cpu_u'] ?? LAPTOP_PART_MAP.lap_cpu_u;
      const gpuPart = LAPTOP_PART_MAP[config.gpu ?? 'lap_gpu_igpu'] ?? LAPTOP_PART_MAP.lap_gpu_igpu;
      const ramPart = LAPTOP_PART_MAP[config.ram ?? 'lap_ram_16'] ?? LAPTOP_PART_MAP.lap_ram_16;
      const storagePart = LAPTOP_PART_MAP[config.storage ?? 'lap_ssd_1tb'] ?? LAPTOP_PART_MAP.lap_ssd_1tb;
      const coolPart = LAPTOP_PART_MAP[config.cooling ?? 'lap_cool_single'] ?? LAPTOP_PART_MAP.lap_cool_single;
      const batPart = LAPTOP_PART_MAP[config.battery ?? 'lap_bat_75'] ?? LAPTOP_PART_MAP.lap_bat_75;
      const chassisPart = LAPTOP_PART_MAP[config.chassis ?? 'lap_body_slim'] ?? LAPTOP_PART_MAP.lap_body_slim;

      this.caseTierIndex =
        coolPart.visualVariant === 'lap_cool_single'
          ? 0
          : coolPart.visualVariant === 'lap_cool_vapor'
            ? 2
            : 1;

      if (
        !prev ||
        prev.chassis !== config.chassis ||
        prevTemp !== simulation.estimatedTempC ||
        prevHours !== simulation.batteryHours ||
        prevWatts !== simulation.totalWatts
      ) {
        this.replacePart(
          'chassis',
          buildLaptopChassisAssembly(
            chassisPart.visualVariant,
            simulation.screenHz ?? 60,
            simulation.estimatedTempC,
            simulation.batteryHours ?? 6,
            simulation.totalWatts
          )
        );
      }
      if (!prev || prev.cpu !== config.cpu) {
        this.replacePart('cpu', buildLaptopCpuAssembly(cpuPart.visualVariant));
      }
      if (!prev || prev.gpu !== config.gpu) {
        this.replacePart('gpu', buildLaptopGpuAssembly(gpuPart.visualVariant));
      }
      if (!prev || prev.ram !== config.ram) {
        this.replacePart('ram', buildLaptopRamAssembly(ramPart.visualVariant));
      }
      if (!prev || prev.storage !== config.storage) {
        this.replacePart('storage', buildLaptopStorageAssembly(storagePart.visualVariant));
      }
      if (
        !prev ||
        prev.cooling !== config.cooling ||
        (prevTemp ?? 0) >= 78 !== simulation.estimatedTempC >= 78
      ) {
        this.replacePart(
          'cooling',
          buildLaptopCoolingAssembly(coolPart.visualVariant, simulation.estimatedTempC >= 78)
        );
      }
      if (!prev || prev.battery !== config.battery || prev.chassis !== config.chassis) {
        this.replacePart(
          'battery',
          buildLaptopBatteryAssembly(batPart.visualVariant, chassisPart.visualVariant)
        );
      }
    } else {
      const cpuPart = PART_MAP[config.cpu ?? 'cpu_mid'] ?? PART_MAP.cpu_mid;
      const moboPart = PART_MAP[config.motherboard ?? 'mobo_mid'] ?? PART_MAP.mobo_mid;
      const ramPart = PART_MAP[config.ram ?? 'ram_16_dual'] ?? PART_MAP.ram_16_dual;
      const gpuPart = PART_MAP[config.gpu ?? 'gpu_mid'] ?? PART_MAP.gpu_mid;
      const storagePart = PART_MAP[config.storage ?? 'storage_nvme4'] ?? PART_MAP.storage_nvme4;
      const psuPart = PART_MAP[config.psu ?? 'psu_750'] ?? PART_MAP.psu_750;
      const casePart = PART_MAP[config.case ?? 'case_mesh'] ?? PART_MAP.case_mesh;

      const hasTopAio = cpuPart.visualVariant === 'aio';
      const prevHadTopAio = prev
        ? (PART_MAP[prev.cpu ?? 'cpu_mid']?.visualVariant === 'aio')
        : false;
      const moboSlots = moboPart.metrics.moboRamSlots ?? 4;
      const prevMoboSlots = prev
        ? (PART_MAP[prev.motherboard ?? 'mobo_mid']?.metrics.moboRamSlots ?? 4)
        : -1;

      this.caseTierIndex =
        casePart.visualVariant === 'closed' ? 0 : casePart.visualVariant === 'pro' ? 2 : 1;

      if (!prev || prev.case !== config.case || hasTopAio !== prevHadTopAio) {
        this.replacePart('case', buildCaseAssembly(casePart.visualVariant, hasTopAio));
      }
      if (
        !prev ||
        prev.motherboard !== config.motherboard ||
        (moboPart.visualVariant === 'high' && prevPost !== simulation.postCode)
      ) {
        this.replacePart(
          'motherboard',
          buildMotherboardAssembly(
            moboPart.visualVariant,
            simulation.postCode,
            simulation.postCode !== 'A0'
          )
        );
      }
      if (
        !prev ||
        prev.cpu !== config.cpu ||
        (hasTopAio && prevTemp !== simulation.estimatedTempC) ||
        (cpuPart.visualVariant === 'hot_stock' &&
          (prevTemp ?? 0) >= 75 !== simulation.estimatedTempC >= 75)
      ) {
        this.replacePart(
          'cpu',
          buildCpuAssembly(
            cpuPart.visualVariant,
            simulation.estimatedTempC,
            simulation.estimatedTempC >= 78
          )
        );
      }
      if (!prev || prev.ram !== config.ram || moboSlots !== prevMoboSlots) {
        this.replacePart('ram', buildRamAssembly(ramPart.visualVariant, moboSlots));
      }
      if (!prev || prev.gpu !== config.gpu) {
        this.replacePart('gpu', buildGpuAssembly(gpuPart.visualVariant));
      }
      if (!prev || prev.storage !== config.storage) {
        this.replacePart('storage', buildStorageAssembly(storagePart.visualVariant));
      }
      if (!prev || prev.psu !== config.psu) {
        this.replacePart('psu', buildPsuAssembly(psuPart.visualVariant));
      }
    }

    this.rebuildFanList();
    this.rebuildGuideLines();
    this.applyGlassVisibility();
    this.applyExplodedPositions(this.explodeProgress);
    this.refreshHighlights();
    this.forceNextFrame = true;
  }

  private replacePart(id: ComponentCategoryId, built: BuiltPart): void {
    const existing = this.parts[id];
    if (existing) {
      this.pcRoot.remove(existing.group);
      disposeObject(existing.group);
    }
    this.parts[id] = built;
    this.pcRoot.add(built.group);
  }

  private rebuildFanList(): void {
    this.allFans = [];
    for (const part of Object.values(this.parts)) {
      if (part) {
        this.allFans.push(...part.fans);
      }
    }
  }

  private rebuildGuideLines(): void {
    while (this.guideLinesGroup.children.length > 0) {
      const child = this.guideLinesGroup.children[0];
      this.guideLinesGroup.remove(child);
      if (child instanceof THREE.Line) {
        child.geometry.dispose();
      }
    }

    for (const part of Object.values(this.parts)) {
      if (!part?.guideStart || !part.guideEnd) continue;
      const geo = new THREE.BufferGeometry().setFromPoints([part.guideStart, part.guideEnd]);
      const line = new THREE.Line(geo, this.guideMaterial);
      line.computeLineDistances();
      line.userData.ignoreRaycast = true;
      this.guideLinesGroup.add(line);
    }
  }

  public setSelected(id: ComponentCategoryId): void {
    if (this.selectedId === id) return;
    this.selectedId = id;
    this.refreshHighlights();
    this.forceNextFrame = true;
  }

  public setExploded(exploded: boolean): void {
    this.targetExplode = exploded ? 1 : 0;
    this.camAnimGoal = this.getDefaultCam();
    this.forceNextFrame = true;
  }

  public setShowAirflow(show: boolean): void {
    this.airflowVisible = show;
    this.airflowMesh.visible = show;
    this.forceNextFrame = true;
  }

  public setShowGlass(show: boolean): void {
    this.showGlass = show;
    this.applyGlassVisibility();
    this.forceNextFrame = true;
  }

  public setHorizontalOffset(px: number): void {
    if (this.horizontalOffsetPx === px) return;
    this.horizontalOffsetPx = px;
    this.applyCameraProjection();
    this.forceNextFrame = true;
  }

  public resetCamera(): void {
    this.camAnimGoal = this.getDefaultCam();
    this.forceNextFrame = true;
  }

  private applyGlassVisibility(): void {
    const shell = this.deviceMode === 'laptop' ? this.parts.chassis : this.parts.case;
    const glass = shell?.subGroups?.glassPanel;
    if (glass) {
      glass.visible = this.showGlass && this.explodeProgress < 0.28;
    }
  }

  private applyExplodedPositions(rawProgress: number): void {
    const t = rawProgress * rawProgress * (3 - 2 * rawProgress); // smoothstep

    for (const [id, part] of Object.entries(this.parts) as [ComponentCategoryId, BuiltPart][]) {
      if (!part) continue;

      // Standard whole-group offset
      part.group.position.set(
        part.basePos.x + part.explodeOffset.x * t,
        part.basePos.y + part.explodeOffset.y * t,
        part.basePos.z + part.explodeOffset.z * t
      );

      // Hide static routing cables when exploded so they don't awkwardly float/stretch
      const showCables = t < 0.14;
      for (const cable of part.cables) {
        cable.visible = showCables;
      }

      // Special multi-stage separation for CPU (chip vs heatsink vs AIO radiator)
      if (id === 'cpu' && part.subGroups) {
        const chip = part.subGroups.cpuChip;
        const cooler = part.subGroups.cooler;
        const rad = part.subGroups.aioRadiator;
        if (chip) chip.position.set(0, 0, 0.44 * t);
        if (cooler) cooler.position.set(0, 0, 1.56 * t);
        if (rad) rad.position.set(0, 1.15 * t, 0);
      }

      // Special separation for Case front mesh panel + tempered glass
      if (id === 'case' && part.subGroups) {
        const front = part.subGroups.frontPanel;
        const glass = part.subGroups.glassPanel;
        if (front) front.position.set(1.22 * t, 0, 0);
        if (glass) {
          glass.position.set(2.4 * t, 0, 2.35 * t);
          glass.visible = this.showGlass && t < 0.28;
        }
      }

      // Special multi-layer separation for Laptop Chassis (lid up-back, shell down, keyboard deck lifted)
      if (id === 'chassis' && part.subGroups) {
        const lid = part.subGroups.displayLid;
        const bottomShell = part.subGroups.bottomShell;
        const deck = part.subGroups.glassPanel;
        if (lid) lid.position.set(0, 1.05 * t, -0.58 * t);
        if (bottomShell) bottomShell.position.set(0, -0.42 * t, 0);
        if (deck) {
          deck.position.set(0, 1.12 * t, 0);
          deck.visible = this.showGlass && t < 0.28;
        }
      }

      // Subtle fan-out stagger between Desktop RAM sticks in exploded mode
      if (id === 'ram' && this.deviceMode === 'desktop') {
        part.group.children.forEach((stick) => {
          const order = (stick.userData.stickOrder as number) ?? 0;
          stick.position.set(order * 0.08 * t, 0, order * 0.06 * t);
        });
      }
    }

    this.guideMaterial.opacity = Math.max(0, (t - 0.12) * 0.72);
    this.guideLinesGroup.visible = t > 0.12;
  }

  private refreshHighlights(): void {
    // Reset & apply crisp emissive tint per component
    for (const [id, part] of Object.entries(this.parts) as [ComponentCategoryId, BuiltPart][]) {
      if (!part) continue;
      const isSelected = id === this.selectedId;
      const isHovered = id === this.hoveredId && !isSelected;

      part.group.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!(m instanceof THREE.MeshStandardMaterial)) continue;
          if (m.userData.__origEmissive === undefined) {
            m.userData.__origEmissive = m.emissive.getHex();
            m.userData.__origIntensity = m.emissiveIntensity;
          }
          const origHex = m.userData.__origEmissive as number;
          const origInt = m.userData.__origIntensity as number;

          const isShell = id === 'case' || id === 'chassis';
          if (isSelected && !isShell) {
            m.emissive.setHex(origInt > 0.3 ? origHex : 0x3b82f6);
            m.emissiveIntensity = origInt > 0.3 ? origInt + 0.16 : 0.14;
          } else if (isHovered && !isShell) {
            m.emissive.setHex(origInt > 0.3 ? origHex : 0x94a3b8);
            m.emissiveIntensity = origInt > 0.3 ? origInt + 0.08 : 0.1;
          } else {
            m.emissive.setHex(origHex);
            m.emissiveIntensity = origInt;
          }
        }
      });
    }

    this.updateSelectionBoxes();
  }

  private computePartBounds(root: THREE.Object3D, out: THREE.Box3): boolean {
    out.makeEmpty();
    root.updateWorldMatrix(true, true);
    const meshBox = new THREE.Box3();
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !obj.visible) return;
      if (obj.userData.excludeFromBounds || obj.userData.ignoreRaycast) return;
      meshBox.setFromObject(obj);
      out.union(meshBox);
    });
    return !out.isEmpty();
  }

  private updateSelectionBoxes(): void {
    const selPart = this.parts[this.selectedId];
    if (selPart && this.computePartBounds(selPart.group, this.selectedBox)) {
      this.selectedBox.expandByScalar(0.05);
      this.selectedBoxHelper.visible = true;
    } else {
      this.selectedBoxHelper.visible = false;
    }

    if (this.hoveredId && this.hoveredId !== this.selectedId) {
      const hovPart = this.parts[this.hoveredId];
      if (hovPart && this.computePartBounds(hovPart.group, this.hoveredBox)) {
        this.hoveredBox.expandByScalar(0.04);
        this.hoveredBoxHelper.visible = true;
      } else {
        this.hoveredBoxHelper.visible = false;
      }
    } else {
      this.hoveredBoxHelper.visible = false;
    }
  }

  private pickComponent(clientX: number, clientY: number): ComponentCategoryId | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const hits = this.raycaster.intersectObjects(this.pcRoot.children, true);

    for (const hit of hits) {
      if (!hit.object.visible) continue;
      if (hit.object.userData.ignoreRaycast) continue;
      const cid = hit.object.userData.componentId as ComponentCategoryId | undefined;
      if (cid) return cid;
    }
    return null;
  }

  private handlePointerMove = (e: PointerEvent): void => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const hitId = this.pickComponent(e.clientX, e.clientY);

    if (hitId !== this.hoveredId) {
      this.hoveredId = hitId;
      this.refreshHighlights();
      this.forceNextFrame = true;
    }

    this.renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';

    if (hitId) {
      this.callbacks.onHover({
        id: hitId,
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    } else {
      this.callbacks.onHover(null);
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.downPoint = { x: e.clientX, y: e.clientY };
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const dx = e.clientX - this.downPoint.x;
    const dy = e.clientY - this.downPoint.y;
    if (Math.hypot(dx, dy) > 6) return; // user was orbiting, not clicking

    const hitId = this.pickComponent(e.clientX, e.clientY);
    if (hitId) {
      this.selectedId = hitId;
      this.refreshHighlights();
      this.forceNextFrame = true;
      this.callbacks.onSelect(hitId);
    }
  };

  private handlePointerLeave = (): void => {
    if (this.hoveredId !== null) {
      this.hoveredId = null;
      this.refreshHighlights();
      this.forceNextFrame = true;
      this.callbacks.onHover(null);
    }
  };

  private applyCameraProjection(): void {
    if (this.isDisposed) return;
    const w = Math.max(this.container.clientWidth, 200);
    const h = Math.max(this.container.clientHeight, 200);
    const aspect = w / h;
    this.camera.aspect = aspect;
    // Slightly wider vertical FOV on narrow portrait viewports so the full tower fits cleanly
    this.camera.fov = aspect < 1.0 ? 45 : 38;

    // Shift camera frustum so the PC centers cleanly in the open canvas space beside the floating HUD
    if (this.horizontalOffsetPx !== 0 && w >= 720) {
      this.camera.setViewOffset(w, h, -this.horizontalOffsetPx, 0, w, h);
    } else {
      this.camera.clearViewOffset();
    }
    this.camera.updateProjectionMatrix();
  }

  private handleResize(): void {
    if (this.isDisposed || this.isContextLost) return;
    const w = Math.max(this.container.clientWidth, 200);
    const h = Math.max(this.container.clientHeight, 200);
    const maxDpr =
      this.performanceProfile === 'eco' ? ECO_MAX_PIXEL_RATIO : HIGH_MAX_PIXEL_RATIO;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    this.applyCameraProjection();
    this.renderer.setSize(w, h);
    this.forceNextFrame = true;
  }

  private startLoop(): void {
    if (this.isDisposed || this.isPaused || this.isContextLost || this.rafId !== 0) return;
    this.lastFrameMs = performance.now();
    this.rafId = requestAnimationFrame(this.animate);
  }

  private stopLoop(): void {
    if (this.rafId !== 0) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  private handleVisibilityChange = (): void => {
    if (this.isDisposed) return;
    if (document.hidden) {
      this.isPaused = true;
      this.stopLoop();
      if (this.envInitTimer !== null) {
        window.clearTimeout(this.envInitTimer);
        this.envInitTimer = null;
      }
      return;
    }

    this.isPaused = false;
    this.lastFrameMs = performance.now();
    this.forceNextFrame = true;
    if (!this.pmremEnv && !this.isContextLost) {
      this.scheduleEnvironmentBuild(this.performanceProfile === 'eco' ? 120 : 16);
    }
    this.startLoop();
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.isContextLost = true;
    this.stopLoop();
    if (this.envInitTimer !== null) {
      window.clearTimeout(this.envInitTimer);
      this.envInitTimer = null;
    }
    this.callbacks.onContextLost?.();
  };

  private handleContextRestored = (): void => {
    if (this.isDisposed) return;
    this.isContextLost = false;

    this.pmremEnv?.dispose();
    this.pmremEnv = null;
    this.scene.environment = null;

    this.keyLight.shadow.dispose();
    this.keyLight.shadow.map = null;
    this.keyLight.shadow.mapPass = null;
    this.keyLight.shadow.needsUpdate = true;
    this.renderer.shadowMap.needsUpdate = true;

    // Flag all procedural CanvasTextures and materials for re-upload onto the fresh GL context
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (!m) continue;
          const std = m as THREE.MeshStandardMaterial;
          if (std.map) std.map.needsUpdate = true;
          m.needsUpdate = true;
        }
      }
    });

    this.handleResize();
    this.callbacks.onContextRestored?.();

    if (!this.isPaused) {
      this.scheduleEnvironmentBuild(this.performanceProfile === 'eco' ? 120 : 16);
      this.forceNextFrame = true;
      this.startLoop();
    }
  };

  private updateAirflow(elapsed: number): void {
    if (!this.airflowVisible) return;

    const sim = this.currentSim;
    const speedFactor = sim ? sim.fanSpeedFactor : 1.0;
    const thermalRatio = sim ? sim.thermalRatio : 0.35;

    const coolColor = this.airflowCoolColor;
    const warmColor = this.airflowWarmColor;
    const hotColor = this.airflowHotColor;
    const tmpColor = this.airflowTmpColor;
    const pos = this.airflowPos;
    const lookPt = this.airflowLookPt;

    const activeCurves =
      this.deviceMode === 'laptop' ? this.laptopAirflowCurves : this.desktopAirflowCurves;

    let idx = 0;
    for (let c = 0; c < activeCurves.length; c++) {
      const spec = activeCurves[c];
      const active = spec.minCaseTier <= this.caseTierIndex && this.explodeProgress < 0.55;

      for (let i = 0; i < this.airflowCountPerCurve; i++) {
        if (!active) {
          this.airflowDummy.position.set(0, -100, 0);
          this.airflowDummy.scale.setScalar(0.0001);
          this.airflowDummy.updateMatrix();
          this.airflowMesh.setMatrixAt(idx, this.airflowDummy.matrix);
          idx++;
          continue;
        }

        const effectiveSpeed =
          spec.speedMult * (this.caseTierIndex === 0 ? 0.52 : 0.72 + speedFactor * 0.42);
        const u = (elapsed * effectiveSpeed + i / this.airflowCountPerCurve + c * 0.13) % 1;
        spec.curve.getPointAt(u, pos);
        spec.curve.getPointAt(Math.min(0.999, u + 0.025), lookPt);

        this.airflowDummy.position.copy(pos);
        this.airflowDummy.lookAt(lookPt);

        // Smooth fade-in and fade-out at ends of path
        const edgeFade = Math.sin(u * Math.PI);
        const baseScale = this.deviceMode === 'laptop' ? 0.78 : 1.0;
        const scale = baseScale * (0.55 + edgeFade * 0.65) * (1 - this.explodeProgress * 1.6);
        this.airflowDummy.scale.set(scale, scale, scale * 1.2);
        this.airflowDummy.updateMatrix();
        this.airflowMesh.setMatrixAt(idx, this.airflowDummy.matrix);

        // Cold cyan intake transitioning to warm/hot exhaust based on system temperature!
        const heatProgress = Math.max(0, Math.min(1, u * (0.4 + thermalRatio * 0.95)));
        if (heatProgress < 0.55) {
          tmpColor.lerpColors(coolColor, warmColor, heatProgress / 0.55);
        } else {
          tmpColor.lerpColors(warmColor, hotColor, (heatProgress - 0.55) / 0.45);
        }
        this.airflowMesh.setColorAt(idx, tmpColor);
        idx++;
      }
    }

    // Hide any trailing unused instances when switching between desktop (10) & laptop (6) curves
    while (idx < this.airflowMesh.count) {
      this.airflowDummy.position.set(0, -100, 0);
      this.airflowDummy.scale.setScalar(0.0001);
      this.airflowDummy.updateMatrix();
      this.airflowMesh.setMatrixAt(idx, this.airflowDummy.matrix);
      idx++;
    }

    this.airflowMesh.instanceMatrix.needsUpdate = true;
    if (this.airflowMesh.instanceColor) {
      this.airflowMesh.instanceColor.needsUpdate = true;
    }
  }

  private animate = (nowMs: number): void => {
    this.rafId = 0;
    if (this.isDisposed || this.isPaused || this.isContextLost) return;
    this.rafId = requestAnimationFrame(this.animate);

    const elapsedMs = Math.max(0, nowMs - this.lastFrameMs);
    if (
      !this.forceNextFrame &&
      this.performanceProfile === 'eco' &&
      elapsedMs < ECO_MIN_FRAME_MS
    ) {
      return;
    }
    this.forceNextFrame = false;

    const dt = Math.min(elapsedMs / 1000, 0.05);
    this.lastFrameMs = nowMs;
    this.elapsedSeconds += dt;
    const elapsed = this.elapsedSeconds;

    // 1. Spin all case, GPU, CPU & AIO fans proportionally to system heat!
    const speedFactor = this.currentSim ? this.currentSim.fanSpeedFactor : 1.0;
    for (const fan of this.allFans) {
      const spin = dt * 6.5 * fan.baseRpm * speedFactor * fan.direction;
      fan.object.rotation[fan.axis] += spin;
    }

    // 2. Smooth Exploded View interpolation
    if (Math.abs(this.explodeProgress - this.targetExplode) > 0.001) {
      this.explodeProgress +=
        (this.targetExplode - this.explodeProgress) * Math.min(1, dt * 6.5);
      if (Math.abs(this.explodeProgress - this.targetExplode) < 0.002) {
        this.explodeProgress = this.targetExplode;
      }
      this.applyExplodedPositions(this.explodeProgress);
      this.updateSelectionBoxes();
    }

    // 3. Smooth Camera glide on Explode toggle or Reset button
    if (this.camAnimGoal) {
      const alpha = Math.min(1, dt * 5.2);
      this.camera.position.lerp(this.camAnimGoal.pos, alpha);
      this.controls.target.lerp(this.camAnimGoal.target, alpha);
      if (
        this.camera.position.distanceTo(this.camAnimGoal.pos) < 0.04 &&
        this.controls.target.distanceTo(this.camAnimGoal.target) < 0.02
      ) {
        this.camAnimGoal = null;
      }
    }

    // 4. Update dynamic thermal airflow streamlines
    this.updateAirflow(elapsed);

    this.controls.update(dt);
    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.isDisposed = true;
    this.stopLoop();
    if (this.envInitTimer !== null) {
      window.clearTimeout(this.envInitTimer);
      this.envInitTimer = null;
    }
    this.resizeObserver.disconnect();
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    dom.removeEventListener('pointerup', this.handlePointerUp);
    dom.removeEventListener('pointerleave', this.handlePointerLeave);
    dom.removeEventListener('webglcontextlost', this.handleContextLost, false);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored, false);

    this.controls.dispose();
    this.pmremEnv?.dispose();
    this.pmremEnv = null;
    this.keyLight.shadow.dispose();
    this.guideMaterial.dispose();
    disposeObject(this.scene);
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
