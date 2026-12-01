# Bugün Nereye?

İstanbul'da bugün ve bu hafta ne var, çıkışta nerede ne yenir.

## Hemen dene
Bilgisayarda Node 22.9 ya da yenisi gerekir. Bu klasörde:

    npm run veri
    npm run dev

`http://localhost:8080` adresini aç. `npm run veri` çalıştırılmadıysa **örnek veri** görünür.

## Kendine göre değiştir
- `config.js`: açılış notu ve imza.
- `data/mekanlar.json`: ikinizin ortak başlangıç listesi. Örnek kayıt:

      [{ "id": "yer-1", "ad": "Mekân adı", "tur": "Bar", "semt": "Moda",
         "ye": "Burada ne yenir", "not": "", "instagram": "", "gittik": true,
         "lat": 40.98, "lng": 29.02 }]

## Anahtarsız gerçek veri
`npm run veri` anahtar olmadan Etkinlik.io'nun kayıtsız RSS akışından İstanbul etkinliklerini çeker.
Yayımlanan sitede de aynı şey kendiliğinden olur. Sınırları:
- Akışta **mekân, semt, fiyat ve bilet bağlantısı yok**. Etkinlik sayfasına bağlantı var; "ne yenir" için semti sen yazarsın.
- Her liste en fazla 50 yaklaşan etkinlik veriyor. Tiyatro gibi kalabalık türlerde yalnızca ilk bir iki gün görünebilir.
- Başlama saatinin akıştaki tarih alanı olduğu tek bir etkinlikte kontrol edildi.
- RSS yayıncılara ücretsiz sunuluyor; kişisel uygulama için ayrı bir koşul yazılmamış. Emin olmak için bilgi@etkinlik.io.

Kapatmak için `ETKINLIK_RSS=kapali`.

## Yer, fiyat ve bilet durumu
| Bilgi | Anahtarsız (RSS) | Etkinlik.io API anahtarıyla |
|---|---|---|
| Mekân adı, adres, semt, ilçe, il | Yok | Var (kayıtta girilmişse) |
| Doğrudan bilet bağlantısı | Yok, etkinlik sayfası | Var; yoksa etkinlik sayfasına düşer |
| Ücretsiz mi | Yok | Var |
| Bilet fiyatı, tükendi mi | Yok | Yok: API'de bu alanlar bulunmuyor |

Sahne adı için ayrı alan yok; mekân adında yazıyorsa görünür. Alanlar api-docs.etkinlik.io belgesine (2.0.12) göre
eşlendi, gerçek anahtarla henüz denenmedi.

Anahtar almak (ücretsiz, onaylı): etkinlik.io/yayinci-agi → "API anahtarı için başvur". E-postayla gelen değeri
GitHub'da Settings → Secrets and variables → Actions → New repository secret ile `ETKINLIK_TOKEN` adıyla ekle,
sonra Actions sekmesinden işi çalıştır. Anahtarı koda ya da sohbete yazma.

## Karşılama ve mekân yazıları
- Ad `config.js` → `seda.ad`. Selam saate göre değişir; ruh hali seçimi o gün için o telefonda saklanır.
- Mekân yazıları (rehberler dahil, yalnız yeni açılanlar değil) Oggusto'nun sitesinde duyurduğu RSS akışından otomatik gelir (yalnızca başlık, bağlantı, tarih).
  Akış son birkaç günün yazılarını içerir; İstanbul mekân yazısı olmayan günlerde yalnızca rehber bağlantıları görünür.
  Bu, her yeni açılan mekânın listesi değildir. Kapatmak için `MEKAN_HABER=kapali`.
  Yayındaki otomatik çekme henüz denenmedi; kullanım koşulları için yayıncıya sorulmadı.

## Renk görünümleri
Üstteki **Renk** düğmesi: Mürdüm/limon/nane (açılış rengi), Klasik bordo ve altın, Mürdüm ve limon, Gece mavisi/bordo/hardal, Nane ve bordo.
Seçim o telefonda saklanır; herkes için açılış rengi `config.js` → `renk`. Ana ekran simgesi her görünümde aynıdır (mürdüm, limon, nane).

