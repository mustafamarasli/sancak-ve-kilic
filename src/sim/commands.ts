import { placeBuilding } from './build';
import { isEnemy } from './combat';
import { byId, isOwned, setOrder } from './entities';
import { FP, type Point } from './fixed';
import { assignGather } from './gather';
import { formationPoint } from './movement';
import { nearestWalkable } from './path';
import { orderProduction } from './produce';
import type { Command, GameState, UnitEntity } from './types';
import { visible } from './vision';

function validPoint(state: GameState, at: Point): boolean {
  const bound = state.map.width * FP;
  return !!at && Number.isInteger(at.x) && Number.isInteger(at.y) && at.x >= 0 && at.y >= 0 && at.x < bound && at.y < bound;
}

export function applyCommand(state: GameState, command: Command): void {
  const player = state.players[command.player];
  if (!player) return;
  if ('units' in command) {
    if (!Array.isArray(command.units) || command.units.length > 200) return;
    const ids = [...new Set(command.units)].sort((a, b) => a - b);
    const entities = ids.map(id => byId(state, id)).filter(entity =>
      entity && isOwned(entity) && entity.owner === player.id && entity.health > 0);
    if (command.type === 'delete') {
      for (const entity of entities) if (entity && isOwned(entity)) entity.health = 0;
      return;
    }
    const units = entities.filter((entity): entity is UnitEntity => entity?.kind === 'unit');
    if (command.type === 'build') {
      if (command.tile) placeBuilding(state, player, command.building, command.tile, units.filter(unit => unit.type === 'villager'));
      return;
    }
    if (command.type === 'move' || command.type === 'patrol') {
      if (!validPoint(state, command.at)) return;
      units.forEach((unit, index) => {
        const at = nearestWalkable(state, formationPoint(command.at, index));
        if (!at) return;
        setOrder(unit, command.type === 'move' ? { kind: 'move', at }
          : { kind: 'patrol', from: { x: unit.x, y: unit.y }, to: at, returning: false });
      });
      return;
    }
    if (command.type === 'stop') {
      for (const unit of units) setOrder(unit, null);
      return;
    }
    if (!('target' in command)) return;
    const target = byId(state, command.target);
    if (!target || !visible(state, player.id, target)) return;
    for (const unit of units) {
      if (command.type === 'gather') assignGather(state, unit, target);
      if (command.type === 'attack' && isOwned(target) && isEnemy(state, player.id, target)) {
        setOrder(unit, { kind: 'attack', target: target.id });
      }
      if (command.type === 'repair' && unit.type === 'villager' && target.kind === 'building' && target.owner === player.id) {
        setOrder(unit, { kind: 'repair', target: target.id });
      }
    }
    return;
  }
  if (!('building' in command)) return;
  const building = byId(state, command.building);
  if (building?.kind !== 'building' || building.owner !== player.id || building.health <= 0) return;
  if (command.type === 'setRally' && !validPoint(state, command.at)) return;
  orderProduction(state, player, building, command);
}
