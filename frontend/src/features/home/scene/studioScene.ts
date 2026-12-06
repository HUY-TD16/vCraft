import * as THREE from 'three';
import { clamp01, lerp, sampleTrack, smoothstep } from './math';
import {
  BG_COLOR_STOPS,
  HERO_NAVY_MARBLE_THRESHOLD,
  THEME_LUMINANCE_THRESHOLD,
  computeMarbleMix,
} from './themeTimeline';
import {
  createStudioEnvironment,
  createStudioCardTextures,
} from './proceduralTextures';
import {
  ASSET_MANIFEST,
  StudioAssetRegistry,
  createMobiusRibbonGeometry,
  createSculptureArtifactMesh,
  createCursorTotemMesh,
  createCanonicalCardPrototype,
  type ClonedCardBodyRecord,
} from './assetRegistry';
import type {
  AssetSlotName,
  CameraTrackKeyframe,
  CardsTrackKeyframe,
  RibbonTrackKeyframe,
  StudioSceneController,
  StudioSceneOptions,
  Vec3Tuple,
} from '../types/home.types';

function lerpVec3(out: THREE.Vector3, a: Vec3Tuple, b: Vec3Tuple, t: number): THREE.Vector3 {
  out.set(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t));
  return out;
}

interface BgStop {
  readonly p: number;
  readonly color: THREE.Color;
}

const BG_STOPS: readonly BgStop[] = BG_COLOR_STOPS.map((stop) => ({
  p: stop.p,
  color: new THREE.Color(stop.hex),
}));

const CAMERA_TRACK: readonly CameraTrackKeyframe[] = [
  { p: 0.0, pos: [0.0, 0.0, 8.6], look: [0.25, -0.05, 0.0] },
  { p: 0.24, pos: [0.15, 0.0, 8.7], look: [0.35, -0.05, 0.0] },
  { p: 0.39, pos: [-0.28, 0.06, 5.05], look: [-0.1, 0.05, 0.2] },
  { p: 0.58, pos: [0.0, -0.04, 9.65], look: [0.0, -0.08, 0.0] },
  { p: 0.78, pos: [0.05, -0.05, 8.75], look: [0.15, -0.08, 0.0] },
  { p: 0.96, pos: [0.0, -0.02, 8.45], look: [0.0, -0.02, 0.0] },
];

// Ribbon Loop luôn nằm ở Z <= -0.85 phía sau 6 thẻ (Z >= +0.06) để không bao giờ cắt qua mặt thẻ
const RIBBON_TRACK: readonly RibbonTrackKeyframe[] = [
  { p: 0.0, pos: [0.68, 0.02, -1.75], rot: [0.14, -0.16, -0.20], scale: [1.22, 1.18, 0.40], glass: 1.0 },
  { p: 0.24, pos: [1.32, -0.04, -1.75], rot: [0.16, -0.12, -0.22], scale: [1.20, 1.16, 0.40], glass: 1.0 },
  { p: 0.39, pos: [0.35, 0.05, -1.95], rot: [0.20, 0.12, -0.24], scale: [1.26, 1.22, 0.40], glass: 0.85 },
  { p: 0.58, pos: [0.42, -0.10, -1.95], rot: [0.58, 0.12, -0.22], scale: [1.22, 0.80, 0.38], glass: 0.12 },
  { p: 0.78, pos: [1.02, -0.14, -1.85], rot: [0.62, 0.16, -0.20], scale: [0.96, 0.62, 0.38], glass: 0.08 },
  { p: 0.96, pos: [0.10, -0.06, -1.65], rot: [0.12, -0.24, -0.14], scale: [1.06, 1.10, 0.42], glass: 0.96 },
];

