import { buildings, type BuildingId } from '../data/buildings';
import { civilizations } from '../data/civs';
import { addBuilding, byId, isComplete, setOrder } from './entities';
import { FP, type Point } from './fixed';
import { approach, distanceTo, moveToward } from './movement';
import { invalidateGrid, walkable } from './path';
import { buildingCost, pay } from './stats';
import type { GameState, PlayerState, UnitEntity } from './types';

export function canPlace(state: GameState, type: BuildingId, tile: Point): boolean {
  if (!Object.hasOwn(buildings, type) || !Number.isInteger(tile.x) || !Number.isInteger(tile.y)) return false;
  const size = buildings[type].sizeInTiles;
  for (let dy = 0; dy < size; dy++) {
    for (let dx = 0; dx < size; dx++) {
      if (!walkable(state, tile.x + dx, tile.y + dy)) return false;
    }
  }
  return !state.entities.some(entity => {
    if (entity.kind === 'building' || (entity.kind === 'resource' ? entity.amount <= 0 : entity.health <= 0)) return false;
    const x = Math.floor(entity.x / FP);
    const y = Math.floor(entity.y / FP);
    return x >= tile.x && x < tile.x + size && y >= tile.y && y < tile.y + size;
  });
}

export function placeBuilding(state: GameState, player: PlayerState, type: BuildingId, tile: Point, workers: UnitEntity[]): void {
  if (!workers.length || !canPlace(state, type, tile) || player.age < buildings[type].age
    || !pay(player, buildingCost(player, type))) return;
  const building = addBuilding(state, player.id, type, tile, false);
  invalidateGrid(state);
  for (const worker of workers) setOrder(worker, { kind: 'build', target: building.id });
}

export function construction(state: GameState, unit: UnitEntity): void {
  const order = unit.order;
  if (order?.kind !== 'build' && order?.kind !== 'repair') return;
  const target = byId(state, order.target);
  if (target?.kind !== 'building' || target.health <= 0 || target.owner !== unit.owner) {
    setOrder(unit, null);
    return;
  }
  if (distanceTo(unit, target) > FP ** 2) {
    moveToward(state, unit, approach(state, unit, target));
    return;
  }
  const player = state.players[unit.owner];
  if (!isComplete(target)) {
    const bonus = civilizations[player.civilization].bonuses.find(b => b.kind === 'constructionSpeed');
    const before = target.progress;
    target.progress = Math.min(target.required, target.progress + 20 + (bonus?.kind === 'constructionSpeed' ? bonus.percent / 5 : 0));
    const gain = Math.floor(target.progress * target.maxHealth / target.required)
      - Math.floor(before * target.maxHealth / target.required);
    target.health = Math.min(target.maxHealth, target.health + gain);
    if (!isComplete(target)) return;
    player.capacity += buildings[target.type].populationBonus ?? 0;
  }
  if (order.kind === 'repair' && target.health < target.maxHealth && player.stock.wood > 0) {
    if (state.tick % 10 === 0) {
      player.stock.wood--;
      target.health = Math.min(target.maxHealth, target.health + 20);
    }
    return;
  }
  setOrder(unit, null);
}
