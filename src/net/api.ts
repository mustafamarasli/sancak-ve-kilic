import type { FriendEntry, MatchEntry, PublicUser, RoomMode } from './protocol';

const STORE = 'sancak.oturum';

export class ApiError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

/** Worker adresi: derlemede `VITE_API_URL`; geliştirmede `?api=` ile değiştirilebilir. */
export function apiBase(): string | null {
  const override = import.meta.env.DEV ? new URLSearchParams(location.search).get('api') : null;
  const base = override || import.meta.env.VITE_API_URL || '';
  return base ? base.replace(/\/$/, '') : null;
}

interface Stored { kimlik: string; user: PublicUser }

/** Hesap, arkadaş, maç geçmişi ve oda kurma uçları. Oturum belirteci tarayıcıda saklanır. */
export class Api {
  private stored: Stored | null;

  constructor(readonly base: string) {
    try {
      this.stored = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Stored | null;
    } catch {
      this.stored = null;
    }
  }

  get user(): PublicUser | null { return this.stored?.user ?? null; }
  get kimlik(): string | null { return this.stored?.kimlik ?? null; }

  private async call<T>(path: string, body?: unknown): Promise<T> {
    let response: Response;
    try {
      response = await fetch(this.base + path, {
        method: body === undefined ? 'GET' : 'POST',
        headers: { 'Content-Type': 'application/json', ...(this.kimlik ? { Authorization: `Bearer ${this.kimlik}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, 'Sunucuya ulaşılamadı.');
    }
    const data = await response.json().catch(() => ({})) as T & { error?: string };
    if (response.status === 401 && this.stored && path !== '/api/login') this.logout();
    if (!response.ok) throw new ApiError(response.status, data.error ?? 'Sunucu hatası.');
    return data;
  }

  private async enter(path: string, username: string, phrase: string): Promise<PublicUser> {
    const result = await this.call<Stored>(path, { username, phrase });
    this.stored = { kimlik: result.kimlik, user: result.user };
    localStorage.setItem(STORE, JSON.stringify(this.stored));
    return result.user;
  }

  register(username: string, phrase: string): Promise<PublicUser> { return this.enter('/api/register', username, phrase); }
  login(username: string, phrase: string): Promise<PublicUser> { return this.enter('/api/login', username, phrase); }

  logout(): void {
    this.stored = null;
    localStorage.removeItem(STORE);
  }

  async friends(add?: string): Promise<FriendEntry[]> {
    return (await this.call<{ friends: FriendEntry[] }>('/api/friends', add === undefined ? undefined : { username: add })).friends;
  }

  async matches(): Promise<MatchEntry[]> {
    return (await this.call<{ matches: MatchEntry[] }>('/api/matches')).matches;
  }

  async createRoom(mode: RoomMode, mapType: string, mapSize: string): Promise<string> {
    return (await this.call<{ code: string }>('/api/rooms', { mode, mapType, mapSize })).code;
  }

  roomUrl(code: string): string {
    return `${this.base.replace(/^http/, 'ws')}/ws/room/${code}`;
  }
}
