import * as THREE from 'three';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { AssetManifestEntry, AssetSlotName } from '../types/home.types';

/**
 * Cấu hình thay thế GLB ngoài cho từng vị trí tài sản 3D; mặc định url = null để dùng hình học thủ tục.
 */
export const ASSET_MANIFEST: Record<AssetSlotName, AssetManifestEntry> = {
  sculptureArtifact: {
    id: 'sculptureArtifact',
    label: 'Sculptural Topographic Obsidian Totem (Card 02)',
    url: null,
    targetSize: 1.08,
  },
  ribbonLoop: {
    id: 'ribbonLoop',
    label: 'Twisted Iridescent Glass Möbius Loop',
    url: null,
    targetSize: 6.4,
  },
  cursorTotem: {
    id: 'cursorTotem',
    label: '3D Beveled Studio Cursor Pointer',
    url: null,
    targetSize: 0.72,
  },
  glassOrb: {
    id: 'glassOrb',
    label: 'Iridescent Studio Glass Sphere',
    url: null,
    targetSize: 0.56,
  },
  studioCardBase: {
    id: 'studioCardBase',
    label: 'Reusable Beveled Studio Card Slab (6 Cloned Instances)',
    url: null,
    targetSize: 2.55,
  },
};

export function createMobiusRibbonGeometry(uSteps = 220, profileSteps = 24): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const halfWidth = 0.36;
  const halfThick = 0.068;
  const profile: Array<readonly [number, number]> = [];
  for (let j = 0; j <= profileSteps; j++) {
    const a = (j / profileSteps) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const px = Math.sign(ca) * Math.pow(Math.abs(ca), 0.78) * halfWidth;
    const py = Math.sign(sa) * Math.pow(Math.abs(sa), 0.85) * halfThick;
    profile.push([px, py]);
  }

  const centerAt = (u: number): THREE.Vector3 => {
    const rx = 2.95 + 0.24 * Math.cos(2 * u);
    const ry = 1.62 + 0.22 * Math.sin(2 * u - 0.5);
    const rz = 0.68 * Math.sin(u * 2 + 0.35) + 0.25 * Math.cos(u);
    return new THREE.Vector3(rx * Math.cos(u), ry * Math.sin(u), rz);
  };

  for (let i = 0; i <= uSteps; i++) {
    const t = i / uSteps;
    const u = t * Math.PI * 2;
    const p = centerAt(u);
    const pNext = centerAt(u + 0.002);
    const tangent = pNext.clone().sub(p).normalize();

    const refUp = new THREE.Vector3(0, 0, 1);
    const normal = new THREE.Vector3().crossVectors(tangent, refUp).normalize();
    const binormal = new THREE.Vector3().crossVectors(tangent, normal).normalize();

    const twist = u * 1.0 + 0.42 * Math.sin(2 * u);
    const ct = Math.cos(twist);
    const st = Math.sin(twist);
    const widthMod = 1.0 + 0.22 * Math.sin(u * 2 - 0.8);

    for (let j = 0; j <= profileSteps; j++) {
      const [lx, ly] = profile[j];
      const sx = lx * widthMod;
      const sy = ly;

      const ox = sx * ct - sy * st;
      const oy = sx * st + sy * ct;

      const vx = p.x + normal.x * ox + binormal.x * oy;
      const vy = p.y + normal.y * ox + binormal.y * oy;
      const vz = p.z + normal.z * ox + binormal.z * oy;

      positions.push(vx, vy, vz);
      uvs.push(t * 4, j / profileSteps);
    }
  }

  const stride = profileSteps + 1;
  for (let i = 0; i < uSteps; i++) {
    for (let j = 0; j < profileSteps; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

export function createSculptureArtifactMesh(envMap: THREE.Texture): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ProceduralSculptureArtifact';

  const geo = new THREE.SphereGeometry(0.45, 96, 96);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = v.clone().normalize();
    const wave =
      0.105 * Math.sin(n.x * 5.4 + n.y * 3.2) +
      0.075 * Math.cos(n.y * 6.2 - n.z * 4.4) +
      0.055 * Math.sin(n.z * 7.2 + n.x * 3.8);

    v.addScaledVector(n, wave);
    v.z *= 0.32;
    pos.setXYZ(i, v.x, v.y, v.z);

    const contour = Math.abs(Math.sin((wave + n.z * 0.24) * 32.0));
    const ridgeLine = Math.pow(1.0 - Math.min(1, contour), 6.5);
    const base = 0.06 + ridgeLine * 0.82;
    colors[i * 3] = base * 0.93;
    colors[i * 3 + 1] = base * 0.96;
    colors[i * 3 + 2] = Math.min(1, base * 1.08);
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const mat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    metalness: 0.82,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
    iridescence: 0.65,
    iridescenceIOR: 1.42,
    envMap,
    envMapIntensity: 1.45,
  });

  const mesh = new THREE.Mesh(geo, mat);
  group.add(mesh);
  return group;
}

