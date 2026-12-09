import { civilizations, type CivilizationId } from '../data/civs';
import { dataStrings, strings } from '../data/strings';
import type { AiLevel, GameConfig, MapSize, MapType } from '../sim/types';
import { button, el, select } from './dom';

export interface MenuHandlers {
  skirmish(): void;
  campaign(): void;
  saves(): void;
  online(): void;
  resume?: () => void;
}

export function mainMenu(root: HTMLElement, handlers: MenuHandlers): void {
  const soon = (label: string) => button(`${label} · ${strings.menu.soon}`, () => undefined, { disabled: '' });
  const items = [
    ...(handlers.resume ? [button(strings.menu.continue, handlers.resume)] : []),
    button(strings.menu.skirmish, handlers.skirmish),
    button(strings.menu.campaign, handlers.campaign), button(strings.menu.online, handlers.online), button(strings.menu.saves, handlers.saves), soon(strings.menu.settings),
  ];
  root.replaceChildren(el('main', { class: 'perde', 'aria-label': strings.gameTitle },
    el('section', { class: 'parsomen menu' }, el('h1', {}, strings.gameTitle), el('nav', {}, ...items))));
}

interface Seat {
  civilization: CivilizationId;
  ai: AiLevel;
}

export function skirmishSetup(root: HTMLElement, onStart: (config: GameConfig) => void, onBack: () => void): void {
  const civs = Object.fromEntries((Object.keys(civilizations) as CivilizationId[])
    .map(id => [id, dataStrings.civilizations[id]])) as Record<CivilizationId, string>;
  const ids = Object.keys(civs) as CivilizationId[];
  let mapType: MapType = 'plains';
  let mapSize: MapSize = 'small';
  let teams = 'free' as 'free' | 'two';
  let count = 2;
  const seats: Seat[] = Array.from({ length: 6 }, (_, i) => ({ civilization: ids[i % ids.length], ai: 'normal' }));
  const seatList = el('div', { class: 'koltuklar' });

  const renderSeats = () => {
    seatList.replaceChildren(...seats.slice(0, count).map((seat, index) => {
      const who = index === 0 ? strings.setup.you : `${strings.setup.seat} ${index + 1}`;
      return el('div', { class: 'koltuk' }, el('strong', {}, who),
        select(`${who} · ${strings.setup.civilization}`, civs, seat.civilization, value => { seat.civilization = value; }),
        ...(index === 0 ? [] : [select(`${who} · ${strings.setup.difficulty}`, strings.aiLevels, seat.ai, value => { seat.ai = value; })]));
    }));
  };
  const counts = Object.fromEntries([2, 3, 4, 5, 6].map(n => [String(n), String(n)])) as Record<string, string>;
  const form = el('section', { class: 'parsomen kurulum' },
    el('h1', {}, strings.setup.title),
    el('div', { class: 'secenekler' },
      select(strings.setup.mapType, strings.mapTypes, mapType, value => { mapType = value; }),
      select(strings.setup.mapSize, strings.mapSizes, mapSize, value => { mapSize = value; }),
      select(strings.setup.players, counts, String(count), value => { count = Number(value); renderSeats(); }),
      select<'free' | 'two'>(strings.setup.teams, { free: strings.setup.freeForAll, two: strings.setup.twoTeams }, teams, value => { teams = value; }),
    ),
    seatList,
    el('div', { class: 'eylemler' },
      button(strings.setup.back, onBack),
      button(strings.setup.start, () => onStart({
        seed: Math.floor(Math.random() * 2 ** 31), mapType, mapSize,
        players: seats.slice(0, count).map((seat, index) => ({
          civilization: seat.civilization, team: teams === 'two' ? index % 2 : index,
          ...(index === 0 ? {} : { ai: seat.ai }),
        })),
      }), { class: 'birincil' }),
    ),
  );
  renderSeats();
  root.replaceChildren(el('main', { class: 'perde' }, form));
}
