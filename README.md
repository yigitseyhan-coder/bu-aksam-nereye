# Entracte

İstanbul'da bugün ve bu hafta ne var, çıkışta nerede ne yenir.

## Hemen dene
Bilgisayarda Node 22.9 ya da yenisi gerekir. Bu klasörde:

    npm run veri
    npm run dev

`http://localhost:8080` adresini aç. `npm run veri` çalıştırılmadıysa **örnek veri** görünür.

## Kendine göre değiştir
- `config.js`: motto, başlangıç ayarları (`profil`), hava noktası, renk, çalma listesi.
- `data/mekanlar.json`: ikinizin ortak başlangıç listesi. Örnek kayıt:

      [{ "id": "yer-1", "ad": "Mekân adı", "tur": "Bar", "semt": "Moda",
         "ye": "Burada ne yenir", "not": "", "instagram": "", "gittik": true,
         "lat": 40.98, "lng": 29.02 }]

## Anahtarsız gerçek veri
`npm run veri` anahtar olmadan Etkinlik.io'nun kayıtsız RSS akışından İstanbul etkinliklerini çeker.
Yayımlanan sitede de aynı şey kendiliğinden olur. Sınırları:
- Akışta **mekân, semt, fiyat ve bilet bağlantısı alanı yok**. Etkinlik sayfasına bağlantı var; salon aşağıdaki yolla bir kısım etkinlikte bulunur.
- Her liste en fazla 50 yaklaşan etkinlik veriyor. Tiyatro gibi kalabalık türlerde yalnızca ilk bir iki gün görünebilir.
- Başlama saatinin akıştaki tarih alanı olduğu tek bir etkinlikte kontrol edildi.
- RSS yayıncılara ücretsiz sunuluyor; kişisel uygulama için ayrı bir koşul yazılmamış. Emin olmak için bilgi@etkinlik.io.

Kapatmak için `ETKINLIK_RSS=kapali`.

## Salon adı (anahtarsız)
İki yol kullanılır; etkinlik sayfaları taranmaz (Etkinlik.io kullanım sözleşmesi site verisinin kopyalanmasını yasaklıyor).
1. **Akışın mekân süzgeci:** `data/salonlar.json` içinde `eio` numarası olan salonlar akıştan ayrıca sorulur
   (`rss/sorgu?mekanIds=…`). Listedeki etkinlik o yanıtta da varsa salonu kesin yazılır.
2. **Duyuru metni:** akıştaki başlık ve duyuruda `salonlar.json`'daki bir ad "…'da", "… sahnesinde" gibi geçiyorsa ya da
   "… akşamı X sahnesinde" kalıbı varsa o ad yazılır. Birden çok aday varsa boş bırakılır. Metin saklanmaz.
   Ayrıntıda "(duyuru metninden; gitmeden kontrol et)" diye belirtilir.

1 Aralık 2026 denemesinde haftanın 394 kaydının 158'inde (yaklaşık %40) salon bulundu. Kalanlarda yer boş kalır.
Salon eklemek için dosyaya satır ekle: `{ "ad": "…", "ilce": "…" }`. Başka anlama da gelen adlara `"baglam": true`,
şubeli yerlere `"sube": true` yaz. Mekân numarasını biliyorsan `"eio": [numara]`.

## Tekrarlar
Aynı günün aynı adlı kayıtları tek etkinlik olur; saatleri satırda ve ayrıntıda seans olarak görünür.

## Kaydettiklerim
Üstteki kalp düğmesi bütün günlerin kayıtlarını açar ve hepsini telefon takvimine aktarır. Kayıtlar yalnızca o cihazdaki
tarayıcıda durur; cihazlar arasında aktarılmaz. iPhone'da Safari ile ana ekrana eklenen uygulamanın depoları ayrıdır.

## Yer, fiyat ve bilet durumu
| Bilgi | Anahtarsız (RSS) | Etkinlik.io API anahtarıyla |
|---|---|---|
| Mekân adı ve ilçe | Bir kısmında (yukarıdaki yol) | Var (kayıtta girilmişse) |
| Adres, semt, il | Yok | Var (kayıtta girilmişse) |
| Doğrudan bilet bağlantısı | Yok, etkinlik sayfası | Var; yoksa etkinlik sayfasına düşer |
| Ücretsiz mi | Yok | Var |
| Bilet fiyatı, tükendi mi | Yok | Yok: API'de bu alanlar bulunmuyor |

