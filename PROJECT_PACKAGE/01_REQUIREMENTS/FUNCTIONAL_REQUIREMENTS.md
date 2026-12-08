# FUNCTIONAL_REQUIREMENTS (v1.0.0)

- FR-01 Kaynak toplama: yiyecek (çiftlik, çalı, av), odun (ağaç), taş, altın (maden). Başlangıç: her kaynaktan 200, 3 köylü + 1 keşif atlısı + Merkez. Nüfus: Merkez +5, Ev +5, Hisar +20, tavan 200.
- FR-02 Bina inşası: köylü ile, karo ızgarasında; geçersiz yerde kırmızı önizleme. Birden çok köylü inşayı hızlandırır.
- FR-03 Birim üretimi (bina başına kuyruk ≤5) ve komutlar: hareket, saldırı, toplama, devriye, dur, sil; toplanma noktası.
- FR-04 Çağ atlama (Merkez): Feodal 500Y (60 sn), Kale 800Y+200A (90 sn), İmparatorluk 1000Y+800A (120 sn). Çağ yeni bina/birim/teknoloji açar.
- FR-05 Medeniyetler: aşağıdaki tablo; her biri 1 özel birim + 2 bonus.
- FR-06 AI: 4 seviye (Kolay/Orta/Zor/Uzman), hilesiz.
- FR-07 Kampanya: Osmanlı, 8 görev, metin + görsel ara sahne (görev listesi TASK_QUEUE Faz 2).
- FR-08 Online: 1v1, 2v2, 3v3; oda kodu; boş koltuğa AI.
- FR-09 Dokunmatik kontrol: tek dokunuş seçim, "Kutu" butonuyla kutu seçimi, hızlı butonlar (tüm askerler, boştaki köylü, Merkez'e git), iki parmak kaydır/yakınlaştır/döndür.
- FR-10 Rastgele harita: ova, orman, nehir, dağlık, ada × küçük (64²), orta (96²), büyük (128²) karo; 2–6 oyuncu.
- FR-11 Savaş sisi: keşfedilmemiş (siyah) + görüş dışı (karartılmış; görüş dışındaki düşman birimleri gizli).
- FR-12 Kaydet/devam et: 5 elle yuva + otomatik yuva; sayfa gizlenince ve her 60 sn'de otomatik kayıt; ana menüde "Devam Et".
- FR-13 Hesap: kullanıcı adı (3–16, harf/rakam/_) + parola (≥8); arkadaş listesi (istek/kabul); maç geçmişi.
- FR-14 Ses: CC0 efektler, medeniyet başına müzik, medeniyet dilinde kısa birim cevapları (Moğol/Roma kelimesiz nara). Müzik/efekt/ses düzeyleri ayarlanabilir.
- FR-15 Parola kurtarma yok; kayıt ekranında uyarı.
- FR-16 Zafer/yenilgi: rakibin tüm binaları ve birimleri (duvarlar hariç) yok olunca. Takım maçında takımdaki herkes yok olunca.

## Ortak birimler
| Birim | Bina | Çağ | Maliyet | Can | Saldırı | Zırh y/m | Menzil | Hız karo/sn |
|---|---|---|---|---|---|---|---|---|
| Köylü | Merkez | 1 | 50Y | 25 | 3 | 0/0 | 0 | 1.0 |
| Kılıççı | Kışla | 1 | 60Y 20A | 45 | 6 | 1/0 | 0 | 0.9 |
| Mızrakçı | Kışla | 2 | 35Y 25O | 45 | 3 (+15 atlıya) | 0/0 | 0 | 1.0 |
| Okçu | Okçu Meydanı | 2 | 25O 45A | 30 | 4 | 0/0 | 4 | 0.96 |
| Keşif Atlısı | Ahır | 2 | 80Y | 45 | 3 | 0/2 | 0 | 1.55 |
| Şövalye | Ahır | 3 | 60Y 75A | 100 | 10 | 2/2 | 0 | 1.35 |
| Koçbaşı | Kuşatma Atölyesi | 3 | 160O 75A | 175 | 2 (+125 binaya) | 0/180 | 0 | 0.5 |
| Mancınık | Kuşatma Atölyesi | 4 | 200O 200A | 75 | 40 (+200 binaya, alan) | 0/7 | 10 | 0.6 |

## Binalar
| Bina | Çağ | Maliyet | Can | Boyut | Görev |
|---|---|---|---|---|---|
| Merkez | 1 | 275O 100T | 2400 | 4×4 | Köylü, çağ, tüm kaynak teslimi |
| Ev | 1 | 25O | 550 | 2×2 | +5 nüfus |
| Kereste Deposu | 1 | 100O | 1000 | 2×2 | Odun teslimi |
| Maden Deposu | 1 | 100O | 1000 | 2×2 | Taş/altın teslimi |
| Değirmen | 1 | 100O | 1000 | 2×2 | Yiyecek teslimi |
| Çiftlik | 1 | 60O | 480 | 3×3 | Sonsuz yiyecek (1 köylü) |
| Kışla | 1 | 175O | 1200 | 3×3 | Piyade |
| Okçu Meydanı | 2 | 175O | 1200 | 3×3 | Okçu |
| Ahır | 2 | 175O | 1200 | 3×3 | Atlı |
| Demirhane | 2 | 150O | 1200 | 3×3 | Teknolojiler |
| Gözcü Kulesi | 2 | 25O 125T | 1000 | 1×1 | Ok atar (menzil 7) |
| Taş Sur | 2 | 5T | 1800 | 1×1 | Engel |
| Kuşatma Atölyesi | 3 | 200O | 1500 | 3×3 | Kuşatma |
| Hisar | 3 | 650T | 4800 | 4×4 | Özel birim, ok atar (menzil 8) |

## Teknolojiler
Demirhane: Demir Döküm (+1 yakın saldırı, Ç2), Zincir Zırh (+1/+1 piyade zırh, Ç2), Okçu Başlığı (+1 menzilli saldırı, Ç2), Çelik Döküm (+2 yakın, Ç3), Plaka Zırh (+2/+2, Ç3). Merkez: El Arabası (köylü hızı +%10, Ç2), Ağır Pulluk (çiftlik verimi +%15, Ç2). Kereste Deposu: Çift Balta (odun +%20, Ç2). Maden Deposu: Altın Madenciliği (+%15, Ç2), Taş Madenciliği (+%15, Ç2).

## Medeniyetler
| Medeniyet | Özel birim (Hisar) | Bonus 1 | Bonus 2 |
|---|---|---|---|
| Osmanlılar | Yeniçeri (barutlu piyade: menzil 6, saldırı 17, yavaş atış) | Altın toplama +%15 | Kuşatma birimleri %20 ucuz |
| İngilizler | Uzun Yaycı (menzil 6, saldırı 6) | Okçu menzili +1 (Kale çağından) | Ev %25 ucuz |
| Fransızlar | Zırhlı Şövalye (can 130, saldırı 12) | Atlı birimler +%15 can | Çiftlik %25 ucuz |
| Moğollar | Bozkır Okçusu (atlı okçu, hız 1.5) | Keşif Atlısı +%30 hız | Av eti +%40 |
| Çinliler | Çok Oklu Arbaletçi (3 ok × 3 saldırı) | Başlangıçta +2 köylü, −150Y | Teknolojiler %10 ucuz |
| Romalılar | Lejyoner (can 70, saldırı 9, zırh 2/1) | Piyade +1 yakın zırh | Binalar %10 hızlı inşa |
