# TEST_SCENARIOS

| Senaryo | Adımlar | Beklenen |
|---|---|---|
| TS-01 Hızlı oyun | Menü → Serbest Savaş → Başlat | 30 sn içinde konsol hatası yok, HUD kaynakları görünür |
| TS-02 Köylü işi | Köylü seç → ağaca dokun | Odun sayısı artar |
| TS-03 Ev inşası | Köylü → İnşa → Ev → yere dokun → Onayla | Ev tamamlanınca nüfus tavanı +5 |
| TS-04 Kutu seçimi | Kutu düğmesi → sürükle | Alandaki birimler seçili |
| TS-05 Kaydet/yükle | Menü → Kaydet yuva 1 → Ana menü → Kayıtlı Oyunlar → yuva 1 | Aynı kaynak/birim sayısı |
| TS-06 Arka plan | Oyunda `visibilitychange` hidden | Oto kayıt var, Devam Et görünür |
| TS-07 Zafer | Test kancasıyla rakibi yok et | Zafer ekranı |
| TS-08 Kampanya | Görev 1 ara sahnesi → Geç → görev başlar | Hedef listesi görünür |
| TS-09 Online | İki tarayıcı bağlamı, aynı oda kodu | Aynı hash |
| TS-10 Çevrimdışı | Build önizleme, yükle, ağı kes, yenile | Ana menü açılır |

## iPhone el kontrol listesi
- [ ] Safari'de aç, "Ana Ekrana Ekle", tam ekran açılıyor
- [ ] Yatay ekranda çentik HUD'u kapatmıyor
- [ ] İki parmak kaydır/yakınlaştır/döndür akıcı
- [ ] 200 birimlik büyük savaşta akıcılık (≥30 FPS hissi)
- [ ] Uygulama değiştirip dönünce oyun devam ediyor
- [ ] Uçak modunda AI modu açılıyor
- [ ] Sesler ve müzik çalıyor (ilk dokunuştan sonra)
