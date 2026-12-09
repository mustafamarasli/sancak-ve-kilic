import { civilizations } from '../data/civs';
import { tileCenter } from './fixed';
import { construction } from './build';
import { advanceProjectiles, combat } from './combat';
import { applyCommand } from './commands';
import { gather } from './gather';
import { moveToward } from './movement';
import { produce } from './produce';
import { checkVictory, removeDestroyed } from './victory';
import { updateVision } from './vision';
import { addBuilding, addDeposit, addUnit, setOrder } from './entities';
import { generateMap } from './map/generate';
import { emptyStock, resourceKeys } from './stats';
import type { Command, GameConfig, GameState } from './types';
export { hashState } from './serialize';

export function createGame(config: GameConfig): GameState {
  if (!Number.isSafeInteger(config.seed) || config.players.length < 2 || config.players.length > 6) {
    throw new RangeError('Invalid game configuration');
  }
  const normalized = { ...config, seed: config.seed >>> 0, players: config.players.map(player => ({ ...player })) };
  const map = generateMap(normalized.seed, config.mapType, config.mapSize, config.players.length);
  const state: GameState = {
    config: normalized, tick: 0, rng: normalized.seed, nextId: 1, map, projectiles: [],
    entities: [], winner: null,
    players: normalized.players.map((player, id) => ({
      ...player, id, age: 1, stock: { food: 200, wood: 200, stone: 200, gold: 200 },
      population: 0, capacity: 0, collected: emptyStock(), produced: 0, technologies: [],
      vision: new Uint8Array(map.terrain.length), sightings: {},
    })),
  };
  for (const deposit of map.deposits) addDeposit(state, deposit);
  for (const player of state.players) {
    const { x, y } = map.starts[player.id];
    addBuilding(state, player.id, 'townCenter', { x: x - 2, y: y - 2 }, true);
    for (let i = 0; i < 3; i++) addUnit(state, player.id, 'villager', tileCenter(x - 2 + i, y + 2));
    addUnit(state, player.id, 'scoutCavalry', tileCenter(x + 2, y + 1));
    for (const bonus of civilizations[player.civilization].bonuses) {
      if (bonus.kind !== 'start') continue;
      for (let i = 0; i < bonus.count; i++) addUnit(state, player.id, bonus.unit, tileCenter(x + i, y + 3));
      for (const key of resourceKeys) player.stock[key] += bonus.resources[key] ?? 0;
    }
  }
  updateVision(state);
  return state;
}

export function step(state: GameState, commands: readonly Command[]): void {
  if (state.winner !== null) return;
  state.tick++;
  for (const command of commands) applyCommand(state, command);
  advanceProjectiles(state);
  const count = state.entities.length;
  for (let i = 0; i < count; i++) {
    const entity = state.entities[i];
    if (entity.kind === 'resource' || entity.health <= 0) continue;
    if (entity.kind === 'building') {
      produce(state, entity);
    } else {
      const order = entity.order;
      if (order?.kind === 'move' && moveToward(state, entity, order.at)) setOrder(entity, null);
      if (order?.kind === 'patrol' && moveToward(state, entity, order.returning ? order.from : order.to)) {
        setOrder(entity, { ...order, returning: !order.returning });
      }
      if (order?.kind === 'gather') gather(state, entity);
      if (order?.kind === 'build' || order?.kind === 'repair') construction(state, entity);
    }
    combat(state, entity);
  }
  const destroyed = removeDestroyed(state);
  if (state.tick % 5 === 0 || destroyed) updateVision(state);
  if (destroyed) checkVictory(state);
}
