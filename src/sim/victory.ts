import { buildings } from '../data/buildings';
import { isComplete } from './entities';
import { invalidateGrid } from './path';
import type { GameState } from './types';

export function removeDestroyed(state: GameState): boolean {
  let keep = 0;
  let changed = false;
  for (const entity of state.entities) {
    if (entity.kind === 'resource' ? entity.amount > 0 : entity.health > 0) {
      state.entities[keep++] = entity;
      continue;
    }
    if (entity.kind === 'resource') continue;
    changed = true;
    const player = state.players[entity.owner];
    if (entity.kind === 'unit') player.population--;
    else {
      invalidateGrid(state);
      if (isComplete(entity)) player.capacity -= buildings[entity.type].populationBonus ?? 0;
    }
  }
  state.entities.length = keep;
  return changed;
}

export function checkVictory(state: GameState): void {
  const survivors = new Set<number>();
  for (const entity of state.entities) {
    if (entity.kind === 'resource' || (entity.kind === 'building' && buildings[entity.type].isWall)) continue;
    survivors.add(state.players[entity.owner].team);
    if (survivors.size > 1) return;
  }
  state.winner = survivors.values().next().value ?? -1;
}
