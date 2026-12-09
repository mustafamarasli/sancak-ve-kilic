import type { GameState } from '../sim/types';
import { isComplete } from '../sim/entities';
import type { Effect } from './sound';

/**
 * Durum farkından ses olayı çıkarır (simülasyona dokunmaz): üretilen birim, biten bina,
 * çağ atlama, görünen hasar, maç sonu. Her tickten sonra çağrılır.
 */
export class SoundEvents {
  private units = -1;
  private built = -1;
  private age = 0;
  private health = new Map<number, number>();
  private ended = false;

  constructor(private readonly owner: number) {}

  observe(state: GameState): Effect[] {
    const effects: Effect[] = [];
    let units = 0;
    let built = 0;
    let hit = false;
    const seen = new Set<number>();
    const vision = state.players[this.owner].vision;
    const width = state.map.width;
    for (const entity of state.entities) {
      if (entity.kind === 'resource') continue;
      if (entity.owner === this.owner) {
        if (entity.kind === 'unit') units++;
        else if (isComplete(entity)) built++;
      }
      const visible = vision[Math.floor(entity.y / 1000) * width + Math.floor(entity.x / 1000)] === 2;
      if (!visible) continue;
      seen.add(entity.id);
      const before = this.health.get(entity.id);
      if (before !== undefined && entity.health < before) hit = true;
      this.health.set(entity.id, entity.health);
    }
    for (const id of this.health.keys()) if (!seen.has(id)) this.health.delete(id);
    if (this.units >= 0 && units > this.units) effects.push('trained');
    if (this.built >= 0 && built > this.built) effects.push('built');
    const age = state.players[this.owner].age;
    if (this.age && age > this.age) effects.push('ageUp');
    if (hit) effects.push('hit');
    if (state.winner !== null && !this.ended) {
      this.ended = true;
      effects.push(state.winner === state.players[this.owner].team ? 'victory' : 'defeat');
    }
    this.units = units;
    this.built = built;
    this.age = age;
    return effects;
  }
}
