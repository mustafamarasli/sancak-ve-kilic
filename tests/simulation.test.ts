import { expect, test } from 'vitest';
import { addBuilding, addUnit } from '../src/sim/entities';
import { tileCenter } from '../src/sim/fixed';
import { updateVision } from '../src/sim/vision';
import type { BuildingEntity, Command, GameState, UnitEntity } from '../src/sim/types';
import { createGame, hashState, step } from '../src/sim/world';
import { testConfig } from './fixture';

function ticks(state: GameState, count: number) {
  for (let i = 0; i < count; i++) step(state, []);
}

const center = (state: GameState): BuildingEntity => state.entities.find((e): e is BuildingEntity => e.kind === 'building' && e.owner === 0)!;
const workers = (state: GameState): UnitEntity[] => state.entities.filter((e): e is UnitEntity =>
  e.kind === 'unit' && e.owner === 0 && e.type === 'villager');

test('worker delivers food to the nearest suitable depot and the visibility starts mostly hidden', () => {
  const state = createGame(testConfig);
  const worker = workers(state)[0];
  const berries = state.entities.find(e => e.kind === 'resource' && e.type === 'berries' && e.x === 18500 && e.y === 12500)!;
  expect(state.players[0].vision.filter(tile => tile === 0).length).toBeGreaterThan(3000);
  step(state, [{ type: 'gather', player: 0, units: [worker.id], target: berries.id }]);
  ticks(state, 650);
  expect(state.players[0].stock.food).toBeGreaterThan(200);
  expect((state.players[0].stock.food - 200) % 10).toBe(0);
});

test('rejects unaffordable placement, workers speed up construction, and capacity blocks spawning', () => {
  const a = createGame(testConfig);
  const b = createGame(testConfig);
  for (const [index, state] of [a, b].entries()) {
    const player = state.players[0];
    const ids = workers(state).slice(0, index + 1).map(e => e.id);
    step(state, [{ type: 'build', player: 0, units: ids, building: 'townCenter', tile: { x: 16, y: 17 } }]);
    expect(player.stock.wood).toBe(200);
    step(state, [{ type: 'build', player: 0, units: ids, building: 'house', tile: { x: 11, y: 16 } }]);
    expect(player.stock.wood).toBe(175);
    expect(player.capacity).toBe(5);
    ticks(state, 150);
  }
  expect(b.players[0].capacity).toBe(10);
  expect(a.players[0].capacity).toBe(5);
  addUnit(a, 0, 'villager', tileCenter(10, 15));
  step(a, [{ type: 'produce', player: 0, building: center(a).id, unit: 'villager' }]);
  ticks(a, 20);
  expect(center(a).queue[0].remaining).toBe(240);
});

test('advancing ages charges once and the queue unlocks production', () => {
  const state = createGame(testConfig);
  state.players[0].stock.food = 900;
  const command: Command = { type: 'ageUp', player: 0, building: center(state).id };
  step(state, [command, command]);
  expect(state.players[0].stock.food).toBe(400);
  ticks(state, 1199);
  expect(state.players[0].age).toBe(2);
  const stable = addBuilding(state, 0, 'stable', { x: 16, y: 16 }, true);
  step(state, [{ type: 'produce', player: 0, building: stable.id, unit: 'scoutCavalry' }]);
  expect(stable.queue).toHaveLength(1);
});

test('spearman bonus is applied against cavalry and destroying a team ends the match', () => {
  const state = createGame(testConfig);
  const attacker = addUnit(state, 0, 'spearman', tileCenter(14, 14));
  const target = addUnit(state, 1, 'scoutCavalry', tileCenter(15, 14));
  updateVision(state);
  step(state, [{ type: 'attack', player: 0, units: [attacker.id], target: target.id }]);
  expect(target.health).toBe(27);
  const opponents = state.entities.filter(e => e.kind !== 'resource' && e.owner === 1).map(e => e.id);
  for (const ids of [opponents.slice(0, 3), opponents.slice(3)]) step(state, [{ type: 'delete', player: 1, units: ids }]);
  expect(state.winner).toBe(0);
});

test('commands, resources, movement and production repeat over 3000 ticks', () => {
  const run = () => {
    const state = createGame(testConfig);
    const worker = workers(state)[0];
    step(state, [{ type: 'move', player: 0, units: [worker.id], at: tileCenter(15, 16) },
      { type: 'produce', player: 0, unit: 'villager', building: center(state).id }]);
    ticks(state, 2999);
    return state;
  };
  const state = run();
  expect(workers(state)[0]).toMatchObject(tileCenter(15, 16));
  expect(hashState(state)).toBe(hashState(run()));
});

test('av bitince köylüler dolu çiftliğe yığılmaz, boş çiftliğe geçer', () => {
  const state = createGame(testConfig);
  const [a, b] = workers(state);
  const farms = [addBuilding(state, 0, 'farm', { x: 16, y: 13 }, true), addBuilding(state, 0, 'farm', { x: 20, y: 13 }, true)];
  const deer = state.entities.find(e => e.kind === 'resource' && e.type === 'deer')!;
  step(state, [{ type: 'gather', player: 0, units: [a.id], target: farms[0].id }]);
  b.order = { kind: 'gather', target: deer.id, resource: 'food' };
  for (const food of state.entities) {
    if (food.kind === 'resource' && (food.type === 'deer' || food.type === 'berries')) food.amount = 0;
  }
  b.x = deer.x = farms[0].x;
  b.y = deer.y = farms[0].y + 2000;
  ticks(state, 5);
  expect(b.order).toMatchObject({ kind: 'gather', target: farms[1].id });
});
