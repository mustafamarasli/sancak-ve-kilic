import { roomModes, type FriendEntry, type MatchEntry, type RoomMode } from '../../src/net/protocol';
import { checkPhrase, digestPhrase, PHRASE_LENGTH, sign, USERNAME, verify, type Session } from './auth';
import { mapSizes, mapTypes } from './rules';

export { Room } from './room';

export interface Env {
  DB: D1Database;
  ROOM: DurableObjectNamespace;
  /** HMAC oturum imzası; `wrangler secret put OTURUM_IMZA` ile tanımlanır. */
  OTURUM_IMZA?: string;
  /** IP başına saatlik kayıt sınırı (varsayılan 10; yerel testlerde yükseltilir). */
  KAYIT_SINIRI?: string;
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Max-Age': '86400',
};

export const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...cors },
});
const fail = (status: number, message: string) => json({ error: message }, status);

class HttpError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

/** Sabit pencereli sayaç; sınır aşılırsa 429. */
async function limit(env: Env, kind: string, who: string, max: number, windowSeconds: number): Promise<void> {
  const now = Math.floor(Date.now() / 1000);
  const bucket = Math.floor(now / windowSeconds) * windowSeconds;
  const row = await env.DB.prepare(`INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1)
    ON CONFLICT(key) DO UPDATE SET count = CASE WHEN window_start = ?2 THEN count + 1 ELSE 1 END, window_start = ?2
    RETURNING count`).bind(`${kind}:${who}`, bucket).first<{ count: number }>();
  if ((row?.count ?? 0) > max) throw new HttpError(429, 'Çok fazla deneme; biraz sonra tekrar dene.');
}

async function body(request: Request): Promise<Record<string, unknown>> {
  if (Number(request.headers.get('Content-Length') ?? 0) > 4096) throw new HttpError(413, 'İstek çok büyük.');
  try {
    const value: unknown = await request.json();
    if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
  } catch { /* aşağıda */ }
  throw new HttpError(400, 'Geçersiz istek.');
}

function seal(env: Env): string {
  if (!env.OTURUM_IMZA || env.OTURUM_IMZA.length < 32) throw new HttpError(500, 'Sunucu yapılandırılmamış (OTURUM_IMZA).');
  return env.OTURUM_IMZA;
}

async function session(request: Request, env: Env): Promise<Session> {
  const header = request.headers.get('Authorization') ?? '';
  const found = header.startsWith('Bearer ') ? await verify(header.slice(7), seal(env)) : null;
  if (!found) throw new HttpError(401, 'Oturum geçersiz; yeniden giriş yap.');
  return found;
}

const clientIp = (request: Request) => request.headers.get('CF-Connecting-IP') ?? 'yerel';

async function credentials(request: Request): Promise<{ username: string; phrase: string }> {
  const { username, phrase } = await body(request);
  if (typeof username !== 'string' || !USERNAME.test(username)) {
    throw new HttpError(400, 'Kullanıcı adı 3–16 karakter olmalı: harf, rakam veya _.');
  }
  if (typeof phrase !== 'string' || phrase.length < PHRASE_LENGTH.min || phrase.length > PHRASE_LENGTH.max) {
    throw new HttpError(400, `Parola en az ${PHRASE_LENGTH.min} karakter olmalı.`);
  }
  return { username, phrase };
}

async function register(request: Request, env: Env): Promise<Response> {
  await limit(env, 'register', clientIp(request), Number(env.KAYIT_SINIRI) || 10, 3600);
  const { username, phrase } = await credentials(request);
  const { digest, salt } = await digestPhrase(phrase);
  const row = await env.DB.prepare(`INSERT INTO users (username, pw_hash, pw_salt, created_at) VALUES (?, ?, ?, ?)
    ON CONFLICT(username) DO NOTHING RETURNING id`).bind(username, digest, salt, Date.now()).first<{ id: number }>();
  if (!row) return fail(409, 'Bu kullanıcı adı alınmış.');
  const user = { id: row.id, username };
  return json({ kimlik: await sign({ id: user.id, name: username }, seal(env)), user }, 201);
}

async function login(request: Request, env: Env): Promise<Response> {
  const { username, phrase } = await credentials(request);
  await limit(env, 'login', `${clientIp(request)}:${username.toLowerCase()}`, 10, 600);
  const row = await env.DB.prepare('SELECT id, username, pw_hash, pw_salt FROM users WHERE username = ?')
    .bind(username).first<{ id: number; username: string; pw_hash: string; pw_salt: string }>();
  // Kullanıcı yoksa da özet hesaplanır: yanıt süresi kullanıcının varlığını sızdırmaz.
  const valid = await checkPhrase(phrase, row?.pw_hash ?? '0'.repeat(64), row?.pw_salt ?? '00'.repeat(16));
  if (!row || !valid) return fail(401, 'Kullanıcı adı veya parola hatalı.');
  const user = { id: row.id, username: row.username };
  return json({ kimlik: await sign({ id: user.id, name: user.username }, seal(env)), user });
}

