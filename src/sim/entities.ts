import { buildings, type BuildingId } from '../data/buildings';
import type { UnitId } from '../data/units';
import { FP, tileCenter, type Point } from './fixed';
import { unitStats } from './stats';
import type { BuildingEntity, Entity, GameState, Owned, UnitEntity } from './types';

export const isOwned = (entity: Entity): entity is Owned => entity.kind !== 'resource';
export const isComplete = (building: BuildingEntity) => building.progress >= building.required;

export function byId(state: GameState, id: number): Entity | undefined {
  let low = 0;
  let high = state.entities.length - 1;
  while (low <= high) {
    const middle = (low + high) >>> 1;
    const entity = state.entities[middle];
    if (entity.id === id) return entity;
    if (entity.id < id) low = middle + 1;
    else high = middle - 1;
  }
  return undefined;
}

export function addUnit(state: GameState, owner: number, type: UnitId, at: Point): UnitEntity {
  const health = unitStats(state.players[owner], type).health;
  const unit: UnitEntity = {
    ...at, id: state.nextId++, kind: 'unit', owner, type, health, maxHealth: health, cooldown: 0,
    order: null, path: [], pathGoal: -1, retryPathAt: 0, carried: null, gatherProgress: 0,
  };
  state.entities.push(unit);
  state.players[owner].population++;
  return unit;
}

export function addBuilding(state: GameState, owner: number, type: BuildingId, tile: Point, complete: boolean): BuildingEntity {
  const def = buildings[type];
  const required = (100 + 50 * def.sizeInTiles) * 20;
  const building: BuildingEntity = {
    x: tile.x * FP + def.sizeInTiles * FP / 2, y: tile.y * FP + def.sizeInTiles * FP / 2,
    id: state.nextId++, kind: 'building', owner, type, tile: { ...tile },
    health: complete ? def.health : 1, maxHealth: def.health, cooldown: 0,
    progress: complete ? required : 0, required, queue: [], rally: null,
  };
  state.entities.push(building);
  if (complete) state.players[owner].capacity += def.populationBonus ?? 0;
  return building;
}

export function addDeposit(state: GameState, tile: GameState['map']['deposits'][number]): void {
  state.entities.push({ ...tileCenter(tile.x, tile.y), id: state.nextId++, kind: 'resource', type: tile.kind, amount: tile.amount });
}

export function setOrder(unit: UnitEntity, order: UnitEntity['order']): void {
  unit.order = order;
  unit.path = [];
  unit.pathGoal = -1;
  unit.retryPathAt = 0;
}
