# ENVIRONMENT_AND_CONFIG (v1.0.0)

- Node 24, npm. `npm ci` → `npm run dev` (Vite 5173) / `npm run build` (dist/) / `npm test` (Vitest) / `npm run e2e` (Playwright WebKit) / `npm run typecheck`.
- Vite `base`: `VITE_BASE` (GitHub Pages: `/sancak-ve-kilic/`, yerel: `/`).
- `VITE_API_URL`: Faz 3 Worker adresi; boşsa Online menüsü "sunucu yapılandırılmamış" der.
- Worker: D1 bağlama adı `DB`, Durable Object sınıfı `Room`, token imza anahtarı wrangler ile ortam değişkeni olarak tanımlanır.
- Hiçbir anahtar koda veya repoya yazılmaz.
