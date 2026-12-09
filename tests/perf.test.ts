import { expect, test } from 'vitest';
import { addUnit } from '../src/sim/entities';
import { tileCenter } from '../src/sim/fixed';
import { updateVision } from '../src/sim/vision';
import { createGame, step } from '../src/sim/world';
import { testConfig } from './fixture';

test('AC-21: 200 savaşan birimle ortalama step < 4 ms', () => {
  const state = createGame(testConfig);
  const middle = state.map.width / 2;
  for (let i = 0; i < 200; i++) {
    const side = i % 2;
    const row = Math.floor(i / 20);
    addUnit(state, side, i % 3 ? 'swordsman' : 'archer',
      tileCenter(middle - 5 + Math.floor(i / 2) % 10, side ? middle + 2 + row : middle - 2 - row));
  }
  updateVision(state);
  for (let i = 0; i < 50; i++) step(state, []);
  const ticks = 400;
  const begin = performance.now();
  for (let i = 0; i < ticks; i++) step(state, []);
  const average = (performance.now() - begin) / ticks;
  console.info(`AC-21 ortalama step: ${average.toFixed(2)} ms`);
  expect(average).toBeLessThan(4);
});