Sahne adı için ayrı alan yok; mekân adında yazıyorsa görünür. Alanlar api-docs.etkinlik.io belgesine (2.0.12) göre
eşlendi, gerçek anahtarla henüz denenmedi.

Anahtar almak (ücretsiz, onaylı): etkinlik.io/yayinci-agi → "API anahtarı için başvur". E-postayla gelen değeri
GitHub'da Settings → Secrets and variables → Actions → New repository secret ile `ETKINLIK_TOKEN` adıyla ekle,
sonra Actions sekmesinden işi çalıştır. Anahtarı koda ya da sohbete yazma.

## Bilet düğmeleri
- Kaynak bilet bağlantısı veriyorsa **"Bilet al"** doğrudan o sayfayı açar (ücretsizde "Kayıt sayfasını aç").
- Vermiyorsa **"Etkinlik sayfası"** ile **"Biletix’te ara" / "Passo’da ara"** görünür. Bunlar o siteyle sınırlı Google
  aramasıdır; etkinliğin orada satıldığını göstermez.

## Spotify sekmesi
Kurulum ve anahtar gerekmez; uygulama Spotify hesabına bağlanmaz ve hesabı okumaz.
- **"Spotify’ı aç"** kullanıcının kendi Spotify uygulamasını ya da sayfasını açar.
- **Sevdiğin sanatçılar** elle eklenir. Adı bir konser ya da festival başlığında geçerse etkinlik "Bugün"de ve bu sekmede öne çıkar.
  Eşleşme yalnızca addan yapılır: adında sanatçı geçmeyen konserler kaçar, aynı adlı başka bir sanatçı karışabilir.
- **Uygulama içinde dinleme:** sanatçı eklerken adın yerine (ya da adıyla birlikte) Spotify'daki sanatçı sayfasının bağlantısını yapıştır; kapak resmi gelir ve adına basınca Spotify'ın kendi oynatıcısı uygulamanın içinde açılır. Konseri çıkan sanatçıda etkinlik ayrıntısında "Burada dinle" görünür.
  Ad ve kapak Spotify'ın anahtarsız oEmbed adresinden alınır (hesap bağlanmaz). Çalma listesi, albüm, parça ya da sanatçı bağlantısı "Çalma listen" alanına da yapıştırılabilir.
  Tür, popülerlik, en çok dinlenen parça ya da sanatçının sonraki konseri gibi bilgiler Spotify API anahtarı ister; eklenmedi.
- **Çalma listen:** Spotify’dan kopyalanan bağlantı yapıştırılınca Spotify’ın oynatıcısı açılır.
Sanatçılar ve liste yalnızca o telefonda saklanır. Gerçek telefonda ve gerçek listeyle henüz denenmedi.

## Etkinlik görselleri
Kaynağın verdiği afiş adresi gösterilir (https); görseller depoya kopyalanmaz. Etkinlik.io’nun boş "varsayılan afiş"i
ve açılamayan görseller yerine adın ilk harfi görünür. Davet kartında afiş kullanılmaz.

## Çalma listesi
Spotify'da listeyi **herkese açık** ya da bağlantıyla paylaşılabilir yap, "Çalma listesi bağlantısını kopyala" de.
Bağlantıyı GitHub'da `CALMA_LISTESI` adlı **variable** olarak ekle (ya da `config.js` → `calmaListesi.adres`).
Boşsa bölüm görünmez. Başlık: `config.js` → `calmaListesi.baslik`. Tam parça dinlemek için Spotify'a giriş gerekebilir.

## Eve dönüş
Etkinlik ayrıntısında "Eve dönüş": Google Haritalar'da mekândan toplu taşıma tarifi; saat 19'dan sonra başlayan etkinlikte "Son sefer saatleri" araması. Sefer saatleri uygulamada tutulmaz.

