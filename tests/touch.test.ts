import { expect, test } from 'vitest';
import { boxIntent, tapIntent } from '../src/input/touch';
import { addBuilding, addUnit } from '../src/sim/entities';
import { tileCenter } from '../src/sim/fixed';
import type { UnitEntity } from '../src/sim/types';
import { updateVision } from '../src/sim/vision';
import { createGame } from '../src/sim/world';
import { testConfig } from './fixture';

function setup() {
  const state = createGame(testConfig);
  const villager = state.entities.find((e): e is UnitEntity => e.kind === 'unit' && e.owner === 0 && e.type === 'villager')!;
  const soldier = addUnit(state, 0, 'swordsman', tileCenter(villager.x / 1000 + 1, villager.y / 1000));
  const enemy = addUnit(state, 1, 'swordsman', tileCenter(villager.x / 1000 + 3, villager.y / 1000));
  const hidden = addUnit(state, 1, 'archer', tileCenter(60, 60));
  updateVision(state);
  return { state, villager, soldier, enemy, hidden };
}

test('tek dokunuş kendi birimini seçer, boş yere dokunuş yürütür', () => {
  const { state, villager } = setup();
  expect(tapIntent(state, 0, new Set(), { entity: villager.id })).toEqual({ kind: 'select', ids: [villager.id] });
  const at = { x: 20500, y: 20500 };
  expect(tapIntent(state, 0, new Set([villager.id]), { at })).toMatchObject({
    kind: 'command', command: { type: 'move', units: [villager.id], at },
  });
  expect(tapIntent(state, 0, new Set(), { at })).toBeNull();
});

test('düşmana dokunuş yalnız görünüyorsa saldırtır', () => {
  const { state, soldier, enemy, hidden } = setup();
  expect(tapIntent(state, 0, new Set([soldier.id]), { entity: enemy.id })).toMatchObject({
    kind: 'command', command: { type: 'attack', units: [soldier.id], target: enemy.id },
  });
  expect(tapIntent(state, 0, new Set([soldier.id]), { entity: hidden.id })).toBeNull();
  expect(tapIntent(state, 0, new Set(), { entity: enemy.id })).toBeNull();
});

test('köylü kaynağa toplar, temele onarır; tek bina toplanma noktası alır', () => {
  const { state, villager } = setup();
  const tree = state.entities.find(e => e.kind === 'resource' && e.type === 'tree'
    && state.players[0].vision[Math.floor(e.y / 1000) * state.map.width + Math.floor(e.x / 1000)] === 2)!;
  expect(tapIntent(state, 0, new Set([villager.id]), { entity: tree.id })).toMatchObject({ command: { type: 'gather' } });
  const foundation = addBuilding(state, 0, 'house', { x: 20, y: 20 }, false);
  expect(tapIntent(state, 0, new Set([villager.id]), { entity: foundation.id })).toMatchObject({ command: { type: 'repair' } });
  const center = state.entities.find(e => e.kind === 'building' && e.owner === 0 && e.type === 'townCenter')!;
  expect(tapIntent(state, 0, new Set([center.id]), { at: { x: 1000, y: 1000 } })).toMatchObject({ command: { type: 'setRally' } });
});

test('kutu seçimi askerleri tercih eder, düşmanı almaz', () => {
  const { state, soldier, villager } = setup();
  const soldiers = state.entities.filter(e => e.kind === 'unit' && e.owner === 0 && e.type !== 'villager').map(e => e.id);
  expect(soldiers).toContain(soldier.id);
  expect(boxIntent(state, 0, () => true)).toEqual(soldiers);
  expect(boxIntent(state, 0, at => at.x === villager.x && at.y === villager.y)).toEqual(
    state.entities.filter(e => e.kind === 'unit' && e.owner === 0 && e.x === villager.x && e.y === villager.y).map(e => e.id));
});
