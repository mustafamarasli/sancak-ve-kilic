# SYSTEM_ARCHITECTURE (v1.0.0)

## Katmanlar
| Katman | Klasör | Sorumluluk | Bağımlı olabileceği |
|---|---|---|---|
| data | `src/data` | Medeniyet, birim, bina, çağ, teknoloji tabloları (saf veri) | — |
| sim | `src/sim` | Deterministik oyun durumu ve kuralları | data |
| ai | `src/ai` | Rakip karar verici; yalnız `Command` üretir | sim (salt okunur), data |
| render | `src/render` | Babylon.js sahne, modeller, sis, seçim halkaları | sim (salt okunur), data |
| input | `src/input` | Dokunma → seçim/komut; kamera | render, game |
| ui | `src/ui` | Menü, HUD, paneller (DOM + CSS, parşömen tema) | game, data |
| audio | `src/audio` | Müzik, efekt, birim cevap sesleri | data |
| save | `src/save` | IndexedDB kaydet/yükle, otomatik kayıt | sim |
| game | `src/game` | Oyun döngüsü, mod akışı, katmanları bağlar | hepsi |
| campaign | `src/campaign` | Faz 2: görev betikleri, ara sahneler | sim, game |
| net | `src/net` | Faz 3: hesap API + WebSocket lockstep | sim |
| worker | `worker/` | Faz 3: Cloudflare Worker + Durable Object + D1 | — |

## Simülasyon kuralları (zorunlu)
- Sabit adım: **20 tick/sn** (`TICK_MS = 50`). Render iki tick arasında görsel ara değer hesaplar.
- Yalnız tamsayı matematik: konum birimi **1/1000 karo** (`FP = 1000`). `src/sim` içinde `Math.random`, `Date.now`, `performance.now` YASAK (ESLint ile denetlenir).
- RNG: `mulberry32`, durumu `GameState.rng` içinde.
- Tüm oyuncu ve AI eylemleri `Command` nesnesidir; `step(state, commands)` tek giriş noktasıdır. Aynı tohum + aynı komut dizisi → aynı `hashState()`.
- Varlıklar artan id ile tutulur; tüm döngüler id sırasıyla.
- Yol bulma: karo ızgarasında A* (8 yön, köşe kesme yok, düğüm sınırı); grup hareketinde hedef etrafında spiral yayılma.
- Görüş: oyuncu başına `Uint8Array` (0 keşfedilmemiş, 1 keşfedilmiş, 2 görünür), birkaç tickte bir güncellenir.

## Online (Faz 3)
- Lockstep: 2 tick = 1 tur; istemci komutunu `tur+2` için yollar, Durable Object turu toplayıp yayınlar. Her 20 turda `hashState` karşılaştırılır; uyuşmazlıkta maç "senkron hatası" ile biter.
- Boş koltuk AI'ı oda sahibinin istemcisinde çalışır.
- HTTP API: `POST /api/register`, `POST /api/login`, `GET /api/me`, `GET/POST /api/friends`, `GET /api/matches`, `POST /api/rooms`; WebSocket `/ws/room/:code`.
- Parola saklama PBKDF2-SHA256 (100 000 tur, 16 bayt tuz). Oturum HMAC-SHA256 imzalı, 30 gün; imza anahtarı Worker ortam değişkeninden (wrangler ile tanımlanır).

## Varlıklar
- Modeller önce `src/render/procedural/` içinde kodla üretilen low-poly modellerdir (her zaman çalışır). CC0 GLB dosyaları `public/models/` altına konursa onlar tercih edilir.
- Sesler `public/audio/`; dosya yoksa sessiz devam (hata yok).
