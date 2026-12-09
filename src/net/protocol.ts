import type { CivilizationId } from '../data/civs';
import type { AiLevel, Command, GameConfig, MapSize, MapType } from '../sim/types';

/** Çevrimiçi oda modu ve koltuk sayısı. */
export const roomModes = { '1v1': 2, '2v2': 4, '3v3': 6 } as const;
export type RoomMode = keyof typeof roomModes;

/** Lockstep: bir tur 2 tick; istemci komutunu `tur + TURN_DELAY` için yollar. */
export const TICKS_PER_TURN = 2;
export const TURN_DELAY = 2;
/** Her bu kadar turda bir istemciler `hashState` yollar. */
export const HASH_EVERY = 20;
/** Kopan oyuncunun yeniden bağlanması beklenen süre. */
export const RECONNECT_MS = 30_000;
export const ROOM_CODE = /^[A-HJ-NP-Z]{6}$/;

export interface Seat {
  slot: number;
  team: number;
  civilization: CivilizationId;
  /** Koltuktaki kullanıcı; boş veya AI ise yok. */
  user?: { id: number; name: string };
  ai?: AiLevel;
  ready: boolean;
  connected: boolean;
}

export interface RoomView {
  code: string;
  mode: RoomMode;
  mapType: MapType;
  mapSize: MapSize;
  phase: 'lobby' | 'playing' | 'ended';
  host: number;
  seats: Seat[];
}

/** İlk mesaj `hello`: oturum belirteci (`kimlik`) ile kimlik doğrulama. */
export type ClientMessage =
  | { t: 'hello'; kimlik: string }
  | { t: 'civ'; civilization: CivilizationId }
  | { t: 'ready'; ready: boolean }
  | { t: 'ai'; slot: number; level: AiLevel | null }
  | { t: 'start' }
  | { t: 'turn'; turn: number; commands: Command[] }
  | { t: 'hash'; turn: number; hash: string }
  | { t: 'result'; winnerTeam: number };

export type ServerMessage =
  | { t: 'room'; room: RoomView; you: number }
  | { t: 'start'; config: GameConfig; you: number; turn: number; history: Command[][] }
  | { t: 'turn'; turn: number; commands: Command[] }
  | { t: 'wait'; slot: number; until: number }
  | { t: 'desync'; turn: number }
  | { t: 'ended'; winnerTeam: number | null; reason: 'result' | 'desync' | 'abandoned' }
  | { t: 'error'; message: string };

export interface PublicUser { id: number; username: string }
export interface FriendEntry { username: string; status: 'accepted' | 'incoming' | 'outgoing' }
export interface MatchEntry {
  id: number;
  roomCode: string;
  mode: string;
  mapType: string | null;
  mapSize: string | null;
  startedAt: number | null;
  endedAt: number | null;
  result: string | null;
  players: { username: string | null; civilization: string; team: number; ai: boolean }[];
}