## Tüm gün ve gündem
- Bugünün etkinlikleri Sabah, Öğleden sonra, Akşam olarak ayrılır; saat seçimiyle süzülür.
- **Gündem** kartı sabah açık, sonra kapalı gelir. İçinde Aposto'nun günlük sesli bülteni (“Altı Otuz”, açık podcast akışı)
  ve “Aposto Gündem” akışındaki son yazıların başlıkları bulunur. Metin ya da ses kopyalanmaz. Kapatmak için `GUNDEM=kapali`.
- Bundle için açık bir bağlantı arayüzü bulunamadı; yalnızca web sitesine giden düğme vardır.
- Aposto'nun kullanım koşullarında RSS'in üçüncü taraf uygulamalarda kullanımı anılmıyor; yayıncıya sorulmadı.
- Yayındaki otomatik çekme henüz denenmedi.

## İlçe ilçe İstanbul
“Mekânlarımız” bölümünde 39 ilçeden biri seçilir. “Ye, iç” düğmeleri (restoran, meyhane, bar, bistro, kahve, kahvaltı,
canlı müzik, yeni açılanlar) o anki Google Haritalar aramasını açar; işletme verisi saklanmaz.
Sahne ve arena listesi elle derlenmiştir (`app.js` → `SAHNELER`), eksiksiz değildir ve kendiliğinden güncellenmez.
“ilçe teyit edilmedi” ve “eski kaynak” yazan satırları gitmeden kontrol edin.

## Sana göre
"Tercihlerim" (tür, ilçe, sanatçı/konu), kalp ile kaydedilenler, "Buna gittik" işaretleri ve `mekanlar.json`
içindeki `"gittik": true` yerler puanlanır. Mekâna yakınlık yalnızca yer bilgisi varsa hesaplanır.
Seçimler her telefonda ayrı saklanır. Başlangıç ayarı: `config.js` → `seda` (herkese açıktır).

## Uygulama bağlantıları
WhatsApp, telefonun paylaşım menüsü, Google Takvim, telefon takvimi (.ics), Google Haritalar, Apple Haritalar,
konserlerde Spotify, filmlerde Letterboxd. Hesap bağlamaz; ilgili uygulamayı ya da sayfayı açar.

## Anahtarlar (isteğe bağlı)
| Ad | Nereden | Zorunlu mu |
|---|---|---|
| `TM_API_KEY` | developer.ticketmaster.com | Hayır. Mekân ve bilet bağlantısı ekler |
| `ETKINLIK_TOKEN` | etkinlik.io/yayinci-agi (ücretsiz, başvuru onayı gerekir) | Hayır. Mekân, ilçe ve bilet bağlantısı ekler |
| `GOOGLE_MAPS_KEY` | Google Cloud: "Maps JavaScript API" ve "Places API (New)" | Hayır. Yoksa Google Haritalar arama bağlantıları çalışır |
| `GOOGLE_MAP_ID` | Google Cloud, harita kimliği | Hayır |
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
4. Actions sekmesinden işi çalıştır. Sonrasında günde üç kez (06:47, 07:47, 14:47 civarı) kendi güncellenir.

Bilmen gerekenler:
- Ücretsiz hesapta Pages için depo herkese açık olmalı. Açılış notu ve `mekanlar.json` herkesçe okunabilir; özel şey yazma.
- Herkese açık depoda 60 gün hiç hareket olmazsa GitHub zamanlanmış işi durdurur. Actions sekmesinden yeniden aç.

## Telefona ekle
iPhone: Safari → Paylaş → Ana Ekrana Ekle. Android: Chrome → menü → Ana ekrana ekle.

## Henüz olmayanlar
- Gerçek anahtarlarla test edilmedi.
- İstanbul'daki her etkinlik listelenmez. Passo ve Biletix sitelerinden veri çekilmez.
- Sinema seansı yok; film adı ve seans arama bağlantısı var.
- Ticketmaster kayıtlarında semt bilgisi yok.
- Ortak liste anlık eşitlenmez; "Listeyi gönder" ile bağlantı paylaşılır.
- Listemizdeki mekânların kapanıp kapanmadığı otomatik kontrol edilmez (canlı Google aramasında kapalılar gizlenir).
