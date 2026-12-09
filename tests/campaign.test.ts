import { describe, expect, test } from 'vitest';
import { missions, startMission } from '../src/campaign/missions';
import { evaluate, newProgress, type Objective } from '../src/campaign/objectives';
import { addUnit } from '../src/sim/entities';
import { tileCenter, TICKS_PER_SECOND } from '../src/sim/fixed';
import { deserialize, serialize } from '../src/sim/serialize';
import { createGame, hashState, step } from '../src/sim/world';
import { testConfig } from './fixture';

const tick = (state: ReturnType<typeof createGame>, n: number) => { for (let i = 0; i < n; i++) step(state, []); };

describe('tetikleyiciler', () => {
  test('süre: hedef süre dolunca tamamlanır ve kilitli kalır', () => {
    const state = createGame(testConfig);
    const objectives: Objective[] = [{ kind: 'survive', label: 's', seconds: 2 }];
    const progress = newProgress(1, state, objectives);
    tick(state, 2 * TICKS_PER_SECOND - 1);
    expect(evaluate(state, objectives, progress).result).toBe('active');
    tick(state, 1);
    expect(evaluate(state, objectives, progress)).toMatchObject({ result: 'won', objectives: [{ done: true, detail: '0:00' }] });
  });

  test('alan: kendi birimi varken sayar, düşman girince sıfırlanır', () => {
    const state = createGame(testConfig);
    const area = tileCenter(32, 32);
    const objectives: Objective[] = [{ kind: 'hold', label: 'h', area: () => area, radius: 3, seconds: 1 }];
    const progress = newProgress(1, state, objectives);
    addUnit(state, 0, 'swordsman', area);
    for (let i = 0; i < 10; i++) evaluate(state, objectives, progress);
    expect(progress.held[0]).toBe(10);
    const enemy = addUnit(state, 1, 'swordsman', area);
    evaluate(state, objectives, progress);
    expect(progress.held[0]).toBe(0);
    enemy.health = 0;
    tick(state, 1);
    let status = evaluate(state, objectives, progress);
    for (let i = 1; i < TICKS_PER_SECOND; i++) status = evaluate(state, objectives, progress);
    expect(status.result).toBe('won');
  });

  test('varlık yok oldu, sayı ve kaynak hedefleri', () => {
    const state = createGame(testConfig);
    const objectives: Objective[] = [
      { kind: 'eliminate', label: 'e', selector: { owner: 'enemy', kind: 'unit', types: ['scoutCavalry'] } },
      { kind: 'count', label: 'c', selector: { owner: 'self', kind: 'unit', types: ['villager'] }, atLeast: 4 },
      { kind: 'collect', label: 'k', resources: { wood: 10 } },
    ];
    const progress = newProgress(1, state, objectives);
    expect(evaluate(state, objectives, progress).objectives.map(o => o.done)).toEqual([false, false, false]);
    for (const e of state.entities) if (e.kind === 'unit' && e.owner === 1 && e.type === 'scoutCavalry') e.health = 0;
    tick(state, 1);
    addUnit(state, 0, 'villager', tileCenter(5, 5));
    state.players[0].collected.wood = 10;
    expect(evaluate(state, objectives, progress)).toMatchObject({ result: 'won' });
  });

  test('korunan Merkez yıkılırsa ya da maç kaybedilirse yenilgi', () => {
    const state = createGame(testConfig);
    const objectives: Objective[] = [{ kind: 'survive', label: 's', seconds: 999 }];
    const progress = newProgress(1, state, objectives);
    const protect = { owner: 'self', kind: 'building', types: ['townCenter'] } as const;
    expect(evaluate(state, objectives, progress, protect).result).toBe('active');
    for (const e of state.entities) if (e.kind === 'building' && e.owner === 0) e.health = 0;
    tick(state, 1);
    expect(evaluate(state, objectives, progress, protect).result).toBe('lost');
  });
});

describe('görevler', () => {
  test('8 görev sabit tohumla aynı başlar, Osmanlı oyuncu Merkez’le başlar, hedefler açık', () => {
    expect(missions.map(m => m.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const definition of missions) {
      const a = startMission(definition.id);
      const b = startMission(definition.id);
      expect(hashState(a.state)).toBe(hashState(b.state));
      expect(a.state.players[0].civilization).toBe('ottomans');
      expect(a.state.entities.some(e => e.kind === 'building' && e.owner === 0 && e.type === 'townCenter')).toBe(true);
      expect(a.state.players).toHaveLength(1 + definition.opponents.length);
      expect(a.state.players[0].population, `görev ${definition.id} nüfus`).toBeLessThan(a.state.players[0].capacity);
      const status = evaluate(a.state, definition.objectives, a.progress, definition.protect);
      expect(status.result, `görev ${definition.id}`).toBe('active');
    }
  });

  test('ilerleme kayıtla birlikte gidiş-dönüş yapar', () => {
    const { state, progress } = startMission(3);
    tick(state, 5);
    const copy = structuredClone(progress);
    expect(hashState(deserialize(serialize(state)))).toBe(hashState(state));
    expect(copy).toEqual(progress);
  });
});

test('görevler sırayla açılır', async () => {
  const { unlocked } = await import('../src/ui/campaign');
  expect(unlocked([])).toEqual([1]);
  expect(unlocked([1, 2])).toEqual([1, 2, 3]);
  expect(unlocked([1, 2, 3, 4, 5, 6, 7, 8])).toHaveLength(8);
});

test('her görevin giriş ve kapanış ara sahnesi vardır', async () => {
  const { cutscenes } = await import('../src/campaign/cutscene');
  for (const definition of missions) {
    const scene = cutscenes[definition.id];
    expect(scene.intro.length, `görev ${definition.id}`).toBeGreaterThan(40);
    expect(scene.outro.length).toBeGreaterThan(30);
    expect(scene.year).toMatch(/^1[234]\d\d$/);
  }
});
