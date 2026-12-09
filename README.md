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

## Yayın (kullanıcı yapar)
1. GitHub'da depo oluşturup gönderin (`main` dalı). Settings → Pages → Source: **GitHub Actions**.
2. Çevrimiçi için Worker'ı yayınlayın: [`worker/README.md`](worker/README.md). Worker adresini Settings → Variables → `API_URL` olarak ekleyin.
3. `main`'e her gönderimde `.github/workflows/pages.yml` denetimleri koşar, `VITE_BASE=/<depo>/` ile derler ve yayınlar.
4. Yayın adresini Oyun Kapısı kataloğuna ekleyin (sunucuda): `oyun-kapi oyun-ekle sancak-ve-kilic <https://adres> --ad "Sancak ve Kılıç"`.

Yayın derlemesi (`VITE_OYUN_KAPI=1`) Oyun Kapısı giriş betiğini içerir; yerel derleme içermez.

## Varlıklar ve lisanslar
- 3B modeller: Kenney (CC0) — [`public/models/KAYNAKLAR.md`](public/models/KAYNAKLAR.md)
- Müzik ve efektler kodla sentezlenir. Birim cevapları isteğe bağlı: `tools/voices.sh` (Piper; model lisanslarını önce okuyun).
- Logo: `assets/branding/` (SVG kaynak, PNG boyutları, ICO).
