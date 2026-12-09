import {
  HASH_EVERY, RECONNECT_MS, roomModes,
  type ClientMessage, type RoomMode, type RoomView, type Seat, type ServerMessage,
} from '../../src/net/protocol';
import type { Command, GameConfig, MapSize, MapType } from '../../src/sim/types';
import { verify } from './auth';
import type { Env } from './index';
import { aiLevels, civilizationIds } from './rules';

interface RoomInit { code: string; mode: RoomMode; mapType: MapType; mapSize: MapSize; host: { id: number; name: string } }

const MAX_MESSAGE = 32 * 1024;
const MAX_COMMANDS = 64;
/** İstemci en fazla bu kadar tur ileriye komut yollayabilir. */
const MAX_AHEAD = 8;
const HELLO_MS = 10_000;

interface Client { socket: WebSocket; slot: number | null; userId: number | null }

/**
 * Bir çevrimiçi oda: lobi (koltuk, medeniyet, AI, hazır) ve maçta lockstep röle.
 * Sunucu oyunu simüle etmez; her turda tüm insan koltuklarının komutunu toplayıp
 * koltuk sırasıyla yayınlar. Boş koltuk AI'ı oda sahibinin istemcisinde çalışır.
 */
export class Room implements DurableObject {
  private room: RoomView | null = null;
  private hostUser = 0;
  private clients = new Set<Client>();
  private config: GameConfig | null = null;
  private matchId: number | null = null;
  /** Yayınlanmış turların komutları (yeniden bağlanan istemci baştan oynatır). */
  private history: Command[][] = [];
  private pending = new Map<number, Map<number, Command[]>>();
  private hashes = new Map<number, Map<number, string>>();
  /** Kopan insan koltuğu → bekleme bitişi. */
  private absent = new Map<number, number>();
  private timers = new Map<number, ReturnType<typeof setTimeout>>();
  private loaded: Promise<void>;

  constructor(private readonly state: DurableObjectState, private readonly env: Env) {
    this.loaded = state.blockConcurrencyWhile(async () => {
      const init = await state.storage.get<RoomInit>('init');
      if (init) this.setup(init);
    });
  }

  private setup(init: RoomInit): void {
    const count = roomModes[init.mode];
    this.hostUser = init.host.id;
    this.room = {
      code: init.code, mode: init.mode, mapType: init.mapType, mapSize: init.mapSize, phase: 'lobby', host: 0,
      seats: Array.from({ length: count }, (_, slot): Seat => ({
        slot, team: slot % 2, civilization: civilizationIds[slot % civilizationIds.length], ready: false, connected: false,
      })),
    };
  }

