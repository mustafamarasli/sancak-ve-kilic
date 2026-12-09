import { buildings } from '../data/buildings';
import { units } from '../data/units';
import { byId, isComplete, isOwned, setOrder } from './entities';
import { FP, integerSqrt, squaredDistance } from './fixed';
import { approach, distanceTo, moveToward } from './movement';
import { unitStats } from './stats';
import type { GameState, Owned, Projectile } from './types';
import { visible } from './vision';

export function isEnemy(state: GameState, player: number, entity: Owned): boolean {
  return state.players[entity.owner].team !== state.players[player].team;
}

export function nearestEnemy(state: GameState, source: Owned, radius: number): Owned | undefined {
  let nearest: Owned | undefined;
  let best = radius * radius + 1;
  for (const entity of state.entities) {
    if (!isOwned(entity) || entity.health <= 0 || !isEnemy(state, source.owner, entity)) continue;
    const distance = distanceTo(source, entity);
    if (distance >= best || !visible(state, source.owner, entity)) continue;
    best = distance;
    nearest = entity;
  }
  return nearest;
}

export function damage(state: GameState, target: Owned, attack: number, bonus: number, ranged: boolean, hits = 1): void {
  const armor = target.kind === 'unit' ? unitStats(state.players[target.owner], target.type).armor : { melee: 0, ranged: 0 };
  target.health -= Math.max(1, attack + bonus - (ranged ? armor.ranged : armor.melee)) * hits;
}

export function combat(state: GameState, source: Owned): void {
  if (source.cooldown > 0) source.cooldown--;
  if (source.kind === 'building' && (!isComplete(source) || !buildings[source.type].arrowRangeInTiles)) return;
  const stats = source.kind === 'unit' ? unitStats(state.players[source.owner], source.type)
    : { range: buildings[source.type].arrowRangeInTiles!, attack: source.type === 'fortress' ? 14 : 8 };
  const range = (stats.range || 1) * FP;
  let target: Owned | undefined;
  if (source.kind === 'unit' && source.order?.kind === 'attack') {
    const ordered = byId(state, source.order.target);
    if (ordered && isOwned(ordered) && ordered.health > 0 && isEnemy(state, source.owner, ordered)
      && visible(state, source.owner, ordered)) target = ordered;
    else setOrder(source, null);
  } else if (state.tick % 5 === source.id % 5 && source.cooldown === 0
    && (source.kind === 'building' || (source.type !== 'villager' && (!source.order || source.order.kind === 'patrol')))) {
    target = nearestEnemy(state, source, range + (source.kind === 'unit' ? 3000 : 0));
    if (target && source.kind === 'unit' && !source.order) setOrder(source, { kind: 'attack', target: target.id });
    if (target && source.kind === 'unit' && source.order?.kind === 'patrol' && distanceTo(source, target) > range ** 2) return;
  }
  if (!target) return;
  if (distanceTo(source, target) > range * range) {
    if (source.kind === 'unit') moveToward(state, source, approach(state, source, target));
    return;
  }
  if (source.cooldown > 0) return;
  const def = source.kind === 'unit' ? units[source.type] : undefined;
  let bonus = 0;
  if (def?.kind === 'common' && def.bonusDamage) {
    const { target: kind, amount } = def.bonusDamage;
    if ((kind === 'building' && target.kind === 'building') || (kind === 'cavalry'
      && target.kind === 'unit' && units[target.type].category === 'cavalry')) bonus = amount;
  }
  source.cooldown = def?.kind === 'unique' && def.attackCadence === 'slow' ? 40 : 20;
  if (!stats.range) {
    damage(state, target, stats.attack, bonus, false);
    return;
  }
  state.projectiles.push({
    id: state.nextId++, source: source.id, owner: source.owner, target: target.id, impact: { x: target.x, y: target.y },
    ticks: Math.max(1, Math.ceil(integerSqrt(squaredDistance(source, target)) / 500)), attack: stats.attack,
    bonus, shots: def?.kind === 'unique' ? def.projectilesPerAttack ?? 1 : 1,
    area: def?.kind === 'common' && !!def.areaAttack,
  });
}

export function advanceProjectiles(state: GameState): void {
  if (!state.projectiles.length) return;
  const flying: Projectile[] = [];
  for (const shot of state.projectiles) {
    shot.ticks--;
    if (shot.ticks > 0) {
      flying.push(shot);
      continue;
    }
    const entity = byId(state, shot.target);
    if (entity && isOwned(entity) && entity.health > 0) damage(state, entity, shot.attack, shot.bonus, true, shot.shots);
    if (!shot.area) continue;
    for (const nearby of state.entities) {
      if (nearby.id !== shot.target && isOwned(nearby) && nearby.health > 0 && isEnemy(state, shot.owner, nearby)
        && distanceTo(shot.impact, nearby) <= (2 * FP) ** 2) {
        damage(state, nearby, Math.floor(shot.attack / 2), 0, true);
      }
    }
  }
  state.projectiles = flying;
}
