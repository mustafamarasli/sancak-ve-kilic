import { cutscenes } from './campaign/cutscene';
import { startMission } from './campaign/missions';
import type { MissionProgress } from './campaign/objectives';
import { campaignStrings, strings } from './data/strings';
import { defaultSkirmish, GameSession, type SessionStats } from './game/session';
import { attachPointer } from './input/pointer';
import { completedMissions, completeMission, listSaves, loadGame, readSettings, saveGame, writeSettings, type SaveSlot } from './save/store';
import { sound } from './audio/sound';
import { helpScreen } from './ui/help';
import { settingsScreen } from './ui/settings';
import { registerServiceWorker } from './pwa';
import { TICKS_PER_SECOND } from './sim/fixed';
import type { GameConfig, GameState } from './sim/types';
import type { Point } from './sim/fixed';
import { el } from './ui/dom';
import { Hud } from './ui/hud';
import { campaignScreen } from './ui/campaign';
import { showCutscene } from './ui/cutscene';
import { mainMenu, skirmishSetup } from './ui/menu';
import { savesScreen } from './ui/saves';
import { accountScreen, lobbyScreen, offlineScreen, roomScreen } from './ui/online';
import { Api, apiBase } from './net/api';
import { RoomConnection } from './net/connection';
import { Lockstep } from './net/lockstep';
import type { RoomView } from './net/protocol';
import { hashState } from './sim/serialize';
import './ui/styles.css';

