import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { api, startWorker, type LocalWorker } from './helpers/worker';

let worker: LocalWorker;
beforeAll(async () => { worker = await startWorker(); }, 120_000);
afterAll(async () => { await worker?.stop(); });

const phrase = 'FAKE_parola_123';
async function account(username: string): Promise<string> {
  const { status, body } = await api<{ kimlik: string }>(worker.url, '/api/register', { body: { username, phrase } });
  expect(status).toBe(201);
  return body.kimlik;
}

describe('T-301 Worker iskeleti', () => {
  test('sağlık ucu, CORS ön isteği ve bilinmeyen yol', async () => {
    expect(await api(worker.url, '/api/health')).toEqual({ status: 200, body: { ok: true } });
    const preflight = await fetch(`${worker.url}/api/login`, { method: 'OPTIONS' });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get('Access-Control-Allow-Headers')).toContain('Authorization');
    expect((await api(worker.url, '/api/yok')).status).toBe(404);
  });
});

describe('AC-18 hesap', () => {
  test('kayıt → giriş → me; yanlış parola ve tekrar kayıt reddedilir', async () => {
    const kimlik = await account('Osman_1');
    expect(await api(worker.url, '/api/me', { kimlik })).toMatchObject({ status: 200, body: { user: { username: 'Osman_1' } } });
    expect((await api(worker.url, '/api/register', { body: { username: 'osman_1', phrase } })).status).toBe(409);
    const login = await api<{ kimlik: string }>(worker.url, '/api/login', { body: { username: 'osman_1', phrase } });
    expect(login.status).toBe(200);
    expect((await api(worker.url, '/api/me', { kimlik: login.body.kimlik })).body).toMatchObject({ user: { username: 'Osman_1' } });
    expect(await api(worker.url, '/api/login', { body: { username: 'Osman_1', phrase: 'FAKE_yanlis_parola' } }))
      .toEqual({ status: 401, body: { error: 'Kullanıcı adı veya parola hatalı.' } });
    expect((await api(worker.url, '/api/login', { body: { username: 'Kimse_yok', phrase } })).status).toBe(401);
  });

  test('geçersiz kullanıcı adı, kısa parola, bozuk/eksik oturum', async () => {
    expect((await api(worker.url, '/api/register', { body: { username: 'ab', phrase } })).status).toBe(400);
    expect((await api(worker.url, '/api/register', { body: { username: 'boşluk var', phrase } })).status).toBe(400);
    expect((await api(worker.url, '/api/register', { body: { username: 'Kisa_1', phrase: 'kisa' } })).status).toBe(400);
    expect((await api(worker.url, '/api/me')).status).toBe(401);
    const kimlik = await account('Orhan_1');
    const forged = kimlik.replace(/^[^.]+/, Buffer.from(JSON.stringify({ id: 1, name: 'x', exp: 4e9 })).toString('base64url'));
    expect((await api(worker.url, '/api/me', { kimlik: forged })).status).toBe(401);
  });

  test('girişte hız sınırı: aynı kullanıcı için 10 denemeden sonra 429', async () => {
    await account('Murad_1');
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 11; attempt++) {
      statuses.push((await api(worker.url, '/api/login', { body: { username: 'Murad_1', phrase: 'FAKE_yanlis_parola' } })).status);
    }
    expect(statuses.slice(0, 10).every(status => status === 401)).toBe(true);
    expect(statuses[10]).toBe(429);
    expect((await api(worker.url, '/api/login', { body: { username: 'Murad_1', phrase } })).status).toBe(429);
  }, 60_000);
});

describe('AC-18 arkadaş ve maç geçmişi', () => {
  test('istek → karşı tarafta gelen istek → kabul → iki tarafta arkadaş', async () => {
    const a = await account('Bayezid_1');
    const b = await account('Mehmed_1');
    expect((await api(worker.url, '/api/friends', { kimlik: a, body: { username: 'Kimse_yok' } })).status).toBe(404);
    expect((await api(worker.url, '/api/friends', { kimlik: a, body: { username: 'bayezid_1' } })).status).toBe(400);
    expect((await api(worker.url, '/api/friends', { kimlik: a, body: { username: 'mehmed_1' } })).body)
      .toEqual({ friends: [{ username: 'Mehmed_1', status: 'outgoing' }] });
    expect((await api(worker.url, '/api/friends', { kimlik: b })).body).toEqual({ friends: [{ username: 'Bayezid_1', status: 'incoming' }] });
    expect((await api(worker.url, '/api/friends', { kimlik: b, body: { username: 'Bayezid_1' } })).body)
      .toEqual({ friends: [{ username: 'Bayezid_1', status: 'accepted' }] });
    expect((await api(worker.url, '/api/friends', { kimlik: a })).body).toEqual({ friends: [{ username: 'Mehmed_1', status: 'accepted' }] });
  });

  test('maç geçmişi başta boş; oda kurma doğrulaması', async () => {
    const a = await account('Selim_1');
    expect((await api(worker.url, '/api/matches', { kimlik: a })).body).toEqual({ matches: [] });
    expect((await api(worker.url, '/api/rooms', { kimlik: a, body: { mode: '4v4', mapType: 'plains', mapSize: 'small' } })).status).toBe(400);
    const room = await api<{ code: string }>(worker.url, '/api/rooms', { kimlik: a, body: { mode: '1v1', mapType: 'plains', mapSize: 'small' } });
    expect(room.status).toBe(201);
    expect(room.body.code).toMatch(/^[A-HJ-NP-Z]{6}$/);
    expect((await api(worker.url, '/api/rooms', { body: { mode: '1v1', mapType: 'plains', mapSize: 'small' } })).status).toBe(401);
  });
});
