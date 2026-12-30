import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { getPerfumeBySlug, type PerfumeProduct } from '../data/perfumes';
import type { SimulationConfig } from '../physics/types';
import { buildProductBottle3D, resolveEngravingStyle } from './bottleModels';
import {
  BOTTLE_BODY_R,
  BOTTLE_BODY_TOP_Y,
  BOTTLE_CAP_BOT_Y,
  BOTTLE_CAP_R,
  BOTTLE_CAP_TOP_Y,
  BOTTLE_COLLAR_R,
} from './perfumeGeometryUtils';
import { createEnvironmentForProduct, type EnvironmentRig } from './environments';
import { createBasaltRockPedestal } from './rockPedestal';
import { createSculptedPetalGeometry } from './petalGeometry';
import {
  createContactShadowTexture,
  createEngravingMaps,
  createPetalTexture,
} from './textures';
import { clankAudio } from '../utils/clankAudio';

type PetalState = 'falling' | 'floor' | 'bottle';
export type PerfumeSceneMode = 'entrance' | 'showcase' | 'camera-rock' | 'view-360';
export type PerfumeDragMode = 'auto' | 'environment' | 'bottle';

const ZOOM_MIN = 0.52;
const ZOOM_MAX = 3.2;

interface Petal3D {
  state: PetalState;
  px: number;
  py: number;
  pz: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  avx: number;
  avy: number;
  avz: number;
  scale: number;
  mass: number;
  flutterPhase: number;
  flutterFreq: number;
  spiralBias: number;
  age: number;
  restAge: number;
  restLifetime: number;
  isAmbient: boolean;
  launchDelay: number;
}

const TOTAL_PETALS = 360;
const AMBIENT_COUNT = 72;
const DESCENT_DURATION = 3.15;

// Pre-allocated math helpers outside render loop
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _scale = new THREE.Vector3();
const _mat = new THREE.Matrix4();
const _localPos = new THREE.Vector3();
const _localQuat = new THREE.Quaternion();
const _invBottleQuat = new THREE.Quaternion();
const _color = new THREE.Color();

