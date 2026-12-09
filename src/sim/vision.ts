import { byId } from './entities';
import { FP, type Point } from './fixed';
import type { GameState } from './types';

export function visible(state: GameState, owner: number, at: Point): boolean {
  const x = Math.floor(at.x / FP);
  const y = Math.floor(at.y / FP);
  return x >= 0 && y >= 0 && x < state.map.width && y < state.map.width
    && state.players[owner].vision[y * state.map.width + x] === 2;
}

export function updateVision(state: GameState): void {
  const { width } = state.map;
  for (const player of state.players) {
    const { vision } = player;
    for (let i = 0; i < vision.length; i++) if (vision[i] === 2) vision[i] = 1;
    for (const entity of state.entities) {
      if (entity.kind === 'resource' || entity.health <= 0 || state.players[entity.owner].team !== player.team) continue;
      const radius = entity.kind === 'building' ? entity.type === 'townCenter' ? 10 : 9
        : entity.type === 'scoutCavalry' ? 10 : 7;
      const cx = Math.floor(entity.x / FP);
      const cy = Math.floor(entity.y / FP);
      for (let y = Math.max(0, cy - radius); y <= Math.min(width - 1, cy + radius); y++) {
        const half = radius * radius - (y - cy) ** 2;
        for (let x = Math.max(0, cx - radius); x <= Math.min(width - 1, cx + radius); x++) {
          if ((x - cx) ** 2 <= half) vision[y * width + x] = 2;
        }
      }
    }
    if (!player.ai) continue;
    for (const [id, sighting] of Object.entries(player.sightings)) {
      if (sighting.building && !visible(state, player.id, sighting)) continue;
      if (!sighting.building && state.tick - sighting.tick < 600 && !visible(state, player.id, sighting)) continue;
      const entity = byId(state, Number(id));
      if (!entity || !visible(state, player.id, entity)) delete player.sightings[Number(id)];
    }
    for (const entity of state.entities) {
      if (entity.kind === 'resource' || state.players[entity.owner].team === player.team
        || !visible(state, player.id, entity)) continue;
      player.sightings[entity.id] = { x: entity.x, y: entity.y, building: entity.kind === 'building', tick: state.tick };
    }
  }
}
