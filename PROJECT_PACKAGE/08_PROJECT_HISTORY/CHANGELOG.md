# CHANGELOG

## v0.1.0 — 2026-12-08
- Paket iskeleti oluşturuldu
- Anket 1 cevapları işlendi (platform, tema, modlar, grafik)
- 16 açık soru kaydedildi

## v0.2.0 — 2026-12-08
- Anket 2 işlendi: ad, 6 medeniyet, 4 çağ, 4 kaynak/200 nüfus
- Q-01…Q-04 kapandı

## v0.3.0 — 2026-12-08
- Anket 3 işlendi: kontrol, haritalar, sis/kayıt, Türkçe parşömen arayüz
- Q-05…Q-07 kapandı

## v0.4.0 — 2026-12-08
- Anket 4 işlendi: Osmanlı kampanyası, 1v1/2v2/3v3 online, Cloudflare + hesap, 4 AI seviyesi
- Q-08…Q-11 kapandı; Q-17 (şifre kurtarma) eklendi

## v0.5.0 — 2026-12-08
- Anket 5 işlendi: medeniyete özel ses, CC0 modeller, şifre kurtarma yok, tüm fazlar teslim
- Q-12, Q-13, Q-15, Q-17 kapandı; Q-18, Q-19 eklendi

## v0.6.0 — 2026-12-08
- Anket 6 işlendi: yayın, test, Moğolca/Latince ses, teknoloji sürümleri
- Tüm açık sorular kapandı

## v1.0.0 — 2026-12-08
- Mimari, modül tasarımı, dosya ağacı, D1 şeması kesinleşti
- Birim/bina/teknoloji/medeniyet tabloları, AC-01…AC-21
- TASK_QUEUE: 32 görev (4 faz), DoD, varsayılanlar, otonom protokol, test planı, kurulum belgeleri

## Kod — 2026-12-09
- T-101 iskelet, T-102 veri tabloları
- T-103…T-111 simülasyon çekirdeği ve AI (AC-01…AC-10, AC-14, AC-15 Vitest); AI kendini kapatma ve ekonomi dengesi hataları düzeltildi
- T-112 render ve oyun döngüsü; modeller tek ağa birleştirildi (200 birim 37 kare/sn yazılım GPU)
- T-113 dokunmatik giriş, Kutu seçimi ve kamera jestleri (AC-12)
- T-114 arayüz: ana menü, kurulum, HUD, komut paneli, mini harita, bitiş ekranı (AC-13, AC-15)
- T-115 kaydet/yükle: 5 yuva + otomatik kayıt, Devam Et (AC-11)
- T-116 Faz 1 kapanış: AC-01…AC-15, AC-20, AC-21 doğrulandı (57 Vitest + 6 Playwright)

**Faz 1 (AI'a karşı serbest savaş) tamamlandı — 2026-12-09.**
- T-201 kampanya görev altyapısı: tetikleyiciler, hedef listesi, sıralı görev kilidi
- T-202 ara sahneler: 5 tür kodla çizilen SVG sahne, 8 görevin giriş/kapanış metni
- T-203 görev 1–4 betik testleri; dolu çiftliğe yığılma hatası düzeltildi
- T-204 görev 5–8 betik testleri
- T-205 Faz 2 kapanış: AC-16 (82 Vitest + 8 Playwright)

**Faz 2 (Osmanlı kampanyası) tamamlandı — 2026-12-09.**
- T-301…T-304 çevrimiçi sunucu: Cloudflare Worker, D1 şeması, hesap (PBKDF2 + imzalı oturum, hız sınırı), arkadaş, maç geçmişi, Room Durable Object lockstep röle
- T-305 Çevrimiçi menü: giriş/kayıt, lobi (oda kur, kodla katıl, arkadaşlar, maç geçmişi), oda ekranı, lockstep oyun oturumu
- T-306 Senkron hatası ekranı, 30 sn kopma/yeniden bağlanma; Playwright tek işçi (ölçüm testleri işlemci paylaşmasın)

**Faz 3 (çevrimiçi + hesap) tamamlandı — 2026-12-09.** Yayın kullanıcıda: `worker/README.md`.
- T-401 CC0 modeller: Kenney Castle Kit + Mini Characters, GLB kataloğu, birim yönü, yazılımsal çizicide kodla çizilen modellere düşme
- T-402 Ses: sentez müzik ve efektler, birim cevapları ve nara, ses ayarları ekranı, Piper üretim betiği
- T-403 PWA: logo, manifest, service worker, ağsız açılış
- T-404 Yayın dosyaları: GitHub Pages iş akışı, Oyun Kapısı, AC-20 denetimi, README
- T-405 Teslim raporu. **Faz 4 tamamlandı** (v1.0 kod tamam; yayın kullanıcıda)
