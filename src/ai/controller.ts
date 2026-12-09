import { ageAdvances } from '../data/ages';
import { buildings, type BuildingId } from '../data/buildings';
import { units, type UnitId } from '../data/units';
import { canPlace } from '../sim/build';
import { walkable } from '../sim/path';
import { isEnemy } from '../sim/combat';
import { isComplete, isOwned } from '../sim/entities';
import { FP, squaredDistance, type Point } from '../sim/fixed';
import { harvestable } from '../sim/gather';
import { availableUnits } from '../sim/produce';
import { buildingCost, canAfford, stock, unitCost } from '../sim/stats';
import type { AiLevel, BuildingEntity, Command, GameState, Owned, UnitEntity } from '../sim/types';
import { visible } from '../sim/vision';

const intervals: Record<AiLevel, number> = { easy: 40, normal: 20, hard: 10, expert: 5 };
const manpower: Record<AiLevel, number> = { easy: 15, normal: 20, hard: 25, expert: 30 };
const waveSize: Record<AiLevel, number> = { easy: 5, normal: 6, hard: 8, expert: 9 };
const foodPriority: Record<AiLevel, number> = { easy: 6, normal: 8, hard: 10, expert: 12 };

function closest<T extends Point>(origin: Point, options: readonly T[]): T | undefined {
  let best: T | undefined;
  let distance = Infinity;
  for (const option of options) {
    const next = squaredDistance(origin, option);
    if (next >= distance) continue;
    best = option;
    distance = next;
  }
  return best;
}

function frontier(state: GameState, owner: number, home: Point, from: Point, count: number): Point[] {
  const size = state.map.width;
  const vision = state.players[owner].vision;
  for (const hidden of [0, 1]) {
    const options: { at: Point; score: number }[] = [];
    for (let y = 4; y < size; y += 8) for (let x = 4; x < size; x += 8) {
      const tile = state.map.terrain[y * size + x];
      if (vision[y * size + x] > hidden || tile === 1 || tile === 2) continue;
      const at = { x: x * FP + 500, y: y * FP + 500 };
      options.push({ at, score: squaredDistance(from, at) - Math.floor(squaredDistance(home, at) / 4) });
    }
    if (options.length) return options.sort((a, b) => a.score - b.score).slice(0, count).map(option => option.at);
  }
  return [];
}

function explore(state: GameState, owner: number, home: Point, from: Point): Point | undefined {
  return frontier(state, owner, home, from, 1)[0];
}

function spaced(state: GameState, building: BuildingId, tile: Point): boolean {
  if (!canPlace(state, building, tile)) return false;
  const size = buildings[building].sizeInTiles;
  for (let y = tile.y - 1; y <= tile.y + size; y++) {
    for (let x = tile.x - 1; x <= tile.x + size; x++) {
      const rim = x < tile.x || y < tile.y || x >= tile.x + size || y >= tile.y + size;
      if (rim && !walkable(state, x, y)) return false;
    }
  }
  return true;
}

function openTile(state: GameState, building: BuildingId, origin: Point, from = 4, to = 20): Point | undefined {
  const cx = Math.floor(origin.x / FP);
  const cy = Math.floor(origin.y / FP);
  for (let radius = from; radius <= to; radius++) {
    for (let i = -radius; i <= radius; i++) {
      const rim = [{ x: cx + i, y: cy + radius }, { x: cx + radius, y: cy + i },
        { x: cx + i, y: cy - radius }, { x: cx - radius, y: cy + i }];
      const at = rim.find(tile => spaced(state, building, tile));
      if (at) return at;
    }
  }
}

type Gathered = 'food' | 'wood' | 'gold' | 'stone';
const camps: Partial<Record<Gathered, BuildingId>> = { wood: 'lumberCamp', gold: 'miningCamp', stone: 'miningCamp' };

export class AiController {
  constructor(readonly playerId: number, readonly level: AiLevel) {}

