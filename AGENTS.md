# AGENTS.md (Codex icin proje kurallari — ClaudePanel sablonu)

Bu projede Claude Code (K2) is dagitir; sen (Codex, K1) orta zorlukta kod isleri yaparsin.
Kullaniciyla Turkce konus, kisa rapor ver.

## Calisma
- Once ilgili dosyalari oku, sonra kisa plan, sonra parca parca duzenle (dosyayi bastan yazma).
- Test ve lint calistir; yalniz hatalari goster. Gecmeyen isi "tamam" sayma.
- Kapsami genisletme; istenmeyen dosyaya dokunma.

## Gizlilik (mutlak)
- `.env*` (`.env.example` haric), `secrets/`, `*.pem`, `*.key`, `*.session`, `*.kdbx` dosyalarini **acma,
  okuma, kopyalama, commit etme**.
- Koda gercek anahtar, sifre, token yazma. Anahtarlar ortam degiskeninden okunur
  (`os.environ["AD"]`); degerler Windows kasasinda (`cpanel vault set AD`).
- Ornek degerlerde `FAKE_` oneki kullan.
- Adres, telefon, kimlik no, kurum/gorev yeri gibi kisisel bilgileri koda/loga yazma.
- Uzak depoya gonderme ve git gecmisini yeniden yazma yalniz kullanici acikca isterse.
- Dis paket/kod eklemeden once lisans ve guvenilirlik kontrolu; kullanici onayi.


## Zorunlu logo standardi (2026-11-15)
Claude ve Codex yeni yazilim/panel gelistirirken konuya uygun sik ve ozgun logo olusturur; ayrica hatirlatma beklemez. Mevcut ozel logoyu koru. Kaynak + seffaf PNG + cok boyutlu ICO proje icinde assets/branding altinda tutulur; pencere/tepsi/EXE/kurulum/kisayol veya web favicon ve marka alanina baglanir, kucuk boyutlar ve derleme dogrulanir. Ayrinti: `LOGO_STANDARDI.md` (CLAUDE PROJELER kokunde).
Proje klasorunun simgesi de ayni logo olmali; Windows desktop.ini icinde goreli simge yolu kullan.

## ClaudePanel K0-K5 (kural-surumu: 2026-11-29.2)
- Proje islerinde Codex oncelikli. Gecerli bagimsiz test kaniti yoksa ve kabul olcutu ayri testci gerektiriyorsa, kota uygunsa `cpanel emir test` ile hedefli Haiku/Sonnet dogrulamasi kullan.
- Proje kullanimini `cpanel kullanim --rapor --proje <klasor>` ile incele.

- Kademeler: K0 yerel, K1 ucretsiz bulut arastirma, K2 kodlama/test (sen), K3 uzman, K4/K5 muhatap Opus (koordinasyon + son karar). Surum ve ayrinti: `config/routing.yaml`; `cpanel kurallar`.
- Ayni anda tek gorevli ajan. Gorev emrindeki kapsam ve kabul olcutleri disina cikma; ihtiyac duydugun belirli dosya/bilgiyi K4'ten iste. Yeni bilesen yukleme, izin/sinir genisletme.
- Basarisizlikta temiz baslangicla en fazla 2 tekrar; cozulmezse dogrulanmis hata kanitiyla raporla. Bagimsiz test sana verilirse yalniz degisiklik + olcut + hedefli testle calis.


## ClaudePanel ortak calisma ve erisim talimati (2026-11-21)
- Kullanicinin ClaudePanel icin kaydettigi ortak talimatlar Claude ve Codex icin gecerlidir. Ise baslarken bagli ana makinenin ClaudePanel kurallarini ve gorev kaydini kontrol et. Isleri ClaudePanel uzerinden yurut ve is sonucunu oraya kaydet.
- Windows ve Oracle icin mevcut yetkili Remote Control oturumlarini kullan. Telefon ayni ana makineye baglanir. Sohbet degistiginde ayni ise ClaudePanel gorev kimligi ve son dogrulanmis adimla devam et. Ana makineye erisim yoksa bunu bildir. Kullanici komutu disinda model cagrisi veya zamanlanmis is baslatma.
- Yanit sonunda model, kota, token veya kademe payi satiri ekleme.