// Làn Z cố định cho 6 thẻ [0.06 .. 1.36] đảm bảo không thẻ nào cắt nhau ở mọi mốc cuộn
const CARDS_TRACK: readonly CardsTrackKeyframe[] = [
  {
    p: 0.0,
    cards: [
      { pos: [-0.62, 0.92, 0.06], rot: [0.0, 0.0, 0.18], scale: 0.82 },
      { pos: [0.96, 1.02, 0.32], rot: [0.0, 0.0, 0.08], scale: 0.80 },
      { pos: [2.36, 0.42, 0.58], rot: [0.0, 0.0, -0.12], scale: 0.80 },
      { pos: [-1.52, -0.56, 0.84], rot: [0.0, 0.0, -0.14], scale: 0.80 },
      { pos: [0.02, -1.18, 1.10], rot: [0.0, 0.0, -0.14], scale: 0.84 },
      { pos: [1.56, -0.88, 1.36], rot: [0.0, 0.0, 0.14], scale: 0.82 },
    ],
  },
  {
    p: 0.24,
    cards: [
      { pos: [0.02, 0.94, 0.06], rot: [0.0, 0.0, 0.16], scale: 0.81 },
      { pos: [1.50, 1.04, 0.32], rot: [0.0, 0.0, 0.08], scale: 0.79 },
      { pos: [2.84, 0.44, 0.58], rot: [0.0, 0.0, -0.12], scale: 0.79 },
      { pos: [-0.76, -0.58, 0.84], rot: [0.0, 0.0, -0.13], scale: 0.79 },
      { pos: [0.60, -1.20, 1.10], rot: [0.0, 0.0, -0.14], scale: 0.83 },
      { pos: [2.08, -0.86, 1.36], rot: [0.0, 0.0, 0.14], scale: 0.81 },
    ],
  },
  {
    p: 0.39,
    cards: [
      { pos: [-1.45, 1.02, 0.06], rot: [0.0, 0.0, 0.16], scale: 0.92 },
      { pos: [0.88, 1.12, 0.32], rot: [0.0, 0.0, 0.10], scale: 0.90 },
      { pos: [2.48, 0.54, 0.58], rot: [0.0, 0.0, -0.10], scale: 0.90 },
      { pos: [-2.65, -0.82, 0.84], rot: [0.0, 0.0, -0.12], scale: 0.88 },
      { pos: [-0.12, -1.42, 1.10], rot: [0.0, 0.0, -0.14], scale: 0.94 },
      { pos: [1.82, -1.12, 1.36], rot: [0.0, 0.0, 0.12], scale: 0.90 },
    ],
  },
  {
    p: 0.58,
    cards: [
      { pos: [-1.671, 1.184, 0.06], rot: [0.0, 0.0, 0.0], scale: 0.806 },
      { pos: [0.103, 1.152, 0.32], rot: [0.0, 0.0, 0.0], scale: 0.784 },
      { pos: [1.78, 1.12, 0.58], rot: [0.0, 0.0, 0.0], scale: 0.762 },
      { pos: [-1.535, -1.088, 0.84], rot: [0.0, 0.0, 0.0], scale: 0.741 },
      { pos: [0.094, -1.056, 1.10], rot: [0.0, 0.0, 0.0], scale: 0.719 },
      { pos: [1.627, -1.024, 1.36], rot: [0.0, 0.0, 0.0], scale: 0.697 },
    ],
  },
  {
    p: 0.78,
    cards: [
      { pos: [-2.95, 0.12, 0.06], rot: [0.0, 0.14, 0.04], scale: 0.76 },
      { pos: [-2.76, 0.05, 0.32], rot: [0.0, 0.14, 0.02], scale: 0.76 },
      { pos: [-2.57, -0.02, 0.58], rot: [0.0, 0.14, 0.00], scale: 0.76 },
      { pos: [-2.38, -0.09, 0.84], rot: [0.0, 0.14, -0.02], scale: 0.76 },
      { pos: [-2.19, -0.16, 1.10], rot: [0.0, 0.14, -0.03], scale: 0.76 },
      { pos: [-2.00, -0.23, 1.36], rot: [0.0, 0.14, -0.04], scale: 0.76 },
    ],
  },
  {
    p: 0.96,
    cards: [
      { pos: [4.95, 1.75, 0.06], rot: [0.0, -0.14, 0.03], scale: 0.76 },
      { pos: [4.75, 1.05, 0.32], rot: [0.0, -0.14, 0.02], scale: 0.76 },
      { pos: [4.55, 0.35, 0.58], rot: [0.0, -0.14, 0.01], scale: 0.76 },
      { pos: [4.95, -0.45, 0.84], rot: [0.0, -0.14, -0.01], scale: 0.76 },
      { pos: [4.75, -1.15, 1.10], rot: [0.0, -0.14, -0.02], scale: 0.76 },
      { pos: [4.55, -1.85, 1.36], rot: [0.0, -0.14, -0.03], scale: 0.76 },
    ],
  },
];

interface CardGroupRecord {
  readonly root: THREE.Group;
  hoverOffsetZ: number;
  hoverRotX: number;
  hoverRotY: number;
}

interface BackdropUniforms {
  readonly uSolidColor: { value: THREE.Color };
  readonly uMarbleMix: { value: number };
  readonly uAspect: { value: number };
  readonly uParallax: { value: THREE.Vector2 };
  readonly [uniform: string]: THREE.IUniform<unknown>;
}

export class StudioThreeScene implements StudioSceneController {
  public readonly supported: boolean = false;
  public reducedMotion: boolean;
  public targetScroll = 0;
  public currentScroll = 0;

