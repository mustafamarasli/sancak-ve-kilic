import { buildings } from '../data/buildings';
import { FP, squaredDistance, tileCenter, type Point } from './fixed';
import type { GameState } from './types';

const occupancy = new WeakMap<GameState, Uint8Array>();
const directions = [
  [1, 0, 10], [0, 1, 10], [-1, 0, 10], [0, -1, 10],
  [1, 1, 14], [-1, 1, 14], [-1, -1, 14], [1, -1, 14],
];

export function invalidateGrid(state: GameState): void {
  occupancy.delete(state);
}

export function blockGrid(state: GameState): Uint8Array {
  const cached = occupancy.get(state);
  if (cached) return cached;
  const { width, terrain } = state.map;
  const grid = Uint8Array.from(terrain, tile => tile === 1 || tile === 2 ? 1 : 0);
  for (const entity of state.entities) {
    if (entity.kind !== 'building' || entity.health <= 0) continue;
    const size = buildings[entity.type].sizeInTiles;
    for (let y = entity.tile.y; y < entity.tile.y + size; y++) {
      for (let x = entity.tile.x; x < entity.tile.x + size; x++) grid[y * width + x] = 1;
    }
  }
  occupancy.set(state, grid);
  return grid;
}

export function walkable(state: GameState, x: number, y: number): boolean {
  const { width } = state.map;
  return x >= 0 && y >= 0 && x < width && y < width && blockGrid(state)[y * width + x] === 0;
}

export function nearestWalkable(state: GameState, at: Point, maxRadius = 8): Point | undefined {
  const { width } = state.map;
  const tx = Math.min(width - 1, Math.max(0, Math.floor(at.x / FP)));
  const ty = Math.min(width - 1, Math.max(0, Math.floor(at.y / FP)));
  if (walkable(state, tx, ty)) return tileCenter(tx, ty);
  for (let radius = 1; radius <= maxRadius; radius++) {
    let best: Point | undefined;
    let bestDistance = Infinity;
    for (let y = ty - radius; y <= ty + radius; y++) {
      for (let x = tx - radius; x <= tx + radius; x++) {
        if (Math.max(Math.abs(x - tx), Math.abs(y - ty)) !== radius || !walkable(state, x, y)) continue;
        const point = tileCenter(x, y);
        const distance = squaredDistance(point, at);
        if (distance < bestDistance) {
          best = point;
          bestDistance = distance;
        }
      }
    }
    if (best) return best;
  }
}

interface Candidate {
  tile: number;
  score: number;
}

function push(heap: Candidate[], value: Candidate): void {
  let index = heap.length;
  heap.push(value);
  while (index > 0) {
    const parent = (index - 1) >>> 1;
    if (heap[parent].score <= value.score) break;
    heap[index] = heap[parent];
    index = parent;
  }
  heap[index] = value;
}

function pop(heap: Candidate[]): Candidate {
  const first = heap[0];
  const last = heap.pop()!;
  if (heap.length === 0) return first;
  let index = 0;
  while (index * 2 + 1 < heap.length) {
    let child = index * 2 + 1;
    if (child + 1 < heap.length && heap[child + 1].score < heap[child].score) child++;
    if (last.score <= heap[child].score) break;
    heap[index] = heap[child];
    index = child;
  }
  heap[index] = last;
  return first;
}

export function findPath(state: GameState, from: Point, to: Point, limit = 4096): Point[] | undefined {
  const { width } = state.map;
  const grid = blockGrid(state);
  const sx = Math.floor(from.x / FP);
  const sy = Math.floor(from.y / FP);
  const gx = Math.floor(to.x / FP);
  const gy = Math.floor(to.y / FP);
  if (!walkable(state, gx, gy) || sx < 0 || sx >= width || sy < 0 || sy >= width) return;
  const start = sy * width + sx;
  const goal = gy * width + gx;
  if (start === goal) return [to];
  const cost = new Int32Array(grid.length).fill(0x7fffffff);
  const previous = new Int32Array(grid.length).fill(-1);
  const visited = new Uint8Array(grid.length);
  const heap: Candidate[] = [{ tile: start, score: 0 }];
  cost[start] = 0;
  let expanded = 0;
  while (heap.length && expanded < limit) {
    const { tile } = pop(heap);
    if (visited[tile]) continue;
    if (tile === goal) {
      const result = [to];
      for (let next = previous[tile]; next !== start; next = previous[next]) {
        result.push(tileCenter(next % width, Math.floor(next / width)));
      }
      return result.reverse();
    }
    visited[tile] = 1;
    expanded++;
    const x = tile % width;
    const y = Math.floor(tile / width);
    for (const [dx, dy, distance] of directions) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || nx >= width || ny < 0 || ny >= width) continue;
      const next = ny * width + nx;
      if (grid[next] || visited[next] || (dx && dy && (grid[y * width + nx] || grid[ny * width + x]))) continue;
      const total = cost[tile] + distance;
      if (total >= cost[next]) continue;
      cost[next] = total;
      previous[next] = tile;
      const a = Math.abs(nx - gx);
      const b = Math.abs(ny - gy);
      push(heap, { tile: next, score: total + 10 * Math.max(a, b) + 4 * Math.min(a, b) });
    }
  }
}
