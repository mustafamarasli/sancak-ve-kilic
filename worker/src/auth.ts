/** Parola özeti (PBKDF2-SHA256, 100 000 tur) ve durumsuz HMAC imzalı oturum belirteci (D-022, D-033). */

const ITERATIONS = 100_000;
const SESSION_SECONDS = 30 * 24 * 60 * 60;
const encoder = new TextEncoder();

export const USERNAME = /^[A-Za-z0-9_]{3,16}$/;
export const PHRASE_LENGTH = { min: 8, max: 128 };

function base64url(bytes: Uint8Array): string {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64url(text: string): Uint8Array {
  const plain = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(plain, char => char.charCodeAt(0));
}

const hex = (bytes: Uint8Array) => [...bytes].map(byte => byte.toString(16).padStart(2, '0')).join('');

/** Sabit süreli karşılaştırma. */
function equal(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index++) diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return diff === 0;
}

async function derive(phrase: string, salt: Uint8Array): Promise<string> {
  const material = await crypto.subtle.importKey('raw', encoder.encode(phrase), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, material, 256);
  return hex(new Uint8Array(bits));
}

export async function digestPhrase(phrase: string): Promise<{ digest: string; salt: string }> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { digest: await derive(phrase, salt), salt: hex(salt) };
}

export async function checkPhrase(phrase: string, digest: string, salt: string): Promise<boolean> {
  const bytes = Uint8Array.from(salt.match(/../g) ?? [], pair => parseInt(pair, 16));
  return equal(await derive(phrase, bytes), digest);
}

export interface Session { id: number; name: string; exp: number }

async function hmac(seal: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', encoder.encode(seal), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function sign(user: { id: number; name: string }, seal: string, now = Date.now()): Promise<string> {
  const session: Session = { ...user, exp: Math.floor(now / 1000) + SESSION_SECONDS };
  const body = base64url(encoder.encode(JSON.stringify(session)));
  const signature = await crypto.subtle.sign('HMAC', await hmac(seal), encoder.encode(body));
  return `${body}.${base64url(new Uint8Array(signature))}`;
}

/** Geçerli ve süresi dolmamış belirteçse oturumu, değilse `null` döner. */
export async function verify(credential: string, seal: string, now = Date.now()): Promise<Session | null> {
  const [body, signature, extra] = credential.split('.');
  if (!body || !signature || extra !== undefined) return null;
  try {
    const valid = await crypto.subtle.verify('HMAC', await hmac(seal), fromBase64url(signature), encoder.encode(body));
    if (!valid) return null;
    const session = JSON.parse(new TextDecoder().decode(fromBase64url(body))) as Session;
    if (typeof session.id !== 'number' || typeof session.name !== 'string' || session.exp * 1000 < now) return null;
    return session;
  } catch {
    return null;
  }
}
