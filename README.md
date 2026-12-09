# Sancak ve Kılıç

<img src="assets/branding/logo-192.png" width="96" alt="Sancak ve Kılıç logosu">

Tarayıcıda ve iPhone'da (ana ekrana eklenen PWA) oynanan, tarihî medeniyetlerle gerçek zamanlı strateji oyunu.
TypeScript + Babylon.js; deterministik lockstep simülasyon; çevrimiçi oda için Cloudflare Worker.

## Geliştirme
```bash
npm ci
npm run dev            # http://localhost:5173
npm run typecheck && npm run lint && npm test
npx playwright test --project chromium-mobil   # e2e (WebKit kitaplıkları varsa: --project webkit-iphone)
npm run check:ac20     # marka adı / Türkçe arayüz denetimi
```
Geliştirme adres seçenekleri: `?hizli` (hızlı maç), `?ordu=N`, `?model=glb|basit`, `?modeller` (model galerisi), `?api=<adres>`.

## Yayın
- Oyun: https://mustafamarasli.github.io/sancak-ve-kilic/ (GitHub Pages, `gh-pages` şubesi)
- Çevrimiçi sunucu: https://sancak-ve-kilic.marasliemustafa.workers.dev (Worker + D1 `sancak` + Durable Object)
- `main`'e her gönderimde `.github/workflows/pages.yml` denetimleri koşar, `VITE_BASE=/<depo>/` ile derler ve `dist`'i `gh-pages`'e yazar.
  Worker adresi depo değişkeni `API_URL`'den, yoksa iş akışındaki varsayılandan alınır.
- Worker güncellemesi: [`worker/README.md`](worker/README.md) (`npx wrangler deploy`).
- Oyun Kapısı kataloğunda kayıtlı: `sancak-ve-kilic`.

Yayın derlemesi (`VITE_OYUN_KAPI=1`) Oyun Kapısı giriş betiğini içerir; yerel derleme içermez.

## Varlıklar ve lisanslar
- 3B modeller: Kenney (CC0) — [`public/models/KAYNAKLAR.md`](public/models/KAYNAKLAR.md)
- Müzik ve efektler kodla sentezlenir.
- Birim cevapları Mustafa'nın Türkçe seslendirmesidir: metin `src/data/voiceLines.json` (6 medeniyet × 9 birim × 3 olay),
  kayıt sayfası `tools/ses-kayit` (servis `sancak-ses-kayit`, adres `https://oracle-sunucu.tailfb86bb.ts.net:10000/ses-kayit/`).
  İşlenmiş sesler `public/audio/voices/<medeniyet>/<birim>-<olay>.mp3`; kaydı olmayan satırda sentez nara çalar.
- Logo: `assets/branding/` (SVG kaynak, PNG boyutları, ICO).