export function createCursorTotemMesh(envMap: THREE.Texture): THREE.Group {
  const shape = new THREE.Shape();
  shape.moveTo(-0.34, 0.54);
  shape.lineTo(-0.30, -0.42);
  shape.lineTo(-0.06, -0.19);
  shape.lineTo(0.14, -0.54);
  shape.lineTo(0.28, -0.45);
  shape.lineTo(0.09, -0.10);
  shape.lineTo(0.39, -0.08);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelSegments: 5,
    steps: 1,
    bevelSize: 0.032,
    bevelThickness: 0.035,
  });
  geom.center();

  const mat = new THREE.MeshPhysicalMaterial({
    color: 0x1b1e26,
    metalness: 0.85,
    roughness: 0.22,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    envMap,
    envMapIntensity: 2.1,
  });

  const group = new THREE.Group();
  group.name = 'ProceduralCursorTotem';
  const mesh = new THREE.Mesh(geom, mat);
  group.add(mesh);
  return group;
}

export interface CanonicalCardPrototype {
  readonly protoMesh: THREE.Mesh;
  readonly slabGeo: THREE.BufferGeometry;
  readonly faceGeo: THREE.BufferGeometry;
  readonly cardBodyMaterials: readonly THREE.MeshStandardMaterial[];
  readonly width: number;
  readonly height: number;
}

export function createCanonicalCardPrototype(envMap: THREE.Texture): CanonicalCardPrototype {
  const w = 1.86;
  const h = 2.522;
  const r = 0.075;

  const shape = new THREE.Shape();
  const hw = w / 2 - r;
  const hh = h / 2 - r;
  shape.moveTo(-hw, -h / 2);
  shape.lineTo(hw, -h / 2);
  shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -hh);
  shape.lineTo(w / 2, hh);
  shape.quadraticCurveTo(w / 2, h / 2, hw, h / 2);
  shape.lineTo(-hw, h / 2);
  shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, hh);
  shape.lineTo(-w / 2, -hh);
  shape.quadraticCurveTo(-w / 2, -h / 2, -hw, -h / 2);

  const slabGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.014,
    bevelThickness: 0.014,
  });
  slabGeo.center();

  const faceGeo = new THREE.ShapeGeometry(shape, 12);
  const posAttr = faceGeo.attributes.position;
  const uvs = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    uvs[i * 2] = (x + w / 2) / w;
    uvs[i * 2 + 1] = (y + h / 2) / h;
  }
  faceGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

  const cardEdgeColors = [0x73131f, 0x12522f, 0x784214, 0x116776, 0x123a75, 0x4e1d6f];
  const cardBodyMaterials = cardEdgeColors.map(
    (hex) =>
      new THREE.MeshStandardMaterial({
        color: hex,
        roughness: 0.34,
        metalness: 0.14,
        envMap,
        envMapIntensity: 0.85,
      })
  );

  const protoMesh = new THREE.Mesh(slabGeo, cardBodyMaterials[0]);
  return {
    protoMesh,
    slabGeo,
    faceGeo,
    cardBodyMaterials,
    width: w,
    height: h,
  };
}

