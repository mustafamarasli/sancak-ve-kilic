import { isComplete, isOwned } from '../sim/entities';
import type { Point } from '../sim/fixed';
import { harvestable } from '../sim/gather';
import type { Command, Entity, GameState, UnitEntity } from '../sim/types';
import { visible } from '../sim/vision';

export type TapIntent =
  | { kind: 'select'; ids: number[] }
  | { kind: 'command'; command: Command; at: Point };

export interface Pick {
  entity?: number;
  at?: Point;
}

function find(state: GameState, id: number | undefined): Entity | undefined {
  return id === undefined ? undefined : state.entities.find(entity => entity.id === id);
}

/** Tek dokunuşun anlamı (AC-12): kendi varlığını seçer, boş yere yürütür, düşmana saldırtır. */
export function tapIntent(state: GameState, owner: number, selected: ReadonlySet<number>, pick: Pick): TapIntent | null {
  const team = state.players[owner].team;
  const chosen = state.entities.filter(entity => selected.has(entity.id) && isOwned(entity)
    && entity.owner === owner && entity.health > 0);
  const units = chosen.filter((entity): entity is UnitEntity => entity.kind === 'unit');
  const villagers = units.filter(unit => unit.type === 'villager').map(unit => unit.id);
  const ids = units.map(unit => unit.id);
  const target = find(state, pick.entity);

  if (target && target.kind !== 'resource') {
    if (state.players[target.owner].team !== team) {
      if (!ids.length || !visible(state, owner, target)) return null;
      return { kind: 'command', command: { player: owner, type: 'attack', units: ids, target: target.id }, at: target };
    }
    if (target.owner === owner && target.kind === 'building' && villagers.length) {
      if (harvestable(target, owner) === 'food') {
        return { kind: 'command', command: { player: owner, type: 'gather', units: villagers, target: target.id }, at: target };
      }
      if (!isComplete(target) || target.health < target.maxHealth) {
        return { kind: 'command', command: { player: owner, type: 'repair', units: villagers, target: target.id }, at: target };
      }
    }
    return target.owner === owner ? { kind: 'select', ids: [target.id] } : null;
  }
  if (target?.kind === 'resource' && visible(state, owner, target)) {
    if (villagers.length) {
      return { kind: 'command', command: { player: owner, type: 'gather', units: villagers, target: target.id }, at: target };
    }
    if (ids.length) return { kind: 'command', command: { player: owner, type: 'move', units: ids, at: { x: target.x, y: target.y } }, at: target };
  }
  if (!pick.at) return null;
  if (ids.length) return { kind: 'command', command: { player: owner, type: 'move', units: ids, at: pick.at }, at: pick.at };
  const building = chosen.find(entity => entity.kind === 'building' && isComplete(entity));
  if (building && chosen.length === 1) {
    return { kind: 'command', command: { player: owner, type: 'setRally', building: building.id, at: pick.at }, at: pick.at };
  }
  return chosen.length ? { kind: 'select', ids: [] } : null;
}

/** Kutu seçimi: ekran dikdörtgeni içindeki kendi birimleri; asker varsa köylüler dışarıda kalır. */
export function boxIntent(state: GameState, owner: number, inside: (at: Point) => boolean): number[] {
  const units = state.entities.filter((entity): entity is UnitEntity => entity.kind === 'unit'
    && entity.owner === owner && entity.health > 0 && inside(entity));
  const soldiers = units.filter(unit => unit.type !== 'villager');
  return (soldiers.length ? soldiers : units).map(unit => unit.id);
}

/** Emrin hedefe özgü işareti: emoji ve kısa iş tarifi (dokunulan yerde belirir). */
export interface CommandCue { emoji: string; label: string }

const resourceCues: Record<string, CommandCue> = {
  tree: { emoji: '🪓', label: 'Odun kes' },
  stone: { emoji: '⛏️', label: 'Taş çıkar' },
  gold: { emoji: '💰', label: 'Altın çıkar' },
  berries: { emoji: '🫐', label: 'Meyve topla' },
  deer: { emoji: '🏹', label: 'Avlan' },
};

export function commandCue(state: GameState, intent: Extract<TapIntent, { kind: 'command' }>): CommandCue {
  const { command } = intent;
  const target = 'target' in command ? find(state, command.target) : undefined;
  switch (command.type) {
    case 'attack':
      return target?.kind === 'building' ? { emoji: '🔥', label: 'Binaya saldır' } : { emoji: '⚔️', label: 'Saldır' };
    case 'gather':
      if (target?.kind === 'resource') return resourceCues[target.type] ?? { emoji: '🧺', label: 'Topla' };
      return { emoji: '🌾', label: 'Tarlada çalış' };
    case 'repair':
      return target && target.kind === 'building' && !isComplete(target)
        ? { emoji: '🔨', label: 'İnşa et' } : { emoji: '🔧', label: 'Onar' };
    case 'setRally':
      return { emoji: '🚩', label: 'Toplanma yeri' };
    case 'patrol':
      return { emoji: '🔁', label: 'Devriye' };
    default:
      return target?.kind === 'resource' ? { emoji: '🚶', label: 'Oraya git' } : { emoji: '🚶', label: 'Yürü' };
  }
}
