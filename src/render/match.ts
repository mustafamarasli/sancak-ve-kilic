import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera.js';
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator.js';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent.js';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration.js';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture.js';
import { Texture } from '@babylonjs/core/Materials/Textures/texture.js';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder.js';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder.js';
import '@babylonjs/core/Culling/ray.js';
import '@babylonjs/core/Meshes/instancedMesh.js';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh.js';
import { Scene } from '@babylonjs/core/scene.js';
import { buildings } from '../data/buildings';
import { isComplete } from '../sim/entities';
import { FP, type Point } from '../sim/fixed';
import type { Entity, GameState } from '../sim/types';
import { visible } from '../sim/vision';
import { flat, Models, teamColors } from './procedural/models';
import { useModels } from './catalog';
import { drawable } from './visibility';
import { Decor } from './decor';

/** Mini harita renkleri (çimen, su, kaya, orman). */
export const terrainColors = ['#819154', '#355b61', '#706c61', '#586e43'];
/** Arazi boyası: taban rengi ve ton oynaması (çimen, su, kaya, orman); kıyı kumu ayrı. */
const paint: [number, number, number, number][] = [
  [112, 140, 70, 16], [52, 104, 128, 6], [128, 122, 108, 14], [78, 108, 56, 14],
];
const sand: [number, number, number] = [184, 168, 120];
const fogColors = ['rgb(14,17,20)', 'rgba(14,18,24,0.5)'];
const HAZE = new Color4(0.055, 0.067, 0.078, 1);
const SUN = new Vector3(-0.55, -1, 0.42).normalize();

