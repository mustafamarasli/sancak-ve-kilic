import type { Age } from './ages';
import type { BuildingId } from './buildings';
import type { Resource, ResourceAmounts } from './resources';
import type { dataStrings } from './strings';
import type { CommonUnitId, UniqueUnitId, UnitCategory } from './units';

export type CivilizationId = keyof typeof dataStrings.civilizations;

type CivilizationBonus =
  | { readonly kind: 'gatherRate'; readonly resource: Resource; readonly percent: number }
  | { readonly kind: 'unitCostDiscount'; readonly category: UnitCategory; readonly percent: number }
  | { readonly kind: 'unitRange'; readonly unit: CommonUnitId; readonly fromAge: Age; readonly tiles: number }
  | { readonly kind: 'buildingCostDiscount'; readonly building: BuildingId; readonly percent: number }
  | { readonly kind: 'unitHealth'; readonly category: UnitCategory; readonly percent: number }
  | { readonly kind: 'unitSpeed'; readonly unit: CommonUnitId; readonly percent: number }
  | { readonly kind: 'huntMeat'; readonly percent: number }
  | { readonly kind: 'start'; readonly unit: CommonUnitId; readonly count: number; readonly resources: ResourceAmounts }
  | { readonly kind: 'technologyCostDiscount'; readonly percent: number }
  | { readonly kind: 'meleeArmor'; readonly category: UnitCategory; readonly amount: number }
  | { readonly kind: 'constructionSpeed'; readonly percent: number };

export interface CivilizationDefinition {
  readonly uniqueUnit: UniqueUnitId;
  readonly bonuses: readonly [CivilizationBonus, CivilizationBonus];
}

export const civilizations: Readonly<Record<CivilizationId, CivilizationDefinition>> = {
  ottomans: {
    uniqueUnit: 'janissary',
    bonuses: [
      { kind: 'gatherRate', resource: 'gold', percent: 15 },
      { kind: 'unitCostDiscount', category: 'siege', percent: 20 },
    ],
  },
  english: {
    uniqueUnit: 'longbowman',
    bonuses: [
      { kind: 'unitRange', unit: 'archer', fromAge: 3, tiles: 1 },
      { kind: 'buildingCostDiscount', building: 'house', percent: 25 },
    ],
  },
  french: {
    uniqueUnit: 'armoredKnight',
    bonuses: [
      { kind: 'unitHealth', category: 'cavalry', percent: 15 },
      { kind: 'buildingCostDiscount', building: 'farm', percent: 25 },
    ],
  },
  mongols: {
    uniqueUnit: 'steppeArcher',
    bonuses: [
      { kind: 'unitSpeed', unit: 'scoutCavalry', percent: 30 },
      { kind: 'huntMeat', percent: 40 },
    ],
  },
  chinese: {
    uniqueUnit: 'repeatingCrossbowman',
    bonuses: [
      { kind: 'start', unit: 'villager', count: 2, resources: { food: -150 } },
      { kind: 'technologyCostDiscount', percent: 10 },
    ],
  },
  romans: {
    uniqueUnit: 'legionary',
    bonuses: [
      { kind: 'meleeArmor', category: 'infantry', amount: 1 },
      { kind: 'constructionSpeed', percent: 10 },
    ],
  },
};
