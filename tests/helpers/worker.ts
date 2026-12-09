import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../..');
const wrangler = join(root, 'node_modules/.bin/wrangler');
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1', NO_COLOR: '1' };
/** Yalnız yerel test imzası; gerçek anahtar `wrangler secret put` ile tanımlanır. */
export const TEST_IMZA = 'FAKE_yerel_test_imzasi_0123456789abcdef';

async function freePort(): Promise<number> {
  return new Promise((done, reject) => {
    const server = createServer().listen(0, '127.0.0.1', () => {
      const address = server.address();
      server.close(() => typeof address === 'object' && address ? done(address.port) : reject(new Error('port')));
    });
  });
}

export interface LocalWorker { url: string; stop(): Promise<void> }

/**
 * Worker'ı `wrangler dev --local` (Miniflare/workerd) ile geçici D1 deposunda başlatır.
 * Test dosyaları paralel koştuğundan iki workerd aynı anda port alabilir; açılmazsa yeniden dener.
 */
export async function startWorker(): Promise<LocalWorker> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await startWorkerOnce();
    } catch (error) {
      if (attempt >= 3) throw error;
    }
  }
}

async function startWorkerOnce(): Promise<LocalWorker> {
  const persist = mkdtempSync(join(tmpdir(), 'sancak-worker-'));
  const cwd = join(root, 'worker');
  const migrate = spawnSync(wrangler, ['d1', 'migrations', 'apply', 'sancak', '--local', '--persist-to', persist], { cwd, env, encoding: 'utf8' });
  if (migrate.status !== 0) throw new Error(`D1 göçü başarısız: ${migrate.stderr || migrate.stdout}`);
  const port = await freePort();
  const inspector = await freePort();
  const child: ChildProcess = spawn(wrangler, ['dev', '--local', '--ip', '127.0.0.1', '--port', String(port), '--inspector-port', String(inspector),
    '--persist-to', persist, '--var', `OTURUM_IMZA:${TEST_IMZA}`, '--var', 'KAYIT_SINIRI:1000', '--show-interactive-dev-session=false'], { cwd, env });
  let log = '';
  child.stdout?.on('data', chunk => { log += chunk; });
  child.stderr?.on('data', chunk => { log += chunk; });
  const url = `http://127.0.0.1:${port}`;
  for (let attempt = 0; ; attempt++) {
    try {
      if ((await fetch(`${url}/api/health`)).ok) break;
    } catch { /* henüz açılmadı */ }
    if (attempt > 120 || child.exitCode !== null) {
      child.kill('SIGTERM');
      rmSync(persist, { recursive: true, force: true });
      throw new Error(`wrangler dev açılmadı:\n${log}`);
    }
    await new Promise(done => setTimeout(done, 250));
  }
  return {
    url,
    async stop() {
      const exited = new Promise(done => child.once('exit', done));
      child.kill('SIGTERM');
      await Promise.race([exited, new Promise(done => setTimeout(done, 5000))]);
      rmSync(persist, { recursive: true, force: true });
    },
  };
}

export async function api<T = Record<string, unknown>>(url: string, path: string, options: { method?: string; body?: unknown; kimlik?: string } = {}):
Promise<{ status: number; body: T }> {
  const response = await fetch(url + path, {
    method: options.method ?? (options.body ? 'POST' : 'GET'),
    headers: { 'Content-Type': 'application/json', ...(options.kimlik ? { Authorization: `Bearer ${options.kimlik}` } : {}) },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  return { status: response.status, body: await response.json() as T };
}
