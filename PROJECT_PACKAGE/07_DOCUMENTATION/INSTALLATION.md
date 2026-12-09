# INSTALLATION

```bash
npm ci
npm run dev        # http://localhost:5173
npm run typecheck && npm run lint && npm test
npx playwright install chromium && npx playwright test --project chromium-mobil
# WebKit (iPhone benzetimi) sistem kitaplıkları olan makinede:
npx playwright install --with-deps webkit && npx playwright test --project webkit-iphone
npm run build      # dist/ (service worker dahil)
npm run check:ac20
```

## GitHub Pages
Repo `sancak-ve-kilic` oluşturulup kod `main` dalına gönderilince `.github/workflows/pages.yml` denetler, derler ve yayınlar
(Settings → Pages → Source: **GitHub Actions**). Adres: `https://<kullanıcı>.github.io/sancak-ve-kilic/`.
Yayın derlemesi Oyun Kapısı betiğini içerir; adres yayında olunca sunucuda: `oyun-kapi oyun-ekle sancak-ve-kilic <adres> --ad "Sancak ve Kılıç"`.

## Cloudflare (çevrimiçi)
```bash
cd worker
npx wrangler login
npx wrangler d1 create sancak                 # database_id → wrangler.jsonc
npx wrangler d1 migrations apply sancak --remote
npx wrangler secret put OTURUM_IMZA            # rastgele, en az 32 karakter
npx wrangler deploy
```
Çıkan Worker adresini GitHub deposunda Settings → Variables → `API_URL` olarak ekleyin; sonraki Pages yayını kullanır.
