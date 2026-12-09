import type { Age } from './ages';
import type { BuildingId } from './buildings';
import type { Resource } from './resources';
import type { dataStrings } from './strings';
import type { Armor, CommonUnitId } from './units';

export type TechnologyId = keyof typeof dataStrings.technologies;

type TechnologyEffect =
  | { readonly kind: 'meleeAttack' | 'rangedAttack'; readonly amount: number }
  | { readonly kind: 'armor'; readonly armor: Armor; readonly category?: 'infantry' }
  | { readonly kind: 'unitSpeed'; readonly unit: CommonUnitId; readonly percent: number }
  | { readonly kind: 'farmYield'; readonly percent: number }
  | { readonly kind: 'resourceYield'; readonly resource: Resource; readonly percent: number };

export interface TechnologyDefinition {
  readonly age: Age;
  readonly researchedAt: BuildingId;
  readonly effect: TechnologyEffect;
}

export const technologies: Readonly<Record<TechnologyId, TechnologyDefinition>> = {
  ironCasting: {
    age: 2, researchedAt: 'blacksmith', effect: { kind: 'meleeAttack', amount: 1 },
  },
  chainArmor: {
    age: 2, researchedAt: 'blacksmith', effect: {
      kind: 'armor', armor: { melee: 1, ranged: 1 }, category: 'infantry',
    },
  },
  archerHeadgear: {
    age: 2, researchedAt: 'blacksmith', effect: { kind: 'rangedAttack', amount: 1 },
  },
  steelCasting: {
    age: 3, researchedAt: 'blacksmith', effect: { kind: 'meleeAttack', amount: 2 },
  },
  plateArmor: {
    age: 3, researchedAt: 'blacksmith', effect: { kind: 'armor', armor: { melee: 2, ranged: 2 } },
  },
  wheelbarrow: {
    age: 2, researchedAt: 'townCenter', effect: { kind: 'unitSpeed', unit: 'villager', percent: 10 },
  },
  heavyPlow: {
    age: 2, researchedAt: 'townCenter', effect: { kind: 'farmYield', percent: 15 },
  },
  doubleAxe: {
    age: 2, researchedAt: 'lumberCamp', effect: { kind: 'resourceYield', resource: 'wood', percent: 20 },
  },
  goldMining: {
    age: 2, researchedAt: 'miningCamp', effect: { kind: 'resourceYield', resource: 'gold', percent: 15 },
  },
  stoneMining: {
    age: 2, researchedAt: 'miningCamp', effect: { kind: 'resourceYield', resource: 'stone', percent: 15 },
  },
};
