# INSTALLATION

```bash
npm ci
npm run dev        # http://localhost:5173
npm test           # birim testleri
npx playwright install webkit && npm run e2e
npm run build      # dist/
```
## GitHub Pages
Repo `mustafamarasli/sancak-ve-kilic` oluşturulup kod push edilince `.github/workflows/pages.yml` derler ve yayınlar (Settings → Pages → Source: GitHub Actions). Adres: `https://mustafamarasli.github.io/sancak-ve-kilic/`.
## Cloudflare (Faz 3)
```bash
cd worker && npx wrangler d1 create sancak && npx wrangler d1 execute sancak --file schema.sql --remote
npx wrangler secret put OTURUM_IMZA   # imza anahtarı (rastgele, en az 32 bayt)
npx wrangler deploy
```
Çıkan Worker adresi istemci derlemesinde `VITE_API_URL` olarak verilir.
