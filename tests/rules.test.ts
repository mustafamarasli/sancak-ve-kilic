import { describe, expect, test } from 'vitest';
import { civilizations, type CivilizationId } from '../src/data/civs';
import { damage } from '../src/sim/combat';
import { addBuilding, addUnit } from '../src/sim/entities';
import { tileCenter } from '../src/sim/fixed';
import { availableUnits } from '../src/sim/produce';
import { buildingCost, gatherRate, technologyCost, unitCost, unitStats } from '../src/sim/stats';
import type { UnitEntity } from '../src/sim/types';
import { createGame, step } from '../src/sim/world';
import { testConfig } from './fixture';

const civs = Object.keys(civilizations) as CivilizationId[];
const sixCivGame = () => createGame({
  ...testConfig, mapSize: 'large', players: civs.map((civilization, team) => ({ civilization, team })),
});

describe('AC-05 medeniyetler', () => {
  test('her özel birim yalnız kendi medeniyetinin hisarında ve Kale Çağı’nda üretilir', () => {
    const state = sixCivGame();
    for (const player of state.players) {
      const fortress = addBuilding(state, player.id, 'fortress', { x: 2, y: 2 + player.id * 5 }, true);
      expect(availableUnits(player, fortress)).toEqual([]);
      player.age = 3;
      expect(availableUnits(player, fortress)).toEqual([civilizations[player.civilization].uniqueUnit]);
    }
  });

  test('bonuslar sayısal olarak uygulanır', () => {
    const state = sixCivGame();
    const [ottomans, english, french, mongols, chinese, romans] = state.players;
    const plain = { ...romans, civilization: 'ottomans' as const };
    expect(gatherRate(ottomans, 'gold', false, false)).toBe(115);
    expect(gatherRate(ottomans, 'wood', false, false)).toBe(100);
    expect(unitCost(ottomans, 'batteringRam')).toMatchObject({ wood: 128, gold: 60 });
    english.age = 3;
    expect(unitStats(english, 'archer').range).toBe(5);
    expect(buildingCost(english, 'house').wood).toBe(18);
    expect(unitStats(french, 'knight').health).toBe(115);
    expect(buildingCost(french, 'farm').wood).toBe(45);
    expect(unitStats(mongols, 'scoutCavalry').speed).toBe(2015);
    expect(gatherRate(mongols, 'food', false, true)).toBe(140);
    expect(state.entities.filter(e => e.kind === 'unit' && e.owner === chinese.id && e.type === 'villager')).toHaveLength(5);
    expect(chinese.stock.food).toBe(50);
    expect(technologyCost(chinese, 'ironCasting').food).toBe(67);
    expect(unitStats(romans, 'swordsman').armor.melee).toBe(unitStats(plain, 'swordsman').armor.melee + 1);
  });
});

describe('AC-06 savaş', () => {
  test('zırh saldırıyı aşsa bile en az 1 hasar verilir ve canı biten varlık silinir', () => {
    const state = createGame(testConfig);
    const target = addUnit(state, 1, 'legionary', tileCenter(30, 30)) as UnitEntity;
    const before = target.health;
    damage(state, target, 1, 0, false);
    expect(target.health).toBe(before - 1);
    target.health = 0;
    step(state, []);
    expect(state.entities.includes(target)).toBe(false);
  });
});
