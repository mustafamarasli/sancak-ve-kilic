import { expect, test } from 'vitest';
import { SoundEvents } from '../src/audio/events';
import { Sound, voiceFile } from '../src/audio/sound';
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
  sound.respond('mongols', 'archer', 'attack');
  sound.music('ottomans');
  expect(sound.played).toEqual({ command: 1, voice: 1 });
  expect(sound.running).toBe(false);
});

test('Seslendirme dosyası birim ve olaya göre seçilir', () => {
  expect(voiceFile('ottomans', 'janissary', 'attack')).toBe('ottomans/janissary-attack');
  expect(voiceFile('english', 'villager', 'attack')).toBe('english/villager-work');
  expect(voiceFile('romans', 'knight', 'work')).toBe('romans/knight-move');
  expect(voiceFile('mongols', 'villager', 'select')).toBe('mongols/villager-select');
});

test('Seslendirme metni her medeniyetin her birimini ve olayını kapsar', async () => {
  const { civilizations } = await import('../src/data/civs');
  const { units } = await import('../src/data/units');
  const lines = (await import('../src/data/voiceLines.json')).default as {
    civs: Record<string, { units: Record<string, Record<string, { metin: string }>> }>;
  };
  const common = Object.keys(units).filter(id => units[id as keyof typeof units].kind === 'common');
  for (const [civ, definition] of Object.entries(civilizations)) {
    const civLines = lines.civs[civ].units;
    expect(Object.keys(civLines).sort()).toEqual([...common, definition.uniqueUnit].sort());
    for (const [unit, events] of Object.entries(civLines)) {
      expect(Object.keys(events)).toEqual(unit === 'villager' ? ['select', 'move', 'work'] : ['select', 'move', 'attack']);
      for (const line of Object.values(events)) expect(line.metin.trim()).not.toBe('');
    }
  }
});
