import { expect, test } from 'vitest';
import { tileCenter } from '../src/sim/fixed';
import { formationPoint } from '../src/sim/movement';
import { findPath } from '../src/sim/path';
import { createGame } from '../src/sim/world';
import { testConfig } from './fixture';

test('diagonal movement cannot cut through two blocked neighbors', () => {
  const state = createGame(testConfig);
  state.map.terrain[1] = 2;
  state.map.terrain[state.map.width] = 2;
  expect(findPath(state, tileCenter(0, 0), tileCenter(1, 1))).toBeUndefined();
});

test('formation positions are distinct', () => {
  const positions = Array.from({ length: 200 }, (_, index) => JSON.stringify(formationPoint({ x: 10000, y: 12000 }, index)));
  expect(new Set(positions).size).toBe(200);
});
