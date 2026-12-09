import type { GameState } from './types';

export function serialize(state: GameState): string {
  return JSON.stringify({
    version: 1,
    state: { ...state, players: state.players.map(player => ({ ...player, vision: Array.from(player.vision) })) },
  });
}

export function deserialize(data: string): GameState {
  const save = JSON.parse(data) as { version: number; state: Omit<GameState, 'players'> & {
    players: (Omit<GameState['players'][number], 'vision'> & { vision: number[] })[];
  } };
  if (save.version !== 1 || !save.state || !Array.isArray(save.state.players)
    || !Array.isArray(save.state.entities) || !Array.isArray(save.state.map?.terrain)
    || save.state.map.terrain.length !== save.state.map.width ** 2
    || save.state.players.some(player => player.vision?.length !== save.state.map.terrain.length)) {
    throw new Error('Invalid game save');
  }
  return {
    ...save.state,
    players: save.state.players.map(player => ({ ...player, sightings: player.sightings ?? {}, vision: Uint8Array.from(player.vision) })),
  };
}

export function hashState(state: GameState): string {
  const json = serialize(state);
  let hash = 0x811c9dc5;
  for (let index = 0; index < json.length; index++) {
    hash = Math.imul(hash ^ json.charCodeAt(index), 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}
