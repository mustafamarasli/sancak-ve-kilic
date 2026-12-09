import type { Point } from '../fixed';
import { squaredDistance } from '../fixed';
import { randomBelow } from '../rng';
import type { GameMap, MapSize, MapType, ResourceKind, Terrain } from '../types';

export const mapSizes: Record<MapSize, number> = { small: 64, medium: 96, large: 128 };

function spawnPoints(width: number, count: number): Point[] {
  const edge = Math.floor(width / 5);
  const mid = width / 2;
  const far = width - edge - 1;
  const slots = [{ x: edge, y: edge }, { x: far, y: far }, { x: far, y: edge },
    { x: edge, y: far }, { x: edge, y: mid }, { x: far, y: mid }];
  return slots.slice(0, count);
}

export function generateMap(seed: number, type: MapType, size: MapSize, count: number): GameMap {
  const width = mapSizes[size];
  const starts = spawnPoints(width, count);
  const rng = { rng: seed >>> 0 };
  const terrain: Terrain[] = [];
  const half = width / 2;
  const placements: (Point & { kind: ResourceKind; amount: number })[] = [];

  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      const road = starts.some(start => Math.abs(x - start.x) <= 2 || Math.abs(y - start.y) <= 2);
      const nearStart = starts.some(start => squaredDistance(start, { x, y }) <= 121);
      const riverBend = Math.floor(Math.abs(y - half) / 7);
      const roll = randomBelow(rng, 100);
      let tile: Terrain = 0;
      if (!road && !nearStart) {
        if (type === 'river' && Math.abs(x - half + riverBend) < 3) tile = 1;
        if (type === 'island' && (x < 7 || y < 7 || x >= width - 7 || y >= width - 7
          || (Math.abs(x - half) < 3 && Math.abs(y - half) > 5))) tile = 1;
        if (type === 'mountains' && roll < 32 && (x + 2 * y) % 17 < 9) tile = 2;
        if (type === 'forest' && roll < 35) tile = 3;
      }
      terrain.push(tile);
      if (!road && !nearStart && tile !== 1 && tile !== 2 && roll < (type === 'forest' ? 8 : 2)) {
        const kind = roll % 3 === 0 ? 'tree' : roll % 3 === 1 ? 'deer' : 'berries';
        placements.push({ x, y, kind, amount: kind === 'tree' ? 125 : 150 });
      }
    }
  }

  for (const { x, y } of starts) {
    const deposits: [number, number, ResourceKind, number][] = [
      [-7, -4, 'tree', 175], [-7, 0, 'tree', 175], [-7, 4, 'tree', 175],
      [-3, -7, 'tree', 175], [1, -7, 'tree', 175], [5, -7, 'tree', 175],
      [6, 0, 'berries', 650], [7, 3, 'deer', 240], [0, 7, 'gold', 900], [-4, 6, 'stone', 900],
    ];
    for (const [dx, dy, kind, amount] of deposits) {
      placements.push({ x: x + dx, y: y + dy, kind, amount });
    }
  }
  return { width, terrain, starts, deposits: placements.sort((a, b) => a.y - b.y || a.x - b.x) };
}
