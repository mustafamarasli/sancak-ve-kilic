import { FP } from '../sim/fixed';
import type { Entity, GameState } from '../sim/types';
import { visible } from '../sim/vision';

/** AC-14: kaynak keşfedilmişse, düşman yalnız şu an görünüyorsa çizilir; takım arkadaşları her zaman. */
export function drawable(state: GameState, owner: number, entity: Entity): boolean {
  if (entity.kind === 'resource') {
    return state.players[owner].vision[Math.floor(entity.y / FP) * state.map.width + Math.floor(entity.x / FP)] > 0;
  }
  return state.players[entity.owner].team === state.players[owner].team || visible(state, owner, entity);
}
