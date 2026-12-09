# Sancak ve Kılıç — çevrimiçi sunucu

Cloudflare Worker + Durable Object (`Room`) + D1 (`DB`). Hesap, arkadaş listesi, maç geçmişi ve lockstep oda rölesi.

## Uçlar
| Uç | Açıklama |
|---|---|
| `POST /api/register` `{username, phrase}` | Kayıt (kullanıcı adı 3–16 harf/rakam/_, parola ≥ 8). Yanıt `{kimlik, user}` |
| `POST /api/login` `{username, phrase}` | Giriş; aynı IP + kullanıcı için 10 dk'da 10 deneme |
| `GET /api/me` | `Authorization: Bearer <kimlik>` |
| `GET/POST /api/friends` `{username}` | İstek yollar; karşı taraftan istek varsa kabul eder |
| `GET /api/matches` | Son 20 maç |
| `POST /api/rooms` `{mode, mapType, mapSize}` | 6 harfli oda kodu |
| `GET /ws/room/:code` | WebSocket; ilk mesaj `{t:'hello', kimlik}` |

Protokol tipleri: `src/net/protocol.ts`.

## Yerel çalıştırma
```bash
cd worker
npx wrangler d1 migrations apply sancak --local
echo 'OTURUM_IMZA=<en az 32 karakter rastgele>' > .dev.vars   # git'e girmez
npx wrangler dev --local
```
Testler (`npm test`) Worker'ı kendisi geçici D1 deposuyla başlatır.

## Yayın (kullanıcı yapar)
```bash
cd worker
npx wrangler login
npx wrangler d1 create sancak          # çıkan database_id'yi wrangler.jsonc'ye yaz
npx wrangler d1 migrations apply sancak --remote
npx wrangler secret put OTURUM_IMZA    # rastgele, en az 32 karakter
npx wrangler deploy
```
Çıkan Worker adresi istemci derlemesinde `VITE_API_URL` olarak verilir (GitHub deposunda
Settings → Variables → `API_URL`; Pages iş akışı bunu kullanır). CORS `*` olduğundan Pages kökeninden erişilir.