## Davet kartı
Etkinlik ayrıntısında "Davet kartı hazırla" o günün havasına ve saatine göre 1080×1920 bir görsel üretir.
Telefon destekliyorsa doğrudan gönderilir; desteklemiyorsa indirilir ya da basılı tutularak kaydedilir.
Etkinlik afişi kullanılmaz. Uygulama bağlantısı paylaşılınca `icons/onizleme.png` görünür.

## Ulaşım sekmesi
- Üstte haber akışından süzülen ulaşım başlıkları (Marmaray, vapur, metrobüs vb.; başlığa bakan bir tahmindir, kaçırılan olabilir).
- Metro İstanbul için doğrudan alt sayfalar (Sefer Tarifeleri: hat, istasyon, güzergah seçilir; "Şimdi / Sonra / İlk ve Son Tren"), Arızalar, Duyurular, Ağ Haritası, Erişilebilirlik. Marmaray (TCDD Taşımacılık) ve Şehir Hatları için resmi sayfa bağlantıları. Sefer saatleri **saklanmaz**:
  tarifeler yaz/kış, hafta sonu ve özel günlere göre değişir, eski saat kullanıcıyı yanıltır.
- Nöbetçi eczane: İstanbul Eczacı Odası ve İBB Eczane resmi sayfaları. Liste her gün değiştiği için uygulamada tutulmaz.
- ATM: Google Haritalar araması (telefonun konumuyla). Çalışıp çalışmadığı bilinmez.
- İBB Açık Veri (data.ibb.gov.tr) metro tarifesi servisi var ama bu ortamdan doğrulanamadı; bağlanırsa saat gösterimi eklenebilir.

