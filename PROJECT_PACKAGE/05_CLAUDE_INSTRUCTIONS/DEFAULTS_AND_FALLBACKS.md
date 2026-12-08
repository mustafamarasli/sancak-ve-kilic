# DEFAULTS_AND_FALLBACKS

- İçerik özgün; marka adı/varlığı yok (D-007).
- Paket sürümü npm'de yoksa: aynı ana sürümün en yeni kararlı sürümü; DECISION_LOG'a yaz.
- CC0 model indirilemezse: prosedürel model kalır (oyun eksiksiz oynanır).
- Ses dosyası yoksa: sessiz devam; Piper yoksa: birim cevapları kelimesiz efekt.
- Denge sayıları test edilemiyorsa FR tablosundaki değerler kullanılır.
- Harita varsayılanı: Ova, Orta, 2 oyuncu, rakip Orta AI, oyuncu Osmanlı.
- Takım varsayılanı: 1v1 → herkes kendine; 2v2/3v3 → koltuk sırasıyla A/B.
- Kamera: 45° eğim, yakınlaştırma 12–60 birim.
- Kalite: cihaz piksel oranı en çok 2; gölge yok; FPS < 30 sürerse çözünürlük ölçeği 0.75.
- Online sunucu adresi yoksa Çevrimiçi menüsü açıklama gösterir, oyun çökmez.
- Bir görev 2 tekrarda geçemezse: atla, IMPLEMENTATION_STATUS'a "engelli" yaz, bağımsız görevlerle sür.
