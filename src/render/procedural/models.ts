import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js';
import { Color3 } from '@babylonjs/core/Maths/math.color.js';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder.js';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder.js';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder.js';
import { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer.js';
import type { Scene } from '@babylonjs/core/scene.js';
import { units } from '../../data/units';
import type { Entity } from '../../sim/types';
import { loadTemplate } from '../assets';
import { catalog, catalogFiles, type PartSpec } from '../catalog';

type FilePart = Extract<PartSpec, { file: string }>;
type ShapePart = Extract<PartSpec, { shape: string }>;

export const teamColors = ['#227674', '#b94737', '#716aab', '#bc8a2c', '#348c55', '#ab587b'];

interface Part {
  mesh: Mesh;
  x: number;
  y: number;
  z: number;
  angle: number;
}

export function flat(scene: Scene, hex: string): StandardMaterial {
  const material = new StandardMaterial(hex, scene);
  material.diffuseColor = Color3.FromHexString(hex);
  material.specularColor = Color3.Black();
  return material;
}

export class Models {
  private models = new Map<string, Part[]>();
  private materials = new Map<string, StandardMaterial>();
  private templates = new Map<string, Mesh>();
  private fits = new Map<string, Mesh>();
  /** Yüklenen GLB sayısı / katalogdaki GLB sayısı. */
  loaded = 0;
  readonly total = catalogFiles().length;

  constructor(private scene: Scene) {}

  /**
   * Katalogdaki CC0 modelleri yükler; yüklenemeyen dosyanın türleri kodla çizilen modelde kalır.
   * Bitince çağıran görselleri yeniden kurar (`reset`).
   */
  async preload(base: string): Promise<void> {
    await Promise.all(catalogFiles().map(async file => {
      try {
        this.templates.set(file, await loadTemplate(this.scene, base, file));
        this.loaded++;
      } catch (error) {
        console.warn('Model yüklenemedi, kodla çizilen model kullanılır:', file, error);
      }
    }));
  }

  /** Yüklenmiş GLB şablonu (süs serpme için). */
  template(file: string): Mesh | undefined {
    return this.templates.get(file);
  }

  /** Model önbelleğini boşaltır; sonraki `get` yeni yüklenen GLB'leri kullanır. */
  reset(): void {
    const shared = new Set(this.fits.values());
    for (const parts of this.models.values()) for (const part of parts) if (!shared.has(part.mesh)) part.mesh.dispose();
    this.models.clear();
  }

  /** Katalog modeli: tüm GLB'leri yüklüyse parçalar, değilse `undefined`. */
  private fromCatalog(entity: Entity, color: string): Part[] | undefined {
    const found = catalog(entity);
    if (!found || !found.parts.every(part => !('file' in part) || this.templates.has(part.file))) return undefined;
    const name = `glb:${found.name}:${color}`;
    const existing = this.models.get(name);
    if (existing) return existing;
    const files = found.parts.filter((part): part is FilePart => 'file' in part);
    const shapes = found.parts.filter((part): part is ShapePart => 'shape' in part);
    const parts: Part[] = files.map(part => ({ mesh: this.fitted(part), x: 0, y: 0, z: 0, angle: 0 }));
    if (shapes.length) parts.push({ mesh: this.shapes(name, shapes, color), x: 0, y: 0, z: 0, angle: 0 });
    // Ölçülmüş GLB'ler türler arasında paylaşılır; `reset` onları silmez.
    this.models.set(name, parts);
    return parts;
  }

  /** Şablonun ölçülüp konumlanmış kopyası (parça tanımı başına bir kez). */
  private fitted(part: FilePart): Mesh {
    const name = `${part.file}:${part.fit}:${part.size}:${part.x ?? 0}:${part.y ?? 0}:${part.z ?? 0}:${part.angle ?? 0}`;
    const existing = this.fits.get(name);
    if (existing) return existing;
    const mesh = this.templates.get(part.file)!.clone(name, null, true, false)!;
    mesh.makeGeometryUnique();
    mesh.refreshBoundingInfo();
    const { minimum, maximum } = mesh.getBoundingInfo().boundingBox;
    if (part.fit === 'scale') {
      // Kit parçası: kendi orijini korunur (modüler duvar/çatı hücreye oturur).
      mesh.scaling.setAll(part.size);
    } else {
      const extent = part.fit === 'height' ? maximum.y - minimum.y : Math.max(maximum.x - minimum.x, maximum.z - minimum.z);
      const scale = part.size / Math.max(extent, 1e-4);
      mesh.position.set(-(minimum.x + maximum.x) / 2 * scale, -minimum.y * scale, -(minimum.z + maximum.z) / 2 * scale);
      mesh.scaling.setAll(scale);
    }
    mesh.bakeCurrentTransformIntoVertices();
    mesh.rotation.y = part.angle ?? 0;
    mesh.position.set(part.x ?? 0, part.y ?? 0, part.z ?? 0);
    mesh.bakeCurrentTransformIntoVertices();
    mesh.refreshBoundingInfo();
    mesh.isVisible = false;
    mesh.isPickable = false;
    this.fits.set(name, mesh);
    return mesh;
  }

  /** Takım rengi halkası, bayrak, at, altın ve meyve: tek birleşik, köşe renkli parça. */
  private shapes(name: string, shapes: ShapePart[], color: string): Mesh {
    const pieces: Mesh[] = [];
    const paint = (mesh: Mesh, hex: string, x: number, y: number, z: number) => {
      mesh.position.set(x, y, z);
      mesh.bakeCurrentTransformIntoVertices();
      const tint = Color3.FromHexString(hex);
      const colors = new Float32Array(mesh.getTotalVertices() * 4);
      for (let i = 0; i < colors.length; i += 4) colors.set([tint.r, tint.g, tint.b, 1], i);
      mesh.setVerticesData(VertexBuffer.ColorKind, colors);
      pieces.push(mesh);
    };
    const box = (w: number, h: number, d: number, hex: string, x: number, y: number, z: number) =>
      paint(CreateBox(name, { width: w, height: h, depth: d }, this.scene), hex, x, y, z);
    /** x ekseni çevresinde eğik kutu (boyun, baş, kuyruk). */
    const tilted = (w: number, h: number, d: number, hex: string, x: number, y: number, z: number, tilt: number) => {
      const mesh = CreateBox(name, { width: w, height: h, depth: d }, this.scene);
      mesh.rotation.x = tilt;
      mesh.bakeCurrentTransformIntoVertices();
      paint(mesh, hex, x, y, z);
    };
    for (const spec of shapes) {
      const { shape } = spec;
      const [sx, sy, sz, k] = [spec.x ?? 0, spec.y ?? 0, spec.z ?? 0, spec.size ?? 1];
      if (shape === 'disc') {
        paint(CreateCylinder(name, { diameter: 0.62, height: 0.03, tessellation: 14 }, this.scene), color, 0, 0.03, 0);
      } else if (shape === 'flag') {
        // Direk tepesinde takım renkli flama (bina üstü).
        paint(CreateCylinder(name, { diameter: 0.025 * k, height: 0.5 * k, tessellation: 5 }, this.scene), '#4a3423', sx, sy + 0.25 * k, sz);
        box(0.02 * k, 0.16 * k, 0.28 * k, color, sx, sy + 0.4 * k, sz - 0.14 * k);
        box(0.021 * k, 0.04 * k, 0.28 * k, '#f2e3b8', sx, sy + 0.36 * k, sz - 0.14 * k);
      } else if (shape === 'gold') {
        for (const [x, y, z, d] of [[0.12, 0.2, 0.18, 0.2], [-0.18, 0.16, 0.12, 0.16], [0.02, 0.28, -0.1, 0.18], [0.26, 0.08, -0.08, 0.14]]) {
          paint(CreateSphere(name, { diameter: d, segments: 2 }, this.scene), '#f1c64a', sx + x, sy + y, sz + z);
        }
      } else if (shape === 'berries') {
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4;
          paint(CreateSphere(name, { diameter: 0.07, segments: 2 }, this.scene), i % 3 ? '#b02a4a' : '#d8456a',
            sx + Math.cos(a) * 0.22, sy + 0.12 + (i % 4) * 0.05, sz + Math.sin(a) * 0.2);
        }
      } else {
        // At: gövde, eğik boyun, baş, yele, kuyruk, ince bacaklar ve toynaklar (önü +z).
        const coat = '#7a4f2e';
        const dark = '#3d2617';
        box(0.36, 0.34, 0.86, coat, 0, 0.5, 0);
        box(0.3, 0.3, 0.2, coat, 0, 0.52, 0.42);
        tilted(0.2, 0.42, 0.2, coat, 0, 0.76, 0.52, 0.55);
        tilted(0.16, 0.16, 0.34, coat, 0, 0.94, 0.7, 0.45);
        tilted(0.06, 0.38, 0.12, dark, 0, 0.8, 0.44, 0.55);
        tilted(0.08, 0.36, 0.1, dark, 0, 0.42, -0.5, 0.35);
        for (const x of [-0.12, 0.12]) for (const z of [-0.32, 0.32]) {
          box(0.08, 0.36, 0.09, coat, x, 0.2, z);
          box(0.09, 0.06, 0.1, dark, x, 0.03, z);
        }
      }
    }
    const merged = Mesh.MergeMeshes(pieces, true, true)!;
    merged.name = `${name}:şekil`;
    merged.material = this.shared();
    merged.isVisible = false;
    merged.isPickable = false;
    return merged;
  }

  private shared(): StandardMaterial {
    let material = this.materials.get('vertex');
    if (!material) {
      material = flat(this.scene, '#ffffff');
      this.materials.set('vertex', material);
    }
    return material;
  }

  get(entity: Entity): Part[] {
    const color = entity.kind === 'resource' ? '#778449' : teamColors[entity.owner % teamColors.length];
    const glb = this.fromCatalog(entity, color);
    if (glb) return glb;
    const key = `${entity.type}:${color}`;
    const existing = this.models.get(key);
    if (existing) return existing;
    const pieces: Mesh[] = [];
    const add = (mesh: Mesh, hex: string, x: number, y: number, z: number, angle = 0) => {
      mesh.position.set(x, y, z);
      mesh.rotation.y = angle;
      mesh.bakeCurrentTransformIntoVertices();
      const tint = Color3.FromHexString(hex);
      const count = mesh.getTotalVertices();
      const colors = new Float32Array(count * 4);
      for (let i = 0; i < count; i++) colors.set([tint.r, tint.g, tint.b, 1], i * 4);
      mesh.setVerticesData(VertexBuffer.ColorKind, colors);
      pieces.push(mesh);
    };
    const box = (w: number, h: number, d: number, hex: string, x: number, y: number, z: number) => {
      add(CreateBox(key, { width: w, height: h, depth: d }, this.scene), hex, x, y, z);
    };
    const cone = (diameter: number, height: number, sides: number, hex: string, y: number, x = 0, z = 0, angle = 0) => {
      add(CreateCylinder(key, { diameterBottom: diameter, diameterTop: 0, height, tessellation: sides }, this.scene),
        hex, x, y, z, angle);
    };
    const stone = '#b1a181';
    const timber = '#65452f';
    if (entity.kind === 'resource') {
      if (entity.type === 'tree') {
        box(0.27, 1.14, 0.25, timber, 0, 0.57, 0);
        cone(1.7, 1.7, 5, '#355936', 1.43);
        cone(1.24, 1.45, 5, '#507741', 2.03);
      } else if (entity.type === 'deer') {
        // Geyik: ince bacaklar, uzun boyun, açık karın, boynuzlar.
        const hide = '#9a6a42';
        box(0.26, 0.26, 0.62, hide, 0, 0.5, 0);
        box(0.2, 0.08, 0.5, '#d9c4a0', 0, 0.38, 0);
        box(0.12, 0.34, 0.12, hide, 0, 0.72, 0.28);
        box(0.12, 0.12, 0.24, hide, 0, 0.88, 0.36);
        box(0.04, 0.05, 0.05, '#2b1d12', 0, 0.86, 0.49);
        for (const x of [-0.07, 0.07]) {
          box(0.025, 0.2, 0.025, '#d8cdb4', x, 1.02, 0.3);
          box(0.025, 0.025, 0.12, '#d8cdb4', x, 1.08, 0.34);
        }
        box(0.08, 0.1, 0.05, '#f0e6d2', 0, 0.56, -0.32);
        for (const x of [-0.08, 0.08]) for (const z of [-0.22, 0.22]) box(0.05, 0.4, 0.05, hide, x, 0.2, z);
      } else {
        const base = entity.type === 'berries' ? '#536b38' : entity.type === 'gold' ? '#b49547' : '#96978b';
        const topper = entity.type === 'berries' ? '#8a3c50' : entity.type === 'gold' ? '#e5c558' : '#c4bca7';
        add(CreateSphere(key, { diameter: 0.84, segments: 3 }, this.scene), base, 0, 0.35, 0);
        add(CreateSphere(key, { diameter: 0.5, segments: 3 }, this.scene), topper, 0.21, 0.44, 0.15);
      }
    } else if (entity.kind === 'building') {
      if (entity.type === 'farm') {
        box(0.99, 0.08, 0.99, '#755231', 0, 0.04, 0);
        for (const x of [-0.31, -0.1, 0.11, 0.32]) box(0.11, 0.11, 0.83, '#b4a64d', x, 0.12, 0);
      } else if (entity.type === 'stoneWall') {
        box(1, 0.9, 0.56, stone, 0, 0.45, 0);
        for (const x of [-0.33, 0, 0.33]) box(0.18, 0.23, 0.56, '#d4c3a0', x, 0.96, 0);
      } else if (entity.type === 'watchtower' || entity.type === 'fortress') {
        box(0.82, 0.44, 0.82, stone, 0, 0.22, 0);
        const tower = entity.type === 'fortress' ? 0.29 : 0.45;
        for (const x of [-tower, tower]) for (const z of [-tower, tower]) {
          box(0.23, 0.68, 0.23, '#c2b189', x, 0.34, z);
          cone(0.34, 0.27, 4, color, 0.79, x, z, Math.PI / 4);
        }
      } else {
        const hall = entity.type === 'townCenter';
        box(hall ? 0.88 : 0.72, 0.39, 0.8, stone, 0, 0.195, 0);
        cone(hall ? 1.36 : 1.14, 0.35, 4, color, 0.54, 0, 0, Math.PI / 4);
        box(0.14, 0.23, 0.034, timber, 0, 0.115, -0.41);
        box(0.036, 0.48, 0.036, timber, 0.34, 0.5, -0.4);
        box(0.18, 0.13, 0.026, color, 0.26, 0.68, -0.41);
      }
    } else {
      const group = units[entity.type].category;
      if (group === 'siege') {
        box(0.9, 0.53, 1.32, timber, 0, 0.4, 0);
        box(0.8, 0.25, 1.24, color, 0, 0.78, 0);
        box(0.15, 0.15, 1.72, stone, 0, 0.46, 0.13);
      } else {
        const mounted = group === 'cavalry';
        const base = mounted ? 0.65 : 0;
        if (mounted) {
          box(0.58, 0.51, 1.06, '#806348', 0, 0.48, 0);
          box(0.28, 0.38, 0.34, '#a78b63', 0, 0.72, 0.44);
          for (const x of [-0.18, 0.18]) for (const z of [-0.38, 0.38]) box(0.13, 0.47, 0.13, timber, x, 0.24, z);
        }
        box(0.42, 0.48, 0.27, color, 0, base + 0.53, 0);
        box(0.25, 0.25, 0.24, '#caa47d', 0, base + 0.91, 0);
        box(0.32, 0.16, 0.29, group === 'civilian' ? '#ae8a55' : stone, 0, base + 1.03, 0);
        if (!mounted) for (const x of [-0.12, 0.12]) box(0.13, 0.32, 0.13, timber, x, 0.16, 0);
        if (group !== 'civilian') box(0.075, entity.type === 'spearman' ? 1.16 : 0.67, 0.085,
          group === 'archer' ? timber : '#d6d6c1', 0.31, base + 0.57, 0.15);
      }
    }
    const merged = Mesh.MergeMeshes(pieces, true, true)!;
    merged.name = key;
    merged.material = this.shared();
    merged.isVisible = false;
    merged.isPickable = false;
    const parts: Part[] = [{ mesh: merged, x: 0, y: 0, z: 0, angle: 0 }];
    this.models.set(key, parts);
    return parts;
  }
}
