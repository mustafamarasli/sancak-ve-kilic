import { buildings, type BuildingId } from '../data/buildings';
import { units, type UnitId } from '../data/units';
import { addBuilding, addUnit } from '../sim/entities';
import { FP, tileCenter } from '../sim/fixed';
import type { GameState } from '../sim/types';
import { createGame } from '../sim/world';

/** Geliştirme: tüm bina ve birim modellerini haritanın ortasında sıralar (`?modeller`). */
export function galleryState(mapType: GameState['config']['mapType'] = 'plains'): GameState {
  const state = createGame({ seed: 7, mapType, mapSize: 'small', players: [
    { civilization: 'ottomans', team: 0 }, { civilization: 'english', team: 1 },
  ] });
  const middle = state.map.width / 2;
  const left = middle - 16;
  const top = middle - 9;
  state.entities = state.entities.filter(entity => entity.kind !== 'resource'
    || Math.abs(entity.x / FP - middle) > 20 || Math.abs(entity.y / FP - middle) > 14);
  if (mapType === 'plains') for (let i = 0; i < state.map.terrain.length; i++) state.map.terrain[i] = 0;
  let x = left;
  for (const type of Object.keys(buildings) as BuildingId[]) {
    const size = buildings[type].sizeInTiles;
    addBuilding(state, 0, type, { x, y: top }, true);
    x += size + 1;
  }
  (Object.keys(units) as UnitId[]).forEach((type, index) => {
    addUnit(state, 0, type, tileCenter(left + index * 2, top + 8));
    addUnit(state, 1, type, tileCenter(left + index * 2, top + 11));
  });
  for (const player of state.players) player.vision.fill(2);
  return state;
}
