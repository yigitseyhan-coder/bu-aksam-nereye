# Entracte (İstanbul etkinlik, hava ve gündem uygulaması)

Uygulamanın adı Entracte (Fransızca "perde arası"; eski adı Matine Suare); depo ve adres `bu-aksam-nereye` olarak kaldı. Logo: kendi çizimimiz, `icons/logo.svg` (altın kemerli sahne ve yana çekilmiş bordo perdeler).

Claude Code için proje tarifi. Kullanıcı arayüzü tamamen Türkçe olacak.

**Durum:** İlk sürüm yazıldı ve örnek / sahte veriyle test edildi. Gerçek anahtarlarla henüz denenmedi. Kurulum ve eksikler `README.md` içinde.

## 1. Amaç
İki arkadaşın telefondan her gün açıp "bugün İstanbul'da ne var, çıkışta nereye gidip ne yiyelim?" sorusuna bakacağı bir web uygulaması (ana ekrana eklenebilen PWA).

## 2. Ekranlar
1. **Bugün** (açılış): o günün etkinlikleri, saate göre sıralı.
2. **Bu hafta**: önümüzdeki 7 gün, güne göre gruplu.
3. Filtreler: Konser, Tiyatro, Sinema/Film, Stand-up, Sergi, Festival, Spor, Diğer; Avrupa/Anadolu yakası; semt; ücretsiz.
4. **Etkinlik detayı**: ad, saat, mekân, görsel, kaynak adı, **"Bilet al"** butonu (kaynağın kendi sayfasına gider), "Yakınında ne yenir?".
5. **Mekânlar**: bizim listemiz (gittik / gideceğiz, kendi notumuz, "burada bunu ye").
6. Karşılama: günün saatine ve haftanın gününe göre selam ve tek cümle (ayrıntı README'de).

Çocuk etkinlikleri gösterilmeyecek: çocuk/aile kategorilerini ve "çocuk, bebek, kids, ebeveyn" gibi anahtar kelimeleri ele. Elenenler bir kayıt dosyasına yazılsın ki yanlış eleme kontrol edilebilsin.

7. **Spotify sekmesi**: hesap bağlanmaz. Spotify açılır; sevilen sanatçılar elle eklenir ve konserleri öne çıkar; kendi çalma listesi gömülür. Etkinlik afişleri kaynağın adresinden gösterilir.
8. **Çalma listesi** ve **davet kartı** (hikâye boyutunda görsel).

## 3. Veri kaynakları

### Etkinlikler (yalnızca resmi API veya izinli erişim)
- **Ticketmaster Discovery API** (`countryCode=TR`, İstanbul). Biletix etkinliklerinin ne kadarının geldiğini ilk iş olarak ölç ve raporla.
  https://developer.ticketmaster.com/products-and-docs/apis/discovery-api/v2/
- **Etkinlik.io API** (`https://etkinlik.io/api/v2/events`, `X-Etkinlik-Token` başlığı). Anahtar yayıncı ağı başvurusu onayıyla gelir.
  https://etkinlik.io/api-bilgi
- **Etkinlik.io RSS** (`https://etkinlik.io/rss/sorgu?sehirIds=40`, anahtarsız): varsayılan kaynak. Mekân alanı içermez; salon, akışın mekân süzgecinden ve duyuru metninden bir kısım etkinlikte çıkarılır. Etkinlik sayfaları kazınmaz.
- **Biletix ve Passo sitelerinden veri kazıma YOK.** İkisinin koşulları yazılı izin olmadan otomatik araçları yasaklıyor. İzin alınırsa ayrıca eklenir.
- **Sinema**: seans verisi için izinli bir kaynak doğrulanmadı. İlk sürümde sinema sitelerine bağlantı ver; uygun bir API bulursan önce koşullarını göster.

### Mekânlar
- **Google Places API (New)**: etkinlik mekânının çevresinde restoran, bar, bistro ara (istek başına en fazla 20 sonuç).
- Kalıcı olarak yalnızca `place_id` ve **bizim yazdığımız** notları sakla. Ad, puan, saat gibi Google verilerini her açılışta canlı çek.
- Sonuçları Google Haritası üzerinde, Google atfıyla göster.
- Kapanmış işletmeleri `businessStatus` alanına bakarak gizle.
- "Google İşletme sayfası" bilgisi bu API üzerinden gelsin; sayfaya `googleMapsUri` ile bağlan.
- **Ne yenir**: bizim notlarımızdan gelir. Not yoksa uydurma, menü veya Google Haritalar bağlantısı göster.

### Instagram
- İlk sürüm: her mekâna elle eklenen Instagram profil bağlantısı.
- Sonraki aşama (isteğe bağlı): Instagram Business Discovery API. Yalnızca işletme/içerik üretici hesaplarını okur; profesyonel hesap ve Facebook girişi ister.
- Instagram'dan veri kazıma yok.

## 4. Teknik yapı
- Basit ve ücretsiz kalsın: bağımlılıksız statik web uygulaması + gün içinde yaklaşık yarım saatte bir çalışan zamanlanmış görev (GitHub Actions) etkinlikleri `data/events.json` dosyasına yazsın.
- API anahtarları gizli değişkenlerde dursun, koda ve depoya yazılmasın. Tarayıcıda kullanılan Google anahtarı alan adına ve API'ye göre kısıtlansın. Google Cloud'da bütçe uyarısı kurulsun.
- Aynı etkinlik iki kaynaktan gelirse (ad + mekân + saat) tek kart göster.
- Saat dilimi: Europe/Istanbul.
- Her ekranda "son güncelleme" zamanı görünsün. Kaynak hata verirse eski veriyi güncelmiş gibi gösterme, uyar.
- Bilet bağlantısı uydurma; "Bilet al" yalnızca kaynağın döndürdüğü URL'dir. Biletix/Passo düğmeleri açıkça "ara" diye yazılır.
- Her kaynağın kullanım koşullarını (saklama süresi, atıf) kod yazmadan önce kontrol et.
- İki kişinin ortak liste düzenlemesi 3. aşamada küçük bir ortak veritabanıyla eklensin.

## 5. Aşamalar (her aşamanın sonunda dur ve göster)
1. Tek kaynakla "Bugün" ve "Bu hafta" ekranları, çocuk filtresi, bilet butonu. Önce gerçek anahtar olmadan, açıkça "ÖRNEK" etiketli verilerle çalışsın.
2. İkinci kaynak, tekilleştirme, filtreler.
3. Mekânlar, yakınımda önerisi, ortak liste.
4. Yayınlama, telefona ekleme, (isteğe bağlı) Instagram.

## 6. Bitti sayılması için
- Telefonda hızlı açılıyor, bugünün etkinlikleri ilk ekranda.
- Rastgele seçilen 10 etkinliğin tarih, mekân ve bilet bağlantısı kaynak sayfasıyla uyuşuyor.
- Çocuk etkinliği görünmüyor.
- Depoda hiçbir anahtar yok.

- Ulaşım sekmesi (2 Aralık 2026): canlı ulaşım haberleri + resmi sayfa bağlantıları (metro, Marmaray, Şehir Hatları, nöbetçi eczane, ATM araması). Saat ve eczane listesi bilerek saklanmıyor.
- Kayıt değişiklik uyarısı, bilet hatırlatıcısı, "yakınıma haber ver" ve mekân erişimi araması (2 Aralık 2026). Uyarı yalnızca güvenilir veride verilir; erişim bilgisi saklanmaz, arama bağlantısı açılır.
- Motto "Perde her gün açılır." ve iPhone ana ekran deneyimi (açılış ekranları, kurulum yönergesi, aşağı çekerek kapanan pencereler) eklendi (2 Aralık 2026). App Store sürümü bilerek yapılmadı.
