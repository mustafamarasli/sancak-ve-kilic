# Teslim raporu — Sancak ve Kılıç v1.0

2026-12-09 · ClaudePanel `3a6c6425f0` · Claude (Opus 5.5, Oracle sunucu; Codex kotası doluydu, CLAUDE_BITIR)

**Durum: Kod tamam, yayın kullanıcıda.** Faz 1–4 (T-101 … T-405) bitti ve commit edildi. Gönderim (push), Cloudflare yayını ve
gerçek iPhone denemesi yapılmadı (D-032; hesap/cihaz gerektirir).

## Kabul ölçütleri

| AC | Konu | Kanıt | Sonuç |
|---|---|---|---|
| AC-01…04 | Ekonomi, maliyet, inşa, çağ | `tests/simulation.test.ts` | Geçti |
| AC-05, AC-06 | Medeniyetler, savaş | `tests/rules.test.ts` | Geçti |
| AC-07, AC-08 | Yapay zekâ (seviyeler, görüş) | `tests/ai.test.ts` | Geçti |
| AC-09 | Harita 5 tip × 3 boy | `tests/map.test.ts` | Geçti |
| AC-10 | Determinizm 3000 tick | `tests/world.test.ts`, `tests/simulation.test.ts` | Geçti |
| AC-11 | Kayıt/yükleme, otomatik kayıt | `tests/save.test.ts`, `e2e/save.spec.ts` | Geçti |
| AC-12 | Dokunmatik denetim | `e2e/touch.spec.ts` | Geçti (Chromium mobil) |
| AC-13, AC-15 | Menü → maç, zafer/yenilgi | `e2e/scene.spec.ts` | Geçti |
| AC-14 | Savaş sisi | `tests/fog.test.ts` | Geçti |
| AC-16 | Kampanya 8 görev | `tests/missions.test.ts`, `e2e/campaign.spec.ts` | Geçti |
| AC-17, AC-18 | Çevrimiçi lockstep, hesap uçları | `tests/online.test.ts`, `tests/worker.test.ts` (yerel Worker) | Geçti |
| AC-19 | PWA ağsız açılış | `e2e/pwa.spec.ts` | Geçti |
| AC-20 | Türkçe arayüz, marka adı yok | `tools/ac20.sh`, `tests/build.test.ts` | Geçti |
| AC-21 | 200 birim `step` < 4 ms | `tests/perf.test.ts` | Geçti |

Son koşu (`218d45a` öncesi tam koşu + son değişikliklerin hedefli testleri): tür denetimi ve lint temiz, **Vitest 20 dosya / 98 test**,
**Playwright 15 test (chromium-mobil)**; 200 birimde 38–41 kare/sn (yazılımsal çizici, kodla çizilen modeller).

## Faz 4 özeti
- T-401 Kenney CC0 modeller (birimler, kuşatma, sur, ağaç, taş); yazılımsal çizicide kodla çizilen modellere düşer (D-047).
- T-402 Sentez müzik ve efektler, birim cevapları (dosya yoksa nara), ses ayarları (D-048, D-049).
- T-403 Logo, manifest, bağımlılıksız service worker, ağsız açılış (D-050).
- T-404 Pages iş akışı, Oyun Kapısı yayın derlemesinde (D-051), AC-20 betiği, README.

## Kullanıcının yapması gerekenler
1. **GitHub**: `sancak-ve-kilic` deposunu oluşturup gönderin (`git remote add origin …`, `git push -u origin master:main`).
   Settings → Pages → Source: GitHub Actions.
2. **Cloudflare**: `worker/README.md` adımları (`wrangler login`, `d1 create` → `wrangler.jsonc` içindeki `database_id`,
   `d1 migrations apply --remote`, `secret put OTURUM_IMZA`, `deploy`). Worker adresini depoda Variables → `API_URL` olarak ekleyin.
3. **Oyun Kapısı**: yayın adresi açılınca sunucuda `oyun-kapi oyun-ekle sancak-ve-kilic <adres> --ad "Sancak ve Kılıç"`.
4. **Birim sesleri (isteğe bağlı)**: Piper model kartlarını (lisans) okuyup uygunsa `tools/voices.sh`; çıkan `public/audio/voices/` commit edilir.
5. **iPhone denemesi**: aşağıdaki kontrol listesi.

## iPhone kontrol listesi (iPhone 17 Pro Max, Safari)
- [ ] Adres açılır, Oyun Kapısı girişi yapılır, ana menü Türkçe.
- [ ] Paylaş → Ana Ekrana Ekle; simge sancak-kılıç logosu; ana ekrandan tam ekran ve yatay açılır.
- [ ] İlk dokunuştan sonra müzik ve efekt duyulur; Ayarlar'daki kaydırıcılar etkili ve kalıcı.
- [ ] Serbest Savaş (büyük harita, 4 oyuncu): seçim, yürütme, saldırı, kutu seçimi, kamera kaydırma/yakınlaştırma.
- [ ] 200 birime yakın savaşta akıcılık (hedef 60, alt sınır 30 kare/sn); karakter modelleri (GLB) görünür.
- [ ] Uygulamayı arka plana alıp dönünce Devam Et ile oyun sürer (otomatik kayıt).
- [ ] Kampanya görev 1 tamamlanır, görev 2 açılır.
- [ ] Uçak modunda ana ekrandan açılış ve tek oyunculu maç (ağsız).
- [ ] Çevrimiçi: iki cihazla oda kodu, maç, bağlantı kopup 30 sn içinde dönüş.

## Açık noktalar ve zayıf yönler
- **WebKit e2e** sunucuda çalıştırılamadı (sistem kitaplıkları yok); dokunmatik e2e Chromium mobil ile. Gerçek iPhone denemesi gerekli.
- **Gerçek GPU başarımı** ölçülmedi: GLB karakterler (~900 üçgen) yalnız yazılımsal çizicide ölçüldü (6 kare/sn → kapatıldı). iPhone'da düşükse `?model=basit` geçici çözüm; kalıcı çözüm örnekleme (thin instances) ya da düşük poligonlu karakterler.
- **Oyun Kapısı + ağsız**: kapı sunucusuna ulaşılamazsa giriş örtüsü "Sunucuya bağlanılamadı" gösterebilir; ağsız oyun ana ekrandan engellenebilir (D-051). Kapının ağsızken oyunu açık bırakması kapı tarafında düzenlenmeli.
- **Paket boyutu**: ana JS 1.3 MB (gzip 333 KB); ilk yükleme sonrası service worker önbelleği. Babylon parçalara bölünebilir.
- Binaların çoğu, at ve altın kodla çiziliyor (uygun CC0 set takım rengini bozuyordu).

## Öncelikli iyileştirmeler
1. Gerçek iPhone'da başarım ölçümü ve gerekirse GLB örnekleme.
2. Oyun Kapısı'nın ağsız/erişilemez durumda oyunu açması (kapı projesinde).
3. Birim sesleri (lisansı uygun Piper modelleriyle).
