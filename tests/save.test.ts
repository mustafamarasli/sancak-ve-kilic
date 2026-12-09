import { expect, test } from 'vitest';
import { aiControllers } from '../src/ai/controller';
import { deserialize, serialize } from '../src/sim/serialize';
import type { GameState } from '../src/sim/types';
import { createGame, hashState, step } from '../src/sim/world';
import { testConfig } from './fixture';

function run(state: GameState, ticks: number): void {
  const controllers = aiControllers(state);
  for (let i = 0; i < ticks; i++) step(state, controllers.flatMap(ai => ai.think(state)));
}

test('AC-11: kaydet → yükle aynı hash verir ve oyun aynı biçimde sürer', () => {
  const state = createGame({ ...testConfig, players: testConfig.players.map(p => ({ ...p, ai: 'hard' as const })) });
  run(state, 1500);
  const loaded = deserialize(serialize(state));
  expect(hashState(loaded)).toBe(hashState(state));
  run(state, 1500);
  run(loaded, 1500);
  expect(hashState(loaded)).toBe(hashState(state));
});

test('bozuk ya da başka sürüm kayıt reddedilir', () => {
  const data = JSON.parse(serialize(createGame(testConfig)));
  expect(() => deserialize(JSON.stringify({ ...data, version: 2 }))).toThrow();
  expect(() => deserialize('{}')).toThrow();
});