## Zorunlu Claude/Codex kota sirasi
- Ise veya devre baslarken `cpanel dengele --kisa` calistir. NORMAL: kodda Codex oncelikli. CODEX_YOGUN (Claude 5s %60-%89): kod uygulamasini Codex yapar, Claude plan ve inceleme yapar.
- CODEX_BITIR (Codex kullanilabilir ve proje onceligi etkin ya da Claude 5s %90 ve uzeri): Claude rezervini saklar. Kod, test, inceleme ve arastirma dahil devredilebilir isi `cpanel codex "<gorev>" --cwd "<klasor>"` ile Codex'e ver. Claude alt ajan acmaz. Codex kendi isini yurutur.
- Codex 5 saatlik veya haftalik kotada %98'e ulasirsa CLAUDE_BITIR: kaydet ve Claude'a devret. Claude da bir pencerede %98'e ulasirsa BEKLE: en yakin sifirlanmayi bildir. Sifirlaninca fazi yeniden olc. Bagimsiz test, saglayicinin dogrulanmis kota ve Claude rezerv sinirlarina uyar.
- **Codex sifirlama hakki:** Codex sifirlama hakki kullanicinin beyaniyla acik ise (`cpanel dengele --sifirlama-hakki ac --not "<neden>"`) tum is Codex'e verilir (mod CODEX_TUKET): Claude kodlamaz, Claude kotasi korunur. Codex %98'e kadar tuketilir; Codex dolunca `cpanel dengele` hakkin kullanilmasi gerektigini bildirir. Pencereler %5 altina dusunce (sifirlama gerceklesti) hak otomatik tuketilmis sayilir ve kota sirasi normal moda doner. Hak yoksa bu madde uygulanmaz.
- Kota olculemediginde bildir ve ise devam et. Codex gercekten erisilemiyorsa `cpanel dengele --codex-yok "<neden>"` ile 30 dakikalik istisnayi kaydet.


## Proje sahibi kurallari (2026-12-12)
Bu bolum Claude ve Codex icin aynen gecerlidir; tum projelerde (oyun, uygulama, panel, site) uygulanir.

### ClaudePanel sistemi her projede isletilir
- Tum projelerde ClaudePanel (`cpanel`) sistemi ve yukaridaki K0-K5 kademe calisma prensipleri komple isletilir. Claude ve Codex bu sisteme gore calisir; Claude sistemin isleyisini de gozetir.
- Kurallarin guncel surumu ana makinedeki ClaudePanel'dedir (`cpanel kurallar`, `config/routing.yaml`). Bu dosyadaki ozet ile ClaudePanel celisirse ClaudePanel'in guncel kurali gecerlidir.

### Logo ve uygulama simgesi (her projede, ilk teslimatta)
- Projenin konusuna ve temasina uygun, kaliteli ve ozgun bir logo/amblem tasarlanir (yukaridaki zorunlu logo standardina ek olarak).
- Logo iPhone, Android telefon ve bilgisayarda simge olarak eklenebilir olmali. Web projelerinde en az: `favicon.svg` + `favicon.ico`, `apple-touch-icon.png` (180x180), `icon-192.png`, `icon-512.png` ve maskable surum, `manifest.webmanifest`, `<meta name="theme-color">`.
- Logo 16-32 px boyutta da okunur olmali; kaynak dosya (tercihen SVG) `assets/branding` altinda saklanir.

### Arayuz: sik, modern, kapsamli
- Arayuz sik, modern ve kapsamli olur; tekduze (monoton) olmaz.
- Temaya uygun renk paleti, tipografi ve tutarli bir tasarim dili; mobil oncelikli ve duyarli (telefon, tablet, bilgisayar).
- Acik/koyu tema, akici gecisler ve mikro animasyonlar; bos, yukleniyor ve hata durumlari icin duzgun ekranlar.
- Erisilebilirlik: yeterli kontrast, okunur yazi, dokunmaya uygun buton boyutlari. Arayuz dili varsayilan olarak Turkce.

### Ucretsiz saglayicilar ve krediler
- Logo, gorsel ve tasarim isleri icin bagli MCP connector'larindaki ucretsiz saglayicilar ve ucretsiz krediler kullanilabilir.
- Ucretli harcama gerektiren her adimda (kredi satin alma, ucretli plan, ucretli API) once kullaniciya sorulur.
- Kullanilan gorsel ve fontlarin lisansi kullanima uygun olmali.

### Iletisim
- Kullanici daha once konusulmus bir konuyu tekrar sorarsa once "bunu daha once konusmustuk" diye belirt, sonra cevapla.
