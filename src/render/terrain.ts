import { MixMaterial } from '@babylonjs/materials/mix/mixMaterial.js';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder.js';
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import type { Scene } from '@babylonjs/core/scene.js';
import type { GameState } from '../sim/types';

/** Gerçek fotoğraf dokuları (Poly Haven, CC0): `public/textures/terrain/KAYNAK.md`. */
const TEXTURES = { grass: 'cimen', forest: 'orman', rock: 'kaya', sand: 'kum' } as const;
/** Bir doku kaç karede bir tekrar eder. */
const TILE_REPEAT = 5;
/** Karışım haritası çözünürlüğü (kare başına piksel). */
const MIX_SCALE = 8;

function noise(x: number, y: number, salt = 0): number {
  let h = Math.imul(x * 73856093 ^ y * 19349663 ^ salt * 83492791, 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** Yumuşak değer gürültüsü 0..1 (ızgara noktaları arasında yumuşak geçiş). */
function smooth(x: number, y: number, cell: number, salt: number): number {
  const gx = Math.floor(x / cell);
  const gy = Math.floor(y / cell);
  const fx = x / cell - gx;
  const fy = y / cell - gy;
  const ease = (t: number) => t * t * (3 - 2 * t);
  const a = noise(gx, gy, salt);
  const b = noise(gx + 1, gy, salt);
  const c = noise(gx, gy + 1, salt);
  const d = noise(gx + 1, gy + 1, salt);
  const top = a + (b - a) * ease(fx);
  const bottom = c + (d - c) * ease(fx);
  return top + (bottom - top) * ease(fy);
}

function tiled(scene: Scene, base: string, name: string, width: number): Texture {
  const texture = new Texture(`${base}textures/terrain/${name}.jpg`, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
  texture.uScale = texture.vScale = width / TILE_REPEAT;
  texture.anisotropicFilteringLevel = 8;
  return texture;
}

/**
 * Kare türlerinden ağırlık haritası: küçük tuvalde (kare başına bir piksel) çizilip
 * yumuşatılarak büyütülür; kenarlara kırıntı gürültüsü eklenir. Kanal: R çimen, G orman, B kaya.
 * İkinci harita R kanalı kıyı kumu ve nehir yatağı.
 */
function mixMaps(scene: Scene, state: GameState): [DynamicTexture, DynamicTexture, DynamicTexture] {
  const { width, terrain } = state.map;
  const at = (x: number, y: number) => terrain[Math.min(width - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))];
  const small = [0, 1, 2].map(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = width;
    return canvas;
  });
  const [first, second, wet] = small.map(canvas => canvas.getContext('2d')!);
  for (let y = 0; y < width; y++) for (let x = 0; x < width; x++) {
    const tile = at(x, y);
    const row = width - y - 1;
    const shore = tile !== 1 && [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)].includes(1);
    // Çimende hafif toprak/orman lekeleri: düz tek renk görünmesin.
    const patch = smooth(x, y, 6, 3);
    let [grass, forest, rock, sand] = [0, 0, 0, 0];
    if (tile === 1) sand = 1;
    else if (shore) [grass, sand] = [0.25, 0.75];
    else if (tile === 2) [rock, grass] = [0.85, 0.15];
    else if (tile === 3) [forest, grass] = [0.8, 0.2];
    else {
      // Çimende yumuşak, düzensiz orman/toprak lekeleri.
      forest = Math.max(0, Math.min(0.6, (patch - 0.55) * 2.4));
      grass = 1 - forest;
    }
    // Malzeme katmanlı karıştırır: c = çimen; c = mix(c, orman, g); c = mix(c, kaya, b); c = mix(c, kum, r2).
    // İstenen ağırlıklardan katman oranları çözülür (toplam 1 olsun diye).
    const rest = (used: number) => Math.max(1e-4, 1 - used);
    const lerpRock = rock / rest(sand);
    const lerpForest = forest / rest(sand + rock);
    void grass;
    const byte = (value: number) => Math.round(Math.min(1, Math.max(0, value)) * 255);
    first.fillStyle = `rgb(255,${byte(lerpForest)},${byte(lerpRock)})`;
    first.fillRect(x, row, 1, 1);
    second.fillStyle = `rgb(${byte(sand)},0,0)`;
    second.fillRect(x, row, 1, 1);
    wet.fillStyle = tile === 1 ? '#fff' : '#000';
    wet.fillRect(x, row, 1, 1);
  }
  const size = Math.min(2048, width * MIX_SCALE);
  return small.map((canvas, index) => {
    const texture = new DynamicTexture(`zemin karışımı ${index}`, size, scene, false, Texture.BILINEAR_SAMPLINGMODE);
    const context = texture.getContext() as CanvasRenderingContext2D;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(canvas, 0, 0, size, size);
    texture.update();
    texture.wrapU = texture.wrapV = Texture.CLAMP_ADDRESSMODE;
    return texture;
  }) as [DynamicTexture, DynamicTexture, DynamicTexture];
}

