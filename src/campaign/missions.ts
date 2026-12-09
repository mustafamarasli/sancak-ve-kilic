import type { BuildingId } from '../data/buildings';
import type { CivilizationId } from '../data/civs';
import { campaignStrings as text } from '../data/strings';
import type { UnitId } from '../data/units';
import { canPlace } from '../sim/build';
import { addBuilding, addUnit } from '../sim/entities';
import { tileCenter, type Point } from '../sim/fixed';
import { invalidateGrid, nearestWalkable } from '../sim/path';
import type { AiLevel, GameState, MapSize, MapType } from '../sim/types';
import { updateVision } from '../sim/vision';
import { createGame } from '../sim/world';
import { newProgress, type MissionProgress, type Objective, type Selector } from './objectives';

export interface MissionDefinition {
  readonly id: number;
  readonly seed: number;
  readonly mapType: MapType;
  readonly mapSize: MapSize;
  readonly opponents: readonly { civilization: CivilizationId; ai?: AiLevel }[];
  readonly objectives: readonly Objective[];
  readonly protect?: Selector;
  readonly setup?: (state: GameState) => void;
}

const townCenter: Selector = { owner: 'self', kind: 'building', types: ['townCenter'] };

function placeNear(state: GameState, owner: number, type: BuildingId, near: Point): void {
  for (let radius = 0; radius <= 6; radius++) {
    for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== radius) continue;
      const tile = { x: near.x + dx, y: near.y + dy };
      if (!canPlace(state, type, tile)) continue;
      addBuilding(state, owner, type, tile, true);
      invalidateGrid(state);
      return;
    }
  }
}

function troops(state: GameState, owner: number, types: readonly UnitId[], near: Point): void {
  types.forEach((type, index) => {
    const at = nearestWalkable(state, tileCenter(near.x - 3 + (index % 6), near.y + Math.floor(index / 6)));
    if (at) addUnit(state, owner, type, at);
  });
}

/** Ordu ve üs takviyesi: 2. görevden itibaren oyuncu hazır bir öncü kuvvetle başlar. */
function vanguard(age: 2 | 3 | 4, army: readonly UnitId[]) {
  return (state: GameState) => {
    const player = state.players[0];
    const start = state.map.starts[0];
    player.age = age;
    player.stock.wood += 175;
    player.stock.food += 200;
    placeNear(state, 0, 'barracks', { x: start.x + 3, y: start.y - 6 });
    placeNear(state, 0, 'house', { x: start.x - 5, y: start.y - 5 });
    troops(state, 0, army, { x: start.x, y: start.y + 4 });
    for (let i = 0; i < 6 && player.capacity < player.population + 5; i++) {
      placeNear(state, 0, 'house', { x: start.x - 7 + i * 3, y: start.y + 7 });
    }
  };
}

function fortify(state: GameState, owner: number, wallEvery: number): void {
  const city = state.map.starts[owner];
  for (let offset = -5; offset <= 5; offset += wallEvery) {
    const tile = { x: city.x + offset, y: city.y - 5 };
    if (canPlace(state, 'stoneWall', tile)) addBuilding(state, owner, 'stoneWall', tile, true);
  }
  placeNear(state, owner, 'watchtower', { x: city.x - 5, y: city.y - 4 });
  invalidateGrid(state);
}

function garrison(state: GameState, size: number): void {
  for (const [owner, area] of state.map.starts.entries()) {
    if (owner === 0) continue;
    troops(state, owner, Array.from({ length: size }, (_, i) => (i % 2 ? 'swordsman' : 'archer') as UnitId),
      { x: area.x, y: area.y - 4 });
  }
}

const swords = (count: number): UnitId[] => Array.from({ length: count }, () => 'swordsman');

