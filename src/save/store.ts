import { deserialize, serialize } from '../sim/serialize';
import type { MissionProgress } from '../campaign/objectives';
import type { GameState } from '../sim/types';

export type SaveSlot = 'oto' | '1' | '2' | '3' | '4' | '5';
export const slots: SaveSlot[] = ['oto', '1', '2', '3', '4', '5'];

export type { MissionProgress };
interface Save {
  slot: SaveSlot;
  date: number;
  label: string;
  data: string;
  mission?: MissionProgress;
}
export interface AudioSettings {
  music: number;
  sfx: number;
  voice: number;
}
export const defaultAudio: AudioSettings = { music: 35, sfx: 65, voice: 65 };

let database: Promise<IDBDatabase> | undefined;
function db(): Promise<IDBDatabase> {
  return database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('sancak', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('saves', { keyPath: 'slot' });
      request.result.createObjectStore('campaign');
      request.result.createObjectStore('settings');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error: unknown) => {
    database = undefined;
    throw error;
  });
}

async function transaction<T>(store: string, mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await db();
  return new Promise<T>((resolve, reject) => {
    const tx = database.transaction(store, mode);
    const request = action(tx.objectStore(store));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = tx.onabort = () => reject(tx.error ?? request.error);
  });
}

export async function saveGame(slot: SaveSlot, label: string, state: GameState, mission?: MissionProgress): Promise<void> {
  const save: Save = { slot, label, date: Date.now(), data: serialize(state), mission: mission && structuredClone(mission) };
  await transaction('saves', 'readwrite', store => store.put(save));
}

export async function loadGame(slot: SaveSlot): Promise<{ state: GameState; mission?: MissionProgress } | undefined> {
  const save = await transaction<Save | undefined>('saves', 'readonly', store => store.get(slot));
  if (save) return { state: deserialize(save.data), mission: save.mission };
}

export async function listSaves(): Promise<Pick<Save, 'slot' | 'date' | 'label'>[]> {
  const records = await transaction<Save[]>('saves', 'readonly', store => store.getAll());
  return records.map(({ slot, date, label }) => ({ slot, date, label }));
}

export async function completedMissions(): Promise<number[]> {
  const record = await transaction<{ completed: number[] } | undefined>('campaign', 'readonly', store => store.get('osmanli'));
  return record?.completed ?? [];
}

export async function completeMission(id: number): Promise<void> {
  const database = await db();
  await new Promise<void>((resolve, reject) => {
    const tx = database.transaction('campaign', 'readwrite');
    const store = tx.objectStore('campaign');
    const request = store.get('osmanli');
    request.onsuccess = () => {
      const completed = new Set<number>(request.result?.completed ?? []);
      completed.add(id);
      store.put({ completed: [...completed].sort((a, b) => a - b) }, 'osmanli');
    };
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

export async function readSettings(): Promise<AudioSettings> {
  return await transaction<AudioSettings | undefined>('settings', 'readonly', store => store.get('main')) ?? defaultAudio;
}

export async function writeSettings(settings: AudioSettings): Promise<void> {
  await transaction('settings', 'readwrite', store => store.put(settings, 'main'));
}