  think(state: GameState): Command[] {
    const owner = this.playerId;
    if ((state.tick + owner) % intervals[this.level] || state.winner !== null) return [];
    const player = state.players[owner];
    const ours = state.entities.filter((entity): entity is Owned => isOwned(entity) && entity.owner === owner);
    const buildingsHere = ours.filter((entity): entity is BuildingEntity => entity.kind === 'building');
    const center = buildingsHere.find(entity => entity.type === 'townCenter' && isComplete(entity));
    const workers = ours.filter((entity): entity is UnitEntity => entity.kind === 'unit' && entity.type === 'villager');
    const army = ours.filter((entity): entity is UnitEntity => entity.kind === 'unit' && entity.type !== 'villager');
    const home = center ?? buildingsHere[0] ?? workers[0] ?? army[0];
    if (!home) return [];
    const commands: Command[] = [];
    const enemies = state.entities.filter((entity): entity is Owned => isOwned(entity)
      && isEnemy(state, owner, entity) && visible(state, owner, entity));
    const threat = closest(home, enemies.filter(entity => squaredDistance(entity, home) < (12 * FP) ** 2));

    const scout = army.find(entity => entity.type === 'scoutCavalry');
    const fighters = army.filter(entity => entity !== scout);
    const idleArmy = fighters.filter(entity => !entity.order || entity.order.kind === 'move');
    const eligible = workers.length >= 15 && player.age >= 2 && fighters.length >= waveSize[this.level];
    const late = state.tick > 13 * 60 * 20;
    const armyPoint = idleArmy[0] ?? army[0];
    if (armyPoint && (threat || eligible || (late && fighters.length > 0) || !center)) {
      const targets = enemies.filter(entity => entity.kind === 'building' || entity.type !== 'scoutCavalry');
      const target = threat ?? closest(armyPoint, targets.length ? targets : enemies);
      const ids = (threat && idleArmy.length === 0 ? fighters : idleArmy).map(entity => entity.id);
      if (target && ids.length) {
        commands.push({ player: owner, type: 'attack', units: ids, target: target.id });
      } else {
        const sightings = Object.values(player.sightings);
        const known = closest(armyPoint, sightings.filter(sighting => sighting.building));
        const at = known ?? closest(armyPoint, sightings);
        const idle = idleArmy.filter(unit => !unit.order);
        if (known || sightings.length) {
          if (at && idle.length) commands.push({ player: owner, type: 'move', units: idle.map(unit => unit.id), at });
        } else if (idle.length) {
          const groups = Math.min(4, Math.ceil(idle.length / 5));
          const goals = frontier(state, owner, home, armyPoint, groups);
          goals.forEach((goal, index) => {
            const ids = idle.filter((_, i) => i % goals.length === index).map(unit => unit.id);
            if (ids.length) commands.push({ player: owner, type: 'move', units: ids, at: goal });
          });
        }
      }
    }
    if (scout && !scout.order) {
      const at = explore(state, owner, home, scout)
        ?? closest(scout, Object.values(player.sightings).filter(sighting => !visible(state, owner, sighting)));
      if (at) commands.push({ player: owner, type: 'move', units: [scout.id], at });
    }

    const busy = new Set<number>();
    const stuck = (unit: UnitEntity) => unit.path.length === 0 && unit.retryPathAt > state.tick;
    for (const worker of workers) {
      if (!worker.order || worker.order.kind === 'move' || !stuck(worker)) continue;
      const target = 'target' in worker.order ? ours.find(entity => entity.id === (worker.order as { target: number }).target) : undefined;
      if (target?.kind === 'building' && !isComplete(target) && !busy.has(target.id)) {
        commands.push({ player: owner, type: 'delete', units: [target.id] });
        busy.add(target.id);
      }
      commands.push({ player: owner, type: 'stop', units: [worker.id] });
      busy.add(worker.id);
    }

    const sources = state.entities.filter(entity => harvestable(entity, owner)
      && (entity.kind === 'building' || player.vision[Math.floor(entity.y / FP) * state.map.width + Math.floor(entity.x / FP)] > 0));
    const assignments = new Map<number, number>();
    const totals: Record<Gathered, number> = { food: 0, wood: 0, gold: 0, stone: 0 };
    const gatherers: Record<Gathered, UnitEntity[]> = { food: [], wood: [], gold: [], stone: [] };
    for (const worker of workers) {
      if (worker.order?.kind !== 'gather' || busy.has(worker.id)) continue;
      totals[worker.order.resource]++;
      gatherers[worker.order.resource].push(worker);
      const id = worker.order.target;
      assignments.set(id, (assignments.get(id) ?? 0) + 1);
    }
    const share = Math.ceil(workers.length / 4);
    const desire: Record<Gathered, number> = {
      food: foodPriority[this.level], wood: Math.max(3, Math.ceil(workers.length / 3)),
      gold: player.age >= 2 ? share : 1, stone: workers.length >= 20 ? 2 : 0,
    };
    for (const resource of Object.keys(desire) as Gathered[]) {
      if (player.stock[resource] > 1200) desire[resource] = Math.floor(desire[resource] / 3);
    }
    const order: Gathered[] = ['food', 'wood', 'gold', 'stone'];
    const fill = (resource: Gathered) => desire[resource] ? totals[resource] / desire[resource] : Infinity;
    const ranked = () => [...order].sort((a, b) => fill(a) - fill(b));

    const depots = (resource: Gathered) => buildingsHere.filter(entity => isComplete(entity)
      && buildings[entity.type].dropOff?.includes(resource));
    const remote = (resource: Gathered): Point | undefined => {
      const drops = depots(resource);
      const worked = gatherers[resource].map(worker => sources.find(entity => entity.id === (worker.order as { target: number }).target))
        .filter((entity): entity is NonNullable<typeof entity> => !!entity && entity.kind === 'resource');
      const pending = worked.length ? worked : resource === 'food' ? []
        : sources.filter(entity => harvestable(entity, owner) === resource && entity.kind === 'resource');
      const target = closest(home, pending);
      if (!target) return undefined;
      const near = drops.some(drop => squaredDistance(drop, target) < (8 * FP) ** 2);
      return near ? undefined : target;
    };

    const count = (type: BuildingId) => buildingsHere.filter(entity => entity.type === type).length;
    const plan = (type: BuildingId, origin: Point = home, from = 4): boolean => {
      if (player.age < buildings[type].age || !canAfford(player, buildingCost(player, type))) return false;
      const worker = closest(origin, workers.filter(unit => !busy.has(unit.id) && (!unit.order || unit.order.kind === 'gather')));
      if (!worker) return false;
      const tile = openTile(state, type, origin, from);
      if (!tile) return false;
      busy.add(worker.id);
      commands.push({ player: owner, type: 'build', units: [worker.id], building: type, tile });
      return true;
    };
    const campFor = (resource: Gathered, minimum: number): boolean => {
      const camp = camps[resource];
      if (!camp || totals[resource] + (resource === 'wood' ? 1 : 0) < minimum) return false;
      if (count(camp) >= 2 + Math.floor(workers.length / 8)) return false;
      const at = remote(resource);
      return !!at && plan(camp, at, 2);
    };
    const foundations = buildingsHere.filter(entity => !isComplete(entity) && !busy.has(entity.id));
    const activeBuild = foundations.some(entity => workers.some(worker =>
      (worker.order?.kind === 'build' || worker.order?.kind === 'repair') && worker.order.target === entity.id));
    const helper = workers.find(worker => !busy.has(worker.id) && worker.order?.kind !== 'build' && worker.order?.kind !== 'repair');
    if (foundations.length && !activeBuild && helper) {
      commands.push({ player: owner, type: 'repair', target: foundations[0].id, units: [helper.id] });
      busy.add(helper.id);
    }
    const using = (type: BuildingId) => count(type) > 0;
    if (!activeBuild && !foundations.length) {
      if (!using('townCenter')) plan('townCenter');
      else if (player.capacity - player.population < 3 + (workers.length >> 3) && player.capacity < 200) plan('house');
      else if (workers.length >= 5 && !using('barracks')) plan('barracks');
      else if (campFor('wood', 3)) { /* lumber camp beside the worked trees */ }
      else if (workers.length >= 8 && !using('mill')) plan('mill');
      else if (workers.length >= 12 && (campFor('gold', 1) || campFor('stone', 1))) { /* mining camp */ }
      else if (player.age >= 2 && this.level !== 'easy' && workers.length >= 15 && !using('stable')) plan('stable');
      else if (player.age >= 3 && this.level === 'expert' && !using('siegeWorkshop')) plan('siegeWorkshop');
      else if (workers.length >= 10 && count('farm') < (this.level === 'easy' ? 5 : 10)) plan('farm');
      else if (player.age >= 3 && this.level !== 'easy' && count('barracks') < 2) plan('barracks');
      else if (player.age >= 2 && this.level !== 'easy' && !using('watchtower')) plan('watchtower');
    }

    const free = workers.filter(worker => !busy.has(worker.id) && !worker.order);
    for (const resource of order) {
      const pool = gatherers[resource];
      if (player.stock[resource] < 1000 || totals[resource] <= desire[resource] + 1) continue;
      const needy = ranked()[0];
      if (needy === resource || fill(needy) >= 1) continue;
      for (const worker of pool.slice(-2)) {
        totals[resource]--;
        const id = (worker.order as { target: number }).target;
        assignments.set(id, (assignments.get(id) ?? 1) - 1);
        free.push(worker);
      }
    }
    let scouted = false;
    for (const worker of free) {
      let placed = false;
      for (const resource of ranked()) {
        const deposit = closest(worker, sources.filter(entity => harvestable(entity, owner) === resource
          && (assignments.get(entity.id) ?? 0) < (entity.kind === 'building' ? 1 : 7)));
        if (!deposit) continue;
        commands.push({ player: owner, type: 'gather', units: [worker.id], target: deposit.id });
        assignments.set(deposit.id, (assignments.get(deposit.id) ?? 0) + 1);
        totals[resource]++;
        placed = true;
        break;
      }
      if (placed || scouted || worker.order) continue;
      const at = explore(state, owner, home, worker);
      if (at) commands.push({ player: owner, type: 'move', units: [worker.id], at });
      scouted = true;
    }
    // Gereken bir hammaddenin bilinen kaynağı kalmadıysa bir köylü yeni kaynak aramaya çıkar.
    const lacking = order.some(resource => desire[resource] > 0
      && !sources.some(entity => harvestable(entity, owner) === resource));
    const exploring = scouted || workers.some(worker => worker.order?.kind === 'move') || scout?.order?.kind === 'move';
    if (lacking && !exploring) {
      const donor = ranked().at(-1)!;
      const explorer = gatherers[donor].at(-1) ?? free.find(worker => !worker.order);
      const at = explorer && explore(state, owner, home, explorer);
      if (explorer && at) commands.push({ player: owner, type: 'move', units: [explorer.id], at });
    }

    const nextAge = player.age < 4 ? ageAdvances[(player.age + 1) as 2 | 3 | 4] : undefined;
    const saveForAge = player.age === 1 ? workers.length >= 8
      : player.age === 2 && this.level !== 'easy' && workers.length >= 15;
    if (center && center.queue.length === 0) {
      if (nextAge && saveForAge && canAfford(player, stock(nextAge.cost))) {
        commands.push({ player: owner, type: 'ageUp', building: center.id });
      } else if (workers.length < manpower[this.level]
        && (!saveForAge || workers.length < (player.age === 1 ? 12 : 18) || player.stock.food > 250)
        && player.population < player.capacity) {
        commands.push({ player: owner, type: 'produce', building: center.id, unit: 'villager' });
      }
    }
    if (player.age >= 2 && workers.length >= 8 && player.population < player.capacity
      && fighters.length < (this.level === 'easy' ? 12 : this.level === 'normal' ? 24 : 38)) {
      for (const factory of buildingsHere) {
        if (!isComplete(factory) || factory.queue.length || factory === center) continue;
        const preference: UnitId[] = this.level === 'easy' ? ['spearman', 'swordsman']
          : ['batteringRam', 'knight', 'swordsman', 'spearman', 'archer', 'scoutCavalry'];
        const options = availableUnits(player, factory);
        const unit = preference.find(id => options.includes(id) && canAfford(player, unitCost(player, id))
          && (!saveForAge || (units[id].category === 'siege' || player.stock.food > 225)));
        if (unit) commands.push({ player: owner, type: 'produce', building: factory.id, unit });
      }
    }
    return commands;
  }
}

export function aiControllers(state: GameState): AiController[] {
  return state.players.flatMap(player => player.ai ? [new AiController(player.id, player.ai)] : []);
}
