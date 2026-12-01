/* Burayı kendine göre değiştir. Bu dosya yayımlanan sitede herkese görünür:
   özel bir şey yazma. Google anahtarını buraya elle yazma; yayın ayarı ekler (README). */
window.BAN_CONFIG = {
  acilisNotu: {
    baslik: 'Seda,',
    metin: 'Bundan sonra “bugün ne yapsak?” sorusunun bir adresi var. İyi ki doğdun.',
    imza: ''
  },
  /* "Sana göre" bölümünün başlangıç ayarı. Uygulamadaki "Tercihlerim" ile de değiştirilebilir.
     turler: Konser, Sahne, Stand-up, Film, Sergi, Festival, Spor */
  seda: { ad: 'Seda', turler: [], ilceler: [], kelimeler: [] },
  /* Açılış rengi: uclu, klasik, murdum, gece, nane. Telefonda "Renk" düğmesiyle yapılan seçim bunun önüne geçer. */
  // Hava durumu her gün bu nokta için gösterilir.
  hava: { ad: 'Kadıköy', lat: 40.9903, lng: 29.0275 },
  renk: 'uclu',
  /* Hediye çalma listesi: Spotify'da "Paylaş > Çalma listesi bağlantısını kopyala" ile alınan adres. Boşsa bölüm görünmez. */
  calmaListesi: { baslik: 'Sana bir liste', adres: '' },
  /* Spotify uygulama kimliği (Client ID). Elle yazma; yayın ayarı ekler (README). Boşsa Spotify bağlantısı kapalıdır. */
  spotifyKimlik: '',
  googleMapsKey: '',
  haritaId: 'DEMO_MAP_ID'
};
