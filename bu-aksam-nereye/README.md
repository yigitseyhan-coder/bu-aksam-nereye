# Bu Akşam Nereye?

İstanbul'da bugün ve bu hafta ne var, çıkışta nerede ne yenir.

## Hemen dene
Bilgisayarda Node 22.9 ya da yenisi gerekir. Bu klasörde:

    npm run dev

`http://localhost:8080` adresini aç. Anahtar yokken **örnek veri** görünür.

## Kendine göre değiştir
- `config.js`: açılış notu ve imza.
- `data/mekanlar.json`: ikinizin ortak başlangıç listesi. Örnek kayıt:

      [{ "id": "yer-1", "ad": "Mekân adı", "tur": "Bar", "semt": "Moda",
         "ye": "Burada ne yenir", "not": "", "instagram": "", "gittik": true,
         "lat": 40.98, "lng": 29.02 }]

## Anahtarlar
| Ad | Nereden | Zorunlu mu |
|---|---|---|
| `TM_API_KEY` | developer.ticketmaster.com | En az bir etkinlik anahtarı gerekli |
| `ETKINLIK_TOKEN` | etkinlik.io/api-bilgi (başvuru onayı gerekir) | Aynı |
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
4. Actions sekmesinden işi çalıştır. Sonrasında günde iki kez kendi güncellenir.

Bilmen gerekenler:
- Ücretsiz hesapta Pages için depo herkese açık olmalı. Açılış notu ve `mekanlar.json` herkesçe okunabilir; özel şey yazma.
- Herkese açık depoda 60 gün hiç hareket olmazsa GitHub zamanlanmış işi durdurur. Actions sekmesinden yeniden aç.

## Telefona ekle
iPhone: Safari → Paylaş → Ana Ekrana Ekle. Android: Chrome → menü → Ana ekrana ekle.

## Henüz olmayanlar
- Gerçek anahtarlarla test edilmedi. Etkinlik.io'nun mekân alan adları doğrulanamadı.
- İstanbul'daki her etkinlik listelenmez. Passo ve Biletix sitelerinden veri çekilmez.
- Sinema seansı yok; film adı ve seans arama bağlantısı var.
- Ticketmaster kayıtlarında semt bilgisi yok.
- Ortak liste anlık eşitlenmez; "Listeyi gönder" ile bağlantı paylaşılır.
- Listemizdeki mekânların kapanıp kapanmadığı otomatik kontrol edilmez (canlı Google aramasında kapalılar gizlenir).