  async fetch(request: Request): Promise<Response> {
    await this.loaded;
    const url = new URL(request.url);
    if (url.pathname === '/init' && request.method === 'POST') {
      if (this.room) return new Response('var', { status: 409 });
      const init = await request.json<RoomInit>();
      await this.state.storage.put('init', init);
      this.setup(init);
      return new Response('ok');
    }
    if (!this.room) return new Response(JSON.stringify({ error: 'Oda bulunamadı.' }), { status: 404 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    this.attach(server);
    return new Response(null, { status: 101, webSocket: client });
  }

  private attach(socket: WebSocket): void {
    const client: Client = { socket, slot: null, userId: null };
    this.clients.add(client);
    const hello = setTimeout(() => { if (client.userId === null) socket.close(4001, 'kimlik yok'); }, HELLO_MS);
    socket.addEventListener('message', event => {
      void this.receive(client, event.data).catch(error => {
        console.error(error);
        this.send(client, { t: 'error', message: 'Sunucu hatası.' });
      });
    });
    const gone = () => {
      clearTimeout(hello);
      if (this.clients.delete(client)) this.leave(client);
    };
    socket.addEventListener('close', gone);
    socket.addEventListener('error', gone);
  }

  private send(client: Client, message: ServerMessage): void {
    try {
      client.socket.send(JSON.stringify(message));
    } catch { /* kapanmış soket */ }
  }

  private broadcast(message: ServerMessage): void {
    const text = JSON.stringify(message);
    for (const client of this.clients) {
      if (client.slot === null) continue;
      try { client.socket.send(text); } catch { /* kapanmış soket */ }
    }
  }

  private publish(): void {
    const room = this.room!;
    for (const client of this.clients) if (client.slot !== null) this.send(client, { t: 'room', room, you: client.slot });
  }

  private async receive(client: Client, data: string | ArrayBuffer): Promise<void> {
    if (typeof data !== 'string' || data.length > MAX_MESSAGE) return;
    let message: ClientMessage;
    try {
      message = JSON.parse(data) as ClientMessage;
    } catch {
      return;
    }
    if (!message || typeof message !== 'object') return;
    if (client.userId === null) {
      if (message.t === 'hello') await this.hello(client, message.kimlik);
      return;
    }
    if (client.slot === null) return;
    const room = this.room!;
    const seat = room.seats[client.slot];
    const host = client.slot === room.host;
    switch (message.t) {
      case 'civ':
        if (room.phase !== 'lobby' || !civilizationIds.includes(message.civilization)) return;
        seat.civilization = message.civilization;
        seat.ready = false;
        return this.publish();
      case 'ready':
        if (room.phase !== 'lobby') return;
        seat.ready = message.ready === true;
        return this.publish();
      case 'ai': {
        const target = room.seats[message.slot];
        if (!host || room.phase !== 'lobby' || !target || target.user) return;
        if (message.level === null) delete target.ai;
        else if (aiLevels.includes(message.level)) target.ai = message.level;
        return this.publish();
      }
      case 'start':
        if (host && room.phase === 'lobby') await this.start(client);
        return;
      case 'turn':
        return this.submit(client.slot, host, message.turn, message.commands);
      case 'hash':
        return this.compare(client.slot, message.turn, message.hash);
      case 'result':
        if (host && room.phase === 'playing' && Number.isInteger(message.winnerTeam)) await this.finish(message.winnerTeam, 'result');
        return;
    }
  }

  private async hello(client: Client, credential: unknown): Promise<void> {
    const seal = this.env.OTURUM_IMZA;
    const session = typeof credential === 'string' && seal ? await verify(credential, seal) : null;
    if (!session) {
      this.send(client, { t: 'error', message: 'Oturum geçersiz; yeniden giriş yap.' });
      client.socket.close(4001, 'kimlik');
      return;
    }
    const room = this.room!;
    // Aynı kullanıcının eski bağlantısı kapatılır; koltuğu korunur.
    for (const other of this.clients) {
      if (other !== client && other.userId === session.id) {
        this.clients.delete(other);
        other.slot = null;
        try { other.socket.close(4000, 'başka bağlantı'); } catch { /* yok */ }
      }
    }
    client.userId = session.id;
    let seat = room.seats.find(candidate => candidate.user?.id === session.id);
    if (!seat && room.phase === 'lobby') {
      const preferred = session.id === this.hostUser ? room.seats[0] : undefined;
      seat = preferred && !preferred.user && !preferred.ai ? preferred : room.seats.find(candidate => !candidate.user && !candidate.ai);
      if (seat) seat.user = { id: session.id, name: session.name };
    }
    if (!seat) {
      this.send(client, { t: 'error', message: room.phase === 'lobby' ? 'Oda dolu.' : 'Maç başlamış.' });
      client.socket.close(4003, 'dolu');
      return;
    }
    client.slot = seat.slot;
    seat.connected = true;
    this.chooseHost();
    if (room.phase === 'lobby') return this.publish();
    // Maça geri dönüş: geçmiş turlar yollanır, bekleme kalkar.
    this.absent.delete(seat.slot);
    clearTimeout(this.timers.get(seat.slot) ?? null);
    this.timers.delete(seat.slot);
    this.send(client, { t: 'room', room, you: seat.slot });
    this.send(client, { t: 'start', config: this.config!, you: seat.slot, turn: this.history.length, history: this.history });
    this.publish();
  }

  /** Oda sahibi: koltuk sırasıyla ilk bağlı insan (oda kurucusu tercih edilir). */
  private chooseHost(): void {
    const room = this.room!;
    const connected = room.seats.filter(seat => seat.user && seat.connected);
    const creator = connected.find(seat => seat.user!.id === this.hostUser);
    room.host = (creator ?? connected[0])?.slot ?? room.host;
  }

  private leave(client: Client): void {
    const room = this.room;
    if (!room || client.slot === null) return;
    const seat = room.seats[client.slot];
    seat.connected = false;
    if (room.phase === 'lobby') {
      delete seat.user;
      seat.ready = false;
    } else if (room.phase === 'playing') {
      const until = Date.now() + RECONNECT_MS;
      this.absent.set(seat.slot, until);
      this.broadcast({ t: 'wait', slot: seat.slot, until });
      this.timers.set(seat.slot, setTimeout(() => this.drop(seat.slot), RECONNECT_MS));
    }
    this.chooseHost();
    this.publish();
  }

  /** 30 sn içinde dönmeyen oyuncu maçtan düşer; birlikleri kalır, turlar onu beklemez. */
  private drop(slot: number): void {
    const room = this.room!;
    this.timers.delete(slot);
    if (!this.absent.has(slot) || room.phase !== 'playing') return;
    this.absent.delete(slot);
    const seat = room.seats[slot];
    delete seat.user;
    if (!room.seats.some(other => other.user)) {
      void this.finish(null, 'abandoned');
      return;
    }
    this.publish();
    this.release();
  }

  private async start(client: Client): Promise<void> {
    const room = this.room!;
    const humans = room.seats.filter(seat => seat.user);
    if (humans.some(seat => !seat.ready && seat.slot !== client.slot) || !humans.every(seat => seat.connected)) {
      this.send(client, { t: 'error', message: 'Herkes hazır değil.' });
      return;
    }
    for (const seat of room.seats) if (!seat.user && !seat.ai) seat.ai = 'normal';
    const teams = new Set(room.seats.map(seat => seat.team));
    if (teams.size < 2) return;
    const seed = crypto.getRandomValues(new Uint32Array(1))[0] & 0x7fffffff;
    this.config = {
      seed, mapType: room.mapType, mapSize: room.mapSize,
      players: room.seats.map(seat => ({ civilization: seat.civilization, team: seat.team, ...(seat.ai ? { ai: seat.ai } : {}) })),
    };
    room.phase = 'playing';
    for (const seat of room.seats) seat.ready = false;
    await this.record(seed);
    this.publish();
    for (const other of this.clients) {
      if (other.slot !== null) this.send(other, { t: 'start', config: this.config, you: other.slot, turn: 0, history: [] });
    }
  }

  private async record(seed: number): Promise<void> {
    const room = this.room!;
    try {
      const row = await this.env.DB.prepare(`INSERT INTO matches (room_code, mode, map_type, map_size, seed, started_at)
        VALUES (?, ?, ?, ?, ?, ?) RETURNING id`).bind(room.code, room.mode, room.mapType, room.mapSize, seed, Date.now())
        .first<{ id: number }>();
      if (!row) return;
      this.matchId = row.id;
      await this.env.DB.batch(room.seats.map(seat => this.env.DB.prepare(`INSERT INTO match_players
        (match_id, user_id, slot, team, civ, is_ai) VALUES (?, ?, ?, ?, ?, ?)`)
        .bind(row.id, seat.user?.id ?? null, seat.slot, seat.team, seat.civilization, seat.ai ? 1 : 0)));
    } catch (error) {
      console.error('maç kaydı', error);
    }
  }

  /** Turu bekleyen insan koltukları: bağlı olanlar ve 30 sn bekleme süresindekiler. */
  private required(): number[] {
    return this.room!.seats.filter(seat => seat.user && (seat.connected || this.absent.has(seat.slot))).map(seat => seat.slot);
  }

  private submit(slot: number, host: boolean, turn: unknown, commands: unknown): void {
    const room = this.room!;
    const next = this.history.length;
    if (room.phase !== 'playing' || !Number.isInteger(turn) || !Array.isArray(commands)) return;
    const at = turn as number;
    if (at < next || at > next + MAX_AHEAD) return;
    const valid = (commands as unknown[]).slice(0, MAX_COMMANDS).filter((command): command is Command => {
      if (!command || typeof command !== 'object') return false;
      const { player, type } = command as { player: unknown; type: unknown };
      if (typeof type !== 'string' || !Number.isInteger(player)) return false;
      return player === slot || (host && !!room.seats[player as number]?.ai);
    });
    let turnMap = this.pending.get(at);
    if (!turnMap) this.pending.set(at, turnMap = new Map());
    if (!turnMap.has(slot)) turnMap.set(slot, valid);
    this.release();
  }

  /** Bütün gerekli koltukların komutu gelen turları sırayla yayınlar. */
  private release(): void {
    const required = this.required();
    while (this.room!.phase === 'playing') {
      const turn = this.history.length;
      const turnMap = this.pending.get(turn);
      // Kopan oyuncu 30 sn beklenirken de tur bekletilir.
      if (!turnMap || required.some(slot => !turnMap.has(slot))) return;
      const commands = [...turnMap.entries()].sort(([a], [b]) => a - b).flatMap(([, list]) => list);
      this.pending.delete(turn);
      this.history.push(commands);
      this.broadcast({ t: 'turn', turn, commands });
    }
  }

  private compare(slot: number, turn: unknown, hash: unknown): void {
    if (this.room!.phase !== 'playing' || !Number.isInteger(turn) || typeof hash !== 'string') return;
    const at = turn as number;
    if (at % HASH_EVERY !== HASH_EVERY - 1 || at >= this.history.length) return;
    let reports = this.hashes.get(at);
    if (!reports) this.hashes.set(at, reports = new Map());
    reports.set(slot, hash);
    if (new Set(reports.values()).size > 1) {
      this.broadcast({ t: 'desync', turn: at });
      void this.finish(null, 'desync');
      return;
    }
    const connected = this.room!.seats.filter(seat => seat.user && seat.connected).map(seat => seat.slot);
    if (connected.every(other => reports.has(other))) this.hashes.delete(at);
  }

  private async finish(winnerTeam: number | null, reason: 'result' | 'desync' | 'abandoned'): Promise<void> {
    const room = this.room!;
    if (room.phase !== 'playing') return;
    room.phase = 'ended';
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
    try {
      if (this.matchId !== null) {
        await this.env.DB.batch([
        this.env.DB.prepare('UPDATE matches SET ended_at = ?, winner_team = ? WHERE id = ?').bind(Date.now(), winnerTeam, this.matchId),
        this.env.DB.prepare(`UPDATE match_players SET result = CASE WHEN ?2 IS NULL THEN ?3
          WHEN team = ?2 THEN 'win' ELSE 'loss' END WHERE match_id = ?1`).bind(this.matchId, winnerTeam, reason),
        ]);
      }
    } catch (error) {
      console.error('maç sonucu', error);
    }
    // Sonuç önce kaydedilir; istemci maç geçmişini hemen sorgulayabilir.
    this.broadcast({ t: 'ended', winnerTeam, reason });
    this.publish();
  }
}

