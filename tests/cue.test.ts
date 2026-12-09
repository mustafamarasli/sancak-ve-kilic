import { expect, test } from 'vitest';
import { commandCue } from '../src/input/touch';
import type { GameState } from '../src/sim/types';

const state = (entities: unknown[]) => ({ entities }) as unknown as GameState;
const at = { x: 0, y: 0 };

test('emir işareti hedefe özgü emoji ve iş tarifi verir', () => {
  const tree = { id: 5, kind: 'resource', type: 'tree' };
  const gold = { id: 6, kind: 'resource', type: 'gold' };
  const enemy = { id: 7, kind: 'unit', type: 'archer' };
  const s = state([tree, gold, enemy]);
  const cue = (command: object) => commandCue(s, { kind: 'command', command: command as never, at });
  expect(cue({ type: 'gather', target: 5 })).toEqual({ emoji: '🪓', label: 'Odun kes' });
  expect(cue({ type: 'gather', target: 6 }).emoji).toBe('💰');
  expect(cue({ type: 'attack', target: 7 }).emoji).toBe('⚔️');
  expect(cue({ type: 'move', at }).label).toBe('Yürü');
});
