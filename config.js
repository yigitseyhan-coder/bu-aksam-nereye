/* Burayı kendine göre değiştir. Bu dosya yayımlanan sitede herkese görünür:
   özel bir şey yazma. Google anahtarını buraya elle yazma; yayın ayarı ekler (README). */
window.BAN_CONFIG = {
  motto: 'Perde her gün açılır.',
  /* "Sana göre" bölümünün başlangıç ayarı. Uygulamadaki "Tercihlerim" ile de değiştirilebilir.
     turler: Konser, Sahne, Stand-up, Film, Sergi, Festival, Spor */
  /* ad: karşılamada selamın yanında görünür (boşsa yalnızca selam). */
  profil: { ad: '', turler: [], ilceler: [], kelimeler: [] },
  /* Açılış rengi: uclu, klasik, murdum, gece, nane. Telefonda "Renk" düğmesiyle yapılan seçim bunun önüne geçer. */
  // Hava durumu her gün bu nokta için gösterilir.
  hava: { ad: 'Kadıköy', lat: 40.9903, lng: 29.0275 },
  renk: 'uclu',
  /* Çalma listesi: Spotify'da "Paylaş > Çalma listesi bağlantısını kopyala" ile alınan adres. Boşsa bölüm görünmez. */
  calmaListesi: { baslik: 'Çalma listem', adres: '' },
  googleMapsKey: '',
  haritaId: 'DEMO_MAP_ID'
};
