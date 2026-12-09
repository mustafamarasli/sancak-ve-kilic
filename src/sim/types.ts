import type { Age } from '../data/ages';
import type { BuildingId } from '../data/buildings';
import type { CivilizationId } from '../data/civs';
import type { Resource } from '../data/resources';
import type { TechnologyId } from '../data/techs';
import type { UnitId } from '../data/units';
import type { Point } from './fixed';

export type MapType = 'plains' | 'forest' | 'river' | 'mountains' | 'island';
export type MapSize = 'small' | 'medium' | 'large';
export type AiLevel = 'easy' | 'normal' | 'hard' | 'expert';
export type Terrain = 0 | 1 | 2 | 3;
export type ResourceKind = 'tree' | 'berries' | 'gold' | 'stone' | 'deer';
export type Stock = Record<Resource, number>;

export interface PlayerConfig {
  civilization: CivilizationId;
  team: number;
  ai?: AiLevel;
}

export interface GameConfig {
  seed: number;
  mapType: MapType;
  mapSize: MapSize;
  players: readonly PlayerConfig[];
}

export interface GameMap {
  width: number;
  terrain: Terrain[];
  starts: Point[];
  deposits: (Point & { kind: ResourceKind; amount: number })[];
}

export interface PlayerState extends PlayerConfig {
  id: number;
  age: Age;
  stock: Stock;
  collected: Stock;
  produced: number;
  population: number;
  capacity: number;
  technologies: TechnologyId[];
  vision: Uint8Array;
  sightings: Record<number, Point & { building: boolean; tick: number }>;
}

interface OwnedEntity extends Point {
  id: number;
  owner: number;
  health: number;
  maxHealth: number;
  cooldown: number;
}

export type UnitOrder =
  | { kind: 'move'; at: Point }
  | { kind: 'patrol'; from: Point; to: Point; returning: boolean }
  | { kind: 'attack'; target: number }
  | { kind: 'gather'; target: number; resource: Resource }
  | { kind: 'build' | 'repair'; target: number };

export interface UnitEntity extends OwnedEntity {
  kind: 'unit';
  type: UnitId;
  order: UnitOrder | null;
  path: Point[];
  pathGoal: number;
  retryPathAt: number;
  carried: { resource: Resource; amount: number } | null;
  gatherProgress: number;
}

export type QueueItem =
  | { kind: 'unit'; type: UnitId; remaining: number; total: number; cost: Stock }
  | { kind: 'age'; age: Exclude<Age, 1>; remaining: number; total: number; cost: Stock }
  | { kind: 'research'; technology: TechnologyId; remaining: number; total: number; cost: Stock };

export interface BuildingEntity extends OwnedEntity {
  kind: 'building';
  type: BuildingId;
  tile: Point;
  progress: number;
  required: number;
  queue: QueueItem[];
  rally: Point | null;
}

export interface ResourceEntity extends Point {
  id: number;
  kind: 'resource';
  type: ResourceKind;
  amount: number;
}

export type Entity = UnitEntity | BuildingEntity | ResourceEntity;
export type Owned = UnitEntity | BuildingEntity;

export interface Projectile {
  id: number;
  source: number;
  owner: number;
  target: number;
  impact: Point;
  ticks: number;
  attack: number;
  bonus: number;
  shots: number;
  area: boolean;
}

interface EntityCommand {
  player: number;
  units: number[];
}

export type Command =
  | (EntityCommand & { type: 'move' | 'patrol'; at: Point })
  | (EntityCommand & { type: 'attack' | 'gather' | 'repair'; target: number })
  | (EntityCommand & { type: 'build'; building: BuildingId; tile: Point })
  | (EntityCommand & { type: 'stop' | 'delete' })
  | { player: number; type: 'produce'; building: number; unit: UnitId }
  | { player: number; type: 'cancelProduce'; building: number; index: number }
  | { player: number; type: 'research'; building: number; technology: TechnologyId }
  | { player: number; type: 'ageUp'; building: number }
  | { player: number; type: 'setRally'; building: number; at: Point };

export interface GameState {
  config: GameConfig;
  tick: number;
  rng: number;
  nextId: number;
  map: GameMap;
  players: PlayerState[];
  entities: Entity[];
  projectiles: Projectile[];
  winner: number | null;
}
