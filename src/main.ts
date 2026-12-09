import { cutscenes } from './campaign/cutscene';
import { startMission } from './campaign/missions';
import type { MissionProgress } from './campaign/objectives';
import { campaignStrings, strings } from './data/strings';
import { defaultSkirmish, GameSession, type SessionStats } from './game/session';
import { attachPointer } from './input/pointer';
import { completedMissions, completeMission, listSaves, loadGame, saveGame, type SaveSlot } from './save/store';
import { TICKS_PER_SECOND } from './sim/fixed';
import type { GameConfig, GameState } from './sim/types';
import type { Point } from './sim/fixed';
import { el } from './ui/dom';
import { Hud } from './ui/hud';
import { campaignScreen } from './ui/campaign';
import { showCutscene } from './ui/cutscene';
import { mainMenu, skirmishSetup } from './ui/menu';
import { savesScreen } from './ui/saves';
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

const AUTOSAVE_MS = 60_000;
const savedList = () => listSaves().catch(() => []);

function label(state: GameState): string {
  const seconds = Math.floor(state.tick / TICKS_PER_SECOND);
  return `${strings.mapTypes[state.config.mapType]} · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function open(slot: SaveSlot): void {
  loadGame(slot).then(save => {
    if (save) start(save.state, 0, save.mission);
    else window.alert(strings.saves.loadFailed);
  }, () => window.alert(strings.saves.loadFailed));
}

function showMenu(): void {
  teardown?.();
  teardown = undefined;
  session = undefined;
  canvas!.hidden = true;
  void savedList().then(saves => {
    if (session) return;
    mainMenu(screens, {
      skirmish: () => skirmishSetup(screens, start, showMenu),
      campaign: showCampaign,
      saves: () => void savedList().then(list => savesScreen(screens, list, open, showMenu)),
      ...(saves.some(save => save.slot === 'oto') ? { resume: () => open('oto') } : {}),
    });
  });
}

function showCampaign(): void {
  void completedMissions().catch(() => []).then(done => campaignScreen(screens, done, id => {
    cutscene(id, 'intro', () => {
      const { state, progress } = startMission(id);
      start(state, 0, progress);
    });
  }, showMenu));
}

/** Görev öncesi ve zafer sonrası ara sahne. */
function cutscene(id: number, part: 'intro' | 'outro', next: () => void): void {
  const scene = cutscenes[id];
  canvas!.hidden = true;
  showCutscene(screens, scene.scene, campaignStrings.missions[id as keyof typeof campaignStrings.missions], scene.year,
    scene[part], next);
}

function start(source: GameConfig | GameState, armies = 0, progress?: MissionProgress): void {
  teardown?.();
  screens.replaceChildren();
  canvas!.hidden = false;
  const current = session = new GameSession(canvas!, source, 0, progress);
  if (armies > 0) {
    current.spawnArmies(Math.min(armies, 400));
    current.renderer.center({ x: current.state.map.width * 500, y: current.state.map.width * 500 });
  }
  const missionId = current.mission?.definition.id as keyof typeof campaignStrings.missions | undefined;
  const title = () => missionId ? `${campaignStrings.missions[missionId]} · ${label(current.state)}` : label(current.state);
  const save = (slot: SaveSlot) => saveGame(slot, title(), current.state, current.mission?.progress);
  const autosave = () => {
    if (current.state.winner === null) void save('oto').catch(() => undefined);
  };
  const hidden = () => {
    if (document.visibilityState === 'hidden') autosave();
  };
  const timer = window.setInterval(autosave, AUTOSAVE_MS);
  document.addEventListener('visibilitychange', hidden);
  window.addEventListener('pagehide', autosave);
  let won = false;
  const hud = new Hud(current, {
    quit: () => {
      if (!missionId) return showMenu();
      if (!won) return showCampaign();
      teardown?.();
      teardown = undefined;
      session = undefined;
      cutscene(missionId, 'outro', showCampaign);
    },
    save, saves: savedList,
    ended: victory => {
      won = victory;
      if (victory && missionId) void completeMission(missionId).catch(() => undefined);
    },
  });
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
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', hidden);
    window.removeEventListener('pagehide', autosave);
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
