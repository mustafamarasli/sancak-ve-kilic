import { ageAdvances } from '../data/ages';
import { buildings, type BuildingId } from '../data/buildings';
import { dataStrings, strings } from '../data/strings';
import { technologies, type TechnologyId } from '../data/techs';
import type { UnitId } from '../data/units';
import { isComplete } from '../sim/entities';
import { availableUnits } from '../sim/produce';
import { buildingCost, canAfford, stock, technologyCost, unitCost } from '../sim/stats';
import type { BuildingEntity, Command, GameState, Stock, UnitEntity } from '../sim/types';

export type PanelAction =
  | { kind: 'command'; label: string; cost?: Stock; enabled: boolean; command: Command }
  | { kind: 'place'; label: string; cost: Stock; enabled: boolean; building: BuildingId }
  | { kind: 'patrol' | 'next'; label: string; enabled: boolean };

export const PANEL_SLOTS = 9;
const buildOrder: BuildingId[] = ['house', 'farm', 'mill', 'lumberCamp', 'miningCamp', 'barracks', 'archeryRange',
  'stable', 'blacksmith', 'watchtower', 'stoneWall', 'siegeWorkshop', 'fortress', 'townCenter'];

function page(actions: PanelAction[], index: number): PanelAction[] {
  if (actions.length <= PANEL_SLOTS) return actions;
  const size = PANEL_SLOTS - 1;
  const pages = Math.ceil(actions.length / size);
  const start = (index % pages) * size;
  return [...actions.slice(start, start + size), { kind: 'next', label: strings.commands.next, enabled: true }];
}

/** Seçime göre 3×3 komut paneli: köylü → inşa, bina → üretim/araştırma/çağ, asker → dur/devriye/sil. */
export function panelActions(state: GameState, owner: number, selected: ReadonlySet<number>, pageIndex = 0): PanelAction[] {
  const player = state.players[owner];
  const mine = state.entities.filter(entity => selected.has(entity.id) && entity.kind !== 'resource'
    && entity.owner === owner && entity.health > 0) as (UnitEntity | BuildingEntity)[];
  if (!mine.length) return [];
  const units = mine.filter((entity): entity is UnitEntity => entity.kind === 'unit');
  if (units.length && units.every(unit => unit.type === 'villager')) {
    const actions: PanelAction[] = buildOrder.filter(id => player.age >= buildings[id].age).map(id => {
      const cost = buildingCost(player, id);
      return { kind: 'place', label: dataStrings.buildings[id], cost, enabled: canAfford(player, cost), building: id };
    });
    return page([...actions, { kind: 'command', label: strings.commands.stop, enabled: true,
      command: { player: owner, type: 'stop', units: units.map(unit => unit.id) } }], pageIndex);
  }
  if (units.length) {
    const ids = units.map(unit => unit.id);
    return [
      { kind: 'command', label: strings.commands.stop, enabled: true, command: { player: owner, type: 'stop', units: ids } },
      { kind: 'patrol', label: strings.commands.patrol, enabled: true },
      { kind: 'command', label: strings.commands.remove, enabled: true, command: { player: owner, type: 'delete', units: ids } },
    ];
  }
  const building = mine[0] as BuildingEntity;
  if (!isComplete(building)) return [];
  const actions: PanelAction[] = availableUnits(player, building).map((unit: UnitId) => {
    const cost = unitCost(player, unit);
    return { kind: 'command', label: dataStrings.units[unit], cost, enabled: canAfford(player, cost) && building.queue.length < 5,
      command: { player: owner, type: 'produce', building: building.id, unit } };
  });
  for (const id of Object.keys(technologies) as TechnologyId[]) {
    const tech = technologies[id];
    if (tech.researchedAt !== building.type || player.age < tech.age || player.technologies.includes(id)) continue;
    const cost = technologyCost(player, id);
    actions.push({ kind: 'command', label: dataStrings.technologies[id], cost, enabled: canAfford(player, cost),
      command: { player: owner, type: 'research', building: building.id, technology: id } });
  }
  if (building.type === 'townCenter' && player.age < 4) {
    const cost = stock(ageAdvances[(player.age + 1) as 2 | 3 | 4].cost);
    actions.push({ kind: 'command', label: `${strings.commands.ageUp}: ${dataStrings.ages[(player.age + 1) as 2 | 3 | 4]}`,
      cost, enabled: canAfford(player, cost), command: { player: owner, type: 'ageUp', building: building.id } });
  }
  return page(actions, pageIndex);
}
