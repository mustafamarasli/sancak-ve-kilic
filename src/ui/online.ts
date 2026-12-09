import { civilizations, type CivilizationId } from '../data/civs';
import { dataStrings, strings } from '../data/strings';
import { ApiError, type Api } from '../net/api';
import { roomModes, ROOM_CODE, type MatchEntry, type RoomMode, type RoomView } from '../net/protocol';
import type { AiLevel, MapSize, MapType } from '../sim/types';
import { button, el, select } from './dom';

const text = strings.online;
const message = (error: unknown) => error instanceof ApiError ? error.message : String(error);

function field(label: string, props: Record<string, string>): { wrap: HTMLLabelElement; input: HTMLInputElement } {
  const input = el('input', { 'aria-label': label, ...props });
  return { wrap: el('label', {}, el('span', {}, label), input), input };
}

/** Sunucu adresi verilmemiş derleme. */
export function offlineScreen(root: HTMLElement, onBack: () => void): void {
  root.replaceChildren(el('main', { class: 'perde' }, el('section', { class: 'parsomen menu cevrimici' },
    el('h1', {}, text.title), el('p', { role: 'alert' }, text.notConfigured),
    el('nav', {}, button(text.back, onBack)))));
}

/** Giriş / kayıt. */
export function accountScreen(root: HTMLElement, api: Api, onDone: () => void, onBack: () => void): void {
  const name = field(text.username, { autocomplete: 'username', maxlength: '16', pattern: '[A-Za-z0-9_]{3,16}', autocapitalize: 'off' });
  const phrase = field(text.phrase, { type: 'password', autocomplete: 'current-password', minlength: '8', maxlength: '128' });
  const status = el('p', { role: 'alert', class: 'hata' });
  const submit = (kind: 'login' | 'register') => {
    status.textContent = '';
    const action = kind === 'login' ? api.login(name.input.value, phrase.input.value) : api.register(name.input.value, phrase.input.value);
    action.then(onDone, error => { status.textContent = message(error); });
  };
  const form = el('form', { class: 'secenekler' }, name.wrap, phrase.wrap);
  form.addEventListener('submit', event => { event.preventDefault(); submit('login'); });
  root.replaceChildren(el('main', { class: 'perde' }, el('section', { class: 'parsomen menu cevrimici' },
    el('h1', {}, text.title), form,
    el('p', { class: 'ipucu' }, text.usernameHint), el('p', { class: 'uyari' }, text.noRecovery), status,
    el('nav', { class: 'eylemler' },
      button(text.back, onBack),
      button(text.register, () => submit('register')),
      button(text.login, () => submit('login'), { class: 'birincil' })))));
}

export interface LobbyHandlers {
  join(code: string): void;
  logout(): void;
  back(): void;
}

function matchLine(match: MatchEntry): HTMLElement {
  const result = match.result === 'win' ? text.win : match.result === 'loss' ? text.loss
    : match.result === 'desync' ? text.desyncResult : match.result === 'abandoned' ? text.abandonedResult : text.unfinished;
  const players = match.players.map(player => player.username ?? text.ai).join(', ');
  const day = match.startedAt ? new Date(match.startedAt).toLocaleDateString('tr-TR') : '';
  return el('li', {}, el('strong', {}, `${match.mode} · ${result}`), ` ${day} · ${players}`);
}

