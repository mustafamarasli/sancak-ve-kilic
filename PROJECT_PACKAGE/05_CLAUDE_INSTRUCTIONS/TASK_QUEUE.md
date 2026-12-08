# TASK_QUEUE (v1.0.0)

Biçim: amaç · dosyalar · kabul · test · bağımlılık. Ortak test: `npm run typecheck && npm test && npm run build`.

## Faz 1 — AI'a karşı serbest savaş
- **T-101 Proje iskeleti** · package.json, tsconfig, vite, vitest, playwright, eslint, index.html, src/main.ts · `npm run dev` boş Babylon sahnesi açar; ESLint `src/sim` yasakları aktif · ortak · —
- **T-102 Veri tabloları** · src/data/* · FR-05 tabloları birebir; tip güvenli erişim · `data.test.ts` · T-101
- **T-103 Sim çekirdeği** · sim/types, world, rng, fixed, serialize · `createGame/step/hashState`, serileştirme gidiş-dönüş · `world.test.ts` (AC-10 iskeleti) · T-102
- **T-104 Harita üretimi** · sim/map/generate.ts · 5 tip × 3 boy, AC-09 · `map.test.ts` · T-103
- **T-105 Yol bulma + hareket** · sim/path, movement · A*, grup yayılma, çarpışma kaçınma (basit ayrılma) · `path.test.ts` · T-104
- **T-106 Toplama + ekonomi** · sim/gather · AC-01, AC-02 · `gather.test.ts` · T-105
- **T-107 İnşa + üretim + nüfus** · sim/build, produce · AC-02, AC-03 · `build.test.ts` · T-106
- **T-108 Savaş** · sim/combat · AC-06, mermi (ok) süresi, kule/hisar atışı · `combat.test.ts` · T-107
- **T-109 Çağ + teknoloji + medeniyet bonusları** · sim/age · AC-04, AC-05 · `age.test.ts` · T-108
- **T-110 Görüş + zafer** · sim/vision, victory · AC-14, AC-15 · `vision.test.ts` · T-109
- **T-111 AI** · ai/controller · AC-07, AC-08 · `ai.test.ts` · T-110
- **T-112 Render** · render/* · arazi, prosedürel modeller, instance çizimi, sis, seçim halkası; 200 birimde akıcı · Playwright duman testi · T-110
- **T-113 Dokunmatik giriş + kamera** · input/touch, render/camera · AC-12 · Playwright · T-112
- **T-114 Arayüz** · ui/* · menü, kurulum, HUD, komut paneli, mini harita, bitiş · AC-13 · Playwright · T-113
- **T-115 Kaydet/yükle** · save/store · AC-11 · Vitest (fake-indexeddb) + Playwright · T-114
- **T-116 Faz 1 kapanış** · performans ölçümü (AC-21), IMPLEMENTATION_STATUS, CHANGELOG · ortak + `npm run e2e` · T-115

## Faz 2 — Osmanlı kampanyası
- **T-201 Görev altyapısı** · campaign/missions, scripts · tetikleyiciler (süre, alan, varlık yok oldu), hedef listesi, sabit tohumlu harita · Vitest · T-116
- **T-202 Ara sahneler** · campaign/cutscene · kodla üretilmiş görsel (SVG/canvas sahne) + metin, Geç düğmesi · Playwright · T-201
- **T-203 Görevler 1–4** · Söğüt'ün Kuruluşu (köy kur, 20 köylü), Bursa Kuşatması (şehri ele geçir), Rumeli'ye Geçiş (köprübaşı tut 10 dk), Kosova (ordu yen) · Vitest betik testi · T-202
- **T-204 Görevler 5–8** · Niğbolu (savunma 15 dk), Ankara Sonrası Toparlanma (ekonomi hedefi), Varna (2 ordu), İstanbul'un Fethi (surları yık, merkezi al) · Vitest · T-203
- **T-205 Faz 2 kapanış** · ilerleme kaydı, AC-16 · ortak + e2e · T-204

## Faz 3 — Online + hesap
- **T-301 Worker iskeleti + D1 şeması** · worker/* · `wrangler dev` yerel çalışır · Vitest · T-205
- **T-302 Hesap API** · kayıt/giriş/me, PBKDF2, imzalı oturum, hız sınırı · AC-18 · T-301
- **T-303 Arkadaş + maç geçmişi** · AC-18 · T-302
- **T-304 Oda DO + lockstep sunucu** · Room DO, oda kodu (6 harf), koltuk/AI, tur dağıtımı · Vitest · T-303
- **T-305 İstemci lockstep + lobi UI** · net/*, ui/online · AC-17 · T-304
- **T-306 Faz 3 kapanış** · senkron hatası ekranı, kopma/yeniden bağlanma (30 sn), CHANGELOG · T-305

## Faz 4 — Cila ve yayın
- **T-401 CC0 modeller** · Quaternius/Kenney GLB'leri `public/models/` + ModelRegistry; lisans dosyası · e2e · T-306
- **T-402 Ses** · müzik/efekt CC0; Piper TTS ile TR/EN/FR/ZH birim cevapları (üretim betiği `tools/voices.sh`); Moğol/Roma nara · e2e · T-401
- **T-403 PWA** · vite-plugin-pwa, ikonlar, çevrimdışı · AC-19 · T-402
- **T-404 Yayın dosyaları** · `.github/workflows/pages.yml`, `worker/README` deploy talimatı, AC-20 betiği · T-403
- **T-405 Teslim raporu** · iPhone kontrol listesi, kullanıcının yapması gerekenler (repo oluştur/push, `wrangler deploy`) · T-404
