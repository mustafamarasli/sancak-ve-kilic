import { expect, test } from 'vitest';
import { addBuilding, addUnit } from '../src/sim/entities';
import { tileCenter } from '../src/sim/fixed';
import { createGame } from '../src/sim/world';
import { PANEL_SLOTS, panelActions } from '../src/ui/panel';
import { testConfig } from './fixture';

const own = (state: ReturnType<typeof createGame>, type: string) =>
  state.entities.find(e => e.kind !== 'resource' && e.owner === 0 && e.type === type)!;

test('köylü inşa menüsü çağa göre açılır ve sayfalanır', () => {
  const state = createGame(testConfig);
  const villager = own(state, 'villager');
  const first = panelActions(state, 0, new Set([villager.id]));
  expect(first.map(a => a.label)).toContain('Ev');
  expect(first.some(a => a.label === 'Ahır')).toBe(false);
  state.players[0].age = 3;
  const paged = panelActions(state, 0, new Set([villager.id]));
  expect(paged).toHaveLength(PANEL_SLOTS);
  expect(paged.at(-1)).toMatchObject({ kind: 'next' });
  expect(panelActions(state, 0, new Set([villager.id]), 1).map(a => a.label)).toContain('Hisar');
});

test('merkez köylü üretir ve çağ atlatır; yetmeyen kaynak düğmeyi kapatır', () => {
  const state = createGame(testConfig);
  const center = own(state, 'townCenter');
  const actions = panelActions(state, 0, new Set([center.id]));
  expect(actions[0]).toMatchObject({ label: 'Köylü', enabled: true, command: { type: 'produce', unit: 'villager' } });
  expect(actions.find(a => a.label.startsWith('Çağ atla'))).toMatchObject({ enabled: false });
  state.players[0].stock.food = 600;
  expect(panelActions(state, 0, new Set([center.id])).find(a => a.label.startsWith('Çağ atla'))).toMatchObject({ enabled: true });
});

test('askerler dur/devriye/sil alır; düşman ve temel komut vermez', () => {
  const state = createGame(testConfig);
  const soldier = addUnit(state, 0, 'swordsman', tileCenter(20, 20));
  expect(panelActions(state, 0, new Set([soldier.id])).map(a => a.label)).toEqual(['Dur', 'Devriye', 'Sil']);
  const enemy = own({ ...state, entities: state.entities.map(e => e) }, 'scoutCavalry');
  expect(panelActions(state, 1, new Set([enemy.id]))).toEqual([]);
  const foundation = addBuilding(state, 0, 'barracks', { x: 25, y: 25 }, false);
  expect(panelActions(state, 0, new Set([foundation.id]))).toEqual([]);
});
