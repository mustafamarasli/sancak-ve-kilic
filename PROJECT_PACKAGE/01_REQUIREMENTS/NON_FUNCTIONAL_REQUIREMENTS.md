# NON_FUNCTIONAL_REQUIREMENTS (v1.0.0)

- NFR-01 Performans: iPhone 17 Pro Max'te 200 birimle hedef 60 FPS, alt sınır 30 FPS. Otomatik ölçüt: masaüstü Chromium'da 200 birimlik deneme sahnesinde `sim.step` ortalaması < 4 ms.
- NFR-02 Çevrimdışı: PWA service worker; ilk yüklemeden sonra AI modu ve kampanya ağsız açılır.
- NFR-03 Deterministik simülasyon: aynı tohum + komutlar → aynı `hashState` (Vitest ile, 3000 tick).
- NFR-04 Paket boyutu: ilk yükleme (gzip) < 3 MB, modeller hariç.
- NFR-05 Yalnız Türkçe arayüz; tüm metinler `src/data/strings.ts` içinde.
- NFR-06 Erişilebilirlik: dokunma hedefleri ≥ 44×44 pt; HUD yazıları ≥ 13 px.
- NFR-07 Güvenlik: parolalar düz saklanmaz; API girdileri doğrulanır; hız sınırı (giriş 10/dk/IP).
- NFR-08 Özgünlük: üçüncü taraf marka/varlık yok; yalnız CC0 veya kodla üretilmiş varlık (D-007, D-025).