interface DebugHooks {
  screenOf(id: number): Point | undefined;
  screenOfTile(x: number, y: number): Point;
  selected(): number[];
  order(id: number): string | undefined;
  units(owner: number): { id: number; type: string }[];
  finish(winner: number): void;
  hash(): string | undefined;
  sounds(): Record<string, number>;
  view(x: number, y: number, radius: number, angle?: number): void;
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
      online: () => showOnline(),
      help: () => helpScreen(screens, showMenu),
      settings: () => settingsScreen(screens, sound.settings, settings => {
        sound.settings = settings;
        void writeSettings(settings).catch(() => undefined);
      }, showMenu),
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

let api: Api | undefined;

function showOnline(notice = ''): void {
  teardown?.();
  teardown = undefined;
  session = undefined;
  canvas!.hidden = true;
  const base = apiBase();
  if (!base) return offlineScreen(screens, showMenu);
  api ??= new Api(base);
  const client = api;
  if (!client.user) return accountScreen(screens, client, () => showOnline(), showMenu);
  lobbyScreen(screens, client, {
    join: code => joinRoom(client, code),
    logout: () => { client.logout(); showOnline(); },
    back: showMenu,
  }, notice);
}

/** Odaya bağlanır: lobi ekranı, maç başlayınca lockstep oturumu, kopunca yeniden bağlanma. */
function joinRoom(client: Api, code: string): void {
  let room: RoomView | undefined;
  let you = -1;
  let net: Lockstep | undefined;
  let hud: Hud | undefined;
  let offline = false;
  let notice = '';
  const leave = (text = '') => {
    connection.close();
    showOnline(text);
  };
  const drawRoom = () => {
    if (!room || net) return;
    roomScreen(screens, room, you, {
      civilization: civilization => connection.send({ t: 'civ', civilization }),
      ready: ready => connection.send({ t: 'ready', ready }),
      ai: (slot, level) => connection.send({ t: 'ai', slot, level }),
      start: () => connection.send({ t: 'start' }),
      leave: () => leave(),
    }, notice);
  };
  const banner = () => {
    if (!hud || !room) return;
    const absent = room.seats.filter(seat => seat.user && !seat.connected).map(seat => seat.user!.name);
    hud.notice(offline ? strings.online.reconnecting : absent.length ? `${absent.join(', ')} ${strings.online.waiting}` : null);
  };
  const connection: RoomConnection = new RoomConnection(client.roomUrl(code), client.kimlik ?? '', {
    message: message => {
      switch (message.t) {
        case 'room':
          room = message.room;
          you = message.you;
          if (net) net.host = room.host === you;
          notice = '';
          drawRoom();
          banner();
          return;
        case 'start':
          if (net) {
            net.resync(message.history);
            return;
          }
          net = new Lockstep(message.config, message.you, value => connection.send(value), message.history);
          net.host = room?.host === message.you;
          hud = start(message.config, 0, undefined, {
            net,
            ended: winnerTeam => { if (net!.host) connection.send({ t: 'result', winnerTeam }); },
            quit: () => leave(),
          });
          banner();
          return;
        case 'turn':
          net?.receive(message.turn, message.commands);
          return;
        case 'desync':
          hud?.fail(strings.online.desync, strings.online.desyncText);
          return;
        case 'ended':
          if (message.reason === 'abandoned') hud?.fail(strings.online.abandoned, strings.online.abandonedText);
          return;
        case 'error':
          if (net) return;
          notice = message.message;
          if (room) drawRoom();
          else leave(message.message);
          return;
        case 'wait':
          return banner();
      }
    },
    status: online => {
      offline = !online;
      banner();
    },
    closed: reason => {
      if (hud && net) hud.fail(strings.online.lost, strings.online.lostText);
      else if (!room || !notice) leave(notice || reason);
    },
  });
  screens.replaceChildren(el('main', { class: 'perde' }, el('section', { class: 'parsomen menu cevrimici' },
    el('h1', {}, `${strings.online.room} ${code}`), el('p', { role: 'status' }, '…'))));
}

interface OnlineMatch {
  net: Lockstep;
  ended(winnerTeam: number): void;
  quit(): void;
}

function start(source: GameConfig | GameState, armies = 0, progress?: MissionProgress, online?: OnlineMatch): Hud {
  teardown?.();
  screens.replaceChildren();
  canvas!.hidden = false;
  const current = session = new GameSession(canvas!, source, online?.net.you ?? 0, progress, online?.net);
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
  // Çevrimiçi maç kaydedilmez; kopunca sunucudan yeniden yüklenir.
  const timer = online ? 0 : window.setInterval(autosave, AUTOSAVE_MS);
  if (!online) {
    document.addEventListener('visibilitychange', hidden);
    window.addEventListener('pagehide', autosave);
  }
  let won = false;
  const hud = new Hud(current, online ? {
    quit: online.quit,
    ended: () => online.ended(current.state.winner!),
  } : {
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
  return hud;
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
    hash: () => session && hashState(session.state),
    sounds: () => ({ ...sound.played, running: sound.running ? 1 : 0 }),
    view: (x, y, radius, angle) => session?.renderer.view({ x: x * 1000, y: y * 1000 }, radius, angle),
  };
}

// Ses ayarları kayıttan; iOS'ta ses yalnız ilk dokunuştan sonra açılabilir.
void readSettings().then(settings => { sound.settings = settings; }, () => undefined);
for (const event of ['pointerdown', 'keydown'] as const) window.addEventListener(event, () => sound.unlock(), { capture: true });

registerServiceWorker();

const params = new URLSearchParams(location.search);
const armies = Number(params.get('ordu') ?? 0);
if (import.meta.env.DEV && params.has('modeller')) {
  void import('./game/gallery').then(({ galleryState }) => {
    const mapType = params.get('harita');
    start(galleryState(mapType && mapType in strings.mapTypes ? mapType as GameConfig['mapType'] : undefined));
    const middle = session!.state.map.width * 500;
    session!.renderer.center({ x: middle, y: middle + 1000 });
  });
} else if (params.has('hizli') || (Number.isInteger(armies) && armies > 0)) {
  // Geliştirme: `?harita=river` gibi harita türüyle hızlı maç.
  const mapType = params.get('harita');
  start(mapType && mapType in strings.mapTypes ? { ...defaultSkirmish, mapType: mapType as GameConfig['mapType'] } : defaultSkirmish, armies);
}
else showMenu();
