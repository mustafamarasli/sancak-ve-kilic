import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera.js';
import { Engine } from '@babylonjs/core/Engines/engine.js';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js';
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

export const terrainColors = ['#819154', '#355b61', '#706c61', '#586e43'];
const fogColors = ['#131713', 'rgba(20,25,20,0.48)'];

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
  private width = 0;
  private models: Models;
  private visuals = new Map<number, Visual>();
  private marker;
  private buildMarker;
  private ring;
  private previousState?: GameState;
  private markerUntil = 0;
  private owner = 0;
  readonly modelsReady: Promise<void>;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: true });
    this.engine.setHardwareScalingLevel(Math.max(1, window.devicePixelRatio / 1.5));
    const scene = this.scene = new Scene(this.engine);
    scene.clearColor = new Color4(0.071, 0.087, 0.063, 1);
    scene.skipPointerMovePicking = true;
    const light = new HemisphericLight('daylight', new Vector3(-0.45, 1, -0.25), scene);
    light.intensity = 0.92;
    light.groundColor = new Color3(0.44, 0.40, 0.31);
    this.camera = new ArcRotateCamera('strategy', -Math.PI / 2, Math.PI / 3.8, 26, Vector3.Zero(), scene);
    this.camera.minZ = 0.25;
    this.camera.maxZ = 300;
    scene.activeCamera = this.camera;
    this.ground = CreateGround('terrain', { width: 1, height: 1 }, scene);
    this.ground.material = flat(scene, '#ffffff');
    this.fog = new DynamicTexture('fog', 128, scene, false, Texture.NEAREST_SAMPLINGMODE);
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
    this.modelsReady = (useModels(this.engine.getGlInfo().renderer) ? this.models.preload(import.meta.env.BASE_URL) : Promise.resolve()).then(() => {
      if (this.scene.isDisposed || this.models.loaded === 0) return;
      this.clearVisuals();
      this.models.reset();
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
    const color = new DynamicTexture('painted tiles', width * 4, this.scene, false, Texture.BILINEAR_SAMPLINGMODE);
    const context = color.getContext();
    for (let y = 0; y < width; y++) for (let x = 0; x < width; x++) {
      const tile = state.map.terrain[y * width + x];
      context.fillStyle = terrainColors[tile];
      context.fillRect(x * 4, (width - y - 1) * 4, 4, 4);
      const shade = ((x * 997 + y * 619) % 17) / 170;
      context.fillStyle = `rgba(33,28,21,${shade})`;
      context.fillRect(x * 4, (width - y - 1) * 4, 4, 4);
    }
    color.update();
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
      const context = this.fog.getContext();
      context.clearRect(0, 0, 128, 128);
      if (showFog) {
        const width = this.width;
        const size = 128 / width;
        const vision = state.players[this.owner].vision;
        for (let y = 0; y < width; y++) for (let x = 0; x < width; x++) {
          const value = vision[y * width + x];
          if (value === 2) continue;
          context.fillStyle = fogColors[value];
          context.fillRect(x * size, (width - y - 1) * size, size + 0.05, size + 0.05);
        }
      }
      this.fog.update();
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
    this.scene.render();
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

  signal(at: Point): void {
    this.marker.position.set(at.x / FP, 0.08, at.y / FP);
    this.markerUntil = performance.now() + 420;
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

  pan(x: number, y: number): void {
    const speed = this.camera.radius / Math.max(500, this.canvas.clientWidth);
    const a = this.camera.alpha;
    const p = this.camera.target;
    this.camera.target.set(
      Math.min(this.width, Math.max(0, p.x + (Math.sin(a) * x + Math.cos(a) * y) * speed)),
      0,
      Math.min(this.width, Math.max(0, p.z + (-Math.cos(a) * x + Math.sin(a) * y) * speed)),
    );
  }

  zoom(factor: number): void {
    this.camera.radius = Math.min(60, Math.max(12, this.camera.radius * factor));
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