// Rich velvety crimson red rose petal tints tuned for crisp contrast against white
const PETAL_TINTS = [
  0xdc2640, // vivid crimson velvet
  0xb91630, // deep American beauty ruby
  0x9a0e26, // rich Bordeaux heart
  0xe6455d, // backlit scarlet rose edge
  0x840b20, // dark garnet shadow petal
  0xcf1d38, // classic red rose petal
];

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export class PerfumeSceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private mode: PerfumeSceneMode;
  private product: PerfumeProduct;
  private frameId = 0;
  private disposed = false;

  private bottlePivot: THREE.Group;
  private bottleModel: THREE.Group | null = null;
  private bottleDisposables: Array<{ dispose: () => void }> = [];
  private swirlTexture: THREE.CanvasTexture | null = null;
  private shadowMesh: THREE.Mesh;
  private rockPedestal: THREE.Group | null = null;
  private envRig: EnvironmentRig | null = null;
  private petalMesh: THREE.InstancedMesh | null = null;
  private petals: Petal3D[] = [];
  private prevWobbleZ = 0;
  private prevWobbleX = 0;
  private armedTiltZ = false;
  private armedTiltX = false;
  private lastDragTiltSpeedZ = 0;
  private lastDragTiltSpeedX = 0;

  // Smooth zoom & 360° orbit camera state with zero dead zones
  private zoomFactor = 1.0;
  private targetZoomFactor = 1.0;
  private lastNotifiedZoom = 1.0;
  private dragMode: PerfumeDragMode = 'auto';
  private envAzimuth = 0;
  private targetEnvAzimuth = 0;
  private envAzimuthVel = 0;
  private envPolar = 0.14;
  private targetEnvPolar = 0.14;
  private dragTarget: 'bottle' | 'environment' = 'bottle';
  private raycaster = new THREE.Raycaster();
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist = 0;
  private onZoomChange?: (zoom: number) => void;

  // Expressive rubbery spring scale per bottle size (S / M / L / XL / XXL)
  private bottleScaleX = 1.0;
  private bottleScaleY = 1.0;
  private bottleScaleZ = 1.0;
  private targetScaleX = 1.0;
  private targetScaleY = 1.0;
  private targetScaleZ = 1.0;
  private scaleVx = 0;
  private scaleVy = 0;
  private scaleVz = 0;

  // Animated specular shine & crimson lightning glint light
  private sheenLight: THREE.PointLight;
  private rimLight: THREE.DirectionalLight;
  private rockRedSpot: THREE.PointLight | null = null;

  private sharedDisposables: Array<{ dispose: () => void }> = [];

  private simTime = 0;
  private seqTime = 0;
  private impactTriggered = false;
  private descentComplete = false;
  private reducedMotion = false;
  private bottleLoaded = false;

  private wobbleX = 0;
  private wobbleZ = 0;
  private wobbleVx = 0;
  private wobbleVz = 0;
  private bounceY = 0;
  private bounceVy = 0;

  // Spontaneous rolling wind gust engine (pushes both petals AND tilts the 3D bottle!)
  private gustTimer = 2.6;
  private gustActive = false;
  private gustAge = 0;
  private gustDuration = 3.2;
  private gustDirX = 1;
  private gustDirZ = 0.2;
  private gustPeak = 2.4;
  private currentGustX = 0;
  private currentGustZ = 0;

  private isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private userYaw = 0;
  private userPitch = 0;
  private userYawVel = 0;
  private userPitchVel = 0;
  private targetUserYaw = 0;
  private targetUserPitch = 0;

  private pointerNdcX = 0;
  private pointerNdcY = 0;
  private pointerVx = 0;
  private pointerVy = 0;
  private pointerEnergy = 0;

  private configRef: { current: SimulationConfig };
  private onReady?: () => void;

  private boundResize: () => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundWheel: (e: WheelEvent) => void;

  constructor(
    container: HTMLElement,
    configRef: { current: SimulationConfig },
    options?: {
      mode?: PerfumeSceneMode;
      product?: PerfumeProduct;
      reducedMotion?: boolean;
      onReady?: () => void;
      onZoomChange?: (zoom: number) => void;
    },
  ) {
    this.container = container;
    this.configRef = configRef;
    this.mode = options?.mode ?? 'entrance';
    this.product = options?.product ?? getPerfumeBySlug('yours-truly');
    this.reducedMotion = options?.reducedMotion ?? false;
    this.onReady = options?.onReady;
    this.onZoomChange = options?.onZoomChange;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(1, container.clientWidth || window.innerWidth);
    const height = Math.max(1, container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure =
      this.mode === 'camera-rock' ? 1.12 : this.mode === 'view-360' ? 1.18 : 1.15;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    container.appendChild(canvas);

    this.scene = new THREE.Scene();

    // Camera framed per scene mode
    this.camera = new THREE.PerspectiveCamera(
      34,
      width / height,
      0.1,
      60,
    );
    if (this.mode === 'camera-rock') {
      // Exact reference Camera screen framing: bold bottle seated flush atop basalt rock slab
      this.camera.position.set(0, 1.38, 7.15);
      this.camera.lookAt(0, 0.72, 0);
    } else if (this.mode === 'view-360') {
      this.camera.position.set(0, 1.62, 6.9);
      this.camera.lookAt(0, 1.35, 0);
    } else if (this.mode === 'showcase') {
      this.camera.position.set(0, 1.75, 7.6);
      this.camera.lookAt(0, 1.38, 0);
    } else {
      this.camera.position.set(0, 2.05, 8.9);
      this.camera.lookAt(0, 1.34, 0);
    }

    // Studio RoomEnvironment reflection map for high-gloss crystal & brushed metallic shine
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    this.scene.environment = envTarget.texture;
    this.sharedDisposables.push(envTarget);
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Softbox elongated highlights for haute-parfumerie glass sparkle (hardware GPUs)
    if (!this.isSoftwareGl) {
      RectAreaLightUniformsLib.init();
      const stripLeft = new THREE.RectAreaLight(0xffffff, 4.2, 0.65, 5.2);
      stripLeft.position.set(-2.6, 2.2, 3.0);
      stripLeft.lookAt(0, 1.4, 0);
      this.scene.add(stripLeft);

      const stripRight = new THREE.RectAreaLight(0xffe0e6, 3.2, 0.5, 4.8);
      stripRight.position.set(2.8, 2.0, 2.2);
      stripRight.lookAt(0, 1.4, 0);
      this.scene.add(stripRight);
    }

    // Balanced studio lighting rig with dramatic red rim glint on camera-rock
    const hemi = new THREE.HemisphereLight(
      this.mode === 'camera-rock' ? 0xf2f2f2 : 0xffffff,
      this.mode === 'camera-rock' ? 0x525252 : 0xeaeaea,
      this.mode === 'camera-rock' ? 1.05 : 1.32,
    );
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(
      0xffffff,
      this.mode === 'camera-rock' ? 2.4 : 2.3,
    );
    keyLight.position.set(-4.0, 7.4, 5.8);
    if (!this.isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 20;
      keyLight.shadow.camera.left = -4;
      keyLight.shadow.camera.right = 4;
      keyLight.shadow.camera.top = 5;
      keyLight.shadow.camera.bottom = -2;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    this.scene.add(keyLight);

    // Dramatic accent rim light (echoes raw crimson edge light on rock & matte bottle)
    const accentHex = new THREE.Color(this.product.environment.accentColor).getHex();
    this.rimLight = new THREE.DirectionalLight(
      accentHex,
      this.mode === 'camera-rock'
        ? this.product.environment.rimIntensity
        : this.mode === 'showcase'
          ? 2.4
          : 1.85,
    );
    this.rimLight.position.set(4.5, 2.2, 1.4);
    this.scene.add(this.rimLight);

    if (this.mode === 'camera-rock') {
      const rockRedSpot = new THREE.PointLight(accentHex, 11.5, 7.0, 1.45);
      rockRedSpot.position.set(2.35, 0.25, 1.35);
      this.rockRedSpot = rockRedSpot;
      this.scene.add(rockRedSpot);
    }

    const fillLight = new THREE.DirectionalLight(0xf6f6f6, this.product.finish.matte ? 0.55 : 0.92);
    fillLight.position.set(3.5, 2.0, 5.0);
    this.scene.add(fillLight);

    // Moving high-gloss specular sweep light (kept gentle on pure matte bottles)
    this.sheenLight = new THREE.PointLight(0xffffff, this.product.finish.matte ? 1.2 : 5.0, 9.5, 1.8);
    this.sheenLight.position.set(-2.2, 2.6, 2.6);
    this.scene.add(this.sheenLight);

    // Mount sculptural fractured rock pedestal + bespoke fragrance environment
    if (this.mode === 'camera-rock') {
      this.mountRockForProduct(this.product);
      this.mountEnvironment(this.product);
    }

    // Contact shadow plane seated flush on y = 0.004
    const shadowTex = createContactShadowTexture();
    const shadowGeo = new THREE.PlaneGeometry(
      this.mode === 'camera-rock' ? 2.15 : 3.2,
      this.mode === 'camera-rock' ? 1.85 : 3.2,
    );
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity:
        this.mode === 'camera-rock'
          ? 0.56
          : this.mode === 'showcase' || this.mode === 'view-360'
            ? 0.48
            : 0.04,
      depthWrite: false,
    });
    this.shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    this.shadowMesh.position.y = 0.004;
    this.shadowMesh.renderOrder = 0;
    this.scene.add(this.shadowMesh);
    this.sharedDisposables.push(shadowTex, shadowGeo, shadowMat);

    // Bottle pivot centered at bottom-center (y = 0)
    this.bottlePivot = new THREE.Group();
    if (this.mode !== 'entrance') {
      this.bottlePivot.position.set(0, 0, 0);
      this.descentComplete = true;
      this.impactTriggered = true;
    } else {
      this.bottlePivot.position.set(0, 7.6, 0);
    }
    this.scene.add(this.bottlePivot);

    // Build crimson red 3D sculpted rose petals on entrance mode
    if (this.mode === 'entrance') {
      const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      const petalGeo = createSculptedPetalGeometry();
      const petalTex = createPetalTexture(maxAniso);
      const petalMat = new THREE.MeshStandardMaterial({
        map: petalTex,
        color: 0xffffff,
        roughness: 0.56,
        metalness: 0.02,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.96,
        depthWrite: true,
      });
      this.petalMesh = new THREE.InstancedMesh(petalGeo, petalMat, TOTAL_PETALS);
      this.petalMesh.frustumCulled = false;
      this.petalMesh.renderOrder = 4;
      this.scene.add(this.petalMesh);
      this.sharedDisposables.push(petalGeo, petalTex, petalMat);

      for (let i = 0; i < TOTAL_PETALS; i++) {
        _color.setHex(PETAL_TINTS[i % PETAL_TINTS.length]);
        this.petalMesh.setColorAt(i, _color);
      }
      if (this.petalMesh.instanceColor) {
        this.petalMesh.instanceColor.needsUpdate = true;
      }
      this.initPetals();
    }

    // Load & style the real GLB perfume bottle with refined smaller cap
    this.mountProduct(this.product);

    this.boundResize = this.handleResize.bind(this);
    this.boundPointerDown = this.handlePointerDown.bind(this);
    this.boundPointerMove = this.handlePointerMove.bind(this);
    this.boundPointerUp = this.handlePointerUp.bind(this);
    this.boundWheel = this.handleWheel.bind(this);

    window.addEventListener('resize', this.boundResize);
    canvas.addEventListener('pointerdown', this.boundPointerDown);
    canvas.addEventListener('wheel', this.boundWheel, { passive: false });
    window.addEventListener('pointermove', this.boundPointerMove, { passive: true });
    window.addEventListener('pointerup', this.boundPointerUp);
    window.addEventListener('pointercancel', this.boundPointerUp);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.startLoop();
  }

  private rockDisposables: Array<{ dispose: () => void }> = [];

  private clearRock(): void {
    if (this.rockPedestal) {
      this.scene.remove(this.rockPedestal);
      this.rockPedestal = null;
    }
    for (const d of this.rockDisposables) d.dispose();
    this.rockDisposables = [];
  }

  private mountRockForProduct(product: PerfumeProduct): void {
    if (this.mode !== 'camera-rock') return;
    this.clearRock();
    const envType = product.environment.type;
    const crimsonRight =
      envType === 'obsidian-monolith-rock'
        ? 1.0
        : envType === 'blood-pool-rock'
          ? 1.25
          : envType === 'rose-petals'
            ? 0.25
            : 0.0;
    const rock = createBasaltRockPedestal({
      toneHex: product.environment.pedestalTone,
      crimsonRight,
    });
    rock.group.position.set(0, 0, 0);
    this.rockPedestal = rock.group;
    this.rockDisposables = rock.disposables;
    this.scene.add(rock.group);
  }

  private clearEnvironment(): void {
    if (this.envRig) {
      this.scene.remove(this.envRig.group);
      for (const d of this.envRig.disposables) d.dispose();
      this.envRig = null;
    }
  }

  private mountEnvironment(product: PerfumeProduct): void {
    if (this.mode !== 'camera-rock') return;
    this.clearEnvironment();
    const rig = createEnvironmentForProduct(product.environment);
    this.scene.add(rig.group);
    this.envRig = rig;
  }

  public setBottleScale(sx: number, sy: number, sz: number): void {
    // Expressive rubbery puff impulse when switching between S / M / L / XL / XXL
    const kick = Math.sign(sx - this.targetScaleX);
    this.targetScaleX = sx;
    this.targetScaleY = sy;
    this.targetScaleZ = sz;
    this.scaleVx += kick * 0.45;
    this.scaleVy += kick * 0.35;
    this.scaleVz += kick * 0.45;
  }

  public setDragMode(mode: PerfumeDragMode): void {
    this.dragMode = mode;
  }

  public resetView(): void {
    this.targetZoomFactor = 1.0;
    this.targetEnvAzimuth = 0;
    this.envAzimuthVel = 0;
    this.targetEnvPolar = 0.14;
    this.targetUserYaw = 0;
    this.userYawVel = 0;
    this.targetUserPitch = 0;
    this.onZoomChange?.(1.0);
  }

  public zoomBy(delta: number): void {
    if (this.mode === 'entrance') return;
    this.targetZoomFactor = clamp(this.targetZoomFactor + delta, ZOOM_MIN, ZOOM_MAX);
    this.onZoomChange?.(this.targetZoomFactor);
  }

  public setZoom(value: number): void {
    if (this.mode === 'entrance') return;
    this.targetZoomFactor = clamp(value, ZOOM_MIN, ZOOM_MAX);
    this.lastNotifiedZoom = this.targetZoomFactor;
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  public setProduct(nextProduct: PerfumeProduct): void {
    if (this.product.slug === nextProduct.slug && this.bottleModel) return;
    this.product = nextProduct;
    const accentHex = new THREE.Color(nextProduct.environment.accentColor).getHex();
    this.rimLight.color.setHex(accentHex);
    this.rimLight.intensity =
      this.mode === 'camera-rock' ? nextProduct.environment.rimIntensity : 2.2;
    if (this.rockRedSpot) {
      this.rockRedSpot.color.setHex(accentHex);
      this.rockRedSpot.intensity =
        nextProduct.environment.type === 'obsidian-monolith-rock'
          ? 12.5
          : nextProduct.environment.type === 'blood-pool-rock'
            ? 14.0
            : 4.5;
    }
    if (this.mode === 'camera-rock') {
      this.mountRockForProduct(nextProduct);
      this.mountEnvironment(nextProduct);
    }
    this.mountProduct(nextProduct);
  }

  private clearBottle(): void {
    if (this.bottleModel) {
      this.bottlePivot.remove(this.bottleModel);
      this.bottleModel = null;
    }
    this.swirlTexture = null;
    for (const d of this.bottleDisposables) {
      d.dispose();
    }
    this.bottleDisposables = [];
  }

  private mountProduct(product: PerfumeProduct): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    buildProductBottle3D(product, maxAniso, {
      isSoftwareGl: this.isSoftwareGl,
      enableSwirl: true,
    })
      .then((built) => {
        if (this.disposed || this.product.slug !== product.slug) {
          for (const d of built.disposables) d.dispose();
          return;
        }
        this.clearBottle();

        this.bottleModel = built.group;
        this.swirlTexture = built.swirlTexture;
        this.bottleDisposables = built.disposables;
        this.bottlePivot.add(built.group);
        this.bottleLoaded = true;

        // Re-stamp direct-to-glass engraving once Cormorant Garamond is loaded for razor-sharp carved serif type
        if (built.labelMaterial && typeof document !== 'undefined' && document.fonts?.ready) {
          const matRef = built.labelMaterial;
          document.fonts.ready.then(() => {
            if (this.disposed || this.bottleModel !== built.group) return;
            const style = resolveEngravingStyle(product);
            const freshMaps = createEngravingMaps(maxAniso, {
              brand: product.brand,
              title: product.name,
              subtitle: product.concentration.toUpperCase(),
              inkColor: style.inkColor,
              accentColor: style.accentColor,
              borderColor: style.borderColor,
              isDarkBottle: style.isDarkBottle,
            });
            this.bottleDisposables.push(
              freshMaps.colorMap,
              freshMaps.bumpMap,
              freshMaps.roughnessMap,
            );
            matRef.map = freshMaps.colorMap;
            matRef.bumpMap = freshMaps.bumpMap;
            matRef.roughnessMap = freshMaps.roughnessMap;
            matRef.needsUpdate = true;
          });
        }

        this.onReady?.();
      })
      .catch((err) => {
        console.warn('Could not build perfume 3D model:', err);
        this.onReady?.();
      });
  }

  private initPetals(): void {
    this.petals = [];
    for (let i = 0; i < TOTAL_PETALS; i++) {
      const isAmbient = i < AMBIENT_COUNT;
      this.petals.push(this.createPetal(isAmbient, i));
    }
  }

  private createPetal(isAmbient: boolean, idx: number): Petal3D {
    const sizeBase = isAmbient
      ? lerp(0.11, 0.21, Math.random())
      : lerp(0.14, 0.27, Math.random());

    if (isAmbient) {
      return {
        state: 'falling',
        px: (Math.random() - 0.5) * 9.4,
        py: 1.4 + Math.random() * 6.8,
        pz: (Math.random() - 0.5) * 5.0,
        vx: (Math.random() - 0.5) * 0.4,
        vy: -0.55 - Math.random() * 0.52,
        vz: (Math.random() - 0.5) * 0.25,
        rx: Math.random() * Math.PI * 2,
        ry: Math.random() * Math.PI * 2,
        rz: Math.random() * Math.PI * 2,
        avx: (Math.random() - 0.5) * 1.4,
        avy: (Math.random() - 0.5) * 1.6,
        avz: (Math.random() - 0.5) * 1.2,
        scale: sizeBase,
        mass: 0.78 + Math.random() * 0.42,
        flutterPhase: Math.random() * Math.PI * 2,
        flutterFreq: 1.5 + Math.random() * 1.4,
        spiralBias: (Math.random() - 0.5) * 1.8,
        age: 0,
        restAge: 0,
        restLifetime: 12 + Math.random() * 14,
        isAmbient: true,
        launchDelay: 0,
      };
    }

    const spread = 0.55 + Math.pow(Math.random(), 0.7) * 2.1;
    const angle = Math.random() * Math.PI * 2;
    const wave = (idx - AMBIENT_COUNT) / (TOTAL_PETALS - AMBIENT_COUNT);
    return {
      state: 'falling',
      px: Math.cos(angle) * spread * 0.75,
      py: 6.2 + Math.random() * 4.5,
      pz: Math.sin(angle) * spread * 0.75,
      vx: Math.cos(angle) * (0.2 + Math.random() * 0.65),
      vy: -0.9 - Math.random() * 1.35,
      vz: Math.sin(angle) * (0.2 + Math.random() * 0.65),
      rx: Math.random() * Math.PI * 2,
      ry: Math.random() * Math.PI * 2,
      rz: Math.random() * Math.PI * 2,
      avx: (Math.random() - 0.5) * 2.8,
      avy: (Math.random() - 0.5) * 2.5,
      avz: (Math.random() - 0.5) * 2.4,
      scale: sizeBase,
      mass: 0.75 + Math.random() * 0.5,
      flutterPhase: Math.random() * Math.PI * 2,
      flutterFreq: 1.8 + Math.random() * 1.8,
      spiralBias: (Math.random() - 0.5) * 2.2,
      age: 0,
      restAge: 0,
      restLifetime: 22 + Math.random() * 20,
      isAmbient: false,
      launchDelay: wave < 0.42 ? 0.1 + wave * 4.2 : 999,
    };
  }

  public replay(): void {
    if (this.mode !== 'entrance') return;
    this.seqTime = 0;
    this.impactTriggered = false;
    this.descentComplete = false;
    this.wobbleX = 0;
    this.wobbleZ = 0;
    this.wobbleVx = 0;
    this.wobbleVz = 0;
    this.bounceY = 0;
    this.bounceVy = 0;
    this.targetUserYaw = 0;
    this.targetUserPitch = 0;
    this.userYaw = 0;
    this.userPitch = 0;
    this.bottlePivot.position.set(0, 7.6, 0);
    this.bottlePivot.rotation.set(0, 0, 0);
    this.initPetals();
  }

  public triggerBagBurst(): void {
    if (this.mode !== 'entrance') return;
    this.wobbleVx += (Math.random() - 0.5) * 0.8;
    this.wobbleVz += (Math.random() - 0.5) * 0.9;

    let launchedFromTop = 0;
    for (let i = 0; i < this.petals.length; i++) {
      const p = this.petals[i];
      if (p.state === 'floor') {
        const dx = p.px;
        const dz = p.pz;
        const dist = Math.hypot(dx, dz) + 0.08;
        const radialForce = clamp(4.8 - dist * 0.65, 1.4, 5.2) * (0.75 + Math.random() * 0.55);
        p.state = 'falling';
        p.vx = (dx / dist) * radialForce + (Math.random() - 0.5) * 1.4;
        p.vy = 1.65 + Math.random() * 2.6;
        p.vz = (dz / dist) * radialForce + (Math.random() - 0.5) * 1.4;
        p.avx = (Math.random() - 0.5) * 5.2;
        p.avy = (Math.random() - 0.5) * 4.5;
        p.avz = (Math.random() - 0.5) * 5.2;
        p.restAge = 0;
      } else if (!p.isAmbient && p.state === 'falling') {
        if (p.launchDelay > 10 || launchedFromTop < 120) {
          launchedFromTop++;
          const angle = Math.random() * Math.PI * 2;
          const r = 0.08 + Math.random() * 0.85;
          p.launchDelay = Math.random() * 0.25;
          p.px = Math.cos(angle) * r;
          p.py = 3.6 + Math.random() * 2.6;
          p.pz = Math.sin(angle) * r;
          p.vx = Math.cos(angle) * (1.2 + Math.random() * 2.8);
          p.vy = -1.2 - Math.random() * 1.8;
          p.vz = Math.sin(angle) * (1.2 + Math.random() * 2.8);
          p.avx = (Math.random() - 0.5) * 4.8;
          p.avy = (Math.random() - 0.5) * 4.2;
          p.avz = (Math.random() - 0.5) * 4.8;
        }
      }
    }
  }

  private fireTouchdownExplosion(): void {
    this.bounceVy = 1.42;
    this.wobbleVx = 0.55;
    this.wobbleVz = -0.82;

    for (let i = AMBIENT_COUNT; i < TOTAL_PETALS; i++) {
      const p = this.petals[i];
      if (p.state === 'bottle') continue;
      const angle = (i * 2.39996 + Math.random() * 0.35) % (Math.PI * 2);
      const startR = 0.45 + Math.random() * 0.55;

      if (p.launchDelay > 10) {
        const speed = 2.6 + Math.pow(Math.random(), 0.72) * 4.6;
        p.launchDelay = Math.random() * 0.14;
        p.state = 'falling';
        p.px = Math.cos(angle) * startR;
        p.py = 0.12 + Math.random() * 0.45;
        p.pz = Math.sin(angle) * startR;
        p.vx = Math.cos(angle) * speed;
        p.vy = 1.15 + Math.random() * 3.15;
        p.vz = Math.sin(angle) * speed;
        p.avx = (Math.random() - 0.5) * 6.5;
        p.avy = (Math.random() - 0.5) * 5.2;
        p.avz = (Math.random() - 0.5) * 6.5;
      } else if (p.state === 'falling' && p.py < 2.2) {
        const dist = Math.hypot(p.px, p.pz) + 0.1;
        const boost = 2.4 + Math.random() * 2.0;
        p.vx += (p.px / dist) * boost;
        p.vy += 0.9 + Math.random() * 1.4;
        p.vz += (p.pz / dist) * boost;
      }
    }
  }

  private handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(width, height);
  }

  private handleWheel(e: WheelEvent): void {
    if (this.mode === 'entrance') return;
    e.preventDefault();
    const normDelta = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaY;
    this.targetZoomFactor = clamp(
      this.targetZoomFactor + normDelta * 0.0018,
      ZOOM_MIN,
      ZOOM_MAX,
    );
    this.onZoomChange?.(this.targetZoomFactor);
  }

  private handlePointerDown(e: PointerEvent): void {
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      this.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      this.isDragging = false;
      return;
    }

    this.isDragging = true;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.userYawVel = 0;
    this.userPitchVel = 0;
    this.envAzimuthVel = 0;
    this.lastDragTiltSpeedZ = 0;
    this.lastDragTiltSpeedX = 0;
    if (this.mode === 'camera-rock') {
      clankAudio.unlock();
      // Right-click or explicit 'environment' mode ALWAYS orbits the 3D scene with zero dead zones!
      if (this.dragMode === 'environment' || e.button === 2) {
        this.dragTarget = 'environment';
      } else if (this.dragMode === 'bottle') {
        this.dragTarget = 'bottle';
      } else {
        const rect = this.renderer.domElement.getBoundingClientRect();
        const ndc = new THREE.Vector2(
          ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
          -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1,
        );
        this.raycaster.setFromCamera(ndc, this.camera);
        const hits = this.bottleModel
          ? this.raycaster.intersectObject(this.bottleModel, true)
          : [];
        this.dragTarget = hits.length > 0 ? 'bottle' : 'environment';
      }
    } else {
      this.dragTarget = 'bottle';
    }
  }

  private handlePointerMove(e: PointerEvent): void {
    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.activePointers.size === 2 && this.mode !== 'entrance') {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (this.lastPinchDist > 0) {
          const delta = (this.lastPinchDist - dist) * 0.0085;
          this.targetZoomFactor = clamp(this.targetZoomFactor + delta, ZOOM_MIN, ZOOM_MAX);
          this.onZoomChange?.(this.targetZoomFactor);
        }
        this.lastPinchDist = dist;
        return;
      }
    }

    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const nextX = (e.clientX / w) * 2 - 1;
    const nextY = -(e.clientY / h) * 2 + 1;
    this.pointerVx = clamp((nextX - this.pointerNdcX) * 28, -5, 5);
    this.pointerVy = clamp((nextY - this.pointerNdcY) * 28, -5, 5);
    const moved = Math.hypot(nextX - this.pointerNdcX, nextY - this.pointerNdcY);
    if (moved > 0.002) {
      this.pointerEnergy = Math.min(1, this.pointerEnergy + moved * 5);
    }
    this.pointerNdcX = nextX;
    this.pointerNdcY = nextY;

    if (this.isDragging) {
      const dx = e.clientX - this.dragStartX;
      const dy = e.clientY - this.dragStartY;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;

      if (this.mode === 'camera-rock') {
        if (this.dragTarget === 'environment') {
          // Freely orbit the entire 3D environment with crisp 1:1 responsiveness
          this.targetEnvAzimuth -= dx * 0.0095;
          this.envAzimuthVel = -dx * 0.0095;
          this.targetEnvPolar = clamp(this.targetEnvPolar + dy * 0.0072, -0.08, 1.24);
        } else {
          // Dragging ON the bottle rotates & tilts it against the basalt rock slab
          this.targetUserYaw += dx * 0.011;
          this.userYawVel = dx * 0.011;

          const prevZ = this.wobbleZ;
          const prevX = this.wobbleX;

          const tiltDz = -dx * 0.0032;
          const tiltDx = dy * 0.0044;
          this.wobbleZ = clamp(this.wobbleZ + tiltDz, -0.36, 0.36);
          this.wobbleX = clamp(this.wobbleX + tiltDx, -0.30, 0.30);

          this.lastDragTiltSpeedZ = clamp(tiltDz * 38, -4.0, 4.0);
          this.lastDragTiltSpeedX = clamp(tiltDx * 38, -4.0, 4.0);

          if (Math.abs(this.wobbleZ) > 0.055) this.armedTiltZ = true;
          if (Math.abs(this.wobbleX) > 0.055) this.armedTiltX = true;

          const slammedZ =
            this.armedTiltZ && prevZ * this.wobbleZ <= 0 && Math.abs(this.lastDragTiltSpeedZ) > 0.55;
          const slammedX =
            this.armedTiltX && prevX * this.wobbleX <= 0 && Math.abs(this.lastDragTiltSpeedX) > 0.55;

          if (slammedZ || slammedX) {
            const hitSpeed = Math.max(
              slammedZ ? Math.abs(this.lastDragTiltSpeedZ) : 0,
              slammedX ? Math.abs(this.lastDragTiltSpeedX) : 0,
            );
            clankAudio.play(clamp((hitSpeed - 0.35) / 2.8, 0.14, 1.0));
            if (slammedZ) this.armedTiltZ = false;
            if (slammedX) this.armedTiltX = false;
          }
        }
      } else {
        this.targetUserYaw += dx * 0.009;
        this.targetUserPitch = clamp(this.targetUserPitch + dy * 0.0045, -0.35, 0.45);
        this.userYawVel = dx * 0.009;
        this.userPitchVel = dy * 0.0045;
      }
    }
  }

  private handlePointerUp(e: PointerEvent): void {
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) {
      this.lastPinchDist = 0;
    }
    if (this.isDragging && this.mode === 'camera-rock' && this.dragTarget === 'bottle') {
      this.wobbleVz = this.lastDragTiltSpeedZ * 0.25;
      this.wobbleVx = this.lastDragTiltSpeedX * 0.25;
    }
    this.isDragging = false;
  }

  private stepSimulation(rawDt: number): void {
    const config = this.configRef.current;
    if (config.paused) return;

    const motionScale = this.reducedMotion ? 0.5 : 1.0;
    const dt = Math.min(rawDt, 0.04) * motionScale;
    this.simTime += dt;
    this.seqTime += dt;

    // 1. Animate internal crimson perfume swirl + sharp sweeping lightning shine
    if (this.swirlTexture) {
      this.swirlTexture.offset.x = (this.simTime * 0.09) % 1;
      this.swirlTexture.offset.y = Math.sin(this.simTime * 0.45) * 0.08;
    }

    // Sweeping specular flash gliding across crystal facets like a luxury studio film
    const sweepAngle = this.simTime * 0.72;
    this.sheenLight.position.set(
      Math.cos(sweepAngle) * 3.1,
      2.1 + Math.sin(sweepAngle * 1.6) * 0.9,
      Math.sin(sweepAngle) * 2.4 + 1.2,
    );
    // Occasional delicate crystal glint flash pulse
    const glint = Math.pow(Math.max(0, Math.sin(this.simTime * 1.35)), 6.0);
    this.sheenLight.intensity = 4.6 + glint * 7.5;

    this.pointerEnergy = Math.max(0, this.pointerEnergy - rawDt * 2.4);
    this.pointerVx *= 0.9;
    this.pointerVy *= 0.9;

    // Advance spontaneous rolling wind gusts (both during entrance and while settled!)
    if (this.mode === 'entrance' && this.descentComplete) {
      if (!this.gustActive) {
        this.gustTimer -= dt;
        this.currentGustX = lerp(this.currentGustX, 0, dt * 2.5);
        this.currentGustZ = lerp(this.currentGustZ, 0, dt * 2.5);
        if (this.gustTimer <= 0) {
          this.gustActive = true;
          this.gustAge = 0;
          this.gustDuration = 2.6 + Math.random() * 2.0;
          this.gustDirX = Math.random() < 0.5 ? 1 : -1;
          this.gustDirZ = (Math.random() - 0.5) * 0.65;
          this.gustPeak = 2.2 + Math.random() * 2.2;
          // Occasionally lift a few resting floor petals & dislodge cap petals when a brisk gust arrives
          if (this.gustPeak > 3.2) {
            for (let k = 0; k < this.petals.length; k++) {
              const pk = this.petals[k];
              if (pk.state === 'floor' && Math.random() < 0.24) {
                pk.state = 'falling';
                pk.vx = this.gustDirX * (1.8 + Math.random() * 2.2);
                pk.vy = 0.8 + Math.random() * 1.4;
                pk.vz = this.gustDirZ * 1.2 + (Math.random() - 0.5) * 0.8;
                pk.avx = (Math.random() - 0.5) * 4.0;
                pk.avz = (Math.random() - 0.5) * 4.0;
                pk.restAge = 0;
              }
            }
          }
        }
      } else {
        this.gustAge += dt;
        const gp = clamp(this.gustAge / this.gustDuration, 0, 1);
        // Smooth asymmetric swell mimicking a natural wind gust hitting and easing off
        const env = Math.sin(Math.pow(gp, 0.72) * Math.PI);
        this.currentGustX = this.gustDirX * this.gustPeak * env;
        this.currentGustZ = this.gustDirZ * this.gustPeak * env;
        if (gp >= 1) {
          this.gustActive = false;
          this.gustTimer = 3.2 + Math.random() * 3.8;
        }
      }
    } else {
      this.currentGustX = 0;
      this.currentGustZ = 0;
    }

    // 2. Update bottle kinematics (entrance zigzag descent vs showcase hero spin)
    if (this.mode === 'entrance') {
      const p = clamp(this.seqTime / DESCENT_DURATION, 0, 1);

      if (p < 1.0) {
        const easeOut = 1 - Math.pow(1 - p, 2.15);
        const y = lerp(7.6, 0.0, easeOut);
        const swayEnv = Math.pow(1 - p, 1.08);
        const zigzagFreq = Math.PI * 3.1;
        const x = Math.sin(p * zigzagFreq) * 1.85 * swayEnv;
        const z = Math.sin(p * zigzagFreq * 0.55) * 0.55 * swayEnv;

        const bankZ = -Math.cos(p * zigzagFreq) * 0.34 * swayEnv;
        const tiltX = Math.sin(p * zigzagFreq * 0.8 + 0.6) * 0.20 * swayEnv;
        const spinY = (1 - Math.pow(1 - p, 2.6)) * Math.PI * 2.0;

        this.bottlePivot.position.set(x, y, z);
        this.bottlePivot.rotation.order = 'YXZ';
        this.bottlePivot.rotation.set(
          tiltX + this.userPitch,
          spinY + this.userYaw,
          bankZ,
        );

        const hRatio = clamp(y / 7.6, 0, 1);
        this.shadowMesh.position.set(x, 0.004, z);
        this.shadowMesh.scale.setScalar(lerp(0.95, 2.35, hRatio));
        (this.shadowMesh.material as THREE.MeshBasicMaterial).opacity = lerp(
          0.74,
          0.04,
          Math.pow(hRatio, 0.7),
        );
      } else {
        if (!this.impactTriggered) {
          this.impactTriggered = true;
          this.descentComplete = true;
          this.fireTouchdownExplosion();
        }

        this.bounceVy -= 22.0 * dt;
        this.bounceY += this.bounceVy * dt;
        if (this.bounceY < 0) {
          this.bounceY = 0;
          this.bounceVy = Math.abs(this.bounceVy) > 0.12 ? -this.bounceVy * 0.26 : 0;
        }

        // Physical wind torque: spontaneous breeze visibly leans & tilts the bottle downwind
        // before its weighted crystal base springs it gracefully back upright!
        const windTargetTiltZ = -this.currentGustX * 0.068;
        const windTargetTiltX = this.currentGustZ * 0.055;
        const flutterBuffet =
          Math.abs(this.currentGustX) > 0.3
            ? Math.sin(this.simTime * 7.2) * 0.014 * Math.min(1, Math.abs(this.currentGustX) * 0.3)
            : 0;

        this.wobbleVx +=
          (-22.0 * (this.wobbleX - windTargetTiltX) - 4.8 * this.wobbleVx) * dt;
        this.wobbleVz +=
          (-20.0 * (this.wobbleZ - (windTargetTiltZ + flutterBuffet)) - 4.5 * this.wobbleVz) * dt;
        this.wobbleX += this.wobbleVx * dt;
        this.wobbleZ += this.wobbleVz * dt;

        if (!this.isDragging) {
          this.targetUserYaw += this.userYawVel * 0.65;
          this.userYawVel *= Math.pow(0.08, dt);
          this.targetUserPitch = THREE.MathUtils.damp(this.targetUserPitch, 0, 1.4, dt);
          this.userPitchVel *= Math.pow(0.08, dt);
        }
        this.userYaw = THREE.MathUtils.damp(this.userYaw, this.targetUserYaw, 8.5, dt);
        this.userPitch = THREE.MathUtils.damp(this.userPitch, this.targetUserPitch, 8.5, dt);

        // Shift bottle subtly along the floor plane when wind hits hardest
        const windSlideX = clamp(this.currentGustX * 0.045, -0.22, 0.22);
        const idleSwayY = Math.sin(this.simTime * 0.36) * 0.10;
        this.bottlePivot.position.set(windSlideX, this.bounceY, 0);
        this.bottlePivot.rotation.order = 'YXZ';
        this.bottlePivot.rotation.set(
          this.wobbleX + this.userPitch,
          idleSwayY + this.userYaw,
          this.wobbleZ,
        );

        this.shadowMesh.position.set(windSlideX - this.wobbleZ * 0.38, 0.004, 0);
        this.shadowMesh.scale.setScalar(0.95 + this.bounceY * 0.35 + Math.abs(this.wobbleZ) * 0.28);
        (this.shadowMesh.material as THREE.MeshBasicMaterial).opacity = clamp(
          0.74 - this.bounceY * 0.25,
          0.35,
          0.76,
        );
      }
    } else if (this.mode === 'camera-rock') {
      // Camera-Rock mode: realistic gravity-driven tipping & inelastic collision against basalt.
      // Audio fires STRICTLY ONCE when a tilted bottom edge drops back down and hits the flat stone!
      this.prevWobbleZ = this.wobbleZ;
      this.prevWobbleX = this.wobbleX;

      if (!this.isDragging) {
        this.targetUserYaw += this.userYawVel * 0.72;
        this.userYawVel *= Math.pow(0.08, dt);

        // Gravity torque pulls whichever tilted side is raised back down toward the flat rock plateau (0)
        if (Math.abs(this.wobbleZ) > 0.001 || Math.abs(this.wobbleVz) > 0.01) {
          const gravZ = -Math.sign(this.wobbleZ || this.wobbleVz) * 6.8;
          this.wobbleVz += (gravZ - 14.0 * this.wobbleZ - 1.6 * this.wobbleVz) * dt;
          this.wobbleZ += this.wobbleVz * dt;

          // Edge collided with basalt rock crossing flat (0)
          if (this.prevWobbleZ !== 0 && this.prevWobbleZ * this.wobbleZ <= 0) {
            const impactSpeed = Math.abs(this.wobbleVz);
            this.wobbleZ = 0;

            if (this.armedTiltZ && impactSpeed > 0.42) {
              clankAudio.play(clamp((impactSpeed - 0.3) / 2.4, 0.14, 1.0));
            }
            this.armedTiltZ = false;

            // Inelastic glass-on-stone rebound: settles fast instead of ringing forever
            if (impactSpeed > 1.15) {
              this.wobbleVz = -this.wobbleVz * 0.24;
              // Allow a single softer secondary tap only if rebound genuinely lifts the opposite edge
              this.armedTiltZ = Math.abs(this.wobbleVz) > 0.65;
            } else {
              this.wobbleVz = 0;
            }
          }
        }

        if (Math.abs(this.wobbleX) > 0.001 || Math.abs(this.wobbleVx) > 0.01) {
          const gravX = -Math.sign(this.wobbleX || this.wobbleVx) * 6.8;
          this.wobbleVx += (gravX - 14.0 * this.wobbleX - 1.6 * this.wobbleVx) * dt;
          this.wobbleX += this.wobbleVx * dt;

          if (this.prevWobbleX !== 0 && this.prevWobbleX * this.wobbleX <= 0) {
            const impactSpeed = Math.abs(this.wobbleVx);
            this.wobbleX = 0;

            if (this.armedTiltX && impactSpeed > 0.42) {
              clankAudio.play(clamp((impactSpeed - 0.3) / 2.4, 0.14, 1.0));
            }
            this.armedTiltX = false;

            if (impactSpeed > 1.15) {
              this.wobbleVx = -this.wobbleVx * 0.24;
              this.armedTiltX = Math.abs(this.wobbleVx) > 0.65;
            } else {
              this.wobbleVx = 0;
            }
          }
        }

        // Rest flat on the basalt stone when virtually upright
        if (Math.abs(this.wobbleZ) < 0.008 && Math.abs(this.wobbleVz) < 0.25) {
          this.wobbleZ = 0;
          this.wobbleVz = 0;
          this.armedTiltZ = false;
        }
        if (Math.abs(this.wobbleX) < 0.008 && Math.abs(this.wobbleVx) < 0.25) {
          this.wobbleX = 0;
          this.wobbleVx = 0;
          this.armedTiltX = false;
        }
      }

      this.userYaw = THREE.MathUtils.damp(this.userYaw, this.targetUserYaw, 9.0, dt);

      // Smooth 360° spherical orbit camera around the scene + zoom-out arc!
      if (!this.isDragging || this.dragTarget !== 'environment') {
        this.targetEnvAzimuth += this.envAzimuthVel * 0.72;
        this.envAzimuthVel *= Math.pow(0.08, dt);
      }
      this.envAzimuth = THREE.MathUtils.damp(this.envAzimuth, this.targetEnvAzimuth, 9.0, dt);
      this.envPolar = THREE.MathUtils.damp(this.envPolar, this.targetEnvPolar, 9.0, dt);
      this.zoomFactor = THREE.MathUtils.damp(this.zoomFactor, this.targetZoomFactor, 9.2, dt);

      if (Math.abs(this.zoomFactor - this.lastNotifiedZoom) > 0.012) {
        this.lastNotifiedZoom = this.zoomFactor;
      }

      // Aspect-aware distance so phones, tablets, and wide desktops all frame rock + bottle cleanly
      const aspectBoost = this.camera.aspect > 1.2 ? 0.92 : this.camera.aspect < 0.72 ? 1.14 : 1.0;
      const zOut = Math.max(0, this.zoomFactor - 1.0);
      const radius = 7.15 * aspectBoost * this.zoomFactor;
      const elevationAngle = clamp(this.envPolar + zOut * 0.22, -0.08, 1.24);
      const lookY = 0.78 - zOut * 0.22;
      const camX = Math.sin(this.envAzimuth) * Math.cos(elevationAngle) * radius;
      const camZ = Math.cos(this.envAzimuth) * Math.cos(elevationAngle) * radius;
      const camY = lookY + 0.62 + Math.sin(elevationAngle) * radius * 0.62;
      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(0, lookY, 0);

      // Expressive rubbery spring scale animation when switching S / M / L / XL / XXL
      this.scaleVx += (-82.0 * (this.bottleScaleX - this.targetScaleX) - 9.2 * this.scaleVx) * dt;
      this.scaleVy += (-76.0 * (this.bottleScaleY - this.targetScaleY) - 8.8 * this.scaleVy) * dt;
      this.scaleVz += (-82.0 * (this.bottleScaleZ - this.targetScaleZ) - 9.2 * this.scaleVz) * dt;
      this.bottleScaleX = Math.max(0.5, this.bottleScaleX + this.scaleVx * dt);
      this.bottleScaleY = Math.max(0.5, this.bottleScaleY + this.scaleVy * dt);
      this.bottleScaleZ = Math.max(0.5, this.bottleScaleZ + this.scaleVz * dt);
      this.bottlePivot.scale.set(this.bottleScaleX, this.bottleScaleY, this.bottleScaleZ);

      // Animate bespoke environment (swaying 3D grass, flapping butterflies, rose petals, blood pool ripples!)
      this.envRig?.update(this.simTime, dt);

      // Keep pure matte sheen subtle so matte black never washes silver
      this.sheenLight.intensity = this.product.finish.matte
        ? 1.15
        : 4.6 + Math.pow(Math.max(0, Math.sin(this.simTime * 1.35)), 6.0) * 7.5;

      // Pivot geometry around the grounded bottom edge so lifted corner visibly rises & slaps back down
      const rockLiftY =
        Math.sin(Math.abs(this.wobbleZ)) * 0.52 +
        Math.sin(Math.abs(this.wobbleX)) * 0.34;
      this.bottlePivot.position.set(0, rockLiftY, 0);
      this.bottlePivot.rotation.order = 'YXZ';
      this.bottlePivot.rotation.set(this.wobbleX, this.userYaw, this.wobbleZ);

      this.shadowMesh.position.set(-this.wobbleZ * 0.34, 0.004, this.wobbleX * 0.24);
      this.shadowMesh.scale.setScalar(
        (this.bottleScaleX + this.bottleScaleZ) * 0.5 + Math.abs(this.wobbleZ) * 0.22,
      );
      (this.shadowMesh.material as THREE.MeshBasicMaterial).opacity = clamp(
        0.58 - rockLiftY * 0.45,
        0.24,
        0.62,
      );
      if (this.rockPedestal) {
        this.rockPedestal.rotation.y = 0;
      }
    } else if (this.mode === 'view-360') {
      // Smooth continuous 360 turntable with full zoom range on pure white stage
      if (!this.isDragging) {
        this.targetUserYaw += this.userYawVel * 0.72 + dt * 0.48;
        this.userYawVel *= Math.pow(0.08, dt);
        this.targetUserPitch = THREE.MathUtils.damp(this.targetUserPitch, 0, 2.0, dt);
        this.userPitchVel *= Math.pow(0.08, dt);
      }
      this.userYaw = THREE.MathUtils.damp(this.userYaw, this.targetUserYaw, 9.0, dt);
      this.userPitch = THREE.MathUtils.damp(this.userPitch, this.targetUserPitch, 9.0, dt);
      this.zoomFactor = THREE.MathUtils.damp(this.zoomFactor, this.targetZoomFactor, 9.2, dt);
      const aspectBoost = this.camera.aspect > 1.2 ? 0.92 : this.camera.aspect < 0.72 ? 1.12 : 1.0;
      this.camera.position.set(0, 1.56, 6.9 * aspectBoost * this.zoomFactor);
      this.camera.lookAt(0, 1.35, 0);
      this.bottlePivot.position.set(0, 0, 0);
      this.bottlePivot.rotation.order = 'YXZ';
      this.bottlePivot.rotation.set(this.userPitch, this.userYaw, 0);
    } else {
      // Showcase mode: poised center stage + gentle turntable sway + drag orbit
      if (!this.isDragging) {
        this.targetUserYaw += this.userYawVel * 0.65 + dt * 0.16;
        this.userYawVel *= Math.pow(0.08, dt);
        this.targetUserPitch = THREE.MathUtils.damp(this.targetUserPitch, 0, 1.8, dt);
        this.userPitchVel *= Math.pow(0.08, dt);
      }
      this.userYaw = THREE.MathUtils.damp(this.userYaw, this.targetUserYaw, 8.5, dt);
      this.userPitch = THREE.MathUtils.damp(this.userPitch, this.targetUserPitch, 8.5, dt);
      this.bottlePivot.position.set(0, Math.sin(this.simTime * 0.9) * 0.04, 0);
      this.bottlePivot.rotation.order = 'YXZ';
      this.bottlePivot.rotation.set(this.userPitch, this.userYaw, 0);
    }

    if (!this.petalMesh) return;

    this.bottlePivot.updateMatrixWorld(true);
    const bx = this.bottlePivot.position.x;
    const by = this.bottlePivot.position.y;
    const bz = this.bottlePivot.position.z;
    _invBottleQuat.copy(this.bottlePivot.quaternion).invert();

    const breeze = config.breeze;
    const windBaseX = (Math.sin(this.simTime * 0.31) * 0.65 + 0.35) * breeze + this.currentGustX;
    const windBaseZ = Math.cos(this.simTime * 0.26) * 0.32 * breeze + this.currentGustZ;
    const petalScaleMult = config.scale;
    const showAmbientLimit = clamp(Math.round(AMBIENT_COUNT * config.density), 20, AMBIENT_COUNT);

    for (let i = 0; i < TOTAL_PETALS; i++) {
      const pt = this.petals[i];
      pt.age += dt;

      if (pt.isAmbient && i >= showAmbientLimit) {
        _mat.makeScale(0, 0, 0);
        this.petalMesh.setMatrixAt(i, _mat);
        continue;
      }

      if (pt.launchDelay > 0) {
        pt.launchDelay -= dt;
        _mat.makeScale(0, 0, 0);
        this.petalMesh.setMatrixAt(i, _mat);
        continue;
      }

      const finalScale = pt.scale * petalScaleMult;

      if (pt.state === 'bottle') {
        pt.restAge += dt;
        _localPos.set(pt.px, pt.py, pt.pz).applyQuaternion(this.bottlePivot.quaternion);
        _pos.set(bx + _localPos.x, by + _localPos.y, bz + _localPos.z);

        _euler.set(pt.rx, pt.ry, pt.rz);
        _localQuat.setFromEuler(_euler);
        _quat.copy(this.bottlePivot.quaternion).multiply(_localQuat);

        const tiltTooSteep =
          Math.abs(this.bottlePivot.rotation.x) > 0.34 ||
          Math.abs(this.bottlePivot.rotation.z) > 0.34 ||
          Math.abs(this.userYawVel) > 0.08;
        if (tiltTooSteep || pt.restAge > pt.restLifetime) {
          pt.state = 'falling';
          pt.px = _pos.x;
          pt.py = _pos.y + 0.02;
          pt.pz = _pos.z;
          pt.vx = (windBaseX + (Math.random() - 0.5) * 0.6) * 0.9;
          pt.vy = 0.15 + Math.random() * 0.25;
          pt.vz = (windBaseZ + (Math.random() - 0.5) * 0.6) * 0.9;
          pt.avx = (Math.random() - 0.5) * 2.2;
          pt.avy = (Math.random() - 0.5) * 1.8;
          pt.avz = (Math.random() - 0.5) * 2.2;
          pt.restAge = 0;
        }

        _scale.setScalar(finalScale);
        _mat.compose(_pos, _quat, _scale);
        this.petalMesh.setMatrixAt(i, _mat);
        continue;
      }

      if (pt.state === 'floor') {
        pt.restAge += dt;
        if (this.pointerEnergy > 0.25) {
          const pxWorld = this.pointerNdcX * 4.5;
          const distToCursor = Math.hypot(pt.px - pxWorld, pt.pz);
          if (distToCursor < 1.25 && Math.random() < 0.04) {
            pt.state = 'falling';
            pt.vx = this.pointerVx * 0.55 + (Math.random() - 0.5) * 0.6;
            pt.vy = 0.65 + Math.random() * 0.85;
            pt.vz = (Math.random() - 0.5) * 0.9;
            pt.avx = (Math.random() - 0.5) * 3.5;
            pt.avz = (Math.random() - 0.5) * 3.5;
            pt.restAge = 0;
          }
        }

        if (pt.isAmbient && pt.restAge > pt.restLifetime) {
          const fresh = this.createPetal(true, i);
          fresh.py = 5.4 + Math.random() * 2.2;
          Object.assign(pt, fresh);
        }

        let fadeS = 1.0;
        if (!pt.isAmbient && pt.restAge > pt.restLifetime) {
          fadeS = clamp(1 - (pt.restAge - pt.restLifetime) / 4.0, 0, 1);
          if (fadeS <= 0.01) {
            pt.py = 5.6 + Math.random() * 2.4;
            pt.px = (Math.random() - 0.5) * 5.8;
            pt.pz = (Math.random() - 0.5) * 3.4;
            pt.state = 'falling';
            pt.restAge = 0;
            pt.vx = 0;
            pt.vy = -0.6;
            pt.vz = 0;
            fadeS = 1.0;
          }
        }

        _pos.set(pt.px, pt.py, pt.pz);
        _euler.set(pt.rx, pt.ry, pt.rz);
        _quat.setFromEuler(_euler);
        _scale.setScalar(finalScale * fadeS);
        _mat.compose(_pos, _quat, _scale);
        this.petalMesh.setMatrixAt(i, _mat);
        continue;
      }

      pt.flutterPhase += dt * pt.flutterFreq;
      const swayX = Math.sin(pt.flutterPhase) * 1.15;
      const swayZ = Math.cos(pt.flutterPhase * 0.84 + pt.spiralBias) * 0.85;
      const drag = Math.pow(0.18, dt / pt.mass);
      const gravity = -1.72 * pt.mass;
      const airCushion = 1.25 + Math.abs(Math.sin(pt.flutterPhase)) * 0.85;

      pt.vx = lerp(pt.vx, windBaseX + swayX, 1 - drag);
      pt.vz = lerp(pt.vz, windBaseZ + swayZ, 1 - drag);
      pt.vy = pt.vy * Math.pow(0.28, dt) + (gravity + airCushion * 0.55) * dt;
      pt.vy = Math.max(pt.vy, -1.55);

      if (this.pointerEnergy > 0.08) {
        const pxWorld = this.pointerNdcX * 4.5;
        const pyWorld = this.pointerNdcY * 3.0 + 1.5;
        const dist = Math.hypot(pt.px - pxWorld, pt.py - pyWorld);
        if (dist < 1.5) {
          const f = (1 - dist / 1.5) * this.pointerEnergy * 3.6;
          pt.vx += this.pointerVx * f * dt;
          pt.vy += (this.pointerVy * 0.6 + 0.6) * f * dt;
        }
      }

      pt.px += pt.vx * dt;
      pt.py += pt.vy * dt;
      pt.pz += pt.vz * dt;

      pt.avx = lerp(pt.avx, Math.sin(pt.flutterPhase) * 1.8, dt * 1.8);
      pt.avy = lerp(pt.avy, pt.spiralBias * 0.75 + pt.vx * 0.35, dt * 1.4);
      pt.avz = lerp(pt.avz, Math.cos(pt.flutterPhase * 0.9) * 1.6, dt * 1.8);

      pt.rx += pt.avx * dt;
      pt.ry += pt.avy * dt;
      pt.rz += pt.avz * dt;

      // Accurate collision against the NEW smaller cap & bottle shoulders
      if (this.bottleLoaded && pt.vy < 0.4) {
        _localPos.set(pt.px - bx, pt.py - by, pt.pz - bz).applyQuaternion(_invBottleQuat);
        const r = Math.hypot(_localPos.x, _localPos.z);
        const settledCapOk = this.descentComplete && Math.abs(this.bottlePivot.rotation.z) < 0.25;

        if (
          settledCapOk &&
          r < BOTTLE_CAP_R * 0.95 &&
          _localPos.y <= BOTTLE_CAP_TOP_Y + 0.06 &&
          _localPos.y >= BOTTLE_CAP_TOP_Y - 0.14 &&
          pt.vy < 0
        ) {
          pt.state = 'bottle';
          pt.px = _localPos.x;
          pt.py = BOTTLE_CAP_TOP_Y + 0.014 + Math.random() * 0.012;
          pt.pz = _localPos.z;
          pt.rx = (Math.random() - 0.5) * 0.14;
          pt.ry = Math.random() * Math.PI * 2;
          pt.rz = (Math.random() - 0.5) * 0.14;
          pt.restAge = 0;
          pt.restLifetime = 16 + Math.random() * 20;
          continue;
        }

        if (
          settledCapOk &&
          r > BOTTLE_COLLAR_R * 1.15 &&
          r < BOTTLE_BODY_R * 0.95 &&
          _localPos.y <= BOTTLE_BODY_TOP_Y + 0.08 &&
          _localPos.y >= BOTTLE_BODY_TOP_Y - 0.14 &&
          pt.vy < 0
        ) {
          pt.state = 'bottle';
          pt.px = _localPos.x;
          pt.py = BOTTLE_BODY_TOP_Y + 0.015 + Math.random() * 0.012;
          pt.pz = _localPos.z;
          pt.rx = (Math.random() - 0.5) * 0.22;
          pt.ry = Math.random() * Math.PI * 2;
          pt.rz = (Math.random() - 0.5) * 0.22;
          pt.restAge = 0;
          pt.restLifetime = 14 + Math.random() * 18;
          continue;
        }

        if (
          _localPos.y < BOTTLE_CAP_TOP_Y &&
          _localPos.y > BOTTLE_CAP_BOT_Y &&
          r < BOTTLE_CAP_R + 0.05 &&
          r > 0.01
        ) {
          const push = (BOTTLE_CAP_R + 0.07 - r) * 1.4;
          pt.vx += (_localPos.x / r) * push * 2.2 * dt + (_localPos.x / r) * 0.16;
          pt.vz += (_localPos.z / r) * push * 2.2 * dt + (_localPos.z / r) * 0.16;
        }

        if (
          _localPos.y < BOTTLE_BODY_TOP_Y &&
          _localPos.y > 0.04 &&
          r < BOTTLE_BODY_R + 0.06 &&
          r > 0.01
        ) {
          const push = (BOTTLE_BODY_R + 0.08 - r) * 1.5;
          pt.vx += (_localPos.x / r) * push * 2.4 * dt + (_localPos.x / r) * 0.2;
          pt.vz += (_localPos.z / r) * push * 2.4 * dt + (_localPos.z / r) * 0.2;
        }
      }

      const floorY = 0.014 + (i % 7) * 0.004;
      if (pt.py <= floorY && pt.vy < 0) {
        if (config.settleAtBottom) {
          pt.state = 'floor';
          pt.py = floorY;
          pt.vx = 0;
          pt.vy = 0;
          pt.vz = 0;
          pt.rx = (Math.random() - 0.5) * 0.18;
          pt.rz = (Math.random() - 0.5) * 0.18;
          pt.restAge = 0;
        } else {
          pt.py = 5.8 + Math.random() * 2.4;
          pt.px = (Math.random() - 0.5) * 7.8;
          pt.pz = (Math.random() - 0.5) * 4.2;
          pt.vy = -0.6 - Math.random() * 0.5;
        }
      }

      if (Math.abs(pt.px) > 6.8 || Math.abs(pt.pz) > 5.2) {
        pt.px = (Math.random() - 0.5) * (pt.isAmbient ? 7.2 : 3.2);
        pt.py = 5.4 + Math.random() * 2.8;
        pt.pz = (Math.random() - 0.5) * (pt.isAmbient ? 4.4 : 2.6);
        pt.vx = (Math.random() - 0.5) * 0.4;
        pt.vy = -0.5 - Math.random() * 0.6;
        pt.vz = (Math.random() - 0.5) * 0.25;
      }

      _pos.set(pt.px, pt.py, pt.pz);
      _euler.set(pt.rx, pt.ry, pt.rz);
      _quat.setFromEuler(_euler);
      _scale.setScalar(finalScale);
      _mat.compose(_pos, _quat, _scale);
      this.petalMesh.setMatrixAt(i, _mat);
    }

    this.petalMesh.instanceMatrix.needsUpdate = true;
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private startLoop(): void {
    let lastTime = performance.now();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const dt = Math.max(0.001, (now - lastTime) / 1000);
      lastTime = now;

      this.stepSimulation(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = window.requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.renderer.render(this.scene, this.camera);
      this.afterDraw(tick);
    } else {
      this.frameId = window.requestAnimationFrame(tick);
    }
  }

  public dispose(): void {
    this.disposed = true;
    window.cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.boundResize);
    window.removeEventListener('pointermove', this.boundPointerMove);
    window.removeEventListener('pointerup', this.boundPointerUp);
    window.removeEventListener('pointercancel', this.boundPointerUp);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.boundPointerDown);
    canvas.removeEventListener('wheel', this.boundWheel);
    if (canvas.parentNode === this.container) {
      this.container.removeChild(canvas);
    }

    this.clearEnvironment();
    this.clearRock();
    this.clearBottle();
    for (const d of this.sharedDisposables) {
      d.dispose();
    }
    this.sharedDisposables = [];
    this.renderer.dispose();
  }
}
