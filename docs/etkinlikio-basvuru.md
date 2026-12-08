# Etkinlik.io yayıncı ağı başvurusu (taslak)

Başvuru adresi: https://etkinlik.io/yayinci-agi (üyelik gerekir; jeton e-postayla gelir).
Köşeli parantezli yerleri doldur, sonra forma ya da e-postaya yapıştır.

---

**Konu:** Yayıncı ağı başvurusu: Entracte (İstanbul etkinlik rehberi)

Merhaba,

Ben [Ad Soyad]. Etkinlik.io yayıncı ağına başvurmak istiyorum.

**Ne yapıyorum:** Entracte adlı, kâr amacı gütmeyen küçük bir web uygulaması hazırladım. Bir arkadaşıma hediye olarak başladı; İstanbul'da o gün ve hafta içinde hangi etkinlik olduğunu, hava durumunu ve yolculuk bilgisini tek ekranda gösteriyor. Reklam yok, üyelik yok, ücret yok, kullanıcı verisi toplamıyor. Uygulamanın adresi: https://yigitseyhan-coder.github.io/bu-aksam-nereye/

**Etkinlik.io verisini nasıl kullanacağım:**
- Yalnızca İstanbul etkinliklerini (ad, tarih, saat, mekân, tür) günde en fazla yaklaşık 40 kez (yarım saatte bir), tek bir sunucu işinden çekeceğim. Kullanıcıların telefonları API'ye doğrudan istek atmayacak.
- Her etkinlikte Etkinlik.io'yu kaynak olarak göstereceğim ve etkinliğin Etkinlik.io sayfasına bağlantı vereceğim. Bilet satmıyorum, biletle ilgili hiçbir işlem yapmıyorum.
- Verileri kopyalayıp başka bir yerde yeniden yayımlamayacağım, sitenizin sayfalarını taramayacağım. Şu an yalnızca herkese açık RSS akışını kullanıyorum.

**Neden API'ye ihtiyacım var:** RSS akışında mekân alanı yok. Bu yüzden etkinliklerin yaklaşık yüzde 60'ında "nerede?" sorusuna cevap veremiyorum. Mekân bilgisi gelirse etkinliği yanlış ya da eksik göstermem; kullanıcıyı doğru yere yönlendirebilirim.

**Teknik:** Jeton yalnızca sunucu tarafında, gizli değişken olarak tutulacak; uygulamaya, koda ya da herkese açık depoya yazılmayacak. Kullanım koşullarınıza ve istek sınırlarınıza uyacağım. Dilerseniz sıklığı azaltırım.

Teşekkür ederim,
[Ad Soyad]
[e-posta]

---

## Jeton geldikten sonra

1. GitHub deposunda Settings > Secrets and variables > Actions > New repository secret.
2. Ad: `ETKINLIK_TOKEN`, değer: gelen jeton. Jetonu sohbete, koda ya da `.env` dosyasına yazma.
3. Actions sekmesinden "Etkinlikleri güncelle ve yayımla" işini elle çalıştır. Kod jetonu zaten tanıyor.

## Sorulabilecekler
- "Sitemizden veri kopyalıyor musunuz?" Hayır, yalnızca RSS ve (onay gelirse) API.
- "Ticari mi?" Hayır, reklam ve ücret yok.