/** Lobi: oda kur, kodla katıl, arkadaşlar, maç geçmişi. */
export function lobbyScreen(root: HTMLElement, api: Api, handlers: LobbyHandlers, notice = ''): void {
  let mode: RoomMode = '1v1';
  let mapType: MapType = 'plains';
  let mapSize: MapSize = 'small';
  const status = el('p', { role: 'alert', class: 'hata' }, notice);
  const fail = (error: unknown) => { status.textContent = message(error); };
  const modes = Object.fromEntries(Object.keys(roomModes).map(key => [key, key])) as Record<RoomMode, string>;
  const code = field(text.code, { maxlength: '6', autocapitalize: 'characters', autocomplete: 'off', placeholder: 'ABCDEF' });
  const join = () => {
    const value = code.input.value.trim().toUpperCase();
    if (ROOM_CODE.test(value)) handlers.join(value);
    else status.textContent = text.code;
  };
  code.input.addEventListener('keydown', event => { if (event.key === 'Enter') join(); });

  const friendList = el('ul', { class: 'liste', 'aria-label': text.friends });
  const showFriends = (list: Awaited<ReturnType<Api['friends']>>) => {
    friendList.replaceChildren(...list.length ? list.map(friend => el('li', {}, el('strong', {}, friend.username), ' ',
      friend.status === 'accepted' ? '' : friend.status === 'incoming' ? text.incoming : text.outgoing,
      ...(friend.status === 'incoming' ? [button(text.accept, () => api.friends(friend.username).then(showFriends, fail))] : [])))
      : [el('li', {}, text.noFriends)]);
  };
  const friendName = field(text.addFriend, { maxlength: '16', autocapitalize: 'off', autocomplete: 'off' });
  const matchList = el('ul', { class: 'liste', 'aria-label': text.history });

  root.replaceChildren(el('main', { class: 'perde' }, el('section', { class: 'parsomen kurulum cevrimici' },
    el('h1', {}, text.title),
    el('p', {}, `${text.signedIn}: `, el('strong', {}, api.user?.username ?? '')),
    status,
    el('h2', {}, text.createRoom),
    el('div', { class: 'secenekler' },
      select(text.mode, modes, mode, value => { mode = value; }),
      select(strings.setup.mapType, strings.mapTypes, mapType, value => { mapType = value; }),
      select(strings.setup.mapSize, strings.mapSizes, mapSize, value => { mapSize = value; }),
      button(text.createRoom, () => api.createRoom(mode, mapType, mapSize).then(handlers.join, fail), { class: 'birincil' })),
    el('h2', {}, text.join),
    el('div', { class: 'secenekler' }, code.wrap, button(text.join, join)),
    el('h2', {}, text.friends),
    friendList,
    el('div', { class: 'secenekler' }, friendName.wrap,
      button(text.add, () => api.friends(friendName.input.value.trim()).then(list => {
        friendName.input.value = '';
        showFriends(list);
      }, fail))),
    el('h2', {}, text.history),
    matchList,
    el('nav', { class: 'eylemler' }, button(text.back, handlers.back), button(text.logout, handlers.logout)))));
  api.friends().then(showFriends, fail);
  api.matches().then(list => matchList.replaceChildren(...list.length ? list.map(matchLine) : [el('li', {}, text.noMatches)]), fail);
}

export interface RoomHandlers {
  civilization(id: CivilizationId): void;
  ready(ready: boolean): void;
  ai(slot: number, level: AiLevel | null): void;
  start(): void;
  leave(): void;
}

/** Oda: koltuklar, medeniyet, boş koltuğa AI, hazır, başlat. Her oda mesajında yeniden çizilir. */
export function roomScreen(root: HTMLElement, room: RoomView, you: number, handlers: RoomHandlers, notice = ''): void {
  const civs = Object.fromEntries((Object.keys(civilizations) as CivilizationId[])
    .map(id => [id, dataStrings.civilizations[id]])) as Record<CivilizationId, string>;
  const isHost = room.host === you;
  const aiChoices = { none: text.empty, ...strings.aiLevels } as Record<'none' | AiLevel, string>;
  const seats = room.seats.map(seat => {
    const who = seat.user ? seat.user.name : seat.ai ? `${text.ai} · ${strings.aiLevels[seat.ai]}` : text.empty;
    const tags = [seat.slot === room.host && seat.user ? text.host : '', seat.slot === you ? text.you : '',
      seat.user && seat.ready ? text.isReady : '', seat.user && !seat.connected ? text.waiting : ''].filter(Boolean).join(' · ');
    const label = `${text.team} ${seat.team + 1} · ${who}`;
    return el('div', { class: 'koltuk', 'data-koltuk': String(seat.slot) },
      el('strong', {}, label), ...(tags ? [el('small', {}, tags)] : []),
      ...(seat.slot === you ? [select(`${strings.setup.civilization}`, civs, seat.civilization, handlers.civilization)]
        : [el('span', {}, civs[seat.civilization])]),
      ...(isHost && !seat.user ? [select(`${strings.setup.seat} ${seat.slot + 1} · ${text.ai}`, aiChoices, seat.ai ?? 'none',
        value => handlers.ai(seat.slot, value === 'none' ? null : value))] : []));
  });
  const mine = room.seats[you];
  root.replaceChildren(el('main', { class: 'perde' }, el('section', { class: 'parsomen kurulum cevrimici', 'aria-label': text.room },
    el('h1', {}, `${text.room} `, el('span', { class: 'oda-kodu', 'aria-label': text.code }, room.code)),
    el('p', {}, `${room.mode} · ${strings.mapTypes[room.mapType]} · ${strings.mapSizes[room.mapSize]} · ${text.shareCode}`),
    el('p', { role: 'status' }, notice || (isHost ? '' : text.waitingStart)),
    el('div', { class: 'koltuklar', 'aria-label': text.seats }, ...seats),
    el('nav', { class: 'eylemler' },
      button(text.leave, handlers.leave),
      ...(isHost ? [button(text.start, handlers.start, { class: 'birincil' })]
        : [button(mine?.ready ? text.notReady : text.ready, () => handlers.ready(!mine?.ready), { class: 'birincil' })])))));
}
