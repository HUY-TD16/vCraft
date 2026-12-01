import * as THREE from 'three';
import { PROJECTS } from '../data/content';
import { clamp01, smoothstep } from './math';

/**
 * Tạo environment map nội bộ bằng PMREMGenerator để mô phỏng phản xạ ánh sáng lò gốm và men bóng
 * trên dải Möbius và quả cầu thủy tinh mà không phụ thuộc tài nguyên HDR ngoài mạng.
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x090a0f);

  const disposableGeos: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const addPanel = (
    color: number,
    intensity: number,
    size: readonly [number, number],
    pos: readonly [number, number, number],
    lookAt: readonly [number, number, number] = [0, 0, 0]
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const geo = new THREE.PlaneGeometry(size[0], size[1]);
    disposableGeos.push(geo);
    disposableMats.push(mat);

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
  };

  // Overhead warm porcelain studio softbox
  addPanel(0xfbf8f4, 4.4, [18, 5], [0, 11, 2]);
  // Front-left crisp bisque key strip
  addPanel(0xf7eadc, 3.3, [8, 14], [-11, 4, 8]);
  // Right cobalt & celadon ceramic glaze dispersion strips
  addPanel(0x3a7d6b, 3.2, [7, 14], [12, 2, 5]);
  addPanel(0x1b4965, 3.0, [9, 10], [9, -5, -7]);
  // Warm terracotta kiln & ochre gold bounce strips
  addPanel(0xc45122, 3.1, [12, 8], [-8, -7, 6]);
  // Back ochre rim highlight
  addPanel(0xf6dfba, 3.6, [16, 3.5], [0, 4, -12]);

  const target = pmrem.fromScene(envScene, 0.035);
  for (const geo of disposableGeos) geo.dispose();
  for (const mat of disposableMats) mat.dispose();
  pmrem.dispose();
  return target;
}

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function noise2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, octaves = 5): number {
  let v = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    v += amp * noise2(x * freq, y * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return v;
}

/**
 * Sinh Data URL vân đá cẩm thạch xanh navy (#051324 -> #0B223C -> #163C63) kích thước gọn nhẹ
 * chỉ phục vụ nhánh CSS fallback khi thiết bị không hỗ trợ WebGL.
 */
export function createFallbackNavyMarbleDataUrl(width = 256, height = 256): string {
  if (typeof document === 'undefined') return '';

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(width, height);
  const data = img.data;

  for (let y = 0; y < height; y++) {
    const ny = y / height;
    const dy = ny - 0.5;
    for (let x = 0; x < width; x++) {
      const nx = x / width;
      const dx = nx - 0.5;

      const wx = fbm(nx * 2.4 + 1.3, ny * 2.4 + 4.7, 4);
      const wy = fbm(nx * 2.4 + 8.1, ny * 2.4 + 2.2, 4);
      const u = nx * 3.1 + wx * 1.45;
      const v = ny * 3.1 + wy * 1.45;

      const body = fbm(u * 0.9, v * 0.9, 5);
      const ridgeRaw = Math.sin((u + fbm(u * 1.6, v * 1.6, 4) * 2.8) * Math.PI * 1.15);
      const veinMain = Math.pow(1.0 - Math.min(1.0, Math.abs(ridgeRaw)), 9.0);

      const ridgeFine = Math.sin((u * 2.2 - v * 1.5 + wy * 3.1) * Math.PI * 1.7);
      const veinFine = Math.pow(1.0 - Math.min(1.0, Math.abs(ridgeFine)), 16.0);

      const darkBand = smoothstep(
        0.35,
        0.72,
        1.0 - Math.abs(Math.sin((u * 0.75 + v * 0.55 + wx * 1.2) * Math.PI))
      );
      const radialVig = Math.max(0.55, 1.0 - Math.sqrt(dx * dx + dy * dy) * 0.62);

      const bodyT = smoothstep(0.28, 0.78, body);
      let r = (7 + bodyT * 14 - darkBand * 3.5) * radialVig;
      let g = (22 + bodyT * 36 - darkBand * 8.0) * radialVig;
      let b = (43 + bodyT * 58 - darkBand * 12.0) * radialVig;

      const goldBlend = smoothstep(0.45, 0.92, veinMain) * 0.24;
      const mineralStrength = veinMain * 0.42 + veinFine * 0.22;
      r = r * (1 - mineralStrength) + (108 * (1 - goldBlend) + 214 * goldBlend) * mineralStrength;
      g = g * (1 - mineralStrength) + (156 * (1 - goldBlend) + 178 * goldBlend) * mineralStrength;
      b = b * (1 - mineralStrength) + (202 * (1 - goldBlend) + 114 * goldBlend) * mineralStrength;

      const grain = (hash2(x * 0.7, y * 0.7) - 0.5) * 4.5;
      const idx = (y * width + x) * 4;
      data[idx] = clamp01((r + grain) / 255) * 255;
      data[idx + 1] = clamp01((g + grain) / 255) * 255;
      data[idx + 2] = clamp01((b + grain) / 255) * 255;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);

  try {
    return canvas.toDataURL('image/jpeg', 0.86);
  } catch {
    return '';
  }
}

export function createStudioCardTextures(
  renderer?: THREE.WebGLRenderer,
  urls: readonly string[] = PROJECTS.map((project) => project.cardImage)
): THREE.Texture[] {
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;

  return urls.map((url) => {
    const texture = loader.load(url);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = maxAniso;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    return texture;
  });
}