export const missions: readonly MissionDefinition[] = [
  {
    id: 1, seed: 1299, mapType: 'forest', mapSize: 'small', opponents: [{ civilization: 'romans' }],
    protect: townCenter,
    objectives: [
      { kind: 'count', label: text.objectives.villagers, selector: { owner: 'self', kind: 'unit', types: ['villager'] }, atLeast: 20 },
      { kind: 'count', label: text.objectives.houses, selector: { owner: 'self', kind: 'building', types: ['house'], complete: true }, atLeast: 3 },
      { kind: 'count', label: text.objectives.mill, selector: { owner: 'self', kind: 'building', types: ['mill'], complete: true }, atLeast: 1 },
    ],
  },
  {
    id: 2, seed: 1326, mapType: 'plains', mapSize: 'small', opponents: [{ civilization: 'romans', ai: 'easy' }],
    setup: state => {
      vanguard(2, swords(5))(state);
      fortify(state, 1, 2);
    },
    objectives: [
      { kind: 'eliminate', label: text.objectives.takeCity, selector: { owner: 'enemy', kind: 'building', types: ['townCenter'] } },
    ],
  },
  {
    id: 3, seed: 1354, mapType: 'river', mapSize: 'small', opponents: [{ civilization: 'romans', ai: 'normal' }],
    setup: vanguard(2, swords(6)),
    protect: townCenter,
    objectives: [
      { kind: 'hold', label: text.objectives.bridgehead, area: state => tileCenter(state.map.width / 2, state.map.width / 2),
        radius: 7, seconds: 600 },
    ],
  },
  {
    id: 4, seed: 1389, mapType: 'plains', mapSize: 'small', opponents: [{ civilization: 'romans', ai: 'normal' }],
    setup: state => {
      vanguard(3, [...swords(4), 'spearman', 'spearman', 'archer', 'archer'])(state);
      garrison(state, 8);
    },
    objectives: [
      { kind: 'eliminate', label: text.objectives.defeatArmy, selector: { owner: 'enemy', military: true } },
    ],
  },
  {
    id: 5, seed: 1396, mapType: 'mountains', mapSize: 'small', opponents: [{ civilization: 'french', ai: 'hard' }],
    setup: state => {
      vanguard(3, [...swords(4), 'archer', 'archer', 'archer'])(state);
      placeNear(state, 0, 'watchtower', { x: state.map.starts[0].x + 5, y: state.map.starts[0].y + 2 });
    },
    protect: townCenter,
    objectives: [{ kind: 'survive', label: text.objectives.defend, seconds: 900 }],
  },
  {
    id: 6, seed: 1402, mapType: 'forest', mapSize: 'small', opponents: [{ civilization: 'mongols' }],
    protect: townCenter,
    objectives: [
      { kind: 'collect', label: text.objectives.economy, resources: { food: 1000, wood: 800, gold: 300 } },
    ],
  },
  {
    id: 7, seed: 1444, mapType: 'plains', mapSize: 'medium',
    opponents: [{ civilization: 'english', ai: 'normal' }, { civilization: 'french', ai: 'normal' }],
    setup: state => {
      vanguard(3, [...swords(4), 'spearman', 'spearman', 'archer', 'archer', 'archer', 'archer'])(state);
      garrison(state, 8);
    },
    objectives: [
      { kind: 'eliminate', label: text.objectives.twoArmies, selector: { owner: 'enemy', military: true } },
    ],
  },
  {
    id: 8, seed: 1453, mapType: 'plains', mapSize: 'medium', opponents: [{ civilization: 'romans', ai: 'normal' }],
    setup: state => {
      vanguard(4, ['batteringRam', 'batteringRam', 'batteringRam', 'knight', 'knight', 'knight', 'knight', 'knight'])(state);
      fortify(state, 1, 1);
    },
    objectives: [
      { kind: 'eliminate', label: text.objectives.walls, selector: { owner: 'enemy', kind: 'building', types: ['stoneWall'] } },
      { kind: 'eliminate', label: text.objectives.center, selector: { owner: 'enemy', kind: 'building', types: ['townCenter'] } },
    ],
  },
];

export function mission(id: number): MissionDefinition {
  const found = missions.find(item => item.id === id);
  if (!found) throw new RangeError('Unknown campaign mission');
  return found;
}

/** Sabit tohumlu görev haritası: aynı görev her açılışta aynı başlar. */
export function startMission(id: number): { state: GameState; progress: MissionProgress } {
  const definition = mission(id);
  const state = createGame({
    seed: definition.seed, mapType: definition.mapType, mapSize: definition.mapSize,
    players: [{ civilization: 'ottomans', team: 0 }, ...definition.opponents.map(opponent => ({ ...opponent, team: 1 }))],
  });
  definition.setup?.(state);
  invalidateGrid(state);
  updateVision(state);
  return { state, progress: newProgress(id, state, definition.objectives) };
}
