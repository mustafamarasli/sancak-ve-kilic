import { expect, test } from 'vitest';
import { squaredDistance, tileCenter } from '../src/sim/fixed';
import { findPath } from '../src/sim/path';
import type { MapSize, MapType } from '../src/sim/types';
import { createGame } from '../src/sim/world';

const types: MapType[] = ['plains', 'forest', 'river', 'mountains', 'island'];
const sizes: MapSize[] = ['small', 'medium', 'large'];
for (const type of types) for (const size of sizes) {
  test(`${type}/${size}: each start has supplies and a route to the other side`, () => {
    const state = createGame({
      seed: 871, mapType: type, mapSize: size,
      players: Array.from({ length: 6 }, (_, team) => ({ civilization: 'english', team })),
    });
    const destination = state.map.starts[1];
    for (const start of state.map.starts) {
      const nearby = state.map.deposits.filter(deposit => squaredDistance(start, deposit) <= 100);
      expect(nearby.filter(deposit => deposit.kind === 'tree')).toHaveLength(6);
      expect(nearby.map(deposit => deposit.kind)).toEqual(expect.arrayContaining(['gold', 'stone', 'berries']));
      expect(findPath(state, tileCenter(start.x, start.y + 2), tileCenter(destination.x, destination.y + 2))).toBeDefined();
    }
  });
}
