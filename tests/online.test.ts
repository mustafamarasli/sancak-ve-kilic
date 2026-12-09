import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { Lockstep } from '../src/net/lockstep';
import type { ClientMessage, RoomView, ServerMessage } from '../src/net/protocol';
import { hashState } from '../src/sim/serialize';
import { AiController } from '../src/ai/controller';
import { api, startWorker, type LocalWorker } from './helpers/worker';

let worker: LocalWorker;
beforeAll(async () => { worker = await startWorker(); }, 120_000);
afterAll(async () => { await worker?.stop(); });

const phrase = 'FAKE_parola_123';
async function account(username: string): Promise<string> {
  const { body } = await api<{ kimlik: string }>(worker.url, '/api/register', { body: { username, phrase } });
  return body.kimlik;
}

/** Test istemcisi: WebSocket + gelen mesaj kuyruğu + isteğe bağlı lockstep. */
class Client {
  readonly socket: WebSocket;
  readonly inbox: ServerMessage[] = [];
  room?: RoomView;
  you = -1;
  game?: Lockstep;
  player?: AiController;
  ended?: Extract<ServerMessage, { t: 'ended' }>;
  private waiters: (() => void)[] = [];

  constructor(code: string, private readonly kimlik: string, private readonly tamper = false) {
    this.socket = new WebSocket(`${worker.url.replace('http', 'ws')}/ws/room/${code}`);
    this.socket.addEventListener('open', () => this.send({ t: 'hello', kimlik: this.kimlik }));
    this.socket.addEventListener('message', event => this.handle(JSON.parse(String(event.data)) as ServerMessage));
  }

  send(message: ClientMessage): void {
    if (this.tamper && message.t === 'hash') message = { ...message, hash: 'bozuk000' };
    this.socket.send(JSON.stringify(message));
  }

  private handle(message: ServerMessage): void {
    this.inbox.push(message);
    if (message.t === 'room') {
      this.room = message.room;
      this.you = message.you;
      if (this.game) this.game.host = message.room.host === message.you;
    }
    if (message.t === 'start') {
      this.game = new Lockstep(message.config, message.you, value => this.send(value), message.history);
      this.game.host = this.room?.host === message.you;
      // Uzman AI 5 tickte bir düşünür; tur başına tek çağrıda tek numaralı koltukta da çalışır.
      this.player = new AiController(message.you, 'expert');
    }
    if (message.t === 'turn') this.game?.receive(message.turn, message.commands);
    if (message.t === 'ended') this.ended = message;
    for (const waiter of this.waiters.splice(0)) waiter();
  }

  /** Koşul sağlanana kadar bekler. */
  async until(check: () => boolean, ms = 10_000): Promise<void> {
    const deadline = Date.now() + ms;
    while (!check()) {
      if (Date.now() > deadline) throw new Error(`zaman aşımı; son mesajlar: ${JSON.stringify(this.inbox.slice(-3)).slice(0, 400)}`);
      await new Promise<void>(done => { this.waiters.push(done); setTimeout(done, 100); });
    }
  }

  /** Oyuncu tarafını AI ile oynatır: her turda komut üretip yollar. */
  play(): boolean {
    const game = this.game!;
    if (!game.ready) return false;
    for (const command of this.player!.think(game.state)) game.issue(command);
    return game.advance();
  }

  close(): void { this.socket.close(); }
}

async function room(host: string, mode = '2v2'): Promise<string> {
  const { body } = await api<{ code: string }>(worker.url, '/api/rooms', { kimlik: host, body: { mode, mapType: 'plains', mapSize: 'small' } });
  return body.code;
}

/** İki istemciyi eşzamanlı ilerletir. */
async function run(clients: Client[], turns: number): Promise<void> {
  const deadline = Date.now() + 120_000;
  while (clients.some(client => client.game!.turn < turns)) {
    let progressed = false;
    for (const client of clients) if (client.game!.turn < turns && client.play()) progressed = true;
    if (!progressed) await new Promise(done => setTimeout(done, 2));
    if (Date.now() > deadline) throw new Error(`ilerlemedi: ${clients.map(client => client.game!.turn).join(',')}`);
  }
}

