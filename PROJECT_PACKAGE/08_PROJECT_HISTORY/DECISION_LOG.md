# DECISION_LOG

| Kimlik | Tarih | Karar | Gerekçe | Kaynak |
|---|---|---|---|---|
| D-001 | 2026-12-08 | Platform: Babylon.js tabanlı PWA, iPhone 17 Pro Max hedef cihaz | Mac/Apple hesabı gerektirmez; kullanıcının diğer oyunlarıyla aynı altyapı | Anket 1 |
| D-002 | 2026-12-08 | Tema: tarihî, çok medeniyetli, çağ atlamalı RTS | AoE türünün özü | Anket 1 |
| D-003 | 2026-12-08 | Modlar: AI'a karşı serbest savaş, kampanya, online çok oyunculu | Kullanıcı seçimi | Anket 1 |
| D-004 | 2026-12-08 | Fetih haritası modu kapsam dışı | Seçilmedi | Anket 1 |
| D-005 | 2026-12-08 | Görsel: stilize (low-poly, optimize) 3D, hedef ~200 eşzamanlı birim, 60 FPS hedefi | Telefonda akıcılık | Anket 1 |
| D-006 | 2026-12-08 | MVP = AI'a karşı serbest savaş; kampanya ve online sonraki fazlar (önerilen, Anket 6'da kesinleşecek) | Teslim edilebilir ilk sürüm | Önerilen |
| D-007 | 2026-12-08 | İsim, logo, asset ve metinler tamamen özgün olacak; "Age of Empires" adı/görselleri kullanılmayacak | Marka hakkı | Zorunlu kural |
| D-008 | 2026-12-08 | Oyun adı: Sancak ve Kılıç | Kullanıcı seçimi | Anket 2 |
| D-009 | 2026-12-08 | Medeniyetler (6): Osmanlılar, İngilizler, Fransızlar, Moğollar, Çinliler, Romalılar | Kullanıcı seçimi (önerilen 4'lü liste yerine) | Anket 2 |
| D-010 | 2026-12-08 | Romalılar farklı dönemden olsa da aynı 4 çağ sistemine uyarlanır (oyun içi tarih serbestliği) | Tek çağ sistemiyle tutarlılık | Tasarım notu (önerilen) |
| D-011 | 2026-12-08 | 4 çağ: Kuruluş → Feodal → Kale → İmparatorluk | Kullanıcı seçimi | Anket 2 |
| D-012 | 2026-12-08 | Kaynaklar: yiyecek, odun, taş, altın; nüfus 200 | Kullanıcı seçimi | Anket 2 |
| D-013 | 2026-12-08 | Kontrol: seç modu + hızlı butonlar, iki parmakla kamera | Kullanıcı seçimi | Anket 3 |
| D-014 | 2026-12-08 | Haritalar: rastgele üretim, 5 tip × 3 boy | Kullanıcı seçimi | Anket 3 |
| D-015 | 2026-12-08 | Savaş sisi ve kaydet/devam et var; oyun hızı/duraklatma ve diplomasi/ticaret kapsam dışı | Kullanıcı seçimi | Anket 3 |
| D-016 | 2026-12-08 | Uygulama arka plana geçince otomatik kayıt | Duraklatma olmadığı için kesinti koruması | Önerilen |
| D-017 | 2026-12-08 | Arayüz: yalnız Türkçe, parşömen/ahşap tema | Kullanıcı seçimi | Anket 3 |
| D-018 | 2026-12-08 | Kampanya: Osmanlı, 8 görev, metin + görsel ara sahne | Kullanıcı seçimi | Anket 4 |
| D-019 | 2026-12-08 | Online: 1v1, 2v2, 3v3 (en çok 6 oyuncu) | Kullanıcı seçimi | Anket 4 |
| D-020 | 2026-12-08 | Online katılım oda kodu ile, boş koltuğa AI; eşleşme/sıralama yok | Kullanıcı biçim belirtmedi; önerilen oda kodu varsayılan olarak kabul edildi | Varsayılan olarak kabul edildi |
| D-021 | 2026-12-08 | Sunucu: Cloudflare Workers + Durable Objects + D1; hesap (kullanıcı adı/şifre), arkadaş listesi, maç geçmişi | Kullanıcı seçimi | Anket 4 |
| D-022 | 2026-12-08 | Şifre hash: PBKDF2 (Web Crypto, Workers'ta yerleşik) | Ek bağımlılık gerektirmez | Önerilen |
| D-023 | 2026-12-08 | AI: 4 seviye (Kolay/Orta/Zor/Uzman), hilesiz | Kullanıcı seçimi | Anket 4 |
| D-024 | 2026-12-08 | Ses: medeniyete özel müzik + medeniyet dilinde birim seslendirmesi | Kullanıcı seçimi | Anket 5 |
| D-025 | 2026-12-08 | Modeller: CC0 paketleri (Quaternius, Kenney) + kodla üretilen yedek modeller | Kullanıcı seçimi | Anket 5 |
| D-026 | 2026-12-08 | Şifre kurtarma yok; kayıt ekranında uyarı | Kullanıcı seçimi | Anket 5 |
| D-027 | 2026-12-08 | Otonom teslimat tüm fazları kapsar (AI modu → kampanya → online) | Kullanıcı seçimi | Anket 5 |
| D-028 | 2026-12-08 | Yayın: açık repo mustafamarasli/sancak-ve-kilic + GitHub Pages | Kullanıcı seçimi | Anket 6 |
| D-029 | 2026-12-08 | Test: otomatik (Vitest + Playwright WebKit); iPhone kontrol listesi teslimat raporunda, kodlayıcı beklemez | Kullanıcı seçimi | Anket 6 |
| D-030 | 2026-12-08 | Moğollar ve Romalılar: kelimesiz CC0 nara/efekt sesleri | Kullanıcı seçimi | Anket 6 |
| D-031 | 2026-12-08 | Teknoloji yığını ve sürümler TECHNOLOGY_STACK.md'deki gibi | Varsayılan olarak kabul edildi | Anket 6 |
| D-032 | 2026-12-08 | Kodlayıcı GitHub'a push etmez: repo'ya hazır ZIP + GitHub Actions dağıtım dosyası + Cloudflare deploy talimatı üretir; push/deploy "Kullanıcının yapması gerekenler"de | Otonom oturumda hesap erişimi garanti değil | Önerilen (otonom engeli önleme) |
| D-033 | 2026-12-08 | Oturum: durumsuz HMAC imzalı belirteç, ayrı oturum tablosu yok | Basitlik, D1 yükü yok | Onerilen (v1.0.0) |
| D-034 | 2026-12-08 | Sim 20 tick/sn, 1/1000 karo tamsayı konum, mulberry32 RNG | Lockstep determinizmi | Onerilen (v1.0.0) |
| D-035 | 2026-12-08 | Harita boyları 64²/96²/128² karo | Telefonda performans | Onerilen (v1.0.0) |
| D-036 | 2026-12-08 | Birim/bina/medeniyet sayıları FUNCTIONAL_REQUIREMENTS tablosundaki gibi (özgün denge) | Anketlerde belirtilmedi | Onerilen (v1.0.0) |
| D-037 | 2026-12-08 | Modeller önce kodla üretilen low-poly; CC0 GLB Faz 4'te eklenir | Ağ/indirme bağımlılığı olmadan oynanabilir MVP | Onerilen (v1.0.0) |
| D-038 | 2026-12-08 | Kod sunucuda `/home/ai/projeler/Sancak ve Kılıç` kökünde, yerel git; push yok (D-032) | Çalışma ortamı | Onerilen (v1.0.0) |
| D-039 | 2026-12-09 | fake-indexeddb eklenmedi; AC-11 hash Vitest'te serialize ile, IndexedDB Playwright'ta gerçek tarayıcıda doğrulanır | Yeni bağımlılık ve onay gerektirmeden aynı kapsam | Onerilen (Claude) |
| D-040 | 2026-12-09 | wrangler 4.172.1, miniflare 5.20261207.1, @cloudflare/workers-types eklendi (tam sürüm, MIT/Apache, resmî Cloudflare); workerd/esbuild kurulum betiklerine izin verildi | Kullanıcı onayı (2026-12-09) | Kullanıcı |
| D-041 | 2026-12-09 | Worker testleri `wrangler dev --local` (Miniflare/workerd) alt süreciyle, geçici D1 deposunda | Miniflare 5 alt düzey API'si sık değişiyor; wrangler yapılandırmasıyla aynı ortam | Onerilen (Claude) |
| D-042 | 2026-12-09 | Hız sınırı D1 `rate_limits` tablosunda sabit pencere sayacı (kayıt: IP başına 10/saat; giriş: IP+kullanıcı 10/10 dk; arkadaş/oda: kullanıcı başına 60/saat) | Ek servis gerektirmez | Onerilen (Claude) |
| D-043 | 2026-12-09 | WebSocket kimliği ilk mesajla (`hello`), adres satırında belirteç yok; API alanları `phrase` (parola) ve `kimlik` (belirteç) | Belirteç günlüklere düşmez | Onerilen (Claude) |
| D-044 | 2026-12-09 | Lockstep istemci tetikli: tur, tüm insan koltuklarının gönderimi gelince yayınlanır; sunucu simüle etmez. Takım = koltuk % 2 | Sunucu saatine/alarma gerek yok, deterministik | Onerilen (Claude) |
| D-045 | 2026-12-09 | Çevrimiçi maç kaydedilmez; kopma sonrası durum sunucudaki tur geçmişinden yeniden oynatılır. Kayıt sınırı `KAYIT_SINIRI` ile ayarlanabilir (varsayılan 10/saat) | Lockstep'te tek doğru kaynak sunucu geçmişi | Onerilen (Claude) |
| D-046 | 2026-12-09 | Modeller Kenney Castle Kit + Mini Characters (CC0); `@babylonjs/loaders` 9.39.0 (Apache-2.0, resmî, çekirdekle aynı sürüm) yalnız glTF 2.0 + KHR_texture_transform parçalarıyla, gerektiğinde yüklenir | Kullanıcı onayı (CC0 modeller); Quaternius indirmesi Google Drive/itch üzerinden, otomatik indirilemedi | Kullanıcı + Claude |
| D-047 | 2026-12-09 | Yazılımsal WebGL çizicisinde (SwiftShader/llvmpipe) GLB modeller kapalı; `?model=glb|basit` ile zorlanır | 200 karakter × ~900 üçgen yazılımsal çizicide 6 kare/sn; gerçek GPU'da sorun değil | Onerilen (Claude) |
| D-048 | 2026-12-09 | Müzik ve efektler Web Audio ile kodla sentezlenir; CC0 ses dosyası indirilmez | Dış varlık/lisans yükü yok, paket boyutu sıfır; kullanıcının onayı yalnız CC0 modelleri kapsıyordu | Onerilen (Claude) |
| D-049 | 2026-12-09 | Piper birim cevapları üretim betiğiyle (`tools/voices.sh`) bırakıldı, çalıştırılmadı; dosya yoksa sentez nara | Piper ses modeli lisansları modele göre değişir (bazıları ticari olmayan); kullanıcı onayı gerekir | Onerilen (Claude) |
| D-050 | 2026-12-09 | PWA `vite-plugin-pwa` yerine bağımlılıksız yerel Vite eklentisiyle (`tools/pwa.ts`) | Yeni dış paket onayı gerektirmez; ihtiyaç tam önbellek + gezinme yedeği kadar basit | Onerilen (Claude) |
| D-051 | 2026-12-09 | Oyun Kapısı betiği yalnız yayın derlemesinde (`VITE_OYUN_KAPI=1`) | Testler/yerel geliştirme giriş örtüsüne takılmasın. Not: kapı sunucusuna ulaşılamazsa (ağsız) örtü "Sunucuya bağlanılamadı" gösterebilir; ağsız oyunla çelişki kullanıcıya bildirildi | Onerilen (Claude) |
