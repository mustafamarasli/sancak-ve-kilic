import type { GameConfig } from '../src/sim/types';

export const testConfig: GameConfig = {
  seed: 312, mapType: 'plains', mapSize: 'small',
  players: [{ civilization: 'ottomans', team: 0 }, { civilization: 'chinese', team: 1 }],
};