async function friends(request: Request, env: Env, me: Session): Promise<Response> {
  if (request.method === 'POST') {
    await limit(env, 'friend', String(me.id), 60, 3600);
    const { username } = await body(request);
    if (typeof username !== 'string' || !USERNAME.test(username)) return fail(400, 'Geçersiz kullanıcı adı.');
    const other = await env.DB.prepare('SELECT id FROM users WHERE username = ?').bind(username).first<{ id: number }>();
    if (!other) return fail(404, 'Kullanıcı bulunamadı.');
    if (other.id === me.id) return fail(400, 'Kendini arkadaş ekleyemezsin.');
    const incoming = await env.DB.prepare('SELECT status FROM friendships WHERE user_id = ? AND friend_id = ?')
      .bind(other.id, me.id).first<{ status: string }>();
    const now = Date.now();
    if (incoming) {
      // Karşı taraftan istek varsa bu POST isteği kabul eder.
      await env.DB.batch([
        env.DB.prepare(`UPDATE friendships SET status = 'accepted' WHERE user_id = ? AND friend_id = ?`).bind(other.id, me.id),
        env.DB.prepare(`INSERT INTO friendships (user_id, friend_id, status, created_at) VALUES (?, ?, 'accepted', ?)
          ON CONFLICT DO UPDATE SET status = 'accepted'`).bind(me.id, other.id, now),
      ]);
    } else {
      await env.DB.prepare(`INSERT INTO friendships (user_id, friend_id, status, created_at) VALUES (?, ?, 'pending', ?)
        ON CONFLICT DO NOTHING`).bind(me.id, other.id, now).run();
    }
  }
  const { results } = await env.DB.prepare(`
    SELECT u.username AS username, CASE f.status WHEN 'accepted' THEN 'accepted' ELSE 'outgoing' END AS status
      FROM friendships f JOIN users u ON u.id = f.friend_id WHERE f.user_id = ?1
    UNION ALL
    SELECT u.username, 'incoming' FROM friendships f JOIN users u ON u.id = f.user_id
      WHERE f.friend_id = ?1 AND f.status = 'pending'
    ORDER BY 1 COLLATE NOCASE`).bind(me.id).all<FriendEntry>();
  return json({ friends: results });
}

async function matches(env: Env, me: Session): Promise<Response> {
  const { results } = await env.DB.prepare(`
    SELECT m.id, m.room_code, m.mode, m.map_type, m.map_size, m.started_at, m.ended_at, mine.result,
      json_group_array(json_object('username', u.username, 'civilization', p.civ, 'team', p.team, 'ai', p.is_ai, 'slot', p.slot)) AS players
    FROM match_players mine
    JOIN matches m ON m.id = mine.match_id
    JOIN match_players p ON p.match_id = m.id
    LEFT JOIN users u ON u.id = p.user_id
    WHERE mine.user_id = ?
    GROUP BY m.id ORDER BY m.id DESC LIMIT 20`).bind(me.id).all<Record<string, string | number | null>>();
  const list: MatchEntry[] = results.map(row => ({
    id: Number(row.id),
    roomCode: String(row.room_code),
    mode: String(row.mode),
    mapType: row.map_type as string | null,
    mapSize: row.map_size as string | null,
    startedAt: row.started_at as number | null,
    endedAt: row.ended_at as number | null,
    result: row.result as string | null,
    players: (JSON.parse(String(row.players)) as { username: string | null; civilization: string; team: number; ai: number; slot: number }[])
      .sort((a, b) => a.slot - b.slot)
      .map(player => ({ username: player.username, civilization: player.civilization, team: player.team, ai: player.ai === 1 })),
  }));
  return json({ matches: list });
}

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

async function createRoom(request: Request, env: Env, me: Session): Promise<Response> {
  await limit(env, 'room', String(me.id), 60, 3600);
  const { mode, mapType, mapSize } = await body(request);
  if (typeof mode !== 'string' || !(mode in roomModes)) return fail(400, 'Geçersiz mod.');
  if (typeof mapType !== 'string' || !mapTypes.includes(mapType)) return fail(400, 'Geçersiz harita türü.');
  if (typeof mapSize !== 'string' || !mapSizes.includes(mapSize)) return fail(400, 'Geçersiz harita boyutu.');
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = Array.from(crypto.getRandomValues(new Uint8Array(6)), byte => LETTERS[byte % LETTERS.length]).join('');
    const stub = env.ROOM.get(env.ROOM.idFromName(code));
    const response = await stub.fetch('https://oda/init', {
      method: 'POST',
      body: JSON.stringify({ code, mode: mode as RoomMode, mapType, mapSize, host: { id: me.id, name: me.name } }),
    });
    if (response.ok) return json({ code }, 201);
    if (response.status !== 409) return fail(500, 'Oda kurulamadı.');
  }
  return fail(503, 'Oda kodu üretilemedi; tekrar dene.');
}

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const { pathname } = url;
  const method = request.method;
  if (method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (pathname === '/api/health') return json({ ok: true });
  if (pathname === '/api/register' && method === 'POST') return register(request, env);
  if (pathname === '/api/login' && method === 'POST') return login(request, env);
  const room = pathname.match(/^\/ws\/room\/([A-Z]{6})$/);
  if (room) {
    if (request.headers.get('Upgrade') !== 'websocket') return fail(426, 'WebSocket gerekli.');
    return env.ROOM.get(env.ROOM.idFromName(room[1])).fetch(request);
  }
  if (pathname === '/api/me' && method === 'GET') {
    const me = await session(request, env);
    return json({ user: { id: me.id, username: me.name } });
  }
  if (pathname === '/api/friends' && (method === 'GET' || method === 'POST')) return friends(request, env, await session(request, env));
  if (pathname === '/api/matches' && method === 'GET') return matches(env, await session(request, env));
  if (pathname === '/api/rooms' && method === 'POST') return createRoom(request, env, await session(request, env));
  return fail(404, 'Bulunamadı.');
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      return await route(request, env);
    } catch (error) {
      if (error instanceof HttpError) return fail(error.status, error.message);
      console.error(error);
      return fail(500, 'Sunucu hatası.');
    }
  },
} satisfies ExportedHandler<Env>;
