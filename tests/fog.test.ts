import { expect, test } from 'vitest';
import { drawable } from '../src/render/visibility';
import { addUnit } from '../src/sim/entities';
import { tileCenter } from '../src/sim/fixed';
import { updateVision } from '../src/sim/vision';
import { createGame, step } from '../src/sim/world';
import { testConfig } from './fixture';

test('AC-14: başlangıçta harita çoğunlukla keşfedilmemiş; görüş dışındaki düşman çizilmez', () => {
  const state = createGame(testConfig);
  const vision = state.players[0].vision;
  expect(vision.filter(tile => tile === 0).length / vision.length).toBeGreaterThan(0.8);
  const far = state.entities.find(e => e.kind === 'building' && e.owner === 1)!;
  expect(drawable(state, 0, far)).toBe(false);
  const own = state.entities.find(e => e.kind === 'building' && e.owner === 0)!;
  const scout = addUnit(state, 1, 'scoutCavalry', { x: own.x + 3000, y: own.y });
  updateVision(state);
  expect(drawable(state, 0, scout)).toBe(true);
  scout.x = far.x;
  scout.y = far.y;
  step(state, []);
  for (let i = 0; i < 5; i++) step(state, []);
  expect(drawable(state, 0, scout)).toBe(false);
  const unexploredTree = state.entities.find(e => e.kind === 'resource'
    && vision[Math.floor(e.y / 1000) * state.map.width + Math.floor(e.x / 1000)] === 0)!;
  expect(drawable(state, 0, unexploredTree)).toBe(false);
  expect(drawable(state, 0, addUnit(state, 0, 'villager', tileCenter(1, 1)))).toBe(true);
});
