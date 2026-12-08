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
    /* Adında "stand up" geçen gösteri, kaynak onu tiyatro diye etiketlese de stand-up'tır. */
    if (/stand ?up(?! ?paddle)/.test(sade(ad))) return 'Stand-up';
    for (const h of [].concat(ham || [])) { const k = dene(h); if (k) return k; }
    return dene(ad) || 'Diğer';
  }

  /* Güldüren bir gösteri mi? Adında ya da duyurusunda komedi anlatan bir söz aranır. */
  const KOMIK = /(^| )(komedi\w*|komik\w*|komedyen\w*|kahkaha(?!lari( |$))\w*|guldur\w*|mizah\w*|comedy|stand ?up|acik mikrofon|dogaclama\w*|kabare\w*)( |$)/;
  const komikMi = (kategori, ad, metin = '') => kategori === 'Stand-up' || (['Sahne', 'Film'].includes(kategori) && KOMIK.test(`${sade(ad)} ${sade(metin)}`));

  /* "Gülmek istiyorum": önce stand-up ve komedi, sonra film, sonra diğer sahne oyunları. 0 ise uymaz. */
  const gulmeSirasi = (e) => (e.kategori === 'Stand-up' || e.komik || komikMi(e.kategori, e.ad) ? 3 : e.kategori === 'Film' ? 2 : e.kategori === 'Sahne' ? 1 : 0);

  const ILCELER = 'Adalar,Arnavutköy,Ataşehir,Avcılar,Bağcılar,Bahçelievler,Bakırköy,Başakşehir,Bayrampaşa,Beşiktaş,Beykoz,Beylikdüzü,Beyoğlu,Büyükçekmece,Çatalca,Çekmeköy,Esenler,Esenyurt,Eyüpsultan,Fatih,Gaziosmanpaşa,Güngören,Kadıköy,Kağıthane,Kartal,Küçükçekmece,Maltepe,Pendik,Sancaktepe,Sarıyer,Silivri,Sultanbeyli,Sultangazi,Şile,Şişli,Tuzla,Ümraniye,Üsküdar,Zeytinburnu'.split(',');
  const kacis = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const kucuk = (s) => String(s || '').toLocaleLowerCase('tr').replace(/[’‘`´]/g, "'");
  /* Duyurularda sık geçen kalıp: "2 Aralık akşamı <Mekân> sahnesinde". */
  const SAHNESINDE = /(?:akşamı|gecesi|günü|saat\s+\d{1,2}[.:]\d{2}['’]?(?:de|da|te|ta)?|['’](?:de|da|te|ta))[,\s]+((?:[A-ZÇĞİÖŞÜ0-9%][\p{L}\p{N}&'’.+-]*\s+){1,5}?)(?:[Ss]ahnesinde|[Ss]ahnesi['’]nde)/gu;
  /* Tek başına bir mekân adı olmayan sözler. */
  const SALON_DEGIL = /^((ana|yan|kucuk|buyuk|akustik|acik hava|yeni|kendi|muhtesem) ?)*(istanbul)?$|(^| )(ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)( |$)/;
  const ilceBul = (ad) => (/sultan|mehmet|paşa/i.test(ad) ? null : ILCELER.find((i) => new RegExp(`(^|\\s)${kucuk(i)}(\\s|$)`, 'u').test(kucuk(ad))) || null);

  /* Şubeli yerlerde "JJ Pub Kanyon’da" gibi kullanımdan şube adını da alır; bulamazsa yalnızca yer adı kalır. */
  function subeAdi(s, metin) {
    const asil = String(metin || '').replace(/[’‘`´]/g, "'"), duz = kucuk(asil);
    for (const x of [s.ad, ...(s.adlar || [])]) {
      for (let i = duz.indexOf(kucuk(x)); i >= 0; i = duz.indexOf(kucuk(x), i + 1)) {
        const ek = asil.slice(i + x.length).match(/^((?:\s+[A-ZÇĞİÖŞÜ0-9][\p{L}\p{N}.&-]*){1,3}?)(?:\s*'\s*n?[dt][ae](?!\p{L})|\s+[Ss]ahnesi(?:nde|'nde))/u);
        if (ek) return asil.slice(i, i + x.length) + ek[1];
      }
    }
    return null;
  }

  /* Etkinliğin salonunu adından ve duyuru metninden bulur. Emin olunamazsa (birden çok aday) null döner. */
  function salonBul(ad, metin, salonlar = []) {
    const baslik = kucuk(ad), govde = kucuk(metin);
    const adaylar = salonlar.filter((s) => [s.ad, ...(s.adlar || [])].some((x) => {
      const bas = `(?<![\\p{L}\\p{N}])${kacis(kucuk(x))}`;
      /* "Orada" anlamı veren kullanım: "…'da", "… sahnesinde". Araya şube adı girebilir. */
      const orada = new RegExp(`${bas}(\\s+[\\p{L}\\p{N}]+){0,2}?\\s*('\\s*(n?[dt][ae])(?![\\p{L}])|\\s+sahnesinde|\\s+sahnesi'nde)`, 'u');
      /* Başlıkta adın geçmesi yeter; başka anlama da gelen adlarda ("The Wall") "orada" kullanımı aranır. */
      return (s.baglam ? orada : new RegExp(`${bas}(?![\\p{L}])`, 'u')).test(baslik) || orada.test(govde);
    }));
    const kalip = [...new Set([...String(metin || '').matchAll(SAHNESINDE)].map((m) => m[1].trim()).filter((x) => !SALON_DEGIL.test(sade(x))))];
    if (kalip.length > 1 || adaylar.length > 1) return null;
    const bilinen = adaylar[0], tam = kalip[0];
    if (tam) {
      const ayni = salonlar.find((s) => [s.ad, ...(s.adlar || [])].some((x) => kucuk(tam).startsWith(kucuk(x))));
      if (bilinen && ayni !== bilinen) return null;
      /* Şubeli yerlerde duyurudaki tam ad (şubesiyle) yazılır. */
      if (ayni && !ayni.sube) return { ad: ayni.ad, ilce: ayni.ilce || null };
      return { ad: tam, ilce: ilceBul(tam) };
    }
    if (!bilinen) return null;
    const salonAdi = (bilinen.sube && subeAdi(bilinen, `${ad}. ${metin || ''}`)) || bilinen.ad;
    return { ad: salonAdi, ilce: bilinen.ilce || ilceBul(salonAdi) };
  }

  /* Aynı gün aynı adlı kayıtlar tek etkinlik olur; saatleri "seanslar" içinde durur.
     Görünen saat, salon ve bağlantı her okunduğunda sıradaki seanstan gelir. */
  function gunlukBirlestir(liste, simdi = () => Date.now()) {
    const gruplar = new Map();
    /* Daha önce birleştirilmiş liste yeniden verilirse iç içe geçmez. */
    for (const e of liste.flatMap((x) => x.seanslar || [x])) {
      const k = sade(e.ad) + '|' + gun(e.baslangic);
      if (!gruplar.has(k)) gruplar.set(k, []);
      gruplar.get(k).push(e);
    }
    return [...gruplar.values()].map((g) => {
      g.sort((a, b) => Number(b.saatVar) - Number(a.saatVar) || new Date(a.baslangic) - new Date(b.baslangic) || String(a.id).localeCompare(String(b.id)));
      const sirada = () => g.find((s) => s.saatVar && new Date(s.baslangic) >= simdi()) || g.filter((s) => s.saatVar).slice(-1)[0] || g[0];
      const ilkDolu = (alan) => sirada()[alan] || g.find((s) => s[alan])?.[alan] || null;
      const tek = { ...g[0], seanslar: g, idler: g.map((s) => s.id), komik: g.some((s) => s.komik) };
      const al = (alan, f) => Object.defineProperty(tek, alan, { get: f, enumerable: true });
      al('baslangic', () => sirada().baslangic);
      al('saatVar', () => sirada().saatVar);
      /* Sıradaki seansın salonu boşsa ve diğerleri tek bir salonda birleşiyorsa o yazılır. */
      al('mekan', () => {
        const s = sirada(), adli = g.filter((x) => x.mekan?.ad);
        return !s.mekan?.ad && adli.length && adli.every((x) => x.mekan.ad === adli[0].mekan.ad) ? adli[0].mekan : s.mekan;
      });
      for (const alan of ['url', 'biletUrl', 'gorsel']) al(alan, () => ilkDolu(alan));
      return tek;
    }).sort((a, b) => new Date(a.baslangic) - new Date(b.baslangic));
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

  /* ---------- haber başlıkları ----------
     Yalnızca başlığa bakılır; kategori ve "İstanbul" etiketi tahmindir. */
  const IST_KELIME = /(^| )(istanbul|kadikoy|besiktas|sisli|uskudar|beyoglu|sariyer|bakirkoy|atasehir|maltepe|kartal|pendik|umraniye|beykoz|esenyurt|beylikduzu|avcilar|zeytinburnu|kagithane|eyupsultan|bagcilar|bahcelievler|sultanbeyli|sancaktepe|sultangazi|tuzla|silivri|buyukcekmece|kucukcekmece|basaksehir|marmaray|metrobus|ibb|vapur|sehir hatlari|bogaz)( |$)/;
  const KAT_DESEN = [
    ['Spor', /(^| )(mac|maci|macin|gol|super lig|galatasaray|fenerbahce|trabzonspor|transfer|basketbol|voleybol|nba|euroleague|milli takim|sampiyonlar ligi|teknik direktor|futbol|formula 1|tenis)( |$)/],
    ['Ekonomi', /(^| )(dolar|euro|borsa|bist|faiz|enflasyon|altin|merkez bankasi|tcmb|zam|zamli|ihracat|ithalat|buyume|akaryakit|benzin|motorin|maas|asgari ucret|vergi|spk|ekonomi)( |$)/],
    ['Kültür-sanat', /(^| )(sergi|film|sinema|konser|tiyatro|festival|kitap|muze|oscar|dizi|sanatci|yonetmen|album|sarki|opera|bale|edebiyat|roman|aktor|aktris|bienal|galeri)\w*/],
    ['Dünya', /(^| )(abd|ab|bm|rusya|ukrayna|israil|iran|gazze|filistin|nato|cin|trump|putin|londra|paris|berlin|ingiltere|almanya|fransa|japonya|hindistan|suriye|irak|lubnan|yemen|avrupa|dunya)( |$)/]
  ];
  const ACIL_DESEN = /(\d+ \d+ buyuklugunde|siddetinde) deprem|deprem (meydana geldi|oldu)( |$)|tsunami|(sari|turuncu|kirmizi) kod|seferleri? iptal|seferler iptal|okullar tatil edildi|egitime (kar )?(engeli|ara)/;

  /* ---------- kaydedilen etkinlikte değişiklik ----------
     Kayıt, kaydedildiği andaki özetle karşılaştırılır. "yok" yalnızca güvenilir durumda söylenir: kaynak sorunsuz ve taze çalışmış,
     liste o güne kadar uzanıyor. Aksi hâlde sessiz kalınır; yanlış "iptal" uyarısı vermektense uyarı vermemek yeğdir. */
  function kayitDegisikligi(k, etkinlikler, kaynaklar, uretildi, simdi) {
    if (!k || !Array.isArray(etkinlikler) || !k.baslangic) return null;
    const bugun = gun(simdi), kGun = gun(k.baslangic);
    if (kGun < bugun) return null;
    const anahtar = (e) => sade(e.ad) + '|' + gun(e.baslangic);
    const bulunan = etkinlikler.find((e) => (e.idler || [e.id]).includes(k.id) || anahtar(e) === anahtar(k));
    if (bulunan) {
      if (k.secim) return null;
      const seanslar = bulunan.seanslar || [bulunan];
      if (!seanslar.some((x) => gun(x.baslangic) === kGun)) return { tur: 'tarih', yeniGun: gun(bulunan.baslangic) };
      if (k.saatVar && !seanslar.some((x) => gun(x.baslangic) === kGun && (!x.saatVar || saat(x.baslangic) === saat(k.baslangic)))) {
        const ilk = seanslar.find((x) => gun(x.baslangic) === kGun);
        return { tur: 'saat', eski: saat(k.baslangic), yeni: saat(ilk.baslangic) };
      }
      return null;
    }
    const ad = sade(k.ad);
    const baska = etkinlikler.find((e) => sade(e.ad) === ad && gun(e.baslangic) >= bugun && gun(e.baslangic) !== kGun);
    if (baska) return { tur: 'tarih', yeniGun: gun(baska.baslangic) };
    const satirlar = (kaynaklar || []).filter((x) => k.kaynak && x.ad.startsWith(k.kaynak));
    if (!satirlar.length || satirlar.some((x) => x.durum !== 'tamam')) return null;
    if (!uretildi || simdi - new Date(uretildi) > 12 * 36e5) return null;
    const ayni = etkinlikler.filter((e) => (e.kaynaklar || [e.kaynak]).includes(k.kaynak));
    const ufuk = ayni.reduce((a, e) => (gun(e.baslangic) > a ? gun(e.baslangic) : a), '');
    return ufuk > kGun ? { tur: 'yok' } : null;
  }

  /* Bilet alma hatırlatıcısı için .ics: tek bir kısa olay, hatırlatma tam başlangıçta çalar. Saat İstanbul saatidir. */
  function hatirlatmaIcs(e, gunYazi, saatYazi, simdi) {
    const z = (d) => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, '');
    const k = (x) => String(x || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
    const bas = new Date(`${gunYazi}T${saatYazi}:00+03:00`);
    if (Number.isNaN(+bas)) return null;
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//bu-aksam-nereye//TR', 'BEGIN:VEVENT', `UID:bilet-${e.id}@bu-aksam-nereye`,
      `DTSTAMP:${z(simdi)}`, `DTSTART:${z(bas)}`, `DTEND:${z(+bas + 15 * 6e4)}`, `SUMMARY:${k('Bilet al: ' + e.ad)}`,
      e.url || e.biletUrl ? `URL:${guvenliUrl(e.url || e.biletUrl) || ''}` : null,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${k('Bilet al: ' + e.ad)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR']
      .filter((x) => x && x !== 'URL:').join('\r\n');
  }

  /* Ulaşım haberi: yalnızca başlığa bakılır. İstanbul'a özgü adlar tek başına yeter; "metro", "sefer" gibi genel sözcükler
     için başlıkta İstanbul işareti de gerekir (başka şehrin metrosu karışmasın). Tahmindir; yanılabilir. */
  const ULASIM_IST = /(^| )(marmaray|metrobus|sehir hatlari|iett|ido|vapur|deniz otobusu|metro istanbul)( |$)/;
  const ULASIM_GENEL = /(^| )(metro|tramvay|funikuler|teleferik|otobus|toplu ulasim|ulasim|sefer\w*|feribot|kopru\w*|tunel\w*|yol\w* kapa\w*)( |$)/;
  function ulasimHaberiMi(ad, ist) {
    const s = sade(ad);
    return ULASIM_IST.test(s) || (!!ist && ULASIM_GENEL.test(s));
  }

  /* Arama motoru başlıkları (hepsi büyük harf, "deprem mi oldu?" gibi) ve çok uzun başlıklar alınmaz. */
  function haberTemiz(ad) {
    const s = String(ad || '').trim();
    if (!s || s.length > 150) return false;
    const harf = s.replace(/[^\p{L}]/gu, ''), buyuk = harf.replace(/[^\p{Lu}]/gu, '');
    if (harf.length > 12 && buyuk.length / harf.length > 0.6) return false;
    return !/deprem mi oldu|az once deprem|nerede oldu/.test(sade(s));
  }
  function haberEtiketle(ad) {
    const s = sade(ad);
    const kat = (KAT_DESEN.find(([, d]) => d.test(s)) || ['Türkiye'])[0];
    return { kat, ist: IST_KELIME.test(s), acil: ACIL_DESEN.test(s) };
  }
  /* Kaynağın kendi kısa özeti (RSS'teki açıklama): etiketler ve tekrar edilen başlık atılır, en çok iki cümle ve 260 karakter kalır.
     Kendimiz özet yazmayız; kaynağın verdiği metin kısaltılır. */
  function haberOzeti(ham, baslik) {
    const ad = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
    /* Yorum satırları (görsel etiketi) ve CDATA sarmalayıcısı önce atılır. Açıklamada paragraf varsa özet ilk uygun paragraftır
       (Diken ve Medyascope'ta ilk paragraf özet, sonrası bağlantı ve "appeared first on" artığıdır). */
    let temiz = String(ham || '').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
    const paragraflar = [...temiz.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((x) => x[1].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim());
    const uygun = paragraflar.find((x) => x.length >= 30 && !/appeared first on|#site_link/i.test(x));
    if (paragraflar.length) temiz = uygun || '';
    let s = temiz.replace(/<[^>]*>/g, ' ')
      .replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (t, k) => {
        if (k[0] !== '#') return ad[k.toLowerCase()];
        const n = k[1].toLowerCase() === 'x' ? parseInt(k.slice(2), 16) : Number(k.slice(1));
        return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ' ';
      }).replace(/\s+/g, ' ').trim();
    const b = String(baslik || '').trim();
    if (b && s.startsWith(b)) s = s.slice(b.length).replace(/^[\s:.\-–—]+/, '');
    s = s.replace(/\s*(haberin devamı|devamı için|devamını oku|devamı|detaylar için)\b[^.!?]*$/iu, '').trim();
    if (s.length < 30 || sade(s) === sade(b)) return null;
    const cumleler = s.match(/[^.!?…]+[.!?…]*\s*/gu) || [s];
    let son = cumleler[0].trim();
    if (cumleler[1] && (son + ' ' + cumleler[1].trim()).length <= 260) son += ' ' + cumleler[1].trim();
    if (son.length > 260) son = son.slice(0, 259).replace(/\s+\S*$/, '') + '…';
    /* Arama motoru metinleri (tarihle başlayan, soru soran) özet sayılmaz. */
    if (son.length < 30 || /\?/.test(son) || /^\d{1,2} (ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)/.test(sade(son))) return null;
    return son;
  }
  /* Kaynakları birleştirir: eski, tekrar eden ve fazla haberleri ayıklar; en yeni başta. */
  function haberBirlestir(liste, simdi = Date.now(), kaynakBasina = 12, toplam = 40) {
    const t = +new Date(simdi), alt = t - 36 * 36e5, ust = t + 36e5, gorulen = new Set(), sayac = {};
    return liste.filter((h) => h && h.ad && h.url && !Number.isNaN(+new Date(h.tarih)) && +new Date(h.tarih) >= alt && +new Date(h.tarih) <= ust)
      .sort((a, b) => b.tarih.localeCompare(a.tarih))
      .filter((h) => {
        const k = sade(h.ad).slice(0, 70);
        if (gorulen.has(k) || gorulen.has(h.url)) return false;
        sayac[h.kaynak] = (sayac[h.kaynak] || 0) + 1;
        if (sayac[h.kaynak] > kaynakBasina) return false;
        gorulen.add(k); gorulen.add(h.url);
        return true;
      }).slice(0, toplam);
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

  /* Spotify bağlantısı: liste, albüm, sanatçı, parça, podcast. Yalnızca open.spotify.com ve https kabul edilir. */
  function spotifyOge(u) {
    const x = /^https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(playlist|album|artist|track|show|episode)\/([A-Za-z0-9]{10,40})(?:[/?#]|$)/.exec(String(u || '').trim());
    return x ? { tur: x[1], id: x[2], url: `https://open.spotify.com/${x[1]}/${x[2]}`, gomme: `https://open.spotify.com/embed/${x[1]}/${x[2]}`, yukseklik: ['track', 'episode'].includes(x[1]) ? 152 : 352 } : null;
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

  /* Karşılamanın altındaki tek cümle: günün diliminden (gece, sabah, öğleden sonra, akşam) ve haftanın gününden seçilir.
     Uygulama akşama özel değil: her saat ve her gün için bir cümle vardır. Pazartesi sabahı ve pazar akşamı haftaya yönlendirir. */
  const GUN_SOZU = {
    genel: { gece: 'Geç oldu. Yarına bakabilirsin.', sabah: 'Bugün şehirde neler olduğuna bak.', ogleden: 'Akşam için hâlâ vakit var.', aksam: 'Bu akşam için seçenekler burada.' },
    1: { sabah: 'Yeni hafta başlıyor. Haftanın tamamı Hafta sekmesinde.' },
    5: { sabah: 'Cuma. Hafta sonu planına şimdiden bakabilirsin.', ogleden: 'Hafta sonu için erken değil.', aksam: 'Cuma akşamı, şehir açık.', gece: 'Cuma gecesi. Yarın için de bakabilirsin.' },
    6: { sabah: 'Cumartesi sabahı, acele yok.', ogleden: 'Cumartesi. Gün uzun.', aksam: 'Cumartesi akşamı için seçenekler burada.', gece: 'Cumartesi gecesi. Yarına da bakabilirsin.' },
    0: { sabah: 'Pazar sabahı, sakin bir gün.', ogleden: 'Pazar. Matine vakti.', aksam: 'Pazar akşamı. Yeni haftanın planı Hafta sekmesinde.', gece: 'Pazar gecesi. Yarın hafta başlıyor.' }
  };
  function gunSozu(simdi) {
    const s = Number(saat(simdi).slice(0, 2));
    const dilimAdi = s < 5 ? 'gece' : s < 12 ? 'sabah' : s < 18 ? 'ogleden' : s < 23 ? 'aksam' : 'gece';
    /* Gün, İstanbul takvim gününe göre alınır (gece yarısından sonra yeni gün sayılır). */
    const hg = new Date(`${gun(simdi)}T12:00:00Z`).getUTCDay();
    return GUN_SOZU[hg]?.[dilimAdi] || GUN_SOZU.genel[dilimAdi];
  }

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

  /* ---------- yedek ---------- */
  /* Yedeğe yalnızca kullanıcının kendi seçtikleri girer; "gördüm" işaretleri ve süreli tutulan geçici değerler girmez. */
  const YEDEK_TURLERI = {
    mekanlar: 'dizi', favori: 'dizi', kayitli: 'nesne', degisiklikOnay: 'nesne', zevk: 'nesne', gidilen: 'dizi',
    sanatcilar: 'dizi', calmam: 'metin', tercih: 'nesne', haberKapali: 'dizi', haberKat: 'metin', sabahSaati: 'metin',
    renk2: 'metin', ruh: 'nesne'
  };
  const YEDEK_ENCOK = 2 * 1024 * 1024;
  const yedekTuru = (v) => (Array.isArray(v) ? 'dizi' : v === null ? 'bos' : typeof v === 'object' ? 'nesne' : typeof v === 'string' ? 'metin' : 'baska');

  /* depo: anahtar -> kayıtlı değer (kayıt yoksa undefined). Yalnızca tanınan anahtarlar yazılır. */
  function yedekHazirla(depo, simdi) {
    const veri = {};
    for (const k of Object.keys(YEDEK_TURLERI)) {
      const v = depo[k];
      if (v !== undefined && yedekTuru(v) === YEDEK_TURLERI[k]) veri[k] = v;
    }
    return { uygulama: 'Entracte', surum: 1, tarih: new Date(simdi).toISOString(), veri };
  }

  /* Dosya içeriği güvenilmez veri sayılır: biçim, anahtar ve tür doğrulanır; tanınmayan her şey atılır. */
  function yedekCoz(metin) {
    if (typeof metin !== 'string' || !metin.trim()) return { tamam: false, hata: 'Dosya boş.' };
    if (metin.length > YEDEK_ENCOK) return { tamam: false, hata: 'Dosya çok büyük.' };
    let j;
    try { j = JSON.parse(metin); } catch { return { tamam: false, hata: 'Dosya okunamadı. Entracte yedeği olmayabilir.' }; }
    if (!j || typeof j !== 'object' || j.uygulama !== 'Entracte' || !j.veri || typeof j.veri !== 'object' || Array.isArray(j.veri)) {
      return { tamam: false, hata: 'Bu dosya bir Entracte yedeği değil.' };
    }
    if (j.surum !== 1) return { tamam: false, hata: 'Yedeğin sürümü tanınmıyor.' };
    const veri = {};
    for (const k of Object.keys(YEDEK_TURLERI)) {
      if (Object.prototype.hasOwnProperty.call(j.veri, k) && yedekTuru(j.veri[k]) === YEDEK_TURLERI[k]) veri[k] = j.veri[k];
    }
    const adet = Object.keys(veri).length;
    if (!adet) return { tamam: false, hata: 'Yedekte geri yüklenecek bir şey yok.' };
    const t = new Date(j.tarih);
    return { tamam: true, veri, adet, tarih: Number.isNaN(+t) ? null : t.toISOString() };
  }

  /* Özet: kullanıcıya "ne geri gelecek" göstermek için. */
  function yedekOzeti(veri) {
    const n = (k) => (Array.isArray(veri[k]) ? veri[k].length : veri[k] && typeof veri[k] === 'object' ? Object.keys(veri[k]).length : 0);
    return { kayit: n('kayitli'), favori: n('favori'), gidilen: n('gidilen'), mekan: n('mekanlar'), sanatci: n('sanatcilar') };
  }

  g.BAN = { ILCELER, komikMi, gulmeSirasi, salonBul, gunlukBirlestir, sanatciEslesmesi, eslesebilir, afisUrl, aramaAdi, biletAramalari, spotifyListe, spotifyOge, havaTuru, gunEvresi, havaAdresi, havaDonustur, havaOzeti, dilim, selam, oneri, sade, cocukMu, kategoriBul, yaka, mesafeKm, gun, saat, gunEkle, gundeMi, tekillestir, guvenliUrl, haberTemiz, haberEtiketle, ulasimHaberiMi, haberOzeti, haberBirlestir, kayitDegisikligi, hatirlatmaIcs, gunSozu, yedekHazirla, yedekCoz, yedekOzeti, YEDEK_ANAHTARLARI: Object.keys(YEDEK_TURLERI) };
})(globalThis);