## Karşılama ve mekân yazıları
- Sahne seçici (Bugün/Hafta sekmesi): `data/salonlar.json` verinin içine `salonlar` olarak yazılır; etkinliği görünen sahneler
  sayısıyla üstte, diğerleri altta listelenir. Sahne seçilince gün sekmesine bakılmaz, önümüzdeki 8 günün hepsi gün gün gösterilir.
  Salonu bilinmeyen etkinlikler (kaynakta yaklaşık %40'ında mekân vardır) bu görünümde çıkmaz; boşsa Google, Biletix ve Passo
  arama bağlantıları verilir. Mekânlar sekmesindeki "Etkinlikleri" düğmesi aynı seçimi açar.
- İstersen `config.js` → `profil.ad` ile selamın yanına bir ad eklenir; boşsa yalnızca selam görünür. Selam saate göre değişir; ruh hali seçimi o gün için o telefonda saklanır.
- "Gülmek istiyorum": önce stand-up ve komedi, sonra film, sonra diğer sahne oyunları. Komedi, ad ya da duyurudaki
  sözcüklerden (komedi, kahkaha, stand up, açık mikrofon…) tahmin edilir; yanılabilir.
- Mekân yazıları (rehberler dahil, yalnız yeni açılanlar değil) Oggusto'nun sitesinde duyurduğu RSS akışından otomatik gelir (yalnızca başlık, bağlantı, tarih).
  Akış son birkaç günün yazılarını içerir; İstanbul mekân yazısı olmayan günlerde yalnızca rehber bağlantıları görünür.
  Bu, her yeni açılan mekânın listesi değildir. Kapatmak için `MEKAN_HABER=kapali`.
  Yayındaki otomatik çekme henüz denenmedi; kullanım koşulları için yayıncıya sorulmadı.

## Renk görünümleri
**Ayarlar → Renk**: Mürdüm/limon/nane (açılış rengi), Klasik bordo ve altın, Mürdüm ve limon, Gece mavisi/bordo/hardal, Nane ve bordo.
Seçim o telefonda saklanır; herkes için açılış rengi `config.js` → `renk`. Ana ekran simgesi her görünümde aynıdır (mürdüm, limon, nane).

Yazı tipleri uygulamanın içindedir (`fonts/`), dışarıdan yüklenmez: başlıklarda TeX Gyre Adventor (Avant Garde çizgisi,
GUST Font License), metinde Outfit (SIL OFL). Lisans metinleri aynı klasörde.

## Ekranlar
Altta dört bölüm: **Bugün** (Kadıköy manzarası, günün önerisi, gündem özeti, bugünün listesi), **Hafta** (gün seçerek),
**Gündem**, **Mekânlar**. Üstte zil (uyarılar) ve ayarlar (tercihler, uyarılar, renk, yedek).

## Tüm gün ve gündem
- Etkinlikler Sabah, Öğleden sonra, Akşam olarak ayrılır; uzun bölümlerde ilk 8 etkinlik görünür, kalanı düğmeyle açılır.
- **Gündem** bölümü (ana ekranda özeti vardır): Aposto'nun günlük sesli bülteni (“Altı Otuz”, açık podcast akışı)
  ve “Aposto Gündem” akışındaki son yazıların başlıkları bulunur. Metin ya da ses kopyalanmaz. Kapatmak için `GUNDEM=kapali`.
- Bundle için açık bir bağlantı arayüzü bulunamadı; yalnızca web sitesine giden düğme vardır.
- Aposto'nun kullanım koşullarında RSS'in üçüncü taraf uygulamalarda kullanımı anılmıyor; yayıncıya sorulmadı.
- Yayındaki otomatik çekme henüz denenmedi.

## İlçe ilçe İstanbul
“Mekânlar” bölümünde 39 ilçeden biri seçilir (açılışta Kadıköy). Kutular (restoran, meyhane, bar, kahve, kahvaltı,
canlı müzik, sinema, tiyatro, müze, yeni açılanlar) o anki Google Haritalar aramasını açar; işletme verisi saklanmaz.
Sahne ve arena listesi elle derlenmiştir (`app.js` → `SAHNELER`), eksiksiz değildir ve kendiliğinden güncellenmez.
“ilçe teyit edilmedi” ve “eski kaynak” yazan satırları gitmeden kontrol edin.

## Hava durumu
Ana ekranın tepesindeki Kadıköy manzarası havaya ve saate göre değişir (güneş, bulut, yağmur, kar, sis, fırtına; sabah,
gündüz, gün batımı, gece). Çizim `manzara.js` içinde, uygulama için yapıldı. “5 günlük hava” ayrıntıyı açar. Telefonda
“hareketi azalt” açıksa canlandırma durur. Gün doğumu ve batımı aylara göre yaklaşıktır, yalnızca gökyüzü rengini seçer.
Veri: [Open-Meteo](https://open-meteo.com) (anahtarsız, yalnızca ticari olmayan kullanım, CC BY 4.0). Yer: `config.js` → `hava` ve `fetch-events.mjs` → `KADIKOY`.

## Uyarılar
- **Takvim hatırlatması:** zil düğmesi → saat seç → telefon takvimine ya da Google Takvim’e her gün tekrar eden kayıt. Kurulum gerekmez.
- **Telefona bildirim (isteğe bağlı):** ücretsiz [ntfy](https://ntfy.sh) uygulaması. Tahmin edilemez bir konu adı seçin
  (en az 12 karakter), GitHub’da *Settings → Secrets and variables → Actions* altına `NTFY_KONU` olarak ekleyin ve aynı adla
  ntfy’de abone olun. Konu adı parola gibidir: koda, depoya ya da sohbete yazmayın. 07:47’de sabah özeti, 08–23 arasında
  yeni haber çıktıkça saatte en fazla bir bildirim gider. Denemek için Actions → *Run workflow*.
- **Uygulama içinde:** yeni haber gelince Gündem düğmesinde işaret, haberin yanında “Yeni” yazısı çıkar.
- GitHub zamanlanmış işleri geciktirebilir; uyarılar anlık değildir.

## Son dakika
Gündem sekmesinde ve ana ekranda: CNN Türk, Habertürk, bianet, Medyascope ve Diken'in açık RSS akışları (devlet kaynaklı TRT Haber ve AA bilerek yok). Kaynak eklemek için `scripts/fetch-events.mjs` → `HABER_AKISLARI` ve `app.js` → `HABER_KAYNAKLARI`.
Yalnızca başlık, saat ve bağlantı alınır; haber kaynağın kendi sitesinde açılır, bağlantı yalnızca akışın kendi alan adına gidebilir.
- Aynı haber iki kaynaktan gelirse tek satır; 36 saatten eski olanlar ve arama motoru başlıkları (hepsi büyük harf, "deprem mi oldu?") alınmaz.
- Tür (Türkiye, Dünya, Ekonomi, Spor, Kültür-sanat) ve **İstanbul** etiketi yalnızca başlığa bakılarak tahmin edilir; yanılabilir.
- **Uyarı şeridi:** son 8 saatte başlığında deprem, tsunami, sarı/turuncu/kırmızı kod, sefer iptali ya da okul tatili geçen haber ana ekranın tepesinde çıkar; kapatılabilir.
- **Ayarlar → Haber kaynakları:** kaynak açılıp kapatılır (o telefonda saklanır).
- Bildirimde ve "Yeni" işaretinde yalnızca uyarı ve İstanbul haberleri sayılır.
- Bir akış bozulursa diğerleri çalışır; hangisinin alındığı sayfanın altında yazar. Kapatmak için `GUNDEM=kapali`.
- Her yayıncının kullanım koşulları okunmadı, yayıncılara sorulmadı. Akışlar bilgisayardan yalnızca açıklama biçimi için kontrol edildi; canlı çekim GitHub'ın çalıştırmasında görülür.
- **Anlık değil:** haberler GitHub'ın zamanlanmış işiyle gelir; GitHub bunu geciktirir (bir günde tek çalışma görüldü). 6 saatten eski veride uyarı yazar.
- **Kısa özet:** özeti olan haberde başlığa basınca kaynağın kendi akışındaki kısa açıklama (en çok iki cümle, 260 karakter) açılır; özeti olmayan haberde başlık doğrudan haberi açar. Metni biz yazmayız; arama motoru metinleri alınmaz.
- Bundle için açık bir bağlantı arayüzü bulunamadı; yalnızca web sitesine giden düğme var.

## Sana göre
"Tercihlerim" (tür, ilçe, sanatçı/konu), kalp ile kaydedilenler, "Buna gittik" işaretleri ve `mekanlar.json`
içindeki `"gittik": true` yerler puanlanır. Mekâna yakınlık yalnızca yer bilgisi varsa hesaplanır.
Seçimler her telefonda ayrı saklanır. Başlangıç ayarı: `config.js` → `profil` (herkese açıktır).

## Uygulama bağlantıları
Davet kartı, WhatsApp, Google Takvim, telefon takvimi (.ics), Google Haritalar, Apple Haritalar,
konserlerde Spotify, filmlerde Letterboxd. Hiçbir hesap bağlanmaz; ilgili uygulama ya da sayfa açılır.

## Anahtarlar (isteğe bağlı)
| Ad | Nereden | Zorunlu mu |
|---|---|---|
| `TM_API_KEY` | developer.ticketmaster.com | Hayır. Mekân ve bilet bağlantısı ekler |
| `ETKINLIK_TOKEN` | etkinlik.io/yayinci-agi (ücretsiz, başvuru onayı gerekir) | Hayır. Mekân, ilçe ve bilet bağlantısı ekler |
| `GOOGLE_MAPS_KEY` | Google Cloud: "Maps JavaScript API" ve "Places API (New)" | Hayır. Yoksa Google Haritalar arama bağlantıları çalışır |
| `GOOGLE_MAP_ID` | Google Cloud, harita kimliği | Hayır |
| `CALMA_LISTESI` (variable) | Spotify çalma listesi bağlantısı | Hayır. Çalma listesi |
| `TMDB_TOKEN` | themoviedb.org (okuma erişim anahtarı) | Hayır. Vizyondaki filmler |
| `IG_USER_ID`, `IG_TOKEN` | Meta geliştirici hesabı, profesyonel Instagram hesabı | Hayır. Mekânın son paylaşımı |

Google anahtarı sitede görünür. Mutlaka **site adresine ve bu iki API'ye kısıtla**, faturalandırmada **bütçe uyarısı** kur.
Her kaynağın kullanım koşullarını yayımlamadan önce oku.

## Gerçek veriyle dene
`.env.example` dosyasını `.env` adıyla kopyalayıp doldur, sonra:

    npm run veri
    npm run dev

İlk çalıştırmada Etkinlik.io alanlarını kontrol et:

    node --env-file=.env scripts/fetch-events.mjs --tani

Google haritayı bilgisayarda denemek için: `npm run build`, ardından `node scripts/serve.mjs dist`
(anahtar kısıtlamasına `localhost:8080` adresini geçici olarak ekle).

## Yayımla (GitHub Pages)
1. GitHub'da depo aç, bu klasörü `main` dalına gönder.
2. Settings → Secrets and variables → Actions: anahtarları "secret", `GOOGLE_MAP_ID` değerini "variable" olarak ekle.
3. Settings → Pages → Source: **GitHub Actions**.
4. Actions sekmesinden işi çalıştır. Sonrasında 06:47 ile 22:53 arasında yaklaşık yarım saatte bir kendi güncellenir.

Bilmen gerekenler:
- Ücretsiz hesapta Pages için depo herkese açık olmalı. `config.js` ve `mekanlar.json` herkesçe okunabilir; özel şey yazma.
- Herkese açık depoda 60 gün hiç hareket olmazsa GitHub zamanlanmış işi durdurur. Actions sekmesinden yeniden aç.

## Telefona ekle
iPhone: Safari → Paylaş → Ana Ekrana Ekle. Android: Chrome → menü → Ana ekrana ekle.

## Henüz olmayanlar
- Gerçek anahtarlarla test edilmedi.
- Spotify sekmesi, afişler ve davet kartının gönderimi gerçek telefonda denenmedi.
- Hava durumu, son dakika akışları (CNN Türk, Habertürk, bianet, Medyascope, Diken) ve telefon bildirimi yayında henüz denenmedi.
- Uyarılar anlık değil: haberler yarım saatte bir kontrol edilir ve GitHub geciktirebilir.
- İstanbul'daki her etkinlik listelenmez. Passo ve Biletix sitelerinden veri çekilmez.
- Sinema seansı yok; film adı ve seans arama bağlantısı var.
- Ticketmaster kayıtlarında semt bilgisi yok.
- Ortak liste anlık eşitlenmez; "Listeyi gönder" ile bağlantı paylaşılır.
- Listemizdeki mekânların kapanıp kapanmadığı otomatik kontrol edilmez (canlı Google aramasında kapalılar gizlenir).

## Kaydedilen etkinlikte değişiklik uyarısı
Kaydettiğin etkinlik, her veri yenilemesinde kaydedildiği andaki özetle karşılaştırılır (`kayitDegisikligi`, `lib.js`). Saat ya da tarih değişmişse veya etkinlik listeden düşmüşse karşılama alanında bir şerit çıkar, kalp düğmesindeki rozet vurgulanır ve "Kaydettiklerim" penceresinin başında not görünür. "Anladım" uyarıyı o metin için kapatır.
"Listeden düştü" yalnızca güvenli durumda söylenir: kaynak sorunsuz ve son 12 saatte yenilenmiş olmalı, liste o güne kadar uzanmalı ve örnek veri olmamalı. Aksi hâlde uyarı verilmez. Metin "iptal edildi" demez; "iptal ya da listeden kalkmış olabilir, bilet sitesinden doğrula" der.

## Etkinlik ayrıntısındaki yeni düğmeler
- **Bilet için hatırlat**: gün ve saat seçilir, telefon takvimine uyarılı kısa bir olay eklenir (`hatirlatmaIcs`). Ücretli ve gelecekteki etkinliklerde görünür.
- **Yakınıma haber ver**: "eve dönüyorum" mesajı hazırlar (paylaşım menüsü ya da WhatsApp). Konum gönderilmez; yalnızca mekânın harita bağlantısı eklenir.
- **Mekân erişimi**: mekân için erişim (asansör, rampa) araması açar. Veri saklanmaz, doğrulanmamış bilgi gösterilmez.
- Bilet bölümünde iade ve hizmet bedeli koşullarını okuma hatırlatması.

## Ad ve logo
Uygulamanın adı Entracte (Fransızca "perde arası"). Logo bu projeye özgü çizimdir: `icons/logo.svg` (kemerli sahne, yana çekilmiş perdeler). Ana ekran simgeleri (`icons/icon-*.png`) ve bağlantı önizlemesi (`icons/onizleme.png`) bundan üretildi. Ad için resmî bir marka taraması yapılmadı; uygulama kişisel bir hediye, herkese açık dağıtılacaksa TÜRKPATENT'te sınıf 9, 41 ve 42 aranmalı.

## Uygulama gibi kullanım (iPhone ana ekranı)
- Motto `config.js` → `motto` alanında; başlıkta, açılış ekranında ve bağlantı önizlemesinde görünür.
- Ana ekrana eklenince tam ekran açılır; `viewport-fit=cover`, `apple-mobile-web-app-*` etiketleri ve 11 iPhone boyutu için açılış ekranı (`icons/acilis-*.png`, logodan üretildi) var.
- iPhone'da Safari'den ilk açılışta "Ana ekrana ekle" adımları bir kez gösterilir; Ayarlar'dan da açılır. Safari ve ana ekran uygulaması ayrı depolama kullanır; kayıtlar aktarılmaz, bu yüzden yönerge bunu söyler.
- Pencereler aşağı çekilerek kapanır; düğmelere basınca küçülme geri bildirimi, istemeden metin seçme ve dokunma vurgusu kapalı.
- App Store'a koymak ücretli Apple geliştirici hesabı, Mac ve Xcode ister; ayrıca paketleme aracı bağımlılık olur. Kişisel kullanım için ana ekran uygulaması yeterli seçim olarak bırakıldı.

## Yeri olmayan etkinlikler
RSS akışında mekân alanı olmadığı için bir kısım etkinlikte yer bilinmiyor. Satırda "Yer listede yok" yazar; ayrıntıda "Listede yok. Etkinliğin sayfasında yer bilgisi olabilir." notu ve etkinlik sayfası bağlantısı bulunur. Kalıcı çözüm `ETKINLIK_TOKEN` (API) almaktır; başvuru etkinlik.io/yayinci-agi.

## Selam ve yenileme
- Selam açıldığı andaki saate göre yazılır: 05-12 Günaydın, 12-18 İyi günler, 18-23 İyi akşamlar, 23-05 İyi geceler.
- Uygulamaya her dönüşte (ana ekrandan açma, sekmeye geri gelme) selam ve tarih yeniden hesaplanır; veri bir dakikadan eskiyse yenilenir.
- Açık kalan uygulamada selam, tarih ve manzara evresi dakikada bir kontrol edilir, veri en çok 5 dakikada bir yenilenir.
- Sunucu tarafında yayın turları (İstanbul saatiyle): 05:17, 06:17, 06:47, 07:47 ve 08:23–22:53 arası yarım saatte bir (:23 ve :53). GitHub zamanlayıcısı geç kalabildiği için sabah iki erken tur eklendi.

## Gündem: ana kaynaklar
Gündem sekmesinin üstünde Aposto (günün sesli bölümü ve son üç yazı), Medyascope (son üç haber) ve Bundle bağlantısı durur; altta karışık "Son dakika" listesi devam eder. Aynı haber iki yerde tekrarlanmaz. Bundle'ın herkese açık haber akışı olmadığı için yalnızca bağlantıdır; içeriği kazınmaz. Medyascope, "Haber kaynakları"ndan kapatılırsa üstteki bölümde de görünmez.

## Haber özetleri
Özet, haberin kendi RSS açıklamasından alınır; site sayfaları açılıp okunmaz. Aposto yazıları, Medyascope, Diken, bianet ve Habertürk özetli gelir. CNN Türk akışı çoğu haberde özet vermediği için o haberlerde yalnızca başlık ve bağlantı görünür.

## Yedekle ve geri yükle
Ayarlar > "Yedekle ve geri yükle". Kayıtlı etkinlikler, favoriler, gidilen yerler, eklediğin mekânlar, sanatçılar, tercihler, renk ve sabah saati tek bir `.json` dosyasına alınır; "gördüm" işaretleri ve geçici değerler alınmaz. iPhone'da dosya paylaşım sayfasından "Dosyalar"a kaydedilir. Geri yüklerken dosya doğrulanır: yalnızca Entracte yedeği, bilinen alanlar ve beklenen türler kabul edilir, 2 MB'tan büyük dosya reddedilir. Yedekteki bölümler telefondakilerin yerine geçer, yedekte olmayanlara dokunulmaz. Dosya hiçbir yere gönderilmez. Dışarıdan gelen bağlantılar yalnızca http(s) ise tıklanabilir olur.

## Dil ve kurgu: akşama özel değil, her gün
Entracte günün her saatinde ve haftanın her gününde açılır. Metinler buna göre seçilir (`lib.js` içindeki `selam` ve `gunSozu`):

- **Selam:** 05–12 Günaydın, 12–18 İyi günler, 18–23 İyi akşamlar, gece İyi geceler. `profil.ad` doluysa adın yanına virgülle eklenir ("Günaydın, Ece"); boşsa yalnızca selam görünür.
- **Karşılama cümlesi:** selamın altında tek cümle. Gece "Geç oldu. Yarına bakabilirsin."; sabah "Bugün şehirde neler olduğuna bak."; öğleden sonra "Akşam için hâlâ vakit var."; akşam "Bu akşam için seçenekler burada."
- **Haftanın günü:** cuma, cumartesi ve pazar kendi cümlelerini alır (cuma akşamı "Cuma akşamı, şehir açık.", pazar öğleden sonra "Pazar. Matine vakti."). Pazartesi sabahı ve pazar akşamı kullanıcıyı Hafta sekmesine yönlendirir.
- **Sekmeler:** Bugün günün tamamını gösterir ve geçmiş etkinlikleri gizler; bugün bir şey kalmadıysa yarını önerir. Hafta, önümüzdeki günleri gün gün listeler.
- **Motto:** "Perde her gün açılır." (`config.js` içinde değiştirilir.)

Cümleler `GUN_SOZU` tablosundadır; yeni bir gün ya da dilim eklemek için o tabloya satır eklemek yeter, `npm test` her gün ve dilim için bir cümle olduğunu denetler.

## Gündem kendini yeniler
Gündem sekmesi açıkken dakikada bir, diğer sekmelerde 5 dakikada bir veri kontrol edilir; sekmeye her girişte ve uygulama öne her geldiğinde de. Veri değişmişse ekran yeniden çizilir, yeni haberlerde "Yeni" rozeti çıkar. Haberlerin kendisi sunucuda yarım saatte bir derlendiği için "Son güncelleme" saati o derlemeyi gösterir. "Şimdi yenile" düğmesi beklemeden kontrol eder.

### Güncellemenin zamanlayıcısı güvenilir değil
GitHub'ın `schedule` (cron) tetikleyicisi garanti vermez; yoğunlukta geciktirir ya da turu atlar, bu depoda da saatlerce tur çalışmadığı görüldü. Uygulama kendi tarafında veriyi sık kontrol eder, ama yenilenecek veri sunucuda derlenmemişse eski kalır. Gündemde veri 90 dakikadan eskiyse bu açıkça yazılır.

Garantili yenileme için GitHub dışından bir zamanlayıcı derlemeyi tetikler (ücretsiz, kod gerekmez):
1. GitHub > Settings > Developer settings > Fine-grained tokens: yalnızca bu depo, yalnızca "Actions: Read and write" izniyle bir jeton oluştur. Başka izin verme.
2. cron-job.org'da ücretsiz hesap aç, yeni bir iş oluştur: adres `https://api.github.com/repos/yigitseyhan-coder/bu-aksam-nereye/actions/workflows/yayinla.yml/dispatches`, yöntem POST, her 15 dakikada bir.
3. Başlıklar: `Authorization: Bearer <jeton>`, `Accept: application/vnd.github+json`. İçerik: `{"ref":"main"}`.
Jetonu koda, depoya ya da bu sohbete yazma; yalnızca zamanlayıcı hizmetinin kendi ayarında dursun. İş her 15 dakikada bir `yayinla.yml` işini başlatır; GitHub'ın kendi cron'u yedek olarak kalır.

### Yenileme zinciri (`zincir.yml`)
Gece dahil gün boyunca yaklaşık 15 dakikada bir veri yenilenir: `zincir.yml` her turda sıradaki turu kuyruğa koyar, `yayinla.yml` işini başlatır ve 14 dakika bekler. GitHub'ın cron'u yalnızca yedektir (saatlik; kopan zinciri yeniden başlatır). Gizli anahtar gerekmez. Zincir tamamen durursa Actions sekmesinden "Yenileme zinciri" işini elle çalıştırmak yeter. Telefon bildirimleri gece 23:00-08:00 arası yine gitmez; sabah özeti ve acil haber kuralları değişmedi.
