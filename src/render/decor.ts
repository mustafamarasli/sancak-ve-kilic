import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import '@babylonjs/core/Meshes/thinInstanceMesh.js';
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js';
import { buildings } from '../data/buildings';
import { FP } from '../sim/fixed';
import type { GameState } from '../sim/types';
import { decor } from './catalog';

type Group = keyof typeof decor;

/** Kare başına sabit (tohumlu) sözde rastgele sayı, 0..1. */
function hash(x: number, y: number, salt: number): number {
  let h = Math.imul(x * 374761393 + y * 668265263 + salt * 2147483647, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Arazi türüne göre süs olasılıkları (çimen, çiçek, çalı, taş). */
const density: Record<number, Record<Group, number>> = {
  0: { grass: 0.26, flowers: 0.04, bush: 0.012, rocks: 0.01 },
  2: { grass: 0.03, flowers: 0, bush: 0.005, rocks: 0.4 },
  3: { grass: 0.32, flowers: 0.015, bush: 0.04, rocks: 0.01 },
};
const sizes: Record<Group, [number, number]> = { grass: [0.8, 1.3], flowers: [0.8, 1.2], bush: [0.9, 1.4], rocks: [0.6, 1.3] };

/**
 * Oynanışa etkisiz süsler: keşfedilmiş karelere, bina ve kaynak olmayan yerlere ince örnekle serpilir.
 * Keşif ya da bina sayısı değişince yeniden kurulur.
 */
export class Decor {
  private meshes = new Map<string, Mesh>();
  private signature = '';

  constructor(templates: (file: string) => Mesh | undefined) {
    for (const file of Object.values(decor).flat()) {
      const template = templates(file);
      if (!template) continue;
      const mesh = template.clone(`süs:${file}`, null, true, false)!;
      mesh.isVisible = true;
      mesh.isPickable = false;
      mesh.alwaysSelectAsActiveMesh = true;
      mesh.doNotSyncBoundingInfo = true;
      this.meshes.set(file, mesh);
    }
  }

  get ready(): boolean {
    return this.meshes.size > 0;
  }

  update(state: GameState, owner: number): void {
    if (!this.ready) return;
    const vision = state.players[owner].vision;
    let explored = 0;
    for (const value of vision) if (value) explored++;
    let built = 0;
    for (const entity of state.entities) if (entity.kind !== 'unit') built++;
    const signature = `${state.map.width}:${explored}:${built}`;
    if (signature === this.signature) return;
    this.signature = signature;

    const { width, terrain } = state.map;
    const blocked = new Uint8Array(width * width);
    for (const entity of state.entities) {
      if (entity.kind === 'unit') continue;
      const size = entity.kind === 'building' ? buildings[entity.type].sizeInTiles : 1;
      const x0 = Math.floor(entity.x / FP - size / 2);
      const y0 = Math.floor(entity.y / FP - size / 2);
      for (let y = y0; y < y0 + size; y++) for (let x = x0; x < x0 + size; x++) {
        if (x >= 0 && y >= 0 && x < width && y < width) blocked[y * width + x] = 1;
      }
    }
    const buffers = new Map<string, number[]>();
    const matrix = new Matrix();
    const rotation = new Quaternion();
    const scaling = new Vector3();
    const position = new Vector3();
    for (let y = 0; y < width; y++) for (let x = 0; x < width; x++) {
      const index = y * width + x;
      const chances = density[terrain[index]];
      if (!chances || !vision[index] || blocked[index]) continue;
      let roll = hash(x, y, 1);
      for (const group of Object.keys(chances) as Group[]) {
        if (roll >= chances[group]) { roll -= chances[group]; continue; }
        const files = decor[group];
        const file = files[Math.floor(hash(x, y, 2) * files.length)];
        if (!this.meshes.has(file)) break;
        const [low, high] = sizes[group];
        scaling.setAll(low + (high - low) * hash(x, y, 3));
        Quaternion.RotationYawPitchRollToRef(hash(x, y, 4) * Math.PI * 2, 0, 0, rotation);
        position.set(x + 0.15 + 0.7 * hash(x, y, 5), 0, y + 0.15 + 0.7 * hash(x, y, 6));
        Matrix.ComposeToRef(scaling, rotation, position, matrix);
        let list = buffers.get(file);
        if (!list) buffers.set(file, list = []);
        for (let i = 0; i < 16; i++) list.push(matrix.m[i]);
        break;
      }
    }
    for (const [file, mesh] of this.meshes) {
      const list = buffers.get(file) ?? [];
      mesh.thinInstanceSetBuffer('matrix', list.length ? new Float32Array(list) : null, 16, true);
      mesh.setEnabled(list.length > 0);
    }
  }

  dispose(): void {
    for (const mesh of this.meshes.values()) mesh.dispose();
    this.meshes.clear();
  }
}
