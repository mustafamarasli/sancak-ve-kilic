import { buildings, type BuildingId } from '../data/buildings';
import { civilizations } from '../data/civs';
import type { Resource, ResourceAmounts } from '../data/resources';
import { technologies, type TechnologyId } from '../data/techs';
import { units, type UnitId } from '../data/units';
import type { PlayerState, Stock } from './types';

export const resourceKeys = ['food', 'wood', 'stone', 'gold'] as const;
export const emptyStock = (): Stock => ({ food: 0, wood: 0, stone: 0, gold: 0 });

export function stock(cost: ResourceAmounts, percent = 100): Stock {
  const result = emptyStock();
  for (const key of resourceKeys) result[key] = Math.floor((cost[key] ?? 0) * percent / 100);
  return result;
}

export function canAfford(player: PlayerState, cost: Stock): boolean {
  return resourceKeys.every(key => player.stock[key] >= cost[key]);
}

export function pay(player: PlayerState, cost: Stock): boolean {
  if (!canAfford(player, cost)) return false;
  for (const key of resourceKeys) player.stock[key] -= cost[key];
  return true;
}

export function refund(player: PlayerState, cost: Stock): void {
  for (const key of resourceKeys) player.stock[key] += cost[key];
}

export function buildingCost(player: PlayerState, type: BuildingId): Stock {
  const bonus = civilizations[player.civilization].bonuses.find(b => b.kind === 'buildingCostDiscount' && b.building === type);
  return stock(buildings[type].cost, bonus?.kind === 'buildingCostDiscount' ? 100 - bonus.percent : 100);
}

export function unitCost(player: PlayerState, type: UnitId): Stock {
  const def = units[type];
  const bonus = civilizations[player.civilization].bonuses.find(b => b.kind === 'unitCostDiscount' && b.category === def.category);
  return stock(def.kind === 'common' ? def.cost : { food: 70, gold: 60 },
    bonus?.kind === 'unitCostDiscount' ? 100 - bonus.percent : 100);
}

export function technologyCost(player: PlayerState, type: TechnologyId): Stock {
  const bonus = civilizations[player.civilization].bonuses.find(b => b.kind === 'technologyCostDiscount');
  return stock({ food: technologies[type].age === 3 ? 150 : 75, gold: 50 },
    bonus?.kind === 'technologyCostDiscount' ? 100 - bonus.percent : 100);
}

export function unitStats(player: PlayerState, type: UnitId) {
  const def = units[type];
  const base = def.category === 'cavalry' ? units.knight : def.category === 'archer' ? units.archer : units.swordsman;
  let health = def.health ?? base.health;
  let speed = def.speedMilliTilesPerSecond ?? base.speedMilliTilesPerSecond;
  let range = def.rangeInTiles ?? (type === 'steppeArcher' ? 4 : base.rangeInTiles);
  let attack = def.attack ?? base.attack;
  const armor = { ...(def.armor ?? base.armor) };
  for (const bonus of civilizations[player.civilization].bonuses) {
    if (bonus.kind === 'unitHealth' && bonus.category === def.category) health += Math.floor(health * bonus.percent / 100);
    if (bonus.kind === 'unitSpeed' && bonus.unit === type) speed += Math.floor(speed * bonus.percent / 100);
    if (bonus.kind === 'unitRange' && bonus.unit === type && player.age >= bonus.fromAge) range += bonus.tiles;
    if (bonus.kind === 'meleeArmor' && bonus.category === def.category) armor.melee += bonus.amount;
  }
  for (const id of player.technologies) {
    const effect = technologies[id].effect;
    if (effect.kind === 'unitSpeed' && effect.unit === type) speed += Math.floor(speed * effect.percent / 100);
    if ((effect.kind === 'meleeAttack' && range === 0) || (effect.kind === 'rangedAttack' && range > 0)) attack += effect.amount;
    if (effect.kind === 'armor' && (!effect.category || effect.category === def.category)) {
      armor.melee += effect.armor.melee;
      armor.ranged += effect.armor.ranged;
    }
  }
  return { health, speed, range, attack, armor };
}

export function gatherRate(player: PlayerState, resource: Resource, farm: boolean, hunt: boolean): number {
  let rate = 100;
  for (const bonus of civilizations[player.civilization].bonuses) {
    if (bonus.kind === 'gatherRate' && bonus.resource === resource) rate += bonus.percent;
    if (bonus.kind === 'huntMeat' && hunt) rate += bonus.percent;
  }
  for (const id of player.technologies) {
    const effect = technologies[id].effect;
    if (effect.kind === 'resourceYield' && effect.resource === resource) rate += effect.percent;
    if (effect.kind === 'farmYield' && farm) rate += effect.percent;
  }
  return rate;
}
