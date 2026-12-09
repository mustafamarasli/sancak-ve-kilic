import { buildings } from '../data/buildings';
import type { Resource } from '../data/resources';
import { byId, isComplete, setOrder } from './entities';
import { FP, squaredDistance } from './fixed';
import { approach, distanceTo, moveToward } from './movement';
import { gatherRate } from './stats';
import type { Entity, GameState, ResourceKind, UnitEntity } from './types';

const products: Record<ResourceKind, Resource> = { tree: 'wood', berries: 'food', deer: 'food', gold: 'gold', stone: 'stone' };
const capacity = 10;

export function harvestable(entity: Entity, owner: number): Resource | undefined {
  if (entity.kind === 'resource' && entity.amount > 0) return products[entity.type];
  if (entity.kind === 'building' && entity.type === 'farm' && entity.owner === owner && isComplete(entity) && entity.health > 0) return 'food';
}

export function assignGather(state: GameState, unit: UnitEntity, target: Entity): void {
  const resource = harvestable(target, unit.owner);
  if (!resource || unit.type !== 'villager') return;
  setOrder(unit, { kind: 'gather', target: target.id, resource });
  unit.gatherProgress = 0;
  if (unit.carried?.resource !== resource) unit.carried = null;
}

export function gather(state: GameState, unit: UnitEntity): void {
  const order = unit.order;
  if (order?.kind !== 'gather') return;
  const target = byId(state, order.target);
  const player = state.players[unit.owner];
  if (unit.carried && (unit.carried.amount >= capacity || !target || !harvestable(target, unit.owner))) {
    let depot: Entity | undefined;
    let distance = Infinity;
    for (const entity of state.entities) {
      if (entity.kind !== 'building' || entity.owner !== unit.owner || !isComplete(entity) || entity.health <= 0
        || !buildings[entity.type].dropOff?.includes(unit.carried.resource)) continue;
      const d = distanceTo(unit, entity);
      if (d >= distance) continue;
      depot = entity;
      distance = d;
    }
    if (!depot) return;
    if (distance > FP ** 2) {
      moveToward(state, unit, approach(state, unit, depot));
      return;
    }
    player.stock[unit.carried.resource] += unit.carried.amount;
    player.collected[unit.carried.resource] += unit.carried.amount;
    unit.carried = null;
  }

  if (!target || !harvestable(target, unit.owner)) {
    let next: Entity | undefined;
    let distance = (12 * FP) ** 2;
    for (const entity of state.entities) {
      if (harvestable(entity, unit.owner) !== order.resource) continue;
      const d = squaredDistance(target ?? unit, entity);
      if (d >= distance) continue;
      if (entity.kind === 'building' && state.entities.some(other => other !== unit && other.kind === 'unit'
        && other.order?.kind === 'gather' && other.order.target === entity.id)) continue;
      next = entity;
      distance = d;
    }
    if (next) assignGather(state, unit, next);
    else setOrder(unit, null);
    return;
  }
  if (distanceTo(unit, target) > FP ** 2) {
    moveToward(state, unit, approach(state, unit, target));
    return;
  }
  const farm = target.kind === 'building';
  if (farm && state.entities.some(entity => entity.kind === 'unit' && entity.id < unit.id
    && entity.order?.kind === 'gather' && entity.order.target === target.id)) return;
  const hunt = target.kind === 'resource' && target.type === 'deer';
  unit.gatherProgress += gatherRate(player, order.resource, farm, hunt);
  const work = farm ? 1000 : order.resource === 'food' ? 1000 : 1600;
  if (unit.gatherProgress < work) return;
  unit.gatherProgress -= work;
  unit.carried ??= { resource: order.resource, amount: 0 };
  unit.carried.amount++;
  if (target.kind === 'resource') target.amount--;
}
