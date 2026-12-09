import { buildings } from '../data/buildings';
import { FP, integerSqrt, squaredDistance, tileCenter, TICKS_PER_SECOND, type Point } from './fixed';
import { findPath, nearestWalkable, walkable } from './path';
import { unitStats } from './stats';
import type { Entity, GameState, UnitEntity } from './types';

export function distanceTo(from: Point, to: Entity): number {
  if (to.kind !== 'building') return squaredDistance(from, to);
  const radius = buildings[to.type].sizeInTiles * FP / 2;
  const x = Math.max(0, Math.abs(from.x - to.x) - radius);
  const y = Math.max(0, Math.abs(from.y - to.y) - radius);
  return x * x + y * y;
}

export function approach(state: GameState, from: Point, target: Entity): Point {
  if (target.kind !== 'building') return target;
  const { x, y } = target.tile;
  const size = buildings[target.type].sizeInTiles;
  let best: Point = target;
  let distance = Infinity;
  for (let row = y - 1; row <= y + size; row++) {
    for (let col = x - 1; col <= x + size; col++) {
      if ((col >= x && col < x + size && row >= y && row < y + size) || !walkable(state, col, row)) continue;
      const point = tileCenter(col, row);
      const d = squaredDistance(from, point);
      if (d < distance) {
        best = point;
        distance = d;
      }
    }
  }
  return best;
}

export function moveToward(state: GameState, unit: UnitEntity, target: Point): boolean {
  if (squaredDistance(unit, target) === 0) return true;
  const tx = Math.floor(target.x / FP);
  const ty = Math.floor(target.y / FP);
  const key = ty * state.map.width + tx;
  if (unit.pathGoal !== key || unit.path.length === 0) {
    if (state.tick < unit.retryPathAt) return false;
    const end = walkable(state, tx, ty) ? target : nearestWalkable(state, target);
    if (!end) {
      unit.retryPathAt = state.tick + 20;
      return false;
    }
    if (squaredDistance(unit, end) < 70 ** 2) return true;
    const path = findPath(state, unit, end);
    unit.path = path ?? [];
    unit.pathGoal = key;
    if (!path) {
      unit.retryPathAt = state.tick + 20;
      return false;
    }
  }
  const next = unit.path[0];
  if (!walkable(state, Math.floor(next.x / FP), Math.floor(next.y / FP))) {
    unit.path = [];
    return false;
  }
  const dx = next.x - unit.x;
  const dy = next.y - unit.y;
  const distance = integerSqrt(dx * dx + dy * dy);
  const speed = Math.floor(unitStats(state.players[unit.owner], unit.type).speed / TICKS_PER_SECOND);
  if (distance <= speed) {
    unit.x = next.x;
    unit.y = next.y;
    unit.path.shift();
    return unit.path.length === 0;
  }
  unit.x += Math.trunc(dx * speed / distance);
  unit.y += Math.trunc(dy * speed / distance);
  return false;
}

export function formationPoint(at: Point, index: number): Point {
  if (index === 0) return at;
  const ring = Math.floor((integerSqrt(index) + 1) / 2);
  const side = ring * 2;
  const offset = index - (side - 1) ** 2;
  const trace = offset % side;
  const edge = Math.floor(offset / side);
  const x = [-ring + trace, ring, ring - trace, -ring][edge];
  const y = [-ring, -ring + trace, ring, ring - trace][edge];
  return { x: at.x + x * FP, y: at.y + y * FP };
}
