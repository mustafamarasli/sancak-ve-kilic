import type { BuildingId } from '../data/buildings';
import type { Resource } from '../data/resources';
import type { UnitId } from '../data/units';
import { isComplete } from '../sim/entities';
import { FP, squaredDistance, TICKS_PER_SECOND, type Point } from '../sim/fixed';
import type { BuildingEntity, GameState, UnitEntity } from '../sim/types';

export const PLAYER = 0;

/** Hangi varlıkların sayılacağı: kendi ya da düşman; birim/bina; tür listesi; yalnız askerler. */
export interface Selector {
  readonly owner: 'self' | 'enemy';
  readonly kind?: 'unit' | 'building';
  readonly types?: readonly (UnitId | BuildingId)[];
  readonly military?: boolean;
  readonly complete?: boolean;
}

export type Objective =
  | { readonly kind: 'count'; readonly label: string; readonly selector: Selector; readonly atLeast: number }
  | { readonly kind: 'eliminate'; readonly label: string; readonly selector: Selector }
  | { readonly kind: 'hold'; readonly label: string; readonly area: (state: GameState) => Point; readonly radius: number; readonly seconds: number }
  | { readonly kind: 'survive'; readonly label: string; readonly seconds: number }
  | { readonly kind: 'collect'; readonly label: string; readonly resources: Partial<Record<Resource, number>> };

/** Kayda yazılan görev ilerlemesi (yalnız düz veri). */
export interface MissionProgress {
  id: number;
  start: number;
  held: number[];
  done: boolean[];
}

export interface ObjectiveStatus {
  label: string;
  done: boolean;
  detail: string;
}

export interface MissionStatus {
  result: 'active' | 'won' | 'lost';
  objectives: ObjectiveStatus[];
}

type Owned = UnitEntity | BuildingEntity;

export function matching(state: GameState, selector: Selector): Owned[] {
  const team = state.players[PLAYER].team;
  return state.entities.filter((entity): entity is Owned => {
    if (entity.kind === 'resource' || entity.health <= 0) return false;
    const mine = entity.owner === PLAYER;
    if (selector.owner === 'self' ? !mine : state.players[entity.owner].team === team) return false;
    if (selector.kind && entity.kind !== selector.kind) return false;
    if (selector.types && !selector.types.includes(entity.type)) return false;
    if (selector.military && (entity.kind !== 'unit' || entity.type === 'villager')) return false;
    if (selector.complete && entity.kind === 'building' && !isComplete(entity)) return false;
    return true;
  });
}

export function newProgress(id: number, state: GameState, objectives: readonly Objective[]): MissionProgress {
  return { id, start: state.tick, held: objectives.map(() => 0), done: objectives.map(() => false) };
}

function clock(ticks: number): string {
  const seconds = Math.max(0, Math.ceil(ticks / TICKS_PER_SECOND));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * Her tick bir kez çağrılır: tetikleyicileri işler, tamamlanan hedefi kilitler.
 * Tüm hedefler tamamsa zafer; korunan varlık yok olduysa ya da maç kaybedildiyse yenilgi.
 */
export function evaluate(state: GameState, objectives: readonly Objective[], progress: MissionProgress,
  protect?: Selector): MissionStatus {
  const team = state.players[PLAYER].team;
  const statuses = objectives.map((objective, index): ObjectiveStatus => {
    let detail = '';
    let met = false;
    if (objective.kind === 'count') {
      const count = matching(state, objective.selector).length;
      met = count >= objective.atLeast;
      detail = `${Math.min(count, objective.atLeast)}/${objective.atLeast}`;
    } else if (objective.kind === 'eliminate') {
      const left = matching(state, objective.selector).length;
      met = left === 0;
      detail = String(left);
    } else if (objective.kind === 'hold') {
      const center = objective.area(state);
      const near = (entity: Point) => squaredDistance(entity, center) < (objective.radius * FP) ** 2;
      const ours = matching(state, { owner: 'self', kind: 'unit' }).some(near);
      const theirs = matching(state, { owner: 'enemy', kind: 'unit' }).some(near);
      if (!progress.done[index]) progress.held[index] = ours && !theirs ? progress.held[index] + 1 : 0;
      met = progress.held[index] >= objective.seconds * TICKS_PER_SECOND;
      detail = clock(objective.seconds * TICKS_PER_SECOND - progress.held[index]);
    } else if (objective.kind === 'survive') {
      const elapsed = state.tick - progress.start;
      met = elapsed >= objective.seconds * TICKS_PER_SECOND;
      detail = clock(objective.seconds * TICKS_PER_SECOND - elapsed);
    } else {
      const collected = state.players[PLAYER].collected;
      const entries = Object.entries(objective.resources) as [Resource, number][];
      met = entries.every(([key, amount]) => collected[key] >= amount);
      detail = entries.map(([key, amount]) => `${Math.min(collected[key], amount)}/${amount}`).join(' · ');
    }
    if (met) progress.done[index] = true;
    return { label: objective.label, done: progress.done[index], detail };
  });
  const lost = (state.winner !== null && state.winner !== team)
    || (protect !== undefined && matching(state, protect).length === 0);
  const result = lost ? 'lost' : statuses.every(status => status.done) ? 'won' : 'active';
  return { result, objectives: statuses };
}