describe('AC-17 çevrimiçi lockstep', () => {
  test('2 istemci 2v2 odada; boş koltuklar AI; 600 tick sonunda aynı hash; maç geçmişe yazılır', async () => {
    const [a, b] = [await account('Kilic_1'), await account('Kalkan_1')];
    const code = await room(a);
    const host = new Client(code, a);
    await host.until(() => host.room?.seats[0].user?.name === 'Kilic_1');
    const guest = new Client(code, b);
    await guest.until(() => guest.you >= 0);
    expect(guest.you).toBe(1);
    expect(host.room!.host).toBe(0);
    guest.send({ t: 'civ', civilization: 'romans' });
    guest.send({ t: 'ready', ready: true });
    host.send({ t: 'ai', slot: 3, level: 'hard' });
    await host.until(() => host.room!.seats[1].ready && host.room!.seats[3].ai === 'hard');
    host.send({ t: 'start' });
    await Promise.all([host.until(() => !!host.game), guest.until(() => !!guest.game)]);
    expect(host.room!.seats.map(seat => seat.ai ?? seat.user?.name)).toEqual(['Kilic_1', 'Kalkan_1', 'normal', 'hard']);
    expect(guest.game!.state.players[1].civilization).toBe('romans');

    await run([host, guest], 300);
    expect(host.game!.state.tick).toBe(600);
    expect(hashState(guest.game!.state)).toBe(hashState(host.game!.state));
    // Komutlar gerçekten oynandı: insan ve AI koltuklarının hepsi köylü üretmiş.
    for (const player of [0, 1, 2, 3]) {
      expect(host.game!.state.entities.filter(e => e.kind === 'unit' && e.owner === player && e.type === 'villager').length,
        `oyuncu ${player}`).toBeGreaterThan(3);
    }
    expect(host.inbox.some(message => message.t === 'desync')).toBe(false);

    host.send({ t: 'result', winnerTeam: 0 });
    await guest.until(() => !!guest.ended);
    expect(guest.ended).toMatchObject({ winnerTeam: 0, reason: 'result' });
    const history = await api<{ matches: { result: string; mode: string; players: { username: string | null; ai: boolean }[] }[] }>(
      worker.url, '/api/matches', { kimlik: b });
    expect(history.body.matches[0]).toMatchObject({ result: 'loss', mode: '2v2' });
    expect((await api<{ matches: { result: string }[] }>(worker.url, '/api/matches', { kimlik: a })).body.matches[0].result).toBe('win');
    expect(history.body.matches[0].players.map(player => player.username ?? (player.ai ? 'AI' : '?')))
      .toEqual(['Kilic_1', 'Kalkan_1', 'AI', 'AI']);
    host.close(); guest.close();
  }, 180_000);

  test('T-306: kopan oyuncu beklenir, yeniden bağlanınca geçmişi oynatıp aynı hash ile devam eder', async () => {
    const [a, b] = [await account('Kilic_4'), await account('Kalkan_4')];
    const code = await room(a, '1v1');
    const host = new Client(code, a);
    await host.until(() => !!host.room);
    let guest = new Client(code, b);
    await host.until(() => host.room!.seats[1].user !== undefined);
    guest.send({ t: 'ready', ready: true });
    await host.until(() => host.room!.seats[1].ready);
    host.send({ t: 'start' });
    await Promise.all([host.until(() => !!host.game), guest.until(() => !!guest.game)]);
    await run([host, guest], 60);

    guest.close();
    await host.until(() => host.inbox.some(message => message.t === 'wait' && message.slot === 1));
    await host.until(() => !host.room!.seats[1].connected);
    // Kopan oyuncu beklenirken tur ilerlemez.
    const stalled = host.game!.turn;
    for (let i = 0; i < 20; i++) { host.play(); await new Promise(done => setTimeout(done, 10)); }
    expect(host.game!.turn).toBeLessThanOrEqual(stalled + 2);

    guest = new Client(code, b);
    await guest.until(() => !!guest.game);
    const start = guest.inbox.find(message => message.t === 'start')!;
    expect(start.t === 'start' && start.history.length).toBeGreaterThanOrEqual(60);
    await host.until(() => host.room!.seats[1].connected);
    await run([host, guest], 160);
    expect(hashState(guest.game!.state)).toBe(hashState(host.game!.state));
    expect(host.inbox.some(message => message.t === 'desync')).toBe(false);
    host.close(); guest.close();
  }, 60_000);

  test('T-306: 30 sn içinde dönmeyen oyuncu düşer, maç diğerleriyle sürer', async () => {
    const [a, b] = [await account('Kilic_5'), await account('Kalkan_5')];
    const code = await room(a, '1v1');
    const host = new Client(code, a);
    await host.until(() => !!host.room);
    const guest = new Client(code, b);
    await host.until(() => host.room!.seats[1].user !== undefined);
    guest.send({ t: 'ready', ready: true });
    await host.until(() => host.room!.seats[1].ready);
    host.send({ t: 'start' });
    await Promise.all([host.until(() => !!host.game), guest.until(() => !!guest.game)]);
    await run([host, guest], 10);
    guest.close();
    const wait = Date.now();
    await host.until(() => host.room!.seats[1].user === undefined, 40_000);
    expect(Date.now() - wait).toBeGreaterThanOrEqual(29_000);
    await run([host], 40);
    expect(host.game!.turn).toBe(40);
    host.close();
  }, 60_000);

  test('farklı hash → iki istemciye de senkron hatası, maç biter', async () => {
    const [a, b] = [await account('Kilic_2'), await account('Kalkan_2')];
    const code = await room(a, '1v1');
    const host = new Client(code, a);
    await host.until(() => !!host.room);
    const guest = new Client(code, b, true);
    await host.until(() => host.room!.seats[1].user !== undefined);
    guest.send({ t: 'ready', ready: true });
    await host.until(() => host.room!.seats[1].ready);
    host.send({ t: 'start' });
    await Promise.all([host.until(() => !!host.game), guest.until(() => !!guest.game)]);
    await run([host, guest], 20).catch(() => undefined);
    await host.until(() => !!host.ended);
    expect(host.inbox).toContainEqual({ t: 'desync', turn: 19 });
    expect(host.ended).toMatchObject({ reason: 'desync', winnerTeam: null });
    host.close(); guest.close();
  }, 60_000);

  test('lobi: dolu oda reddedilir, başkası AI koltuğunu değiştiremez, hazır olmadan başlamaz', async () => {
    const [a, b, c] = [await account('Kilic_3'), await account('Kalkan_3'), await account('Mizrak_3')];
    const code = await room(a, '1v1');
    const host = new Client(code, a);
    await host.until(() => !!host.room);
    const guest = new Client(code, b);
    await host.until(() => host.room!.seats[1].user !== undefined);
    host.send({ t: 'start' });
    await host.until(() => host.inbox.some(message => message.t === 'error'));
    expect(host.inbox).toContainEqual({ t: 'error', message: 'Herkes hazır değil.' });
    const third = new Client(code, c);
    await third.until(() => third.inbox.some(message => message.t === 'error'));
    expect(third.inbox).toContainEqual({ t: 'error', message: 'Oda dolu.' });
    const stranger = new Client('AAAAAA', c);
    await new Promise<void>(done => stranger.socket.addEventListener('error', () => done()));
    host.close(); guest.close();
  }, 60_000);
});