  private readonly canvas: HTMLCanvasElement;
  private readonly onCardHoverChange?: (index: number) => void;
  private readonly onCardSelect?: (index: number) => void;
  private readonly onBackgroundSample?: (
    cssColor: string,
    luminance: number,
    marbleMix: number
  ) => void;

  private disposed = false;
  private readonly pointer = new THREE.Vector2(0, 0);
  private readonly smoothPointer = new THREE.Vector2(0, 0);
  private pointerDirty = false;
  private lastRaycastScroll = -1;
  private hoveredCardIndex = -1;
  private externalHighlightIndex = -1;

  private lastSampleHex = -1;
  private lastSampleDark: boolean | null = null;
  private lastSampleHeroNavy: boolean | null = null;

  private readonly tmpColor = new THREE.Color();
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpLook = new THREE.Vector3();

  private renderer?: THREE.WebGLRenderer;
  private scene?: THREE.Scene;
  private camera?: THREE.PerspectiveCamera;
  private envTarget?: THREE.WebGLRenderTarget;
  private envMap?: THREE.Texture;
  private registry?: StudioAssetRegistry;
  private raycaster?: THREE.Raycaster;
  private clock?: THREE.Clock;
  private worldGroup?: THREE.Group;
  private ribbonAnchor?: THREE.Group;
  private ribbonMat?: THREE.MeshPhysicalMaterial;
  private cardGroups: CardGroupRecord[] = [];
  private cardHitMeshes: THREE.Object3D[] = [];
  private sculptureAnchor?: THREE.Group;
  private cursorAnchor?: THREE.Group;
  private orbAnchor?: THREE.Group;
  private backdropUniforms?: BackdropUniforms;
  private backdropMesh?: THREE.Mesh;
  private rafId: number | null = null;

  private onResize?: () => void;
  private onPointerMove?: (e: PointerEvent) => void;
  private onClick?: (e: MouseEvent) => void;
  private onVisibilityChange?: () => void;

  constructor(options: StudioSceneOptions) {
    this.canvas = options.canvas;
    this.onCardHoverChange = options.onCardHoverChange;
    this.onCardSelect = options.onCardSelect;
    this.onBackgroundSample = options.onBackgroundSample;
    this.reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (options.forceNoWebGL) {
      return;
    }

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch (err) {
      console.warn('[StudioThreeScene] WebGL unavailable, activating CSS fallback:', err);
      return;
    }

    this.supported = true;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = BG_STOPS[0].color.clone();

    this.camera = new THREE.PerspectiveCamera(
      38,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      60
    );
    this.scene.add(this.camera);

    this.envTarget = createStudioEnvironment(this.renderer);
    this.envMap = this.envTarget.texture;
    this.scene.environment = this.envMap;

    this.registry = new StudioAssetRegistry(this.envMap);
    this.raycaster = new THREE.Raycaster();
    this.clock = new THREE.Clock();

    this._setupBackdrop();
    this._setupLights();
    this._setupObjects();
    this._bindEvents();

    void this.registry.loadConfiguredOverrides();

    this._updateSceneAtProgress(0, 0);
    this._tick = this._tick.bind(this);
    this._scheduleTick();
  }

  public setReducedMotion(flag: boolean): void {
    this.reducedMotion = Boolean(flag);
    this._scheduleTick();
  }

  public setScrollProgress(p: number): void {
    this.targetScroll = clamp01(p);
    if (this.reducedMotion) {
      this.currentScroll = this.targetScroll;
    }
    this._scheduleTick();
  }

  public setExternalCardHighlight(index: number): void {
    this.externalHighlightIndex = index;
    this._scheduleTick();
  }

