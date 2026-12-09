import { expect, test } from 'vitest';
import { deserialize, serialize } from '../src/sim/serialize';
import { createGame, hashState, step } from '../src/sim/world';

import { testConfig } from './fixture';

test('seeded initialization, starting roster and serializable visibility', () => {
  const state = createGame(testConfig);
  expect(state.players.map(p => [p.population, p.stock.food])).toEqual([[4, 200], [6, 50]]);
  expect(hashState(state)).toBe(hashState(deserialize(serialize(state))));
  expect(deserialize(serialize(state)).players[0].vision).toBeInstanceOf(Uint8Array);
  expect(hashState(state)).not.toBe(hashState(createGame({ ...testConfig, seed: 313 })));
  expect(() => deserialize('{"version":2}')).toThrow();
});

test('same seed and 3000 ticks produce the same hash', () => {
  const a = createGame(testConfig);
  const b = deserialize(serialize(a));
  for (let i = 0; i < 3000; i++) {
    step(a, []);
    step(b, []);
  }
  expect(a.tick).toBe(3000);
  expect(hashState(a)).toBe(hashState(b));
});