/** Tohumlu, kare başına sabit sözde rastgele 0..1. */
function noise(x: number, y: number, salt = 0): number {
  let h = Math.imul(x * 73856093 ^ y * 19349663 ^ salt * 83492791, 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

interface Visual {
  parts: InstancedMesh[];
  ring?: InstancedMesh;
  prior: Point;
  current: Point;
  facing?: number;
}

export class MatchRenderer {
  readonly engine: Engine;
  readonly scene: Scene;
  private camera: ArcRotateCamera;
  private ground;
  private fog: DynamicTexture;
  private fogTick = -1;
  private fogCanvas?: HTMLCanvasElement;
  private width = 0;
  private models: Models;
  private visuals = new Map<number, Visual>();
  private marker;
  private buildMarker;
  private ring;
  private previousState?: GameState;
  private markerUntil = 0;
  private cues: { element: HTMLElement; at: Point; born: number }[] = [];
  private owner = 0;
  private sun: DirectionalLight;
  private gpu = true;
  private shadows?: ShadowGenerator;
  private outskirts;
  private decor?: Decor;
  readonly modelsReady: Promise<void>;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: true });
    this.engine.setHardwareScalingLevel(Math.max(1, window.devicePixelRatio / 1.5));
    const scene = this.scene = new Scene(this.engine);
    scene.clearColor = HAZE;
    scene.ambientColor = new Color3(0.25, 0.25, 0.25);
    scene.skipPointerMovePicking = true;
    const sky = new HemisphericLight('sky', new Vector3(0, 1, 0), scene);
    sky.intensity = 0.75;
    sky.diffuse = Color3.FromHexString('#dce6f2');
    sky.groundColor = Color3.FromHexString('#5a5242');
    sky.specular = Color3.Black();
    this.sun = new DirectionalLight('sun', SUN, scene);
    this.sun.intensity = 1.25;
    this.sun.diffuse = Color3.FromHexString('#ffeccc');
    this.sun.specular = Color3.Black();
    this.sun.autoUpdateExtends = false;
    this.sun.shadowFrustumSize = 46;
    this.sun.shadowMinZ = 1;
    this.sun.shadowMaxZ = 160;
    // Hafif kontrast ve kenar karartma (ton eşleme mobil düz ışıkta fazla karartıyor).
    const look = scene.imageProcessingConfiguration;
    look.exposure = 1.05;
    look.contrast = 1.12;
    look.vignetteEnabled = true;
    look.vignetteWeight = 0.9;
    look.vignetteStretch = 0.4;
    look.vignetteColor = new Color4(0.05, 0.06, 0.05, 0);
    look.vignetteBlendMode = ImageProcessingConfiguration.VIGNETTEMODE_MULTIPLY;
    this.camera = new ArcRotateCamera('strategy', -Math.PI / 2, Math.PI / 3.6, 24, Vector3.Zero(), scene);
    this.camera.minZ = 0.25;
    this.camera.maxZ = 300;
    scene.activeCamera = this.camera;
    // Harita dışı: keşfedilmemiş sisle aynı koyu ton; harita boşlukta yüzmez.
    this.outskirts = CreateGround('outskirts', { width: 1, height: 1 }, scene);
    const outskirts = this.outskirts.material = flat(scene, '#0e1114');
    outskirts.disableLighting = true;
    outskirts.emissiveColor = Color3.FromHexString('#0e1114');
    this.outskirts.position.y = -0.02;
    this.outskirts.isPickable = false;
    this.ground = CreateGround('terrain', { width: 1, height: 1 }, scene);
    this.ground.material = flat(scene, '#ffffff');
    this.ground.receiveShadows = true;
    this.fog = new DynamicTexture('fog', 256, scene, false, Texture.BILINEAR_SAMPLINGMODE);
    this.fog.hasAlpha = true;
    const fogMaterial = flat(scene, '#ffffff');
    fogMaterial.diffuseTexture = this.fog;
    fogMaterial.useAlphaFromDiffuseTexture = true;
    fogMaterial.disableLighting = true;
    fogMaterial.emissiveColor = Color3.White();
    fogMaterial.disableDepthWrite = true;
    const fogGround = CreateGround('visibility', { width: 1, height: 1 }, scene);
    fogGround.parent = this.ground;
    fogGround.position.y = 0.022;
    fogGround.material = fogMaterial;
    fogGround.isPickable = false;
    this.models = new Models(scene);
    // CC0 modeller arka planda yüklenir; bitince görseller GLB ile yeniden kurulur.
    // Yazılımsal çizicide (GPU yok) ~1000 üçgenlik karakterler 200 birimde akıcılığı bozar: kodla çizilen kalır.
    const gpu = this.gpu = useModels(this.engine.getGlInfo().renderer);
    // Yazılımsal çizicide piksel başı pahalı süsler kapalı.
    look.vignetteEnabled = gpu;
    if (gpu) {
      // Yumuşak gölgeler yalnız donanım hızlandırmalı çizicide (yazılımsalda pahalı).
      this.shadows = new ShadowGenerator(2048, this.sun);
      this.shadows.usePercentageCloserFiltering = true;
      this.shadows.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
      this.shadows.bias = 0.004;
      this.shadows.normalBias = 0.02;
      this.shadows.darkness = 0.35;
    }
    this.modelsReady = (gpu ? this.models.preload(import.meta.env.BASE_URL) : Promise.resolve()).then(() => {
      if (this.scene.isDisposed || this.models.loaded === 0) return;
      this.clearVisuals();
      this.models.reset();
      this.decor = new Decor(file => this.models.template(file));
    });
    this.ring = CreateTorus('selection', { diameter: 1, thickness: 0.05, tessellation: 24 }, scene);
    this.ring.material = flat(scene, '#eed190');
    this.ring.isVisible = false;
    this.ring.isPickable = false;
    this.marker = this.ring.createInstance('command');
    this.marker.isPickable = false;
    this.marker.setEnabled(false);
    this.buildMarker = CreateGround('placement', { width: 1, height: 1 }, scene);
    const placementMaterial = flat(scene, '#42a777');
    placementMaterial.alpha = 0.63;
    this.buildMarker.material = placementMaterial;
    this.buildMarker.position.y = 0.05;
    this.buildMarker.isPickable = false;
    this.buildMarker.setEnabled(false);
  }

  /** Yüklenen CC0 model sayısı ve toplamı. */
  get modelCount(): { loaded: number; total: number } {
    return { loaded: this.models.loaded, total: this.models.total };
  }

  private clearVisuals(): void {
    for (const visual of this.visuals.values()) {
      visual.parts.forEach(part => part.dispose());
      visual.ring?.dispose();
    }
    this.visuals.clear();
  }

  load(state: GameState, owner: number, focus = true): void {
    this.owner = owner;
    this.clearVisuals();
    const width = this.width = state.map.width;
    this.ground.position.set(width / 2, 0, width / 2);
    this.ground.scaling.set(width, 1, width);
    this.outskirts.position.x = width / 2;
    this.outskirts.position.z = width / 2;
    this.outskirts.scaling.set(width * 6, 1, width * 6);
    const color = this.paintTerrain(state);
    const material = this.ground.material as ReturnType<typeof flat>;
    material.diffuseTexture?.dispose();
    material.diffuseTexture = color;
    this.previousState = state;
    this.fogTick = -1;
    this.buildMarker.setEnabled(false);
    if (focus) {
      const { x, y } = state.map.starts[owner];
      this.center({ x: x * FP, y: y * FP });
      this.camera.radius = 24;
    }
  }

  frame(state: GameState, selected: ReadonlySet<number>, alpha: number, showFog = true): void {
    if (this.previousState !== state) this.load(state, this.owner);
    if (state.tick !== this.fogTick && state.tick % 5 === 0 || this.fogTick < 0) {
      const context = this.fog.getContext() as CanvasRenderingContext2D;
      context.clearRect(0, 0, 256, 256);
      if (showFog) {
        // Kare başına bir piksel çizilip yumuşatılarak büyütülür: sis kenarları yumuşak geçer.
        const width = this.width;
        const small = this.fogCanvas ??= document.createElement('canvas');
        small.width = small.height = width;
        const pen = small.getContext('2d')!;
        pen.clearRect(0, 0, width, width);
        const vision = state.players[this.owner].vision;
        for (let y = 0; y < width; y++) for (let x = 0; x < width; x++) {
          const value = vision[y * width + x];
          if (value === 2) continue;
          pen.fillStyle = fogColors[value];
          pen.fillRect(x, width - y - 1, 1, 1);
        }
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = 'high';
        context.drawImage(small, 0, 0, 256, 256);
      }
      this.fog.update();
      this.decor?.update(state, this.owner);
    }

    const changed = this.fogTick !== state.tick;
    this.fogTick = state.tick;
    const live = new Set<number>();
    for (const entity of state.entities) {
      if (showFog && !drawable(state, this.owner, entity)) continue;
      live.add(entity.id);
      this.updateVisual(entity, selected.has(entity.id), changed, alpha);
    }
    for (const [id, visual] of this.visuals) {
      if (live.has(id)) continue;
      visual.parts.forEach(part => part.dispose());
      visual.ring?.dispose();
      this.visuals.delete(id);
    }
    this.marker.setEnabled(performance.now() < this.markerUntil);
    // Gölge kutusu kamera hedefini izler.
    const focus = this.camera.target;
    this.sun.position.set(focus.x - SUN.x * 70, -SUN.y * 70, focus.z - SUN.z * 70);
    this.scene.render();
    if (this.cues.length) this.updateCues();
  }

  private updateVisual(entity: Entity, selected: boolean, changed: boolean, alpha: number): void {
    const model = this.models.get(entity);
    let visual = this.visuals.get(entity.id);
    if (!visual) {
      visual = {
        parts: model.map(part => {
          const instance = part.mesh.createInstance('entity');
          instance.metadata = { entityId: entity.id };
          instance.isPickable = true;
          this.shadows?.addShadowCaster(instance, false);
          return instance;
        }),
        prior: entity, current: { x: entity.x, y: entity.y },
      };
      this.visuals.set(entity.id, visual);
    }
    if (changed) {
      visual.prior = visual.current;
      visual.current = { x: entity.x, y: entity.y };
      const dx = visual.current.x - visual.prior.x;
      const dz = visual.current.y - visual.prior.y;
      // Yürüyen birim gittiği yöne döner (model önü +z).
      if (entity.kind === 'unit' && (dx || dz)) visual.facing = Math.atan2(dx, dz);
    }
    const posX = (visual.prior.x + (visual.current.x - visual.prior.x) * alpha) / FP;
    const posZ = (visual.prior.y + (visual.current.y - visual.prior.y) * alpha) / FP;
    const scale = entity.kind === 'building' ? buildings[entity.type].sizeInTiles : 1;
    const height = entity.kind === 'building' && !isComplete(entity) ? Math.max(0.12, entity.progress / entity.required) : 1;
    for (const [index, instance] of visual.parts.entries()) {
      const part = model[index];
      instance.scaling.set(scale, scale * height, scale);
      instance.position.set(posX + part.x * scale, part.y * scale * height, posZ + part.z * scale);
      // Modellerin önü +z; kamera -z tarafında olduğundan duran varlıklar kameraya döner.
      instance.rotation.y = part.angle + (visual.facing ?? Math.PI);
    }
    if (selected && !visual.ring) {
      visual.ring = this.ring.createInstance('selected');
      visual.ring.isPickable = false;
    }
    if (visual.ring) {
      visual.ring.setEnabled(selected);
      visual.ring.position.set(posX, 0.06, posZ);
      visual.ring.scaling.set(scale * 1.12, 1, scale * 1.12);
    }
  }

  /**
   * Arazi dokusu: kare renkleri küçük tuvalde (kıyıda kum) yumuşatılarak büyütülür,
   * üstüne tohumlu ot, taş ve toprak lekeleri işlenir.
   */
  private paintTerrain(state: GameState): DynamicTexture {
    const { width, terrain } = state.map;
    const scale = Math.max(4, Math.min(this.gpu ? 24 : 12, Math.floor(2048 / width)));
    const size = width * scale;
    const small = document.createElement('canvas');
    small.width = small.height = width;
    const pen = small.getContext('2d')!;
    const at = (x: number, y: number) => terrain[Math.min(width - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))];
    for (let y = 0; y < width; y++) for (let x = 0; x < width; x++) {
      const tile = at(x, y);
      const around = [at(x - 1, y), at(x + 1, y), at(x, y - 1), at(x, y + 1)];
      const shore = tile !== 1 && around.includes(1);
      const [r, g, b, jitter] = paint[tile];
      // Su: kıyıdan uzaklaştıkça koyulaşır.
      const deep = tile === 1 && around.every(t => t === 1) ? 0.78 : 1;
      const base: [number, number, number] = shore ? sand : [r * deep, g * deep, b * (deep + 0.12)];
      const n = (noise(x, y) - 0.5) * 2 * jitter + (noise(x >> 3, y >> 3, 7) - 0.5) * 18;
      pen.fillStyle = `rgb(${base[0] + n | 0},${base[1] + n | 0},${base[2] + n * 0.6 | 0})`;
      pen.fillRect(x, width - y - 1, 1, 1);
    }
    const texture = new DynamicTexture('painted tiles', size, this.scene, true, Texture.TRILINEAR_SAMPLINGMODE);
    const context = texture.getContext() as CanvasRenderingContext2D;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(small, 0, 0, size, size);
    // Ayrıntı: ot sapları, çakıl ve toprak lekeleri (karo başına birkaç fırça).
    const strokes = width * width * 10;
    for (let i = 0; i < strokes; i++) {
      const fx = noise(i, 1, 11) * width;
      const fy = noise(i, 2, 13) * width;
      const tile = terrain[Math.floor(fy) * width + Math.floor(fx)];
      const light = noise(i, 3, 17);
      const px = fx * scale;
      const py = (width - fy) * scale;
      if (tile === 1) {
        // Dalga parıltısı: ince, yatay açık çizgiler.
        if (light > 0.3) continue;
        context.fillStyle = 'rgba(190,225,235,0.22)';
        context.fillRect(px, py, scale * (0.25 + light), Math.max(1, scale * 0.04));
      } else if (tile === 2) {
        context.fillStyle = light > 0.5 ? 'rgba(200,196,182,0.35)' : 'rgba(60,56,50,0.35)';
        context.fillRect(px, py, scale * 0.18, scale * 0.14);
      } else {
        context.fillStyle = light > 0.55 ? 'rgba(176,196,104,0.32)' : light > 0.12 ? 'rgba(40,62,28,0.3)' : 'rgba(110,86,52,0.28)';
        context.fillRect(px, py, Math.max(1, scale * 0.06), scale * (0.12 + light * 0.18));
      }
    }
    texture.update();
    texture.anisotropicFilteringLevel = this.gpu ? 4 : 1;
    return texture;
  }

  pick(x: number, y: number): { at?: Point; entity?: number } {
    const object = this.scene.pick(x, y, mesh => mesh.metadata?.entityId !== undefined);
    const ground = this.scene.pick(x, y, mesh => mesh === this.ground);
    return {
      entity: object?.pickedMesh?.metadata?.entityId,
      at: ground?.pickedPoint ? { x: Math.round(ground.pickedPoint.x * FP), y: Math.round(ground.pickedPoint.z * FP) } : undefined,
    };
  }

  project(at: Point): Point {
    const view = this.camera.viewport.toGlobal(this.engine.getRenderWidth(), this.engine.getRenderHeight());
    const point = Vector3.Project(new Vector3(at.x / FP, 0.3, at.y / FP), Matrix.Identity(),
      this.scene.getTransformMatrix(), view);
    return { x: point.x * this.canvas.clientWidth / view.width, y: point.y * this.canvas.clientHeight / view.height };
  }

  preview(tile: Point | undefined, width: number, valid: boolean): void {
    this.buildMarker.setEnabled(!!tile);
    if (!tile) return;
    this.buildMarker.scaling.set(width, 1, width);
    this.buildMarker.position.x = tile.x + width / 2;
    this.buildMarker.position.z = tile.y + width / 2;
    (this.buildMarker.material as ReturnType<typeof flat>).diffuseColor = Color3.FromHexString(valid ? '#42a777' : '#b64032');
  }

  signal(at: Point, cue?: { emoji: string; label: string }): void {
    this.marker.position.set(at.x / FP, 0.08, at.y / FP);
    this.markerUntil = performance.now() + 420;
    if (!cue || !this.canvas.parentElement) return;
    // Hedefin üstünde yükselip sönen emoji + iş tarifi.
    for (const old of this.cues.splice(0)) old.element.remove();
    const element = document.createElement('div');
    element.className = 'emir-isareti';
    element.setAttribute('role', 'status');
    element.style.cssText = 'position:absolute;pointer-events:none;transform:translate(-50%,-100%);display:flex;'
      + 'flex-direction:column;align-items:center;gap:2px;z-index:5;transition:opacity .35s;'
      + 'font:600 13px system-ui,sans-serif;color:#fff8e6;text-shadow:0 1px 3px #000,0 0 8px #000';
    const icon = document.createElement('span');
    icon.textContent = cue.emoji;
    icon.style.cssText = 'font-size:34px;line-height:1;filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))';
    const text = document.createElement('span');
    text.textContent = cue.label;
    text.style.cssText = 'background:rgba(30,22,12,.72);border:1px solid rgba(238,209,144,.7);border-radius:8px;padding:1px 7px';
    element.append(icon, text);
    this.canvas.parentElement.append(element);
    this.cues.push({ element, at, born: performance.now() });
  }

  /** Emir işaretlerini hedefe sabitler, yükseltir ve süresi dolunca kaldırır. */
  private updateCues(): void {
    const now = performance.now();
    const left = this.canvas.offsetLeft;
    const top = this.canvas.offsetTop;
    this.cues = this.cues.filter(cue => {
      const age = (now - cue.born) / 1400;
      if (age >= 1) { cue.element.remove(); return false; }
      const point = this.project(cue.at);
      cue.element.style.left = `${left + point.x}px`;
      cue.element.style.top = `${top + point.y - 18 - age * 26}px`;
      cue.element.style.opacity = age > 0.7 ? String((1 - age) / 0.3) : '1';
      return true;
    });
  }

  center(at: Point): void {
    this.camera.target.set(at.x / FP, 0, at.y / FP);
  }

  /** Geliştirme/test: kamerayı noktaya ve uzaklığa ayarlar. */
  view(at: Point, radius: number, angle?: number): void {
    this.center(at);
    this.camera.radius = radius;
    if (angle !== undefined) this.camera.alpha = angle;
  }

  /** Haritayı parmakla tutup sürükleme: içerik parmakla aynı yöne gider (kamera ters yöne). */
  pan(x: number, y: number): void {
    // Piksel başına zemin ölçüsü: dokunulan nokta parmağın altında kalır (dikeyde eğim payı).
    const speed = 2 * this.camera.radius * Math.tan(this.camera.fov / 2) / Math.max(1, this.canvas.clientHeight);
    y /= Math.max(0.35, Math.cos(this.camera.beta));
    const a = this.camera.alpha;
    const p = this.camera.target;
    this.camera.target.set(
      Math.min(this.width, Math.max(0, p.x + (Math.sin(a) * x - Math.cos(a) * y) * speed)),
      0,
      Math.min(this.width, Math.max(0, p.z + (-Math.cos(a) * x - Math.sin(a) * y) * speed)),
    );
  }

  zoom(factor: number): void {
    this.camera.radius = Math.min(60, Math.max(9, this.camera.radius * factor));
  }

  rotate(radians: number): void {
    this.camera.alpha += radians;
  }
}

export function drawMinimap(canvas: HTMLCanvasElement, state: GameState, owner: number, selected: ReadonlySet<number>): void {
  const context = canvas.getContext('2d');
  if (!context) return;
  const { width, terrain } = state.map;
  const vision = state.players[owner].vision;
  const size = canvas.width / width;
  for (let y = 0; y < width; y++) for (let x = 0; x < width; x++) {
    const index = y * width + x;
    context.fillStyle = vision[index] === 2 ? terrainColors[terrain[index]] : vision[index] === 1 ? '#4e563c' : '#20251d';
    context.fillRect(x * size, (width - y - 1) * size, size + 0.5, size + 0.5);
  }
  for (const entity of state.entities) {
    if (entity.kind === 'resource' || !drawable(state, owner, entity)) continue;
    context.fillStyle = selected.has(entity.id) ? '#ffe4a0' : teamColors[entity.owner % teamColors.length];
    const marker = entity.kind === 'building' ? 4 : 2;
    context.fillRect(entity.x / FP * size, canvas.height - entity.y / FP * size, marker, marker);
  }
}