  public async replaceAsset(
    slotName: AssetSlotName,
    glbUrl: string
  ): Promise<THREE.Group | null> {
    if (!this.registry) return null;
    const loaded = await this.registry.replaceSlot(slotName, glbUrl);
    if (slotName === 'sculptureArtifact' && this.sculptureAnchor) {
      this.sculptureAnchor.visible = true;
    }
    this._scheduleTick();
    return loaded;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    if (this.onResize) {
      window.removeEventListener('resize', this.onResize);
    }
    if (this.onPointerMove) {
      window.removeEventListener('pointermove', this.onPointerMove);
    }
    if (this.onClick) {
      this.canvas.removeEventListener('click', this.onClick);
    }
    if (this.onVisibilityChange && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    }
    this.canvas.style.cursor = 'default';

    if (this.scene) {
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      const textures = new Set<THREE.Texture>();

      this.scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (obj.geometry instanceof THREE.BufferGeometry) {
            geometries.add(obj.geometry);
          }
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of mats) {
            materials.add(mat);
            for (const value of Object.values(mat)) {
              if (value instanceof THREE.Texture && value !== this.envMap) {
                textures.add(value);
              }
            }
          }
        }
      });

      for (const tex of textures) tex.dispose();
      for (const mat of materials) mat.dispose();
      for (const geo of geometries) geo.dispose();
      this.scene.clear();
    }

    this.envTarget?.dispose();
    this.renderer?.dispose();
  }

  private _scheduleTick(): void {
    if (this.disposed || !this.supported || this.rafId !== null) return;
    if (typeof document !== 'undefined' && document.hidden) return;
    this.rafId = requestAnimationFrame(this._tick);
  }

  private _setupBackdrop(): void {
    if (!this.camera) return;

    this.backdropUniforms = {
      uSolidColor: { value: BG_STOPS[0].color.clone() },
      uMarbleMix: { value: 1.0 },
      uAspect: { value: window.innerWidth / Math.max(1, window.innerHeight) },
      uParallax: { value: new THREE.Vector2(0, 0) },
    };

    const backdropMat = new THREE.ShaderMaterial({
      uniforms: this.backdropUniforms,
      depthWrite: false,
      depthTest: false,
      transparent: false,
      toneMapped: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uSolidColor;
        uniform float uMarbleMix;
        uniform float uAspect;
        uniform vec2 uParallax;
        varying vec2 vUv;

        float hash2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise2(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          float a = hash2(i);
          float b = hash2(i + vec2(1.0, 0.0));
          float c = hash2(i + vec2(0.0, 1.0));
          float d = hash2(i + vec2(1.0, 1.0));
          return a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y;
        }

        float fbm(vec2 p, int octaves) {
          float v = 0.0;
          float amp = 0.5;
          float freq = 1.0;
          for (int i = 0; i < 5; i++) {
            if (i >= octaves) break;
            v += amp * noise2(p * freq);
            freq *= 2.03;
            amp *= 0.5;
          }
          return v;
        }

        vec3 srgbToLinear(vec3 c) {
          return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
        }

        vec3 sampleNavyMarble(vec2 uv) {
          vec2 d = uv - 0.5;
          float wx = fbm(uv * 2.4 + vec2(1.3, 4.7), 4);
          float wy = fbm(uv * 2.4 + vec2(8.1, 2.2), 4);
          vec2 warped = uv * 3.1 + vec2(wx, wy) * 1.45;

          float body = fbm(warped * 0.9, 5);
          float ridgeRaw = sin((warped.x + fbm(warped * 1.6, 4) * 2.8) * 3.14159265 * 1.15);
          float veinMain = pow(max(0.0, 1.0 - min(1.0, abs(ridgeRaw))), 9.0);

          float ridgeFine = sin((warped.x * 2.2 - warped.y * 1.5 + wy * 3.1) * 3.14159265 * 1.7);
          float veinFine = pow(max(0.0, 1.0 - min(1.0, abs(ridgeFine))), 16.0);

          float darkBand = smoothstep(
            0.35,
            0.72,
            1.0 - abs(sin((warped.x * 0.75 + warped.y * 0.55 + wx * 1.2) * 3.14159265))
          );
          float radialVig = max(0.55, 1.0 - length(d) * 0.62);

          float bodyT = smoothstep(0.28, 0.78, body);
          vec3 col = vec3(
            (7.0 + bodyT * 14.0 - darkBand * 3.5) * radialVig,
            (22.0 + bodyT * 36.0 - darkBand * 8.0) * radialVig,
            (43.0 + bodyT * 58.0 - darkBand * 12.0) * radialVig
          );

          float goldBlend = smoothstep(0.45, 0.92, veinMain) * 0.24;
          float mineralStrength = veinMain * 0.42 + veinFine * 0.22;
          vec3 mineralCol = mix(vec3(108.0, 156.0, 202.0), vec3(214.0, 178.0, 114.0), goldBlend);
          col = mix(col, mineralCol, mineralStrength);

          return srgbToLinear(clamp(col / 255.0, 0.0, 1.0));
        }

        void main() {
          float mixAmount = clamp(uMarbleMix, 0.0, 1.0);
          if (mixAmount <= 0.001) {
            gl_FragColor = vec4(uSolidColor, 1.0);
            #include <colorspace_fragment>
            return;
          }

          vec2 centered = vUv - 0.5;
          if (uAspect >= 1.0) {
            centered.y /= uAspect;
          } else {
            centered.x *= uAspect;
          }
          vec2 uv = centered * 0.92 + 0.5 + uParallax;
          vec3 marbleCol = sampleNavyMarble(uv);
          vec3 outCol = mix(uSolidColor, marbleCol, mixAmount);
          gl_FragColor = vec4(outCol, 1.0);
          #include <colorspace_fragment>
        }
      `,
    });

    this.backdropMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), backdropMat);
    this.backdropMesh.position.set(0, 0, -40);
    this.backdropMesh.renderOrder = -1000;
    this.backdropMesh.frustumCulled = false;
    this._updateBackdropScale();
    this.camera.add(this.backdropMesh);
  }

  private _updateBackdropScale(): void {
    if (!this.backdropMesh || !this.camera) return;
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const dist = 40;
    const h = 2 * dist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5)) * 1.12;
    const w = h * aspect;
    this.backdropMesh.scale.set(w, h, 1);
    if (this.backdropUniforms) {
      this.backdropUniforms.uAspect.value = aspect;
    }
  }

  private _setupLights(): void {
    if (!this.scene) return;
    const ambient = new THREE.AmbientLight(0xffffff, 0.85);
    this.scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xfffaf4, 2.2);
    keyLight.position.set(-4.5, 6.5, 7.5);
    this.scene.add(keyLight);

    const rimGlaze = new THREE.PointLight(0x3a7d6b, 3.4, 18, 1.5);
    rimGlaze.position.set(4.8, 2.6, 3.2);
    this.scene.add(rimGlaze);

    const rimKiln = new THREE.PointLight(0xc45122, 3.1, 18, 1.5);
    rimKiln.position.set(-4.2, -3.2, 3.6);
    this.scene.add(rimKiln);
  }

  private _setupObjects(): void {
    if (!this.scene || !this.renderer || !this.envMap || !this.registry) return;

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    // 1. Twisted Iridescent Glass / Chrome Möbius Loop
    this.ribbonAnchor = new THREE.Group();
    const ribbonGeo = createMobiusRibbonGeometry();
    this.ribbonMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.12,
      roughness: 0.06,
      transmission: 0.92,
      ior: 1.52,
      thickness: 1.35,
      iridescence: 1.0,
      iridescenceIOR: 1.42,
      iridescenceThicknessRange: [130, 680],
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      attenuationColor: new THREE.Color(0xdbeaff),
      attenuationDistance: 2.6,
      envMap: this.envMap,
      envMapIntensity: 2.15,
      side: THREE.DoubleSide,
    });
    const ribbonMesh = new THREE.Mesh(ribbonGeo, this.ribbonMat);
    ribbonMesh.renderOrder = 3;
    this.registry.registerSlot(
      'ribbonLoop',
      this.ribbonAnchor,
      ribbonMesh,
      ASSET_MANIFEST.ribbonLoop.targetSize
    );
    this.worldGroup.add(this.ribbonAnchor);

    // 2. 6 thẻ gốm vCraft nhân bản từ hình học vát cạnh chuẩn
    const cardTextures = createStudioCardTextures(this.renderer);
    const proto = createCanonicalCardPrototype(this.envMap);

    this.cardGroups = [];
    this.cardHitMeshes = [];
    const clonedBodyRecords: ClonedCardBodyRecord[] = [];

    for (let i = 0; i < 6; i++) {
      const cardRoot = new THREE.Group();
      const bodyAnchor = new THREE.Group();

      const bodyClone = proto.protoMesh.clone();
      bodyClone.material = proto.cardBodyMaterials[i];
      bodyClone.userData.cardIndex = i;
      bodyAnchor.add(bodyClone);
      cardRoot.add(bodyAnchor);

      const faceMat = new THREE.MeshStandardMaterial({
        map: cardTextures[i],
        roughness: 0.36,
        metalness: 0.05,
        envMapIntensity: 0.42,
      });
      const faceMesh = new THREE.Mesh(proto.faceGeo, faceMat);
      faceMesh.position.z = 0.033;
      faceMesh.userData.cardIndex = i;
      cardRoot.add(faceMesh);

      if (i === 1) {
        this.sculptureAnchor = new THREE.Group();
        this.sculptureAnchor.position.set(0.03, -0.36, 0.12);
        const hasSculptureOverride = Boolean(ASSET_MANIFEST.sculptureArtifact.url);
        this.sculptureAnchor.visible = hasSculptureOverride;
        const sculptureMesh = hasSculptureOverride
          ? createSculptureArtifactMesh(this.envMap)
          : new THREE.Group();
        this.registry.registerSlot(
          'sculptureArtifact',
          this.sculptureAnchor,
          sculptureMesh,
          ASSET_MANIFEST.sculptureArtifact.targetSize
        );
        cardRoot.add(this.sculptureAnchor);
      }

      this.worldGroup.add(cardRoot);
      this.cardGroups.push({
        root: cardRoot,
        hoverOffsetZ: 0,
        hoverRotX: 0,
        hoverRotY: 0,
      });
      this.cardHitMeshes.push(faceMesh, bodyClone);
      clonedBodyRecords.push({ bodyAnchor, bodyMesh: bodyClone });
    }

    this.registry.registerClonedCardBodies(
      clonedBodyRecords,
      ASSET_MANIFEST.studioCardBase.targetSize
    );

    // 3. Con trỏ 3D vát cạnh kim loại
    this.cursorAnchor = new THREE.Group();
    const cursorMesh = createCursorTotemMesh(this.envMap);
    this.registry.registerSlot(
      'cursorTotem',
      this.cursorAnchor,
      cursorMesh,
      ASSET_MANIFEST.cursorTotem.targetSize
    );
    this.worldGroup.add(this.cursorAnchor);

    // 4. Quả cầu thủy tinh óng ánh
    this.orbAnchor = new THREE.Group();
    const orbGeo = new THREE.SphereGeometry(0.28, 48, 48);
    const orbMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.08,
      roughness: 0.03,
      transmission: 0.95,
      ior: 1.44,
      thickness: 0.75,
      iridescence: 1.0,
      iridescenceIOR: 1.38,
      iridescenceThicknessRange: [160, 620],
      clearcoat: 1.0,
      envMap: this.envMap,
      envMapIntensity: 2.3,
    });
    const orbMesh = new THREE.Mesh(orbGeo, orbMat);
    this.registry.registerSlot(
      'glassOrb',
      this.orbAnchor,
      orbMesh,
      ASSET_MANIFEST.glassOrb.targetSize
    );
    this.worldGroup.add(this.orbAnchor);
  }

  private _bindEvents(): void {
    this.onResize = () => {
      if (!this.supported || !this.camera || !this.renderer) return;
      const w = window.innerWidth;
      const h = Math.max(1, window.innerHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
      this._updateBackdropScale();
      this._scheduleTick();
    };

    this.onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;
      this.pointer.set(nx, ny);
      this.pointerDirty = true;
      this._scheduleTick();
    };

    this.onClick = (e: MouseEvent) => {
      if (e.target !== this.canvas) return;
      this._raycastCards();
      if (this.hoveredCardIndex >= 0 && this.onCardSelect) {
        this.onCardSelect(this.hoveredCardIndex);
      }
    };

    this.onVisibilityChange = () => {
      if (!this.supported || this.disposed) return;
      if (document.hidden) {
        if (this.rafId !== null) {
          cancelAnimationFrame(this.rafId);
          this.rafId = null;
        }
        this.clock?.stop();
      } else {
        this.clock?.start();
        this._scheduleTick();
      }
    };

    window.addEventListener('resize', this.onResize, { passive: true });
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    this.canvas.addEventListener('click', this.onClick);
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }
  }

  private _raycastCards(): void {
    if (!this.raycaster || !this.camera) return;
    const p = this.currentScroll;
    if (p > 0.72 && p < 0.98) {
      if (this.hoveredCardIndex !== -1) {
        this.hoveredCardIndex = -1;
        this.canvas.style.cursor = 'default';
        this.onCardHoverChange?.(-1);
      }
      return;
    }

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.cardHitMeshes, false);
    let nextHover = -1;
    if (hits.length > 0) {
      const idx = hits[0].object.userData.cardIndex;
      if (typeof idx === 'number') nextHover = idx;
    }

    if (nextHover !== this.hoveredCardIndex) {
      this.hoveredCardIndex = nextHover;
      this.canvas.style.cursor = nextHover >= 0 ? 'pointer' : 'default';
      this.onCardHoverChange?.(nextHover);
    }
  }

  private _sampleBackground(p: number): THREE.Color {
    const seg = sampleTrack(BG_STOPS, p);
    return this.tmpColor.copy(seg.a.color).lerp(seg.b.color, seg.t);
  }

  private _updateSceneAtProgress(p: number, elapsed: number): void {
    if (
      !this.scene ||
      !this.camera ||
      !this.ribbonAnchor ||
      !this.ribbonMat ||
      !this.cursorAnchor ||
      !this.orbAnchor
    ) {
      return;
    }

    const idleAmp = this.reducedMotion ? 0 : 1;

    // 1. Background color + navy marble backdrop morph & notify UI theme
    const bg = this._sampleBackground(p);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(bg);
    }
    const marbleMix = computeMarbleMix(p);
    if (this.backdropUniforms) {
      this.backdropUniforms.uSolidColor.value.copy(bg);
      this.backdropUniforms.uMarbleMix.value = marbleMix;
      this.backdropUniforms.uParallax.value.set(
        this.smoothPointer.x * 0.014 * idleAmp,
        this.smoothPointer.y * 0.012 * idleAmp
      );
    }
    if (this.onBackgroundSample) {
      const lum = 0.2126 * bg.r + 0.7152 * bg.g + 0.0722 * bg.b;
      const hex = bg.getHex();
      const isDark = lum < THEME_LUMINANCE_THRESHOLD;
      const isHeroNavy = marbleMix > HERO_NAVY_MARBLE_THRESHOLD;
      if (
        hex !== this.lastSampleHex ||
        isDark !== this.lastSampleDark ||
        isHeroNavy !== this.lastSampleHeroNavy
      ) {
        this.lastSampleHex = hex;
        this.lastSampleDark = isDark;
        this.lastSampleHeroNavy = isHeroNavy;
        this.onBackgroundSample(bg.getStyle(), lum, marbleMix);
      }
    }

    // 2. Responsive camera framing
    const aspect = this.camera.aspect;
    const mobilePullback = aspect < 0.85 ? lerp(3.4, 0, clamp01((aspect - 0.45) / 0.4)) : 0;
    const camSeg = sampleTrack(CAMERA_TRACK, p);
    lerpVec3(this.tmpPos, camSeg.a.pos, camSeg.b.pos, camSeg.t);
    lerpVec3(this.tmpLook, camSeg.a.look, camSeg.b.look, camSeg.t);

    const px = this.smoothPointer.x * 0.22 * idleAmp;
    const py = this.smoothPointer.y * 0.16 * idleAmp;
    this.camera.position.set(
      this.tmpPos.x + px,
      this.tmpPos.y + py,
      this.tmpPos.z + mobilePullback
    );
    this.camera.lookAt(
      this.tmpLook.x + px * 0.35,
      this.tmpLook.y + py * 0.35,
      this.tmpLook.z
    );

    // 3. Twisted Möbius Ribbon Loop pose & shader morph
    const ribSeg = sampleTrack(RIBBON_TRACK, p);
    lerpVec3(this.tmpPos, ribSeg.a.pos, ribSeg.b.pos, ribSeg.t);
    const rx = lerp(ribSeg.a.rot[0], ribSeg.b.rot[0], ribSeg.t);
    const ry = lerp(ribSeg.a.rot[1], ribSeg.b.rot[1], ribSeg.t);
    const rz = lerp(ribSeg.a.rot[2], ribSeg.b.rot[2], ribSeg.t);
    const sx = lerp(ribSeg.a.scale[0], ribSeg.b.scale[0], ribSeg.t);
    const sy = lerp(ribSeg.a.scale[1], ribSeg.b.scale[1], ribSeg.t);
    const sz = lerp(ribSeg.a.scale[2], ribSeg.b.scale[2], ribSeg.t);
    const glassMix = lerp(ribSeg.a.glass, ribSeg.b.glass, ribSeg.t);

    this.ribbonAnchor.position.set(
      this.tmpPos.x + Math.sin(elapsed * 0.55) * 0.05 * idleAmp,
      this.tmpPos.y + Math.cos(elapsed * 0.48) * 0.06 * idleAmp,
      this.tmpPos.z
    );
    this.ribbonAnchor.rotation.set(
      rx + this.smoothPointer.y * 0.08 * idleAmp,
      ry + this.smoothPointer.x * 0.12 * idleAmp + Math.sin(elapsed * 0.35) * 0.05 * idleAmp,
      rz
    );
    this.ribbonAnchor.scale.set(sx, sy, sz);

    this.ribbonMat.transmission = lerp(0.04, 0.93, glassMix);
    this.ribbonMat.metalness = lerp(0.86, 0.1, glassMix);
    this.ribbonMat.roughness = lerp(0.24, 0.055, glassMix);
    this.ribbonMat.envMapIntensity = lerp(0.92, 2.15, glassMix);
    this.ribbonMat.color.setRGB(
      lerp(0.22, 1.0, glassMix),
      lerp(0.25, 1.0, glassMix),
      lerp(0.32, 1.0, glassMix)
    );

    // 4. 6 thẻ gốm vCraft + hover highlight
    const cardSeg = sampleTrack(CARDS_TRACK, p);
    const activeIdx =
      this.hoveredCardIndex >= 0 ? this.hoveredCardIndex : this.externalHighlightIndex;

    for (let i = 0; i < 6; i++) {
      const ca = cardSeg.a.cards[i];
      const cb = cardSeg.b.cards[i];
      const item = this.cardGroups[i];

      const isFocused = activeIdx === i;
      const targetLiftZ = isFocused ? 0.06 : 0;
      const targetTiltX = isFocused ? -this.smoothPointer.y * 0.03 * idleAmp : 0;
      const targetTiltY = isFocused ? this.smoothPointer.x * 0.04 * idleAmp : 0;

      item.hoverOffsetZ = lerp(item.hoverOffsetZ, targetLiftZ, 0.14);
      item.hoverRotX = lerp(item.hoverRotX, targetTiltX, 0.14);
      item.hoverRotY = lerp(item.hoverRotY, targetTiltY, 0.14);

      const floatPhase = i * 1.25;
      const bobY = Math.sin(elapsed * 0.85 + floatPhase) * 0.022 * idleAmp;
      const bobRot = Math.cos(elapsed * 0.65 + floatPhase) * 0.01 * idleAmp;

      item.root.position.set(
        lerp(ca.pos[0], cb.pos[0], cardSeg.t),
        lerp(ca.pos[1], cb.pos[1], cardSeg.t) + bobY,
        lerp(ca.pos[2], cb.pos[2], cardSeg.t) + item.hoverOffsetZ
      );
      item.root.rotation.set(
        lerp(ca.rot[0], cb.rot[0], cardSeg.t) + item.hoverRotX,
        lerp(ca.rot[1], cb.rot[1], cardSeg.t) + item.hoverRotY,
        lerp(ca.rot[2], cb.rot[2], cardSeg.t) + bobRot
      );

      const baseScale = lerp(ca.scale, cb.scale, cardSeg.t);
      const hoverScale = isFocused ? 1.035 : 1.0;
      item.root.scale.setScalar(baseScale * hoverScale);
    }

    if (this.sculptureAnchor) {
      this.sculptureAnchor.rotation.z = Math.sin(elapsed * 0.45) * 0.08 * idleAmp;
    }

    // 5. Cursor Totem & Glass Orb visibility
    const earlyVis = 1.0 - smoothstep(0.27, 0.35, p);
    const lateVis = smoothstep(0.84, 0.91, p);
    const propVis = Math.max(earlyVis, lateVis);

    this.cursorAnchor.visible = propVis > 0.02;
    this.orbAnchor.visible = propVis > 0.02;

    if (propVis > 0.02) {
      const cx = lerp(-1.82, -2.55, lateVis);
      const cy = lerp(-1.78, -1.55, lateVis);
      this.cursorAnchor.position.set(
        cx + this.smoothPointer.x * 0.22 * idleAmp,
        cy + this.smoothPointer.y * 0.18 * idleAmp + Math.sin(elapsed * 1.1) * 0.05 * idleAmp,
        1.15
      );
      this.cursorAnchor.rotation.set(
        0.14 - this.smoothPointer.y * 0.18 * idleAmp,
        0.22 + this.smoothPointer.x * 0.22 * idleAmp,
        0.10
      );
      this.cursorAnchor.scale.setScalar(propVis * 0.66);

      const ox = lerp(2.42, 2.35, lateVis);
      const oy = lerp(1.62, 1.68, lateVis);
      this.orbAnchor.position.set(
        ox - this.smoothPointer.x * 0.14 * idleAmp,
        oy + Math.cos(elapsed * 0.95) * 0.06 * idleAmp,
        0.55
      );
      this.orbAnchor.scale.setScalar(propVis);
    }
  }

  private _tick(): void {
    this.rafId = null;
    if (this.disposed || !this.supported || !this.clock || !this.renderer || !this.scene || !this.camera) {
      return;
    }
    const elapsed = this.clock.getElapsedTime();

    const damp = this.reducedMotion ? 1.0 : 0.095;
    this.currentScroll = lerp(this.currentScroll, this.targetScroll, damp);
    this.smoothPointer.lerp(this.pointer, this.reducedMotion ? 1.0 : 0.085);

    if (this.pointerDirty || Math.abs(this.currentScroll - this.lastRaycastScroll) > 0.0005) {
      this._raycastCards();
      this.pointerDirty = false;
      this.lastRaycastScroll = this.currentScroll;
    }

    this._updateSceneAtProgress(this.currentScroll, elapsed);
    this.renderer.render(this.scene, this.camera);

    const needsMoreMotion =
      !this.reducedMotion ||
      Math.abs(this.currentScroll - this.targetScroll) > 0.0001 ||
      this.pointerDirty;
    if (needsMoreMotion) {
      this._scheduleTick();
    }
  }
}
