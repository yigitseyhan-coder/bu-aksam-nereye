/* Tarayıcı ve veri betiği tarafından ortak kullanılan saf fonksiyonlar. */
(function (g) {
  'use strict';
  const TZ = 'Europe/Istanbul';

  function sade(s) {
    return String(s || '')
      .toLocaleLowerCase('tr-TR')
      .replace(/ı/g, 'i')
      .normalize('NFD').replace(/\p{M}/gu, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  /* "Bebek" bir İstanbul semti olduğu için tek başına eleme sebebi değil.
     Mekân adı da bilerek kontrol edilmiyor. */
  const COCUK = [
    /(^| )cocuk(lar)?( |$)/, /(^| )cocuklar(a|la|in|imiz)( |$)/, /(^| )cocuk (oyunu|tiyatrosu|atolyesi|etkinligi|konseri|senligi|festivali|muzikali|filmi)/,
    /(^| )bebek(ler)? (icin|atolyesi|konseri|tiyatrosu)/, /(^| )kids?( |$)/, /(^| )child(ren)?( s)?( |$)/, /ebeveyn/,
    /(^| )(family|aile) (show|etkinligi|atolyesi)/, /(^| )\d+ \d+ yas( |$)/
  ];
  const COCUK_KATEGORI = /(cocuk|children|kids|(^| )family( |$)|(^| )aile( |$))/;

  function cocukMu(etkinlik) {
    const kat = sade([].concat(etkinlik.hamKategori || []).join(' '));
    if (COCUK_KATEGORI.test(kat)) return true;
    // İngilizce kelimelerde Türkçe küçük harf kuralı "KIDS" → "kıds" yapar; sade() ı→i çevirir.
    const ad = sade(etkinlik.ad);
    return COCUK.some((r) => r.test(ad));
  }

  function kategoriBul(ham, ad) {
    const dene = (metin) => {
      const m = sade(metin);
      if (!m) return null;
      if (/stand ?up|comedy|komedi gosterisi/.test(m)) return 'Stand-up';
      if (/festival/.test(m)) return 'Festival';
      if (/konser|concert|music|muzik/.test(m)) return 'Konser';
      if (/tiyatro|theatre|theater|opera|bale|ballet|dans|dance|muzikal|musical/.test(m)) return 'Sahne';
      if (/sinema|film|cinema|movie/.test(m)) return 'Film';
      if (/sergi|exhibition|muze|museum|(^| )art( |$)|sanat galeri/.test(m)) return 'Sergi';
      if (/spor|sport|futbol|basketbol|voleybol/.test(m)) return 'Spor';
      return null;
    };
    for (const h of [].concat(ham || [])) { const k = dene(h); if (k) return k; }
    return dene(ad) || 'Diğer';
  }

  /* Boğaz'ın yaklaşık orta hattı: [enlem, boylam]. Doğusu Anadolu yakası. */
  const BOGAZ = [[40.99, 28.995], [41.02, 29.003], [41.045, 29.035], [41.07, 29.052], [41.09, 29.062], [41.12, 29.065], [41.17, 29.075], [41.22, 29.12]];
  function yaka(lat, lng) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 40.7 || lat > 41.4 || lng < 27.9 || lng > 29.9) return null;
    let sinir = BOGAZ[0][1];
    if (lat >= BOGAZ[BOGAZ.length - 1][0]) sinir = BOGAZ[BOGAZ.length - 1][1];
    else for (let i = 1; i < BOGAZ.length; i++) {
      const [a, x] = BOGAZ[i - 1], [b, y] = BOGAZ[i];
      if (lat >= a && lat <= b) { sinir = x + (y - x) * (lat - a) / (b - a); break; }
    }
    return lng > sinir ? 'Anadolu' : 'Avrupa';
  }

  function mesafeKm(a, b) {
    if (![a?.lat, a?.lng, b?.lat, b?.lng].every(Number.isFinite)) return null;
    const r = Math.PI / 180;
    const h = Math.sin((b.lat - a.lat) * r / 2) ** 2 +
      Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  }

  const gunFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
  const saatFmt = new Intl.DateTimeFormat('tr-TR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const gun = (d) => gunFmt.format(new Date(d));
  const saat = (d) => saatFmt.format(new Date(d));
  function gunEkle(yyyyAaGg, n) {
    const d = new Date(yyyyAaGg + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }

  /* Bir etkinlik verilen günde görünür mü? "baslayan": o gün başlıyor, "suren": daha önce başlayıp devam ediyor. */
  function gundeMi(e, hedef) {
    const bas = gun(e.baslangic);
    if (bas === hedef) return 'baslayan';
    if (e.bitis && bas < hedef && gun(e.bitis) >= hedef) return 'suren';
    return null;
  }

  /* Aynı ad + gün + saat + mekân tek kart olur. Mekânı bilinmeyenler birleştirilmez. */
  function tekillestir(liste) {
    const harita = new Map();
    for (const e of liste) {
      const mekan = sade(e.mekan?.ad);
      const anahtar = mekan
        ? [sade(e.ad), gun(e.baslangic), e.saatVar ? saat(e.baslangic) : '', mekan].join('|')
        : e.id;
      const onceki = harita.get(anahtar);
      if (!onceki) { harita.set(anahtar, { ...e, kaynaklar: [e.kaynak] }); continue; }
      if (!onceki.kaynaklar.includes(e.kaynak)) onceki.kaynaklar.push(e.kaynak);
      for (const k of ['biletUrl', 'url', 'gorsel', 'bitis']) if (!onceki[k] && e[k]) onceki[k] = e[k];
      if (onceki.ucretsiz == null) onceki.ucretsiz = e.ucretsiz;
      for (const k of ['semt', 'ilce', 'il', 'adres', 'lat', 'lng']) if (onceki.mekan[k] == null && e.mekan?.[k] != null) onceki.mekan[k] = e.mekan[k];
    }
    return [...harita.values()].sort((a, b) => new Date(a.baslangic) - new Date(b.baslangic));
  }

  function guvenliUrl(u) {
    try { const x = new URL(String(u)); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null; }
    catch { return null; }
  }

  /* Gösterilecek afiş: yalnızca https; kaynağın boş "varsayılan afiş" görseli sayılmaz. */
  function afisUrl(u) {
    const x = guvenliUrl(u);
    return x && x.startsWith('https://') && !x.includes('/VarsayilanAfisler/') ? x : null;
  }

  /* Etkinlik adında sevilen bir sanatçı geçiyor mu? Yalnızca konser ve festivallerde bakılır.
     Tek kelimelik adlar başlığın bir bölümünün tamamı olmalı ("Duman Konseri" olur, "Duman Altında" olmaz). */
  const GENEL_ADLAR = new Set('dj live konser gece band muzik istanbul jazz caz pop rock akustik festival sahne party parti trio duo project orkestra koro sunar yeni'.split(' '));
  /* Anma ve yorum geceleri sanatçının kendisi sayılmaz. */
  const BASKASI = / (tribute\w*|cover\w*|sarkilari\w*|turkuleri\w*|anma|anisina|aniyoruz|saygi|the music of) /;
  const AD_ARDI = /^(konseri|live|akustik|harbiye|acikhava|yilbasi|yeni yil|istanbul|\d+ yil|(la|le) yilbasi)( |$)/;
  const adOnbellegi = new WeakMap();
  const sadeAd = (s) => { let n = adOnbellegi.get(s); if (n === undefined) adOnbellegi.set(s, n = sade(s.ad)); return n; };
  /* Çok kısa ya da genel adlar ("DJ", "Caz") başlıklarda sanatçıyı ayırt edemez. */
  const eslesebilir = (ad) => { const n = sade(ad); return n.length >= 3 && !GENEL_ADLAR.has(n); };
  function sanatciEslesmesi(e, sanatcilar) {
    if (!sanatcilar?.length || !['Konser', 'Festival'].includes(e?.kategori)) return null;
    const ad = ` ${sade(e.ad)} `;
    if (BASKASI.test(ad)) return null;
    const bolumler = String(e.ad).split(/\s+[-–—]\s*|[-–—]\s+|[:|,&+/()@]/).map(sade).filter(Boolean);
    return sanatcilar.find((s) => {
      const n = sadeAd(s);
      if (!eslesebilir(s.ad)) return false;
      if (n.includes(' ')) {
        const yer = ad.indexOf(` ${n} `);
        /* "Cem Karaca Kültür Merkezi" mekân adıdır; "… Gecesi" başkasının programıdır. */
        return yer >= 0 && !/^(kultur|sahnesi|gecesi)( |$)/.test(ad.slice(yer + n.length + 2));
      }
      return bolumler.some((b) => b === n || (b.startsWith(n + ' ') && AD_ARDI.test(b.slice(n.length + 1))));
    }) || null;
  }

  /* Bilet satıcısında arama: uydurma bir bilet adresi değil, o siteyle sınırlı Google araması. */
  const AYLAR = 'Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık';
  const aramaAdi = (ad) => String(ad || '').replace(new RegExp(`\\s*[-–|]\\s*(?:(?:${AYLAR})(?: Ayı Etkinlikleri)?|Kombine)\\s*$`), '').replace(/"/g, '').trim() || String(ad || '');
  const biletAramalari = (ad) => [['Biletix', 'biletix.com'], ['Passo', 'passo.com.tr']].map(([satici, alan]) =>
    ({ satici, url: 'https://www.google.com/search?q=' + encodeURIComponent(`site:${alan} ${aramaAdi(ad)}`) }));

  /* Paylaşılan Spotify çalma listesi bağlantısından açma ve gömme adresleri. */
  function spotifyListe(u) {
    const m = /^https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?playlist\/([A-Za-z0-9]{10,40})(?:[/?#]|$)/.exec(String(u || '').trim());
    return m ? { url: `https://open.spotify.com/playlist/${m[1]}`, gomme: `https://open.spotify.com/embed/playlist/${m[1]}` } : null;
  }

  /* "Sana göre" puanı: sevilen sanatçılar, tercihler, gidilen yerler ve kaydedilen türler. Nedenleri de döndürür. */
  function oneri(e, tercih = {}, gidilen = [], zevk = {}, sanatcilar = []) {
    let puan = 0;
    const nedenler = [];
    const ekle = (p, n) => { puan += p; nedenler.push(n); };
    const yer = e.mekan || {};
    const bolgeler = [yer.ilce, yer.semt].map(sade).filter(Boolean);

    const sanatci = sanatciEslesmesi(e, sanatcilar);
    if (sanatci) ekle(6, `Sevdiğin sanatçı${sade(sanatci.ad) === sade(e.ad) ? '' : ': ' + sanatci.ad}`);

    const ayni = yer.ad && gidilen.find((m) => sade(m.ad) === sade(yer.ad));
    const yakin = !ayni && gidilen.find((m) => { const km = mesafeKm(yer, m); return km != null && km <= 1.2; });
    const civar = !ayni && !yakin && gidilen.find((m) => bolgeler.includes(sade(m.semt)));
    if (ayni) ekle(4, 'Daha önce gittiğiniz yer');
    else if (yakin) ekle(3, `Gittiğiniz ${yakin.ad} yakınında`);
    else if (civar) ekle(1, `${civar.semt} civarında, daha önce gittiniz`);

    const ad = ' ' + sade(e.ad);
    const kelime = (tercih.kelimeler || []).find((k) => sade(k) && ad.includes(' ' + sade(k)));
    if (kelime) ekle(3, `“${kelime}” ilgini çekiyor`);
    if ((tercih.turler || []).includes(e.kategori)) ekle(2, `${e.kategori} seviyorsun`);
    const ilce = (tercih.ilceler || []).find((i) => bolgeler.includes(sade(i)));
    if (ilce) ekle(2, `${ilce} sana uygun`);
    if (e.kategori !== 'Diğer' && zevk[e.kategori]) ekle(Math.min(zevk[e.kategori], 2), 'Kaydettiklerine benziyor');
    return { puan, nedenler };
  }

  const selam = (saatMetni) => {
    const s = Number(String(saatMetni).slice(0, 2));
    return s >= 5 && s < 12 ? 'Günaydın' : s >= 12 && s < 18 ? 'İyi günler' : s >= 18 && s < 23 ? 'İyi akşamlar' : 'İyi geceler';
  };

  /* Günün dilimi: etkinlikleri sabahtan geceye ayırır. */
  const dilim = (saatMetni) => {
    const s = Number(String(saatMetni).slice(0, 2));
    return s < 5 ? 'Gece' : s < 12 ? 'Sabah' : s < 18 ? 'Öğleden sonra' : 'Akşam';
  };

/* Open-Meteo (WMO) hava kodları. */
const HAVA_ADLARI = { 0: 'Açık', 1: 'Az bulutlu', 2: 'Parçalı bulutlu', 3: 'Kapalı', 45: 'Sisli', 48: 'Sisli', 51: 'Çisenti', 53: 'Çisenti', 55: 'Yoğun çisenti',
  56: 'Dondurucu çisenti', 57: 'Dondurucu çisenti', 61: 'Hafif yağmur', 63: 'Yağmurlu', 65: 'Kuvvetli yağmur', 66: 'Dondurucu yağmur', 67: 'Dondurucu yağmur',
  71: 'Hafif kar', 73: 'Karlı', 75: 'Yoğun kar', 77: 'Kar taneli', 80: 'Sağanak', 81: 'Sağanak', 82: 'Kuvvetli sağanak', 85: 'Kar sağanağı', 86: 'Kar sağanağı',
  95: 'Gök gürültülü', 96: 'Dolu ve fırtına', 99: 'Dolu ve fırtına' };
const havaAdresi = (yer) => 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({ latitude: yer.lat, longitude: yer.lng,
  current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m',
  daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max', timezone: 'Europe/Istanbul', forecast_days: 5 });
const tam = (x) => (x == null || !Number.isFinite(Number(x)) ? null : Math.round(Number(x)));
/* Beklenmeyen yanıtta null döner; uydurma değer gösterilmez. */
function havaDonustur(j, simdi = new Date()) {
  const c = j?.current, g = j?.daily;
  if (tam(c?.temperature_2m) == null || !Array.isArray(g?.time)) return null;
  return { zaman: simdi.toISOString(), kaynak: 'Open-Meteo',
    simdi: { sicaklik: tam(c.temperature_2m), hissedilen: tam(c.apparent_temperature), ruzgar: tam(c.wind_speed_10m), kod: tam(c.weather_code), durum: HAVA_ADLARI[c.weather_code] || '' },
    gunler: g.time.map((gun, i) => ({ gun, enDusuk: tam(g.temperature_2m_min?.[i]), enYuksek: tam(g.temperature_2m_max?.[i]),
      yagis: tam(g.precipitation_probability_max?.[i]), kod: tam(g.weather_code?.[i]), durum: HAVA_ADLARI[g.weather_code?.[i]] || '' })).filter((x) => x.enDusuk != null && x.enYuksek != null) };
}
/* Hava kodundan manzara türü. Kod yoksa bulutlu çizilir. */
function havaTuru(kod) {
  if (kod == null) return 'bulutlu';
  if (kod <= 1) return 'acik';
  if (kod === 2) return 'parcali';
  if (kod === 45 || kod === 48) return 'sis';
  if ((kod >= 71 && kod <= 77) || kod === 85 || kod === 86) return 'kar';
  if (kod >= 95) return 'firtina';
  if (kod >= 51) return 'yagmur';
  return 'bulutlu';
}
/* İstanbul için aylara göre yaklaşık gün doğumu ve batımı (dakika). Yalnızca gökyüzünün rengini seçer. */
const GUNES = [[508, 1080], [475, 1115], [430, 1150], [380, 1185], [345, 1215], [330, 1238], [345, 1235], [375, 1200], [405, 1150], [435, 1100], [475, 1065], [495, 1058]];
function gunEvresi(simdi = new Date()) {
  const d = new Date(new Date(simdi).getTime() + 3 * 36e5);
  const dk = d.getUTCHours() * 60 + d.getUTCMinutes();
  const [dogus, batis] = GUNES[d.getUTCMonth()];
  if (Math.abs(dk - dogus) <= 40) return 'safak';
  if (dk >= batis - 55 && dk <= batis + 30) return 'aksam';
  return dk > dogus && dk < batis ? 'gunduz' : 'gece';
}
/* Bugünün tek satırlık özeti ve ne giyileceği. */
function havaOzeti(hava, gun) {
  const g = hava?.gunler?.find((x) => x.gun === gun);
  if (!g) return null;
  const ogut = [g.yagis >= 50 ? 'Şemsiye al.' : null, g.enYuksek <= 8 ? 'Kalın giyin.' : g.enYuksek >= 30 ? 'Güneşten korun.' : null].filter(Boolean).join(' ');
  return { metin: [`${g.enDusuk}–${g.enYuksek}°`, g.durum.toLocaleLowerCase('tr'), g.yagis == null ? null : `yağış ihtimali %${g.yagis}`].filter(Boolean).join(', '), ogut };
}

  g.BAN = { sanatciEslesmesi, eslesebilir, afisUrl, aramaAdi, biletAramalari, spotifyListe, havaTuru, gunEvresi, havaAdresi, havaDonustur, havaOzeti, dilim, selam, oneri, sade, cocukMu, kategoriBul, yaka, mesafeKm, gun, saat, gunEkle, gundeMi, tekillestir, guvenliUrl };
})(globalThis);
