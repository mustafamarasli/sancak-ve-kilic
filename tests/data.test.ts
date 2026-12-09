import { describe, expect, expectTypeOf, it } from 'vitest';
import { ageAdvances } from '../src/data/ages';
import { buildings } from '../src/data/buildings';
import { civilizations } from '../src/data/civs';
import { dataStrings } from '../src/data/strings';
import { technologies } from '../src/data/techs';
import { units, type UnitDefinition, type UnitId } from '../src/data/units';

describe('PROJECT_PACKAGE veri tabloları', () => {
  it('çağ sırası, geçiş maliyetleri ve süreleri FR-04 ile eşleşir', () => {
    expect(Object.values(dataStrings.ages)).toEqual(['Kuruluş', 'Feodal', 'Kale', 'İmparatorluk']);
    expect(ageAdvances).toEqual({
      2: { cost: { food: 500 }, durationSeconds: 60 },
      3: { cost: { food: 800, gold: 200 }, durationSeconds: 90 },
      4: { cost: { food: 1000, gold: 800 }, durationSeconds: 120 },
    });
    expect(buildings.townCenter.advancesAge).toBe(true);
  });

  it('ortak birimlerin eğitim koşullarını ve tüm savaş değerlerini korur', () => {
    const rows = Object.entries(units).flatMap(([id, unit]) => unit.kind === 'common' ? [[
      id, unit.trainedAt, unit.age, unit.cost, unit.health, unit.attack,
      unit.armor.melee, unit.armor.ranged, unit.rangeInTiles, unit.speedMilliTilesPerSecond,
    ]] : []);
    expect(rows).toEqual([
      ['villager', 'townCenter', 1, { food: 50 }, 25, 3, 0, 0, 0, 1000],
      ['swordsman', 'barracks', 1, { food: 60, gold: 20 }, 45, 6, 1, 0, 0, 900],
      ['spearman', 'barracks', 2, { food: 35, wood: 25 }, 45, 3, 0, 0, 0, 1000],
      ['archer', 'archeryRange', 2, { wood: 25, gold: 45 }, 30, 4, 0, 0, 4, 960],
      ['scoutCavalry', 'stable', 2, { food: 80 }, 45, 3, 0, 2, 0, 1550],
      ['knight', 'stable', 3, { food: 60, gold: 75 }, 100, 10, 2, 2, 0, 1350],
      ['batteringRam', 'siegeWorkshop', 3, { wood: 160, gold: 75 }, 175, 2, 0, 180, 0, 500],
      ['catapult', 'siegeWorkshop', 4, { wood: 200, gold: 200 }, 75, 40, 0, 7, 10, 600],
    ]);
    expect(units.spearman.bonusDamage).toEqual({ target: 'cavalry', amount: 15 });
    expect(units.batteringRam.bonusDamage).toEqual({ target: 'building', amount: 125 });
    expect(units.catapult.bonusDamage).toEqual({ target: 'building', amount: 200 });
    expect(units.catapult.areaAttack).toBe(true);
    expectTypeOf(units).toExtend<Readonly<Record<UnitId, UnitDefinition>>>();
    expectTypeOf(units.villager.age).toExtend<1 | 2 | 3 | 4>();
    expectTypeOf<string>().not.toExtend<UnitId>();
  });

  it('bina maliyetlerini, boyutlarını ve görevlerini korur', () => {
    const rows = Object.entries(buildings).map(([id, building]) => [
      id, building.age, building.cost, building.health, building.sizeInTiles,
    ]);
    expect(rows).toEqual([
      ['townCenter', 1, { wood: 275, stone: 100 }, 2400, 4],
      ['house', 1, { wood: 25 }, 550, 2],
      ['lumberCamp', 1, { wood: 100 }, 1000, 2],
      ['miningCamp', 1, { wood: 100 }, 1000, 2],
      ['mill', 1, { wood: 100 }, 1000, 2],
      ['farm', 1, { wood: 60 }, 480, 3],
      ['barracks', 1, { wood: 175 }, 1200, 3],
      ['archeryRange', 2, { wood: 175 }, 1200, 3],
      ['stable', 2, { wood: 175 }, 1200, 3],
      ['blacksmith', 2, { wood: 150 }, 1200, 3],
      ['watchtower', 2, { wood: 25, stone: 125 }, 1000, 1],
      ['stoneWall', 2, { stone: 5 }, 1800, 1],
      ['siegeWorkshop', 3, { wood: 200 }, 1500, 3],
      ['fortress', 3, { stone: 650 }, 4800, 4],
    ]);
    expect(buildings.townCenter.dropOff).toEqual(['food', 'wood', 'stone', 'gold']);
    expect(buildings.lumberCamp.dropOff).toEqual(['wood']);
    expect(buildings.miningCamp.dropOff).toEqual(['stone', 'gold']);
    expect(buildings.mill.dropOff).toEqual(['food']);
    expect(buildings.farm.farming).toEqual({ workerCapacity: 1, renewable: true });
    expect(buildings.townCenter.populationBonus).toBe(5);
    expect(buildings.house.populationBonus).toBe(5);
    expect(buildings.fortress.populationBonus).toBe(20);
    expect(buildings.watchtower.arrowRangeInTiles).toBe(7);
    expect(buildings.fortress.arrowRangeInTiles).toBe(8);
    expect(buildings.stoneWall.isWall).toBe(true);
  });

  it('teknolojilerin araştırma yerlerini, çağlarını ve etkilerini korur', () => {
    const rows = Object.entries(technologies).map(([id, technology]) => [
      id, technology.age, technology.researchedAt, technology.effect,
    ]);
    expect(rows).toEqual([
      ['ironCasting', 2, 'blacksmith', { kind: 'meleeAttack', amount: 1 }],
      ['chainArmor', 2, 'blacksmith', { kind: 'armor', armor: { melee: 1, ranged: 1 }, category: 'infantry' }],
      ['archerHeadgear', 2, 'blacksmith', { kind: 'rangedAttack', amount: 1 }],
      ['steelCasting', 3, 'blacksmith', { kind: 'meleeAttack', amount: 2 }],
      ['plateArmor', 3, 'blacksmith', { kind: 'armor', armor: { melee: 2, ranged: 2 } }],
      ['wheelbarrow', 2, 'townCenter', { kind: 'unitSpeed', unit: 'villager', percent: 10 }],
      ['heavyPlow', 2, 'townCenter', { kind: 'farmYield', percent: 15 }],
      ['doubleAxe', 2, 'lumberCamp', { kind: 'resourceYield', resource: 'wood', percent: 20 }],
      ['goldMining', 2, 'miningCamp', { kind: 'resourceYield', resource: 'gold', percent: 15 }],
      ['stoneMining', 2, 'miningCamp', { kind: 'resourceYield', resource: 'stone', percent: 15 }],
    ]);
  });

  it('altı medeniyetin eşsiz birimlerini ve ikişer bonusunu FR-05 ile eşleştirir', () => {
    const rows = Object.entries(civilizations).map(([id, civ]) => [id, civ.uniqueUnit, ...civ.bonuses]);
    expect(rows).toEqual([
      ['ottomans', 'janissary', { kind: 'gatherRate', resource: 'gold', percent: 15 },
        { kind: 'unitCostDiscount', category: 'siege', percent: 20 }],
      ['english', 'longbowman', { kind: 'unitRange', unit: 'archer', fromAge: 3, tiles: 1 },
        { kind: 'buildingCostDiscount', building: 'house', percent: 25 }],
      ['french', 'armoredKnight', { kind: 'unitHealth', category: 'cavalry', percent: 15 },
        { kind: 'buildingCostDiscount', building: 'farm', percent: 25 }],
      ['mongols', 'steppeArcher', { kind: 'unitSpeed', unit: 'scoutCavalry', percent: 30 },
        { kind: 'huntMeat', percent: 40 }],
      ['chinese', 'repeatingCrossbowman', { kind: 'start', unit: 'villager', count: 2, resources: { food: -150 } },
        { kind: 'technologyCostDiscount', percent: 10 }],
      ['romans', 'legionary', { kind: 'meleeArmor', category: 'infantry', amount: 1 },
        { kind: 'constructionSpeed', percent: 10 }],
    ]);
    const assigned = Object.values(civilizations).map((civ) => civ.uniqueUnit);
    const available = Object.entries(units).filter(([, unit]) => unit.kind === 'unique');
    expect(assigned).toEqual(available.map(([id]) => id));
    expect(available.every(([, unit]) => unit.trainedAt === 'fortress')).toBe(true);
  });

  it('özel birimlerin belgelenen ayırt edici niteliklerini korur', () => {
    expect(units.janissary).toMatchObject({
      category: 'infantry', weapon: 'gunpowder', rangeInTiles: 6, attack: 17, attackCadence: 'slow',
    });
    expect(units.longbowman).toMatchObject({ rangeInTiles: 6, attack: 6 });
    expect(units.armoredKnight).toMatchObject({ health: 130, attack: 12 });
    expect(units.steppeArcher).toMatchObject({ category: 'cavalry', weapon: 'bow', speedMilliTilesPerSecond: 1500 });
    expect(units.repeatingCrossbowman).toMatchObject({ projectilesPerAttack: 3, attack: 3 });
    expect(units.legionary).toMatchObject({ health: 70, attack: 9, armor: { melee: 2, ranged: 1 } });
  });
});
