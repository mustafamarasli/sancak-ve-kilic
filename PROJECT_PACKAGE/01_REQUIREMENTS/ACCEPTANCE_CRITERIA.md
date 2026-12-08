# ACCEPTANCE_CRITERIA (v1.0.0)

| Kimlik | Ölçüt | Doğrulama |
|---|---|---|
| AC-01 | Köylü kaynağa gönderilince taşıma kapasitesi (10) dolunca en yakın uygun depoya gider, oyuncu stoğu artar | Vitest `gather.test.ts` |
| AC-02 | Yetersiz kaynakla bina/birim emri reddedilir, stok değişmez; nüfus tavanında üretim bekler | Vitest |
| AC-03 | İnşa: temel yerleşir, köylü inşa eder, tamamlanınca bina işlev kazanır; 2 köylü süreyi kısaltır | Vitest |
| AC-04 | Çağ atlama maliyeti düşülür, süre sonunda çağ artar, yeni birimler açılır | Vitest |
| AC-05 | Her medeniyetin özel birimi yalnız onda üretilir; bonuslar sayısal olarak uygulanır | Vitest (6 medeniyet) |
| AC-06 | Savaş: saldırı − zırh (en az 1) hasar, ek hasar tablosu uygulanır; can 0 → varlık silinir | Vitest |
| AC-07 | AI (her seviye) 15 dk simülasyonda en az 15 köylü, Feodal çağ ve en az 1 saldırı dalgası üretir; Uzman Kolay'ı 30 dk içinde yener (3 tohumdan en az 2) | Vitest `ai.test.ts` (headless) |
| AC-08 | AI yalnız kendi görüşündeki düşman varlıklarını hedefler | Vitest |
| AC-09 | Harita: 5 tip × 3 boy üretilir, her başlangıç noktası Merkez'e yol bulabilir ve yakınında ≥ 6 ağaç kümesi, altın, taş, çalı vardır | Vitest |
| AC-10 | Determinizm: aynı tohum + komut kaydı 3000 tick sonra aynı hash | Vitest |
| AC-11 | Kaydet → yükle → aynı hash; sayfa gizlenince otomatik kayıt yazılır | Vitest + Playwright |
| AC-12 | Dokunma: tek dokunuş seçer, boş yere dokunuş seçili birimleri yürütür, düşmana dokunuş saldırtır, kutu modu çoklu seçer | Playwright (WebKit, iPhone emülasyonu) |
| AC-13 | Ana menü → serbest savaş kurulumu → oyun 30 sn hatasız çalışır (konsol hatası yok) | Playwright |
| AC-14 | Savaş sisi: başlangıçta haritanın görüş dışı kısmı keşfedilmemiş; düşman birimi görüş dışında çizilmez | Vitest (vision) |
| AC-15 | Zafer/yenilgi ekranı koşul sağlanınca açılır | Vitest + Playwright |
| AC-16 | Kampanya: 8 görev sırayla açılır, her görevin zafer koşulu betik testinden geçer, ilerleme kaydedilir | Vitest + Playwright |
| AC-17 | Online: 2 istemci aynı odada 600 tick sonunda aynı hash; boş koltuk AI dolu | Vitest (Worker'ı Miniflare/yerel ile) |
| AC-18 | Hesap: kayıt/giriş/yanlış parola reddi/arkadaş isteği-kabul/maç geçmişi uçları | Vitest (Worker) |
| AC-19 | PWA: manifest + service worker; `npm run build` sonrası ağsız açılış | Playwright (offline) |
| AC-20 | Tüm arayüz metinleri Türkçe; marka adı geçmez (`grep -ri "age of empires" src` boş) | CI betiği |
| AC-21 | NFR-01 sim bütçesi: 200 birim, ortalama `step` < 4 ms | Vitest bench |
