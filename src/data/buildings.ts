import type { Age } from './ages';
import type { Resource, ResourceAmounts } from './resources';
import type { dataStrings } from './strings';

export type BuildingId = keyof typeof dataStrings.buildings;

export interface BuildingDefinition {
  readonly age: Age;
  readonly cost: ResourceAmounts;
  readonly health: number;
  readonly sizeInTiles: number;
  readonly populationBonus?: number;
  readonly dropOff?: readonly Resource[];
  readonly advancesAge?: true;
  readonly farming?: { readonly workerCapacity: 1; readonly renewable: true };
  readonly arrowRangeInTiles?: number;
  readonly isWall?: true;
}

export const buildings: Readonly<Record<BuildingId, BuildingDefinition>> = {
  townCenter: {
    age: 1, cost: { wood: 275, stone: 100 }, health: 2400, sizeInTiles: 4,
    populationBonus: 5, dropOff: ['food', 'wood', 'stone', 'gold'], advancesAge: true,
  },
  house: { age: 1, cost: { wood: 25 }, health: 550, sizeInTiles: 2, populationBonus: 5 },
  lumberCamp: {
    age: 1, cost: { wood: 100 }, health: 1000, sizeInTiles: 2, dropOff: ['wood'],
  },
  miningCamp: {
    age: 1, cost: { wood: 100 }, health: 1000, sizeInTiles: 2, dropOff: ['stone', 'gold'],
  },
  mill: { age: 1, cost: { wood: 100 }, health: 1000, sizeInTiles: 2, dropOff: ['food'] },
  farm: {
    age: 1, cost: { wood: 60 }, health: 480, sizeInTiles: 3,
    farming: { workerCapacity: 1, renewable: true },
  },
  barracks: { age: 1, cost: { wood: 175 }, health: 1200, sizeInTiles: 3 },
  archeryRange: { age: 2, cost: { wood: 175 }, health: 1200, sizeInTiles: 3 },
  stable: { age: 2, cost: { wood: 175 }, health: 1200, sizeInTiles: 3 },
  blacksmith: { age: 2, cost: { wood: 150 }, health: 1200, sizeInTiles: 3 },
  watchtower: {
    age: 2, cost: { wood: 25, stone: 125 }, health: 1000, sizeInTiles: 1,
    arrowRangeInTiles: 7,
  },
  stoneWall: { age: 2, cost: { stone: 5 }, health: 1800, sizeInTiles: 1, isWall: true },
  siegeWorkshop: { age: 3, cost: { wood: 200 }, health: 1500, sizeInTiles: 3 },
  fortress: {
    age: 3, cost: { stone: 650 }, health: 4800, sizeInTiles: 4,
    populationBonus: 20, arrowRangeInTiles: 8,
  },
};