/** Dalga normal haritası: birkaç sinüs dalgasının toplamı, kenarları sarar (döşenebilir). */
function waveNormals(scene: Scene): DynamicTexture {
  const size = 256;
  const texture = new DynamicTexture('dalga', size, scene, true, Texture.TRILINEAR_SAMPLINGMODE);
  const context = texture.getContext() as CanvasRenderingContext2D;
  const image = context.createImageData(size, size);
  const waves = [[3, 2, 0.6], [-2, 5, 0.35], [7, -4, 0.2], [11, 9, 0.12], [-13, 6, 0.08]];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let dx = 0;
    let dy = 0;
    for (const [kx, ky, amp] of waves) {
      const phase = (kx * x + ky * y) / size * Math.PI * 2;
      const slope = Math.cos(phase) * amp;
      dx += slope * kx * 0.06;
      dy += slope * ky * 0.06;
    }
    const length = Math.hypot(dx, dy, 1);
    const i = (y * size + x) * 4;
    image.data[i] = (-dx / length * 0.5 + 0.5) * 255;
    image.data[i + 1] = (-dy / length * 0.5 + 0.5) * 255;
    image.data[i + 2] = (1 / length * 0.5 + 0.5) * 255;
    image.data[i + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  texture.update();
  return texture;
}

export interface Terrain {
  ground: Mesh;
  water: Mesh;
  /** Her karede çağrılır: suyu dalgalandırır. */
  animate(seconds: number): void;
  dispose(): void;
}

/** Gerçek dokulu, yumuşak geçişli zemin ve normal haritalı, güneşte parlayan su. */
export function buildTerrain(scene: Scene, state: GameState, base: string): Terrain {
  const width = state.map.width;
  const ground = CreateGround('terrain', { width, height: width, subdivisions: 1 }, scene);
  ground.position.set(width / 2, 0, width / 2);
  ground.receiveShadows = true;
  const [mix1, mix2, wetMask] = mixMaps(scene, state);
  const material = new MixMaterial('zemin', scene);
  material.mixTexture1 = mix1;
  material.mixTexture2 = mix2;
  material.diffuseTexture1 = tiled(scene, base, TEXTURES.grass, width);
  material.diffuseTexture2 = tiled(scene, base, TEXTURES.forest, width);
  material.diffuseTexture3 = tiled(scene, base, TEXTURES.rock, width);
  material.diffuseTexture5 = tiled(scene, base, TEXTURES.sand, width);
  // Kullanılmayan yuvalar da dolu olmalı (malzeme yoksa hazır sayılmıyor); ağırlıkları 0.
  material.diffuseTexture4 = material.diffuseTexture1;
  material.diffuseTexture6 = material.diffuseTexture7 = material.diffuseTexture8 = material.diffuseTexture5;
  // Fotoğraf dokular güneşte soluk kalmasın: hafif yeşil-toprak tonu.
  material.diffuseColor = new Color3(0.62, 0.74, 0.5);
  material.specularColor = new Color3(0.04, 0.04, 0.04);
  material.specularPower = 16;
  ground.material = material;

  const water = CreateGround('su', { width, height: width, subdivisions: 1 }, scene);
  water.position.set(width / 2, 0.04, width / 2);
  water.isPickable = false;
  const waterMaterial = new StandardMaterial('su', scene);
  waterMaterial.diffuseColor = Color3.FromHexString('#1d4a5c');
  waterMaterial.specularColor = new Color3(0.9, 0.88, 0.8);
  waterMaterial.specularPower = 96;
  waterMaterial.alpha = 0.86;
  waterMaterial.opacityTexture = wetMask;
  waterMaterial.opacityTexture.getAlphaFromRGB = true;
  const bump = waveNormals(scene);
  bump.uScale = bump.vScale = width / 3;
  bump.level = 0.55;
  waterMaterial.bumpTexture = bump;
  waterMaterial.backFaceCulling = true;
  water.material = waterMaterial;
  water.setEnabled(state.map.terrain.includes(1));

  return {
    ground,
    water,
    animate(seconds) {
      bump.uOffset = seconds * 0.03;
      bump.vOffset = seconds * 0.017;
    },
    dispose() {
      for (const texture of [mix1, mix2, wetMask, bump]) texture.dispose();
      material.dispose(true);
      waterMaterial.dispose();
      ground.dispose();
      water.dispose();
    },
  };
}
