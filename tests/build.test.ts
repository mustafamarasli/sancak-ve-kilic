import { execFileSync } from 'node:child_process';
import { expect, test } from 'vitest';
import { oyunKapisi } from '../tools/pwa';

const html = '<head>\n    <meta charset="utf-8">\n    <title></title>';
const transform = (enabled: boolean) => (oyunKapisi(enabled).transformIndexHtml as (html: string) => string)(html);

test('T-404: Oyun Kapısı yalnız yayın derlemesinde, meta charset satırından hemen sonra', () => {
  expect(transform(false)).toBe(html);
  const lines = transform(true).split('\n').map(line => line.trim());
  expect(lines[1]).toBe('<meta charset="utf-8">');
  expect(lines[2]).toMatch(/^<script src="https:\/\/oracle-sunucu\.tailfb86bb\.ts\.net:10000\/oyun-kapi\/kapi\.js" data-oyun="sancak-ve-kilic" data-oyun-adi="Sancak ve Kılıç"><\/script>$/);
});

test('AC-20: marka adı yok, arayüz metinleri Türkçe (tools/ac20.sh)', () => {
  expect(execFileSync('bash', ['tools/ac20.sh'], { encoding: 'utf8' })).toContain('AC-20 tamam');
});
