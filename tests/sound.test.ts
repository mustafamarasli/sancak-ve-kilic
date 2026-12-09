import { expect, test } from 'vitest';
import { SoundEvents } from '../src/audio/events';
import { Sound } from '../src/audio/sound';
import { addUnit } from '../src/sim/entities';
import type { UnitEntity } from '../src/sim/types';
import { createGame } from '../src/sim/world';
import { testConfig } from './fixture';

test('T-402: durum farkından üretim, hasar, çağ ve maç sonu sesi çıkar', () => {
  const state = createGame(testConfig);
  const events = new SoundEvents(0);
  expect(events.observe(state)).toEqual([]);
  const own = state.entities.find((entity): entity is UnitEntity => entity.kind === 'unit' && entity.owner === 0)!;
  addUnit(state, 0, 'villager', { x: own.x, y: own.y });
  expect(events.observe(state)).toEqual(['trained']);
  own.health -= 1;
  expect(events.observe(state)).toEqual(['hit']);
  state.players[0].age += 1;
  expect(events.observe(state)).toEqual(['ageUp']);
  state.winner = state.players[0].team;
  expect(events.observe(state)).toEqual(['victory']);
  expect(events.observe(state)).toEqual([]);
});

test('T-402: ses bağlamı yokken (Node) çağrılar sessizce sayılır', () => {
  const sound = new Sound();
  sound.unlock();
  sound.effect('command');
  sound.respond('mongols', 0);
  sound.music('ottomans');
  expect(sound.played).toEqual({ command: 1, voice: 1 });
  expect(sound.running).toBe(false);
});
