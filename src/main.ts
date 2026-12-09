import { strings } from './data/strings';
import { defaultSkirmish, GameSession, type SessionStats } from './game/session';
import { attachPointer } from './input/pointer';
import type { GameConfig } from './sim/types';
import type { Point } from './sim/fixed';
import { el } from './ui/dom';
import { Hud } from './ui/hud';
import { mainMenu, skirmishSetup } from './ui/menu';
import './ui/styles.css';

interface DebugHooks {
  screenOf(id: number): Point | undefined;
  screenOfTile(x: number, y: number): Point;
  selected(): number[];
  order(id: number): string | undefined;
  units(owner: number): { id: number; type: string }[];
  finish(winner: number): void;
}

declare global {
  interface Window {
    sancak?: () => SessionStats | undefined;
    sancakTest?: DebugHooks;
  }
}

document.title = strings.gameTitle;

const canvas = document.querySelector<HTMLCanvasElement>('#game');
if (!canvas) throw new Error(strings.canvasMissing);
canvas.setAttribute('aria-label', strings.gameCanvas);

const screens = el('div', { id: 'ekranlar' });
document.body.append(screens, el('div', { class: 'dikey', role: 'alert' }, strings.rotate));

let session: GameSession | undefined;
let teardown: (() => void) | undefined;

function showMenu(): void {
  teardown?.();
  teardown = undefined;
  session = undefined;
  canvas!.hidden = true;
  mainMenu(screens, { skirmish: () => skirmishSetup(screens, start, showMenu) });
}

function start(config: GameConfig, armies = 0): void {
  teardown?.();
  screens.replaceChildren();
  canvas!.hidden = false;
  const current = session = new GameSession(canvas!, config);
  if (armies > 0) {
    current.spawnArmies(Math.min(armies, 400));
    current.renderer.center({ x: current.state.map.width * 500, y: current.state.map.width * 500 });
  }
  const hud = new Hud(current, { quit: showMenu });
  const detach = attachPointer(current.renderer, {
    tap: point => {
      current.tap(point);
      hud.refresh(true);
    },
    hover: () => undefined,
    box: (from, to) => {
      current.box(from, to);
      hud.boxButton.setAttribute('aria-pressed', 'false');
      hud.refresh(true);
    },
    alternate: point => current.tap(point),
    selectionMode: () => hud.boxButton.getAttribute('aria-pressed') === 'true',
  }, hud.selectionBox);
  hud.mount(screens);
  current.start();
  teardown = () => {
    detach();
    hud.dispose();
    current.dispose();
  };
}

window.sancak = () => session?.stats();
if (import.meta.env.DEV) {
  const entity = (id: number) => session?.state.entities.find(item => item.id === id);
  window.sancakTest = {
    screenOf: id => {
      const found = entity(id);
      return found && session?.renderer.project(found);
    },
    screenOfTile: (x, y) => session!.renderer.project({ x: x * 1000 + 500, y: y * 1000 + 500 }),
    selected: () => [...session?.selected ?? []],
    order: id => {
      const found = entity(id);
      return found?.kind === 'unit' ? found.order?.kind : undefined;
    },
    units: owner => session?.state.entities.flatMap(item =>
      item.kind === 'unit' && item.owner === owner ? [{ id: item.id, type: item.type }] : []) ?? [],
    finish: winner => {
      if (session) session.state.winner = winner;
    },
  };
}

const params = new URLSearchParams(location.search);
const armies = Number(params.get('ordu') ?? 0);
if (params.has('hizli') || (Number.isInteger(armies) && armies > 0)) start(defaultSkirmish, armies);
else showMenu();
