import { readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
import type { Plugin } from 'vite';

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

/**
 * Bağımlılıksız PWA: derlemede tüm çıktı ve `public/` dosyalarını önbelleğe alan `sw.js` üretir.
 * Gezinme ağsızken önbellekteki `index.html` ile açılır; `/api` ve WebSocket her zaman ağdan.
 */
export function pwa(): Plugin {
  let publicDir = '';
  return {
    name: 'sancak-pwa',
    apply: 'build',
    configResolved(config) {
      publicDir = config.publicDir;
    },
    generateBundle(_options, bundle) {
      const files = [
        ...Object.keys(bundle),
        ...walk(publicDir).map(path => relative(publicDir, path).split('\\').join('/')),
      ].filter(file => !file.endsWith('.map') && file !== 'sw.js').sort();
      const version = createHash('sha256').update(files.join('\n'))
        .update(Object.values(bundle).map(item => item.type === 'chunk' ? item.code : String(item.source.length)).join('')).digest('hex').slice(0, 12);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: worker(version, ['./', ...files]) });
    },
  };
}

function worker(version: string, files: string[]): string {
  return `// Sancak ve Kılıç çevrimdışı önbelleği (derlemede üretilir).
const CACHE = 'sancak-${version}';
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES.map(file => new URL(file, self.registration.scope)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('sancak-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.includes('/api/')) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.match(new URL('./', self.registration.scope), { ignoreSearch: true, ignoreVary: true })));
    return;
  }
  event.respondWith(caches.match(request, { ignoreSearch: true, ignoreVary: true }).then(hit => hit || fetch(request)));
});
`;
}

/**
 * Oyun Kapısı (kullanıcı kuralı, 2026-12-08): yayın derlemesinde `<meta charset>` satırından hemen sonra
 * giriş/takip betiği. Yalnız `VITE_OYUN_KAPI=1` iken (Pages iş akışı); yerel ve test derlemeleri kapısız.
 */
export function oyunKapisi(enabled: boolean): Plugin {
  return {
    name: 'sancak-oyun-kapisi',
    apply: 'build',
    transformIndexHtml(html) {
      if (!enabled) return html;
      const tag = '<script src="https://oracle-sunucu.tailfb86bb.ts.net:10000/oyun-kapi/kapi.js" data-oyun="sancak-ve-kilic" data-oyun-adi="Sancak ve Kılıç"></script>';
      return html.replace(/(<meta charset="utf-8">)/, `$1\n    ${tag}`);
    },
  };
}
