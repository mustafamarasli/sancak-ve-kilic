import { describe, expect, test } from 'vitest';
import { FP, squaredDistance, tileCenter } from '../src/sim/fixed';
import type { Command, GameState, UnitEntity } from '../src/sim/types';
import { visible } from '../src/sim/vision';
import { playMission, type Script } from './helpers/play';

const army = (state: GameState): UnitEntity[] => state.entities.filter((e): e is UnitEntity =>
  e.kind === 'unit' && e.owner === 0 && e.type !== 'villager');
const isArmyCommand = (state: GameState, command: Command) => 'units' in command && command.units.some(id =>
  army(state).some(unit => unit.id === id));

/** Ordu belli büyüklüğe ulaşınca hedef binaya yürür, görünce saldırır. */
function assault(types: readonly string[], size: number): Script {
  return (state, commands) => {
    const soldiers = army(state);
    let target: (typeof state.entities)[number] | undefined;
    for (const type of types) {
      target ??= state.entities.find(e => e.kind === 'building' && e.owner !== 0 && e.type === type);
    }
    if (!target || soldiers.length < size || state.tick % 20) return commands;
    const idle = soldiers.filter(unit => unit.order?.kind !== 'attack').map(unit => unit.id);
    if (!idle.length) return commands.filter(command => !isArmyCommand(state, command));
    const order: Command = visible(state, 0, target)
      ? { player: 0, type: 'attack', units: idle, target: target.id }
      : { player: 0, type: 'move', units: idle, at: { x: target.x, y: target.y } };
    return [...commands.filter(command => !isArmyCommand(state, command)), order];
  };
}

/** Ordu köprübaşında kalır; yaklaşan düşmanla oradan savaşır. */
const holdCenter: Script = (state, commands) => {
  const center = tileCenter(state.map.width / 2, state.map.width / 2);
  const own = commands.filter(command => !isArmyCommand(state, command));
  if (state.tick % 20) return own;
  const away = army(state).filter(unit => !unit.order && squaredDistance(unit, center) > (3 * FP) ** 2).map(unit => unit.id);
  return away.length ? [...own, { player: 0, type: 'move', units: away, at: center }] : own;
};

describe('AC-16 görev betikleri (1–4): zafer koşulu gerçek oyunda tetiklenir', () => {
  test('1 Söğüt’ün Kuruluşu: köy kurulur, 20 köylüye ulaşılır', () => {
    const { status, minutes } = playMission(1, 20);
    expect(status.result).toBe('won');
    expect(status.objectives.every(goal => goal.done)).toBe(true);
    expect(minutes).toBeLessThan(15);
  }, 120_000);

  test('2 Bursa Kuşatması: şehrin merkezi ele geçirilir', () => {
    const { status } = playMission(2, 30, { passive: true, script: assault(['townCenter'], 12) });
    expect(status).toMatchObject({ result: 'won', objectives: [{ done: true, detail: '0' }] });
  }, 240_000);

  test('3 Rumeli’ye Geçiş: köprübaşı 10 dakika tutulur', () => {
    const { status, minutes } = playMission(3, 15, { passive: true, script: holdCenter });
    expect(status).toMatchObject({ result: 'won', objectives: [{ done: true }] });
    expect(minutes).toBeGreaterThanOrEqual(10);
  }, 240_000);

  test('4 Kosova: düşman ordusu yenilir', () => {
    const { status } = playMission(4, 30, { passive: true, script: assault(['townCenter'], 10) });
    expect(status).toMatchObject({ result: 'won', objectives: [{ done: true, detail: '0' }] });
  }, 240_000);

  test.each([1, 2, 3, 4])('%i: AI açıkken ilk 5 dakika hatasız ve kayıpsız oynanır', id => {
    const { status } = playMission(id, 5);
    expect(status.result).not.toBe('lost');
  }, 120_000);
});

describe('AC-16 görev betikleri (5–8): zafer koşulu gerçek oyunda tetiklenir', () => {
  test('5 Niğbolu: merkez 15 dakika savunulur', () => {
    const defend: Script = (state, commands) => commands.filter(command => !isArmyCommand(state, command));
    const { status, minutes } = playMission(5, 20, { passive: true, script: defend });
    expect(status).toMatchObject({ result: 'won', objectives: [{ done: true }] });
    expect(minutes).toBe(15);
  }, 240_000);

  test('6 Ankara Sonrası Toparlanma: ekonomi hedefi tutturulur', () => {
    const { status, minutes } = playMission(6, 25);
    expect(status).toMatchObject({ result: 'won', objectives: [{ done: true }] });
    expect(minutes).toBeLessThan(25);
  }, 240_000);

  test('7 Varna: iki ordu da yenilir', () => {
    const { status } = playMission(7, 40, { passive: true, script: assault(['townCenter'], 12) });
    expect(status).toMatchObject({ result: 'won', objectives: [{ done: true, detail: '0' }] });
  }, 300_000);

  test('8 İstanbul’un Fethi: surlar yıkılır, merkez alınır', () => {
    const { status } = playMission(8, 30, { passive: true, script: assault(['stoneWall', 'townCenter'], 6) });
    expect(status).toMatchObject({ result: 'won', objectives: [{ done: true }, { done: true }] });
  }, 300_000);

  test.each([5, 6, 7, 8])('%i: AI açıkken ilk 5 dakika hatasız ve kayıpsız oynanır', id => {
    const { status } = playMission(id, 5);
    expect(status.result).not.toBe('lost');
  }, 120_000);
});