function normalizeLoadedModel(
  object3d: THREE.Object3D,
  targetSize: number,
  envMap: THREE.Texture
): THREE.Group {
  const box = new THREE.Box3().setFromObject(object3d);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const scale = targetSize / maxDim;

  const wrapper = new THREE.Group();
  object3d.position.sub(center);
  wrapper.add(object3d);
  wrapper.scale.setScalar(scale);

  object3d.traverse((child) => {
    if (child instanceof THREE.Mesh && child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if ('map' in m && m.map instanceof THREE.Texture) {
          m.map.colorSpace = THREE.SRGBColorSpace;
        }
        if ('emissiveMap' in m && m.emissiveMap instanceof THREE.Texture) {
          m.emissiveMap.colorSpace = THREE.SRGBColorSpace;
        }
        if ('envMap' in m) {
          (m as THREE.MeshStandardMaterial).envMap = envMap;
          m.needsUpdate = true;
        }
      }
      child.castShadow = false;
      child.receiveShadow = false;
    }
  });

  return wrapper;
}

export interface ClonedCardBodyRecord {
  readonly bodyAnchor: THREE.Group;
  bodyMesh: THREE.Object3D;
}

interface SingleSlotEntry {
  readonly isClonedSet?: false;
  readonly anchor: THREE.Group;
  current: THREE.Object3D;
  readonly targetSize: number;
}

interface ClonedSetSlotEntry {
  readonly isClonedSet: true;
  readonly anchors: ClonedCardBodyRecord[];
  readonly targetSize: number;
}

type SlotEntry = SingleSlotEntry | ClonedSetSlotEntry;

function disposeReplacedNode(node: THREE.Object3D, sharedEnvMap: THREE.Texture): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();

  node.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    if (child.geometry instanceof THREE.BufferGeometry) {
      geometries.add(child.geometry);
    }
    if (!child.material) return;
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    for (const mat of mats) {
      materials.add(mat);
      for (const value of Object.values(mat)) {
        if (value instanceof THREE.Texture && value !== sharedEnvMap) {
          textures.add(value);
        }
      }
    }
  });

  for (const tex of textures) tex.dispose();
  for (const mat of materials) mat.dispose();
  for (const geo of geometries) geo.dispose();
}

export class StudioAssetRegistry {
  private readonly envMap: THREE.Texture;
  private loader: GLTFLoader | null = null;
  private readonly slots = new Map<AssetSlotName, SlotEntry>();

  constructor(envMap: THREE.Texture) {
    this.envMap = envMap;
  }

  registerSlot(
    slotName: AssetSlotName,
    anchorGroup: THREE.Group,
    initialContent: THREE.Object3D,
    targetSize: number
  ): void {
    anchorGroup.add(initialContent);
    this.slots.set(slotName, {
      anchor: anchorGroup,
      current: initialContent,
      targetSize,
    });
  }

  registerClonedCardBodies(anchors: ClonedCardBodyRecord[], targetSize = 2.55): void {
    this.slots.set('studioCardBase', {
      isClonedSet: true,
      anchors,
      targetSize,
    });
  }

  async replaceSlot(slotName: AssetSlotName, glbUrl: string): Promise<THREE.Group> {
    const slot = this.slots.get(slotName);
    if (!slot) throw new Error(`Unknown asset slot: ${slotName}`);

    if (!this.loader) {
      const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
      this.loader = new GLTFLoader();
    }

    const gltf = await this.loader.loadAsync(glbUrl);
    const normalized = normalizeLoadedModel(gltf.scene, slot.targetSize, this.envMap);

    if (slot.isClonedSet) {
      const previousClones: THREE.Object3D[] = [];
      for (const item of slot.anchors) {
        previousClones.push(item.bodyMesh);
        item.bodyAnchor.remove(item.bodyMesh);
        const clone = normalized.clone(true);
        item.bodyAnchor.add(clone);
        item.bodyMesh = clone;
      }
      for (const prev of previousClones) {
        disposeReplacedNode(prev, this.envMap);
      }
      return normalized;
    }

    const previous = slot.current;
    slot.anchor.remove(previous);
    disposeReplacedNode(previous, this.envMap);
    slot.anchor.add(normalized);
    slot.current = normalized;
    return normalized;
  }

  async loadConfiguredOverrides(): Promise<void> {
    const jobs: Array<Promise<unknown>> = [];
    for (const cfg of Object.values(ASSET_MANIFEST)) {
      if (cfg.url) {
        jobs.push(
          this.replaceSlot(cfg.id, cfg.url).catch((err: unknown) => {
            console.warn(`[StudioAssetRegistry] Kept procedural fallback for ${cfg.id}:`, err);
          })
        );
      }
    }
    await Promise.all(jobs);
  }
}
