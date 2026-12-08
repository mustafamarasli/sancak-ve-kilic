# TEST_PLAN (v1.0.0)

- Birim (Vitest, Node): `tests/*.test.ts` — sim, data, ai, save (fake-indexeddb), worker.
- E2E (Playwright, WebKit, `devices['iPhone 15 Pro Max landscape']`): `e2e/*.spec.ts` — menü akışı, dokunma, kaydet/yükle, kampanya, çevrimdışı.
- Determinizm: kayıtlı komut dizisiyle 3000 tick, hash karşılaştırma.
- AI maçları: headless sim, sabit tohumlar.
- Performans: 200 birimlik sahnede `step` süresi (AC-21).
- iPhone el kontrol listesi teslim raporunda (kodlayıcı beklemez).
