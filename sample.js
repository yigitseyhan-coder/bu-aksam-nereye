/* ÖRNEK VERİ. Gerçek etkinlik ya da mekân değildir; anahtarlar eklenene kadar gösterilir. */
(function (g) {
  const B = g.BAN;
  g.BAN_ORNEK = function () {
    const bugun = B.gun(Date.now());
    const m = (ad, semt, ilce, lat, lng) => ({ ad, semt, ilce, il: 'İstanbul', adres: 'Örnek adres', lat, lng });
    const sahne = m('Örnek Sahne', 'Moda', 'Kadıköy', 40.9826, 29.0252);
    const salon = m('Örnek Salon', 'Karaköy', 'Beyoğlu', 41.0243, 28.9768);
    const galeri = m('Örnek Galeri', 'Cihangir', 'Beyoğlu', 41.0321, 28.9764);
    const kulup = m('Örnek Kulüp', 'Akaretler', 'Beşiktaş', 41.0429, 29.0058);
    const acik = m('Örnek Açık Alan', 'Caddebostan', 'Kadıköy', 40.9667, 29.0631);
    const arena = m('Örnek Arena', 'Maslak', 'Sarıyer', 41.1086, 29.0203);
    const satirlar = [
      [0, '09:00', 'Örnek sabah koşusu', 'Spor', acik, true],
      [0, '11:00', 'Örnek rehberli sergi turu', 'Sergi', galeri, false],
      [0, '14:00', 'Örnek öğle dinletisi', 'Konser', salon, true],
      [0, '21:00', 'Örnek arena konseri', 'Konser', arena, false],
      [0, '18:30', 'Örnek fotoğraf sergisi', 'Sergi', galeri, true, 12],
      [0, '20:00', 'Örnek caz akşamı', 'Konser', sahne, false],
      [0, '20:30', 'Örnek iki kişilik oyun', 'Sahne', salon, false],
      [0, '21:30', 'Örnek stand-up gecesi', 'Stand-up', kulup, false],
      [1, '19:00', 'Örnek film gösterimi ve söyleşi', 'Film', sahne, true],
      [1, '21:00', 'Örnek indie konseri', 'Konser', kulup, false],
      [2, '20:00', 'Örnek modern dans', 'Sahne', salon, false],
      [3, '12:00', 'Örnek tasarım pazarı', 'Festival', acik, true],
      [3, '20:30', 'Örnek akustik konser', 'Konser', sahne, false],
      [4, '19:30', 'Örnek tek perdelik oyun', 'Sahne', sahne, false],
      [5, '21:00', 'Örnek elektronik müzik gecesi', 'Konser', salon, false],
      [6, '16:00', 'Örnek açık hava dinletisi', 'Konser', acik, true]
    ];
    return {
      ornek: true,
      uretildi: new Date().toISOString(),
      kaynaklar: [],
      etkinlikler: satirlar.map(([n, s, ad, kategori, mekan, ucretsiz, surer], i) => ({
        id: 'ornek-' + i, kaynak: 'Örnek', kaynaklar: ['Örnek'], ad, kategori, mekan: { ...mekan }, ucretsiz, saatVar: true,
        baslangic: `${B.gunEkle(bugun, n)}T${s}:00+03:00`,
        bitis: surer ? `${B.gunEkle(bugun, surer)}T19:00:00+03:00` : null,
        url: null, biletUrl: null, gorsel: null
      })),
      salonlar: [{ ad: 'Zorlu PSM', ilce: 'Beşiktaş' }, { ad: 'Örnek Sahne', ilce: 'Kadıköy' }],
      filmler: [],
      mekanHaberleri: [{ ad: 'Örnek: Moda’da yeni açılan bir bistro', url: 'https://example.com/ornek', kaynak: 'Örnek', tarih: new Date().toISOString() }],
      gundem: { ses: { ad: 'Örnek: günün 10 dakikalık sesli özeti', url: null, tarih: new Date().toISOString(), kaynak: 'Örnek' },
        yazilar: [{ ad: 'Örnek: haftanın 10 maddelik özeti', url: 'https://example.com/ornek-gundem', tarih: new Date().toISOString(), kaynak: 'Örnek' }],
        canli: [
          { ad: 'Örnek: İstanbul için kar uyarısı, vapur seferleri iptal edildi', url: 'https://example.com/ornek-uyari', tarih: new Date(Date.now() - 20 * 6e4).toISOString(), kaynak: 'Örnek', kat: 'Türkiye', ist: true, acil: true },
          { ad: 'Örnek: şehirden yeni bir haber', url: 'https://example.com/ornek-haber', tarih: new Date(Date.now() - 50 * 6e4).toISOString(), kaynak: 'Örnek', kat: 'Türkiye', ist: false, acil: false, ozet: 'Örnek özet: kaynağın verdiği bir iki cümlelik kısa açıklama burada görünür. Haberin tamamı kaynağın sitesinde.' },
          { ad: 'Örnek: dünya gündeminden bir başlık', url: 'https://example.com/ornek-dunya', tarih: new Date(Date.now() - 90 * 6e4).toISOString(), kaynak: 'Örnek', kat: 'Dünya', ist: false, acil: false },
          { ad: 'Örnek: yeni bir sergi bu hafta açılıyor', url: 'https://example.com/ornek-sergi', tarih: new Date(Date.now() - 150 * 6e4).toISOString(), kaynak: 'Örnek', kat: 'Kültür-sanat', ist: false, acil: false }] },
      hava: { zaman: new Date().toISOString(), kaynak: 'Örnek', simdi: { sicaklik: 12, hissedilen: 10, ruzgar: 14, kod: 2, durum: 'Parçalı bulutlu' },
        gunler: [0, 1, 2, 3, 4].map((i) => ({ gun: B.gunEkle(bugun, i), enDusuk: 8 + i, enYuksek: 13 + i, yagis: 20, kod: 2, durum: 'Parçalı bulutlu' })) },
      instagram: {},
      mekanlar: [
        { id: 'ornek-m1', ornek: true, ad: 'Örnek Bistro', tur: 'Bistro', semt: 'Moda', lat: 40.9815, lng: 29.0241, ye: 'Buraya “şunu mutlaka ye” notunuz gelecek', not: '', gittik: true },
        { id: 'ornek-m2', ornek: true, ad: 'Örnek Bar', tur: 'Bar', semt: 'Karaköy', lat: 41.0251, lng: 28.9779, ye: 'Örnek: mevsim kokteyli ve peynir tabağı', not: '', gittik: false }
      ]
    };
  };
})(globalThis);
