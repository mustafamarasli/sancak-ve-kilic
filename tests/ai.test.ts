import { expect, test } from 'vitest';
import { aiControllers } from '../src/ai/controller';
import { byId } from '../src/sim/entities';
import type { AiLevel } from '../src/sim/types';
import { visible } from '../src/sim/vision';
import { createGame, step } from '../src/sim/world';
import { testConfig } from './fixture';

for (const level of ['easy', 'normal', 'hard', 'expert'] as const) {
  test(`${level}: grows the economy, advances an age and attacks using visible information`, () => {
    const state = createGame({ ...testConfig, players: [
      { civilization: 'ottomans', team: 0, ai: level }, { civilization: 'english', team: 1 },
    ] });
    const ai = aiControllers(state)[0];
    let villagers = 0;
    let attacks = 0;
    for (let i = 0; i < 18000 && state.winner === null; i++) {
      const commands = ai.think(state);
      for (const command of commands) {
        if (command.type !== 'attack') continue;
        expect(visible(state, 0, byId(state, command.target)!)).toBe(true);
        attacks++;
      }
      step(state, commands);
      if (i % 20 === 0) villagers = Math.max(villagers, state.entities.filter(e =>
        e.kind === 'unit' && e.owner === 0 && e.type === 'villager').length);
    }
    expect({ villagers, age: state.players[0].age, attacks }).toMatchObject({
      villagers: expect.any(Number), age: expect.any(Number), attacks: expect.any(Number),
    });
    expect(villagers).toBeGreaterThanOrEqual(15);
    expect(state.players[0].age).toBeGreaterThanOrEqual(2);
    expect(attacks).toBeGreaterThan(0);
  }, 30000);
}

test('expert defeats easy on at least two of three seeds within 30 minutes', () => {
  const wins = [91, 312, 871].map(seed => {
    const state = createGame({ ...testConfig, seed, players: (['expert', 'easy'] as AiLevel[]).map((ai, team) => ({
      civilization: 'ottomans', team, ai,
    })) });
    const controllers = aiControllers(state);
    for (let i = 0; i < 36000 && state.winner === null; i++) step(state, controllers.flatMap(ai => ai.think(state)));
    return state.winner;
  });
  expect(wins.filter(winner => winner === 0).length, JSON.stringify(wins)).toBeGreaterThanOrEqual(2);
}, 60000);
