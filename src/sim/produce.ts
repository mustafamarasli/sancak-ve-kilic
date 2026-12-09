import { ageAdvances } from '../data/ages';
import { civilizations } from '../data/civs';
import { technologies } from '../data/techs';
import { units, type UnitId } from '../data/units';
import { addUnit, isComplete, setOrder } from './entities';
import { TICKS_PER_SECOND } from './fixed';
import { approach } from './movement';
import { pay, refund, stock, technologyCost, unitCost } from './stats';
import type { BuildingEntity, Command, GameState, PlayerState, QueueItem } from './types';

export function availableUnits(player: PlayerState, building: BuildingEntity): UnitId[] {
  return (Object.keys(units) as UnitId[]).filter(id => {
    const def = units[id];
    return def.trainedAt === building.type && (def.kind === 'common'
      ? player.age >= def.age
      : player.age >= 3 && civilizations[player.civilization].uniqueUnit === id);
  });
}

export function orderProduction(
  state: GameState, player: PlayerState, building: BuildingEntity,
  command: Extract<Command, { building: number }>,
): void {
  if (!isComplete(building)) return;
  if (command.type === 'setRally') {
    building.rally = { ...command.at };
    return;
  }
  if (command.type === 'cancelProduce') {
    if (!Number.isInteger(command.index) || command.index < 0 || command.index >= building.queue.length) return;
    const [item] = building.queue.splice(command.index, 1);
    refund(player, item.cost);
    return;
  }
  if (building.queue.length >= 5) return;
  let item: QueueItem;
  if (command.type === 'produce') {
    if (!availableUnits(player, building).includes(command.unit)) return;
    const seconds = command.unit === 'villager' ? 12 : units[command.unit].category === 'siege' ? 32 : 20;
    item = { kind: 'unit', type: command.unit, remaining: seconds * TICKS_PER_SECOND,
      total: seconds * TICKS_PER_SECOND, cost: unitCost(player, command.unit) };
  } else if (command.type === 'ageUp') {
    if (building.type !== 'townCenter' || player.age === 4 || state.entities.some(entity => entity.kind === 'building'
      && entity.owner === player.id && entity.queue.some(job => job.kind === 'age'))) return;
    const age = (player.age + 1) as 2 | 3 | 4;
    const { cost, durationSeconds } = ageAdvances[age];
    item = { kind: 'age', age, remaining: durationSeconds * TICKS_PER_SECOND, total: durationSeconds * TICKS_PER_SECOND,
      cost: stock(cost) };
  } else {
    if (!Object.hasOwn(technologies, command.technology)) return;
    const definition = technologies[command.technology];
    if (definition.researchedAt !== building.type || player.age < definition.age
      || player.technologies.includes(command.technology) || state.entities.some(entity => entity.kind === 'building'
        && entity.owner === player.id && entity.queue.some(job => job.kind === 'research'
          && job.technology === command.technology))) return;
    item = { kind: 'research', technology: command.technology, remaining: 30 * TICKS_PER_SECOND,
      total: 30 * TICKS_PER_SECOND, cost: technologyCost(player, command.technology) };
  }
  if (pay(player, item.cost)) building.queue.push(item);
}

export function produce(state: GameState, building: BuildingEntity): void {
  const next = building.queue[0];
  if (!next || !isComplete(building)) return;
  const player = state.players[building.owner];
  if (next.kind === 'unit' && player.population >= Math.min(200, player.capacity)) return;
  next.remaining--;
  if (next.remaining > 0) return;
  if (next.kind === 'unit') {
    const at = approach(state, { x: building.x, y: building.y + 10000 }, building);
    if (at === building) {
      next.remaining = 0;
      return;
    }
    const unit = addUnit(state, building.owner, next.type, at);
    player.produced++;
    if (building.rally) setOrder(unit, { kind: 'move', at: { ...building.rally } });
  } else if (next.kind === 'age') {
    player.age = next.age;
  } else {
    player.technologies.push(next.technology);
  }
  building.queue.shift();
}
