import type { Age } from './ages';
import type { BuildingId } from './buildings';
import type { ResourceAmounts } from './resources';
import type { dataStrings } from './strings';

export type UnitId = keyof typeof dataStrings.units;
export type UnitCategory = 'civilian' | 'infantry' | 'archer' | 'cavalry' | 'siege';

export interface Armor {
  readonly melee: number;
  readonly ranged: number;
}

interface UnitStats {
  readonly health: number;
  readonly attack: number;
  readonly armor: Armor;
  readonly rangeInTiles: number;
  readonly speedMilliTilesPerSecond: number;
}

interface CommonUnitDefinition extends UnitStats {
  readonly kind: 'common';
  readonly category: UnitCategory;
  readonly trainedAt: BuildingId;
  readonly age: Age;
  readonly cost: ResourceAmounts;
  readonly bonusDamage?: { readonly target: 'cavalry' | 'building'; readonly amount: number };
  readonly areaAttack?: true;
}

interface UniqueUnitDefinition extends Partial<UnitStats> {
  readonly kind: 'unique';
  readonly category: UnitCategory;
  readonly trainedAt: 'fortress';
  readonly weapon?: 'gunpowder' | 'bow';
  readonly attackCadence?: 'slow';
  readonly projectilesPerAttack?: number;
}

export type UnitDefinition = CommonUnitDefinition | UniqueUnitDefinition;

const commonUnits = {
  villager: {
    kind: 'common', category: 'civilian', trainedAt: 'townCenter', age: 1,
    cost: { food: 50 }, health: 25, attack: 3, armor: { melee: 0, ranged: 0 },
    rangeInTiles: 0, speedMilliTilesPerSecond: 1000,
  },
  swordsman: {
    kind: 'common', category: 'infantry', trainedAt: 'barracks', age: 1,
    cost: { food: 60, gold: 20 }, health: 45, attack: 6, armor: { melee: 1, ranged: 0 },
    rangeInTiles: 0, speedMilliTilesPerSecond: 900,
  },
  spearman: {
    kind: 'common', category: 'infantry', trainedAt: 'barracks', age: 2,
    cost: { food: 35, wood: 25 }, health: 45, attack: 3, armor: { melee: 0, ranged: 0 },
    rangeInTiles: 0, speedMilliTilesPerSecond: 1000, bonusDamage: { target: 'cavalry', amount: 15 },
  },
  archer: {
    kind: 'common', category: 'archer', trainedAt: 'archeryRange', age: 2,
    cost: { wood: 25, gold: 45 }, health: 30, attack: 4, armor: { melee: 0, ranged: 0 },
    rangeInTiles: 4, speedMilliTilesPerSecond: 960,
  },
  scoutCavalry: {
    kind: 'common', category: 'cavalry', trainedAt: 'stable', age: 2,
    cost: { food: 80 }, health: 45, attack: 3, armor: { melee: 0, ranged: 2 },
    rangeInTiles: 0, speedMilliTilesPerSecond: 1550,
  },
  knight: {
    kind: 'common', category: 'cavalry', trainedAt: 'stable', age: 3,
    cost: { food: 60, gold: 75 }, health: 100, attack: 10, armor: { melee: 2, ranged: 2 },
    rangeInTiles: 0, speedMilliTilesPerSecond: 1350,
  },
  batteringRam: {
    kind: 'common', category: 'siege', trainedAt: 'siegeWorkshop', age: 3,
    cost: { wood: 160, gold: 75 }, health: 175, attack: 2, armor: { melee: 0, ranged: 180 },
    rangeInTiles: 0, speedMilliTilesPerSecond: 500, bonusDamage: { target: 'building', amount: 125 },
  },
  catapult: {
    kind: 'common', category: 'siege', trainedAt: 'siegeWorkshop', age: 4,
    cost: { wood: 200, gold: 200 }, health: 75, attack: 40, armor: { melee: 0, ranged: 7 },
    rangeInTiles: 10, speedMilliTilesPerSecond: 600, bonusDamage: { target: 'building', amount: 200 },
    areaAttack: true,
  },
} as const satisfies Partial<Record<UnitId, CommonUnitDefinition>>;

const uniqueUnits = {
  janissary: {
    kind: 'unique', category: 'infantry', trainedAt: 'fortress', weapon: 'gunpowder',
    rangeInTiles: 6, attack: 17, attackCadence: 'slow',
  },
  longbowman: {
    kind: 'unique', category: 'archer', trainedAt: 'fortress', rangeInTiles: 6, attack: 6,
  },
  armoredKnight: {
    kind: 'unique', category: 'cavalry', trainedAt: 'fortress', health: 130, attack: 12,
  },
  steppeArcher: {
    kind: 'unique', category: 'cavalry', trainedAt: 'fortress', weapon: 'bow',
    speedMilliTilesPerSecond: 1500,
  },
  repeatingCrossbowman: {
    kind: 'unique', category: 'archer', trainedAt: 'fortress', projectilesPerAttack: 3, attack: 3,
  },
  legionary: {
    kind: 'unique', category: 'infantry', trainedAt: 'fortress',
    health: 70, attack: 9, armor: { melee: 2, ranged: 1 },
  },
} as const satisfies Partial<Record<UnitId, UniqueUnitDefinition>>;

export type CommonUnitId = keyof typeof commonUnits;
export type UniqueUnitId = keyof typeof uniqueUnits;

type UnitTable = {
  readonly [Id in UnitId]: Id extends UniqueUnitId ? UniqueUnitDefinition : CommonUnitDefinition;
};

export const units: UnitTable = { ...commonUnits, ...uniqueUnits };
