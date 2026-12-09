import { strings } from './data/strings';
import { defaultSkirmish, GameSession, type SessionStats } from './game/session';
import { attachPointer } from './input/pointer';
import type { Point } from './sim/fixed';
import './ui/styles.css';

interface DebugHooks {
  screenOf(id: number): Point | undefined;
  screenOfTile(x: number, y: number): Point;
  selected(): number[];
  order(id: number): string | undefined;
  units(owner: number): { id: number; type: string }[];
}

declare global {
  interface Window {
    sancak?: () => SessionStats;
    sancakTest?: DebugHooks;
  }
}

document.title = strings.gameTitle;

const canvas = document.querySelector<HTMLCanvasElement>('#game');
if (!canvas) throw new Error(strings.canvasMissing);

canvas.setAttribute('aria-label', strings.gameCanvas);
const params = new URLSearchParams(location.search);
const session = new GameSession(canvas, defaultSkirmish);
const armies = Number(params.get('ordu') ?? 0);
if (Number.isInteger(armies) && armies > 0) {
  session.spawnArmies(Math.min(armies, 400));
  session.renderer.center({ x: session.state.map.width * 500, y: session.state.map.width * 500 });
}

const boxButton = document.createElement('button');
boxButton.id = 'kutu';
boxButton.type = 'button';
boxButton.textContent = strings.boxSelect;
boxButton.setAttribute('aria-label', strings.boxSelectLabel);
boxButton.setAttribute('aria-pressed', 'false');
boxButton.addEventListener('click', () => {
  boxButton.setAttribute('aria-pressed', String(boxButton.getAttribute('aria-pressed') !== 'true'));
});
const selectionBox = document.createElement('div');
selectionBox.id = 'secim-kutusu';
selectionBox.hidden = true;
document.body.append(boxButton, selectionBox);

attachPointer(session.renderer, {
  tap: point => session.tap(point),
  hover: () => undefined,
  box: (start, end) => {
    session.box(start, end);
    boxButton.setAttribute('aria-pressed', 'false');
  },
  alternate: point => session.tap(point),
  selectionMode: () => boxButton.getAttribute('aria-pressed') === 'true',
}, selectionBox);

window.sancak = () => session.stats();
if (import.meta.env.DEV) {
  const entity = (id: number) => session.state.entities.find(item => item.id === id);
  window.sancakTest = {
    screenOf: id => {
      const found = entity(id);
      return found && session.renderer.project(found);
    },
    screenOfTile: (x, y) => session.renderer.project({ x: x * 1000 + 500, y: y * 1000 + 500 }),
    selected: () => [...session.selected],
    order: id => {
      const found = entity(id);
      return found?.kind === 'unit' ? found.order?.kind : undefined;
    },
    units: owner => session.state.entities.flatMap(item =>
      item.kind === 'unit' && item.owner === owner ? [{ id: item.id, type: item.type }] : []),
  };
}
session.start();
