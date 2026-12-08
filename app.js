(function () {
  'use strict';
  const B = window.BAN;
  const C = window.BAN_CONFIG || {};
  const ONIZLEME = !!window.BAN_ONIZLEME;
  const $ = (id) => document.getElementById(id);
  const KATEGORILER = ['Konser', 'Sahne', 'Stand-up', 'Film', 'Sergi', 'Festival', 'Spor', 'Diğer'];
  const ILCELER = B.ILCELER;

  /* Küçük DOM yardımcısı. Metinler her zaman textContent ile yazılır. */
  function el(etiket, ozellik, ...cocuklar) {
    const n = document.createElement(etiket);
    for (const [k, v] of Object.entries(ozellik || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k === 'class') n.className = v;
      else if (k in n && k !== 'list') n[k] = v;
      else n.setAttribute(k, v);
    }
    n.append(...cocuklar.flat(Infinity).filter((c) => c != null && c !== false));
    return n;
  }
  /* Yalnızca http(s) adresleri bağlantı olur; yedek dosyasından gelen "javascript:" gibi adresler düz yazı kalır. */
  const dis = (metin, url, sinif) => {
    const u = B.guvenliUrl(url);
    return u ? el('a', { class: sinif, href: u, target: '_blank', rel: 'noopener noreferrer' }, metin) : el('span', { class: sinif }, metin);
  };
  const dugme = (metin, fn, sinif) => el('button', { type: 'button', class: 'dugme ' + (sinif || ''), onclick: fn }, metin);

  /* Yapılan işin sonucunu kısa bir şeritle söyler. Pencere açıksa onun üstünde görünür. */
  let ipucuSure;
  function ipucu(metin) {
    const k = $('ipucu');
    ($('pencere').open ? $('pencere') : document.body).append(k);
    k.textContent = metin; k.classList.add('acik');
    clearTimeout(ipucuSure);
    ipucuSure = setTimeout(ipucuKapat, 3200);
  }
  function ipucuKapat() {
    const k = $('ipucu');
    clearTimeout(ipucuSure); k.classList.remove('acik'); k.textContent = '';
    document.body.append(k);
  }

  /* Sevilen sanatçılar elle eklenir; Spotify hesabı uygulamaya bağlanmaz. */
  const dinlenen = (e) => B.sanatciEslesmesi(e, durum.sanatcilar);
  /* Başlık sanatçının adıysa ad ikinci kez yazılmaz. */
  const dinlemeYazi = (e, s) => `Sevdiğin sanatçı${B.sade(s.ad) === B.sade(e.ad) ? '' : ': ' + s.ad}`;
  const spotifyAra = (sorgu) => 'https://open.spotify.com/search/' + encodeURIComponent(sorgu);

  const depo = {
    al(k, v) { try { const x = localStorage.getItem('ban:' + k); return x ? JSON.parse(x) : v; } catch { return v; } },
    yaz(k, v) { try { localStorage.setItem('ban:' + k, JSON.stringify(v)); return true; } catch { return false; } }
  };

  const durum = {
    sekme: 'bugun',
    veri: null,
    temelMekanlar: [],
    benim: depo.al('mekanlar', []),
    favori: new Set(depo.al('favori', [])),
    /* Kaydedilen etkinliğin özeti: etkinlik listeden düşse de "Kaydettiklerim"de durur. */
    kayitli: depo.al('kayitli', {}),
    /* Değişiklik uyarısı "anladım" denilen kayıtlar: kayıt kimliği -> uyarı metni. */
    degisiklikOnay: depo.al('degisiklikOnay', {}),
    zevk: depo.al('zevk', {}),
    gidilen: depo.al('gidilen', []),
    sanatcilar: [].concat(depo.al('sanatcilar', [])).filter((s) => typeof s?.ad === 'string'),
    calmam: depo.al('calmam', ''),
    spAcik: '',
    tercih: depo.al('tercih', null) || Object.assign({ turler: [], ilceler: [], kelimeler: [] }, C.seda),
    filtre: Object.assign({ kategori: '', yaka: '', ilce: '', mekan: '', ucretsiz: false, ara: '' }, depo.al('filtre', {}), { ara: '' }),
    mekanFiltre: '',
    haberKapali: [].concat(depo.al('haberKapali', [])).filter((x) => typeof x === 'string'),
    haberKat: depo.al('haberKat', ''),
    haberSayi: 15,
    haberAcik: new Set(),
    haberKimlik: (u) => [...String(u)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36),
    acilKapali: depo.al('acilKapali', ''),
    hava: null,
    haftaGunu: 0,
    ruhAcik: false,
    acik: new Set()
  };

  /* ---------- renk görünümü ---------- */
  const RENKLER = {
    uclu: { ad: 'Mürdüm, limon ve nane', noktalar: ['#9e194d', '#ffefae', '#9ec4b5'] },
    klasik: { ad: 'Klasik bordo ve altın', noktalar: ['#a10b2b', '#d69e2e', '#f5f2e6'] },
    murdum: { ad: 'Mürdüm ve limon', noktalar: ['#9e194d', '#ffefae', '#8e7c6d'] },
    gece: { ad: 'Gece mavisi, bordo ve hardal', noktalar: ['#1d3054', '#a10b2b', '#d69e2e'] },
    nane: { ad: 'Nane ve bordo', noktalar: ['#a10b2b', '#9ec4b5', '#f5f2e6'] }
  };
  function renkUygula(secim) {
    const ad = Object.prototype.hasOwnProperty.call(RENKLER, secim) ? secim : 'klasik';
    document.documentElement.dataset.renk = ad;
    const cubuk = document.querySelector('meta[name="theme-color"]');
    if (cubuk) cubuk.content = getComputedStyle(document.documentElement).getPropertyValue('--sekme').trim() || cubuk.content;
    return ad;
  }
  renkUygula(depo.al('renk2', null) || C.renk);

  function renkAc() {
    const secili = document.documentElement.dataset.renk;
    pencereAc('Renk seç', el('div', { class: 'renkler' }, Object.entries(RENKLER).map(([kod, r]) =>
      el('button', { type: 'button', class: 'renk', 'aria-pressed': String(kod === secili), onclick: () => {
        depo.yaz('renk2', renkUygula(kod)); pencere.close(); ipucu(`Renk değişti: ${r.ad}`);
      } }, el('span', { class: 'noktalar', 'aria-hidden': 'true' }, r.noktalar.map((n) => el('span', { style: 'background:' + n }))), r.ad))));
  }

  /* Ana ekrana ekleme: Safari'de otomatik düğme yoktur, adımlar gösterilir. Sayfa yalnızca gerçek telefonda ve bir kez önerilir. */
  const simgedenAcik = () => navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
  const kurulumGerekli = () => /iP(hone|ad|od)/.test(navigator.userAgent) && !simgedenAcik() && !depo.al('kurulum-goruldu', false);
  function kurulumAc(ilk) {
    if (ilk) depo.yaz('kurulum-goruldu', true);
    const iphone = /iP(hone|ad|od)/.test(navigator.userAgent);
    const paylas = () => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'simge-cizgi'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = '<path d="M12 15V4M8.5 7.5 12 4l3.5 3.5M6 11H5v9h14v-9h-1"/>'; return s; };
    pencereAc('Ana ekrana ekle',
      el('p', {}, 'Ana ekrandan açınca Entracte adres çubuğu olmadan, tam ekran bir uygulama gibi çalışır.'),
      iphone ? el('ol', { class: 'kurulum' },
        el('li', {}, el('span', {}, 'Safari’de alttaki Paylaş düğmesine ', paylas(), ' dokun.')),
        el('li', {}, el('span', {}, 'Listeyi kaydırıp “Ana Ekrana Ekle”yi seç.')),
        el('li', {}, el('span', {}, 'Sağ üstte “Ekle”ye dokun. Uygulamayı bundan sonra o simgeden aç.')))
        : el('ol', { class: 'kurulum' },
          el('li', {}, el('span', {}, 'Tarayıcı menüsünü (⋮) aç.')),
          el('li', {}, el('span', {}, '“Ana ekrana ekle” ya da “Uygulamayı yükle”yi seç.'))),
      el('p', { class: 'alt-yazi' }, 'Kaydettiklerin ve tercihlerin tarayıcıda ve ana ekran uygulamasında ayrı tutulur. Ana ekrana ekledikten sonra onları orada yeniden seçersin.'),
      el('div', { class: 'sira' }, dugme('Tamam', () => pencere.close(), 'ana genis')));
    pencere.classList.add('kurulum-pencere');
  }

  /* ---------- yedek ---------- */
  const yedekDepo = () => Object.fromEntries(B.YEDEK_ANAHTARLARI.map((k) => [k, depo.al(k, undefined)]));

  async function yedegiIndir() {
    const simdi = new Date(), ad = `entracte-yedek-${B.gun(simdi.toISOString())}.json`;
    const metin = JSON.stringify(B.yedekHazirla(yedekDepo(), simdi.getTime()), null, 1);
    const dosya = new File([metin], ad, { type: 'application/json' });
    try {
      /* iPhone'da paylaşım sayfası dosyayı "Dosyalar"a ya da iCloud'a kaydetmenin en kolay yolu. */
      if (navigator.canShare?.({ files: [dosya] })) { await navigator.share({ files: [dosya], title: 'Entracte yedeği' }); return ipucu('Yedek hazır.'); }
    } catch (h) { if (h?.name === 'AbortError') return; }
    const a = el('a', { href: URL.createObjectURL(dosya), download: ad });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    ipucu('Yedek indirildi.');
  }

  function yedekAc() {
    const durumYazi = el('p', { class: 'alt-yazi', role: 'status' }, '');
    const alan = el('div', { class: 'yedek-onay' });
    const dosyaSec = el('input', { type: 'file', accept: '.json,application/json', hidden: true });
    dosyaSec.addEventListener('change', async () => {
      const dosya = dosyaSec.files?.[0]; dosyaSec.value = ''; alan.replaceChildren();
      if (!dosya) return;
      const c = B.yedekCoz(dosya.size > 2 * 1024 * 1024 ? '' : await dosya.text().catch(() => ''));
      if (!c.tamam) { durumYazi.textContent = c.hata === 'Dosya boş.' ? 'Dosya okunamadı ya da çok büyük.' : c.hata; return; }
      const o = B.yedekOzeti(c.veri), parca = [[o.kayit, 'kayıtlı etkinlik'], [o.favori, 'favori'], [o.gidilen, 'gidilen yer'], [o.mekan, 'eklediğin mekân'], [o.sanatci, 'sanatçı']]
        .filter(([n]) => n).map(([n, ad]) => `${n} ${ad}`);
      const tarih = c.tarih ? `${B.gun(c.tarih).split('-').reverse().join('.')} tarihli yedek. ` : '';
      durumYazi.textContent = '';
      alan.replaceChildren(
        el('p', {}, `${tarih}İçinde ${parca.length ? parca.join(', ') : 'tercihler ve ayarlar'} var.`),
        el('p', { class: 'alt-yazi' }, 'Geri yüklersen yedekteki bölümler bu telefondakilerin yerine geçer. Yedekte olmayanlara dokunulmaz.'),
        el('div', { class: 'sira' },
          dugme('Geri yükle', () => {
            let hata = false;
            for (const [k, v] of Object.entries(c.veri)) if (!depo.yaz(k, v)) hata = true;
            if (hata) { durumYazi.textContent = 'Telefonda yer kalmadığı için bir bölüm yazılamadı. Yeniden dene.'; return; }
            location.reload();
          }, 'ana'),
          dugme('Vazgeç', () => alan.replaceChildren(), 'hayalet')));
    });
    pencereAc('Yedekle ve geri yükle', el('div', {},
      el('p', {}, 'Kaydettiğin etkinlikler, favoriler, gittiğin yerler, eklediğin mekânlar ve tercihlerin bu telefonda durur. Yedek, hepsini tek bir dosyaya alır.'),
      el('div', { class: 'sira' },
        dugme('Yedeği indir', yedegiIndir, 'ana'),
        dugme('Yedekten geri yükle', () => dosyaSec.click())),
      dosyaSec, alan, durumYazi,
      el('p', { class: 'alt-yazi' }, 'Dosya yalnızca senin cihazında oluşur; hiçbir yere gönderilmez. Telefon değiştirirsen ya da tarayıcı verisini silersen bu dosyayla geri getirirsin.')));
  }

  function ayarAc() {
    const oge = (ad, aciklama, fn) => el('button', { type: 'button', onclick: fn }, ad, el('small', {}, aciklama));
    pencereAc('Ayarlar', el('div', { class: 'menu' },
      oge('Tercihlerim', 'Sevdiğin türler ve ilçeler; öneriler buna göre gelir', tercihAc),
      oge('Uyarılar', 'Sabah hatırlatması ve gündem', uyariAc),
      oge('Haber kaynakları', 'Son dakika için hangi siteler', haberAyariAc),
      oge('Renk', RENKLER[document.documentElement.dataset.renk]?.ad || '', renkAc),
      oge('Yedekle ve geri yükle', 'Kaydettiklerini dosyaya al, yeni telefonda geri getir', yedekAc),
      !simgedenAcik() && /iP(hone|ad|od)|Android/.test(navigator.userAgent) ? oge('Ana ekrana ekle', 'Uygulama gibi tam ekran açılır', () => kurulumAc(false)) : null,
      oge('Notu oku', 'Açılış notu', notGoster)));
  }

  /* ---------- veri ---------- */
  async function json(yol) {
    const r = await fetch(yol, { cache: 'no-cache' }); /* her seferinde sunucuya sorulur; değişmediyse dosya yeniden inmez */
    if (!r.ok) { const h = new Error('HTTP ' + r.status); h.status = r.status; throw h; }
    return r.json();
  }

  async function yukle() {
    let uyari = '', veri = null, temel = [];
    if (!ONIZLEME) {
      try { veri = await json('data/events.json'); }
      catch (h) { if (h.status !== 404) uyari = 'Etkinlik verisi okunamadı. Bağlantını kontrol edip sayfayı yenile.'; }
      try { temel = await json('data/mekanlar.json'); } catch { /* liste yoksa boş */ }
    }
    /* Yenileme başarısız olursa eldeki gerçek liste örnek veriyle değiştirilmez. */
    if (!veri && durum.veri && !durum.veri.ornek) { veri = durum.veri; if (!temel.length) temel = durum.temelMekanlar; }
    if (!veri) {
      veri = window.BAN_ORNEK();
      if (!temel.length) temel = veri.mekanlar;
      uyari = (uyari ? uyari + ' ' : '') + 'ÖRNEK VERİ: Buradaki etkinlik ve örnek mekânlar gerçek değil.';
    } else {
      const saatOnce = (Date.now() - new Date(veri.uretildi)) / 36e5;
      if (!(saatOnce < 24)) uyari = 'Liste 24 saatten eski. Gitmeden önce etkinlik sayfasından kontrol et.';
      /* Hava telefondan doğrudan alınır; sunucudaki tek seferlik hava hatası kullanıcıyı ilgilendirmez. */
      const bozuk = (veri.kaynaklar || []).filter((k) => k.durum === 'hata' && k.ad !== 'Open-Meteo').map((k) => k.ad);
      if (bozuk.length) uyari = `${uyari} Şu kaynaklar şu an alınamadı: ${bozuk.join(', ')}. Bir sonraki yenilemede yeniden denenir.`.trim();
    }
    /* Aynı günün aynı adlı kayıtları tek etkinlik olur. */
    durum.veri = { ...veri, etkinlikler: B.gunlukBirlestir(veri.etkinlikler) }; durum.temelMekanlar = temel;
    kayitTamamla();
    $('durum').textContent = uyari.trim();
    $('durum').hidden = !uyari.trim();
  }

  function mekanlar() {
    const h = new Map();
    for (const m of durum.temelMekanlar) h.set(m.id || B.sade(m.ad), { ...m, id: m.id || B.sade(m.ad) });
    for (const m of durum.benim) {
      const once = h.get(m.id);
      if (!once || (m.guncellendi || 0) >= (once.guncellendi || 0)) h.set(m.id, m);
    }
    return [...h.values()].filter((m) => !m.silindi);
  }
  function mekanKaydet(m) {
    const yeni = { ...m, ornek: false, guncellendi: Date.now() };
    durum.benim = durum.benim.filter((x) => x.id !== yeni.id).concat(yeni);
    if (!depo.yaz('mekanlar', durum.benim)) alert2('Kaydedilemedi', 'Tarayıcı depolamaya izin vermiyor. Sayfa kapanınca bu değişiklik kaybolur.');
  }

  /* ---------- pencere ---------- */
  const pencere = $('pencere');
  function pencereAc(baslik, ...icerik) {
    ipucuKapat();
    pencere.classList.remove('hediye', 'kurulum-pencere');
    $('pencere-ic').replaceChildren(
      el('div', { class: 'tutamac', 'aria-hidden': 'true' }),
      dugme('Kapat', () => pencere.close(), 'hayalet kapat'),
      el('h2', { id: 'pencere-baslik', style: 'margin-top:0' }, baslik),
      ...icerik.flat(Infinity).filter(Boolean));
    if (!pencere.open) pencere.showModal();
    pencere.scrollTop = 0;
  }
  /* Pencereyi aşağı çekerek kapatma: yalnızca içerik en üstteyken ve dikey sürüklemede. */
  (() => {
    let y0 = null, dy = 0;
    pencere.addEventListener('touchstart', (o) => { y0 = pencere.scrollTop <= 0 && o.touches.length === 1 ? o.touches[0].clientY : null; dy = 0; }, { passive: true });
    pencere.addEventListener('touchmove', (o) => {
      if (y0 == null) return;
      dy = o.touches[0].clientY - y0;
      if (dy > 0) { pencere.style.transition = 'none'; pencere.style.transform = `translateY(${dy}px)`; } else { pencere.style.transform = ''; }
    }, { passive: true });
    pencere.addEventListener('touchend', () => {
      if (y0 == null) return;
      pencere.style.transition = ''; pencere.style.transform = '';
      if (dy > 110) pencere.close();
      y0 = null; dy = 0;
    });
  })();
  const alert2 = (baslik, metin) => pencereAc(baslik, el('p', {}, metin));
  pencere.addEventListener('click', (o) => { if (o.target === pencere) pencere.close(); });
  /* Açılış notu ancak kapatılınca görülmüş sayılır. */
  pencere.addEventListener('close', () => { if (pencere.classList.contains('hediye')) depo.yaz('not-goruldu', true); });

  function notGoster() {
    const n = C.acilisNotu || {};
    const evre = B.gunEvresi(Date.now());
    const resim = el('div', { class: `manzara hediye-resim tur-parcali evre-${evre}`, 'aria-hidden': 'true' });
    resim.innerHTML = window.BAN_MANZARA.manzara('parcali', evre); /* sabit çizim */
    pencereAc(n.baslik || 'Merhaba', el('p', { class: 'not-metni' }, n.metin || ''), n.imza ? el('p', {}, n.imza) : null,
      el('div', { class: 'sira' }, dugme('Güne bak', () => pencere.close(), 'ana genis')));
    pencere.classList.add('hediye');
    $('pencere-ic').prepend(resim);
  }

  /* ---------- etkinlikler ---------- */
  function uyar(e) {
    const f = durum.filtre;
    if (f.kategori && e.kategori !== f.kategori) return false;
    const yerler = seanslari(e).map((s) => s.mekan || {});
    if (f.yaka && !yerler.some((m) => B.yaka(m.lat, m.lng) === f.yaka)) return false;
    if (f.ilce && !yerler.some((m) => B.sade(m.ilce) === B.sade(f.ilce))) return false;
    if (f.mekan && !yerler.some((m) => m.ad === f.mekan)) return false;
    if (f.ucretsiz && e.ucretsiz !== true) return false;
    if (f.ara && !B.sade([e.ad, ...yerler.flatMap((m) => [m.ad, m.semt, m.ilce])].filter(Boolean).join(' ')).includes(B.sade(f.ara))) return false;
    return true;
  }
  const gecti = (e) => e.saatVar && new Date(e.baslangic) < Date.now();
  /* Günlerdir süren etkinlikte başlangıç yerine bitiş yazılır. */
  function tarihYazi(e) {
    const bugun = B.gun(Date.now());
    if (e.bitis && B.gun(e.baslangic) < bugun && B.gun(e.bitis) >= bugun) return `${uzunGun(B.gun(e.bitis))} gününe kadar`;
    return `${uzunGun(B.gun(e.baslangic))}${e.saatVar ? ', ' + B.saat(e.baslangic) : ''}`;
  }
  const gunKisa = (g) => (g === B.gun(Date.now()) ? 'Bugün' : new Intl.DateTimeFormat('tr-TR', { weekday: 'short', timeZone: 'UTC' }).format(new Date(g + 'T12:00:00Z')));

  /* Yer satırı: "Mekân · İlçe, İl". Kaynakta yoksa boş döner. */
  const bolge = (m) => [m?.ilce || m?.semt, m?.il].filter(Boolean).join(', ');
  const yerYazi = (m) => [m?.ad, bolge(m)].filter(Boolean).join(' · ');

  /* ---------- seanslar ve kayıtlar ---------- */
  const seanslari = (e) => e.seanslar || [e];
  const kimlikler = (e) => e.idler || [e.id];
  /* Ad + gün: kaynakta kimlik değişse de kayıt aynı etkinliği bulur. */
  const anahtarBellek = new WeakMap();
  const anahtar = (e) => { let a = anahtarBellek.get(e); if (!a) anahtarBellek.set(e, a = B.sade(e.ad) + '|' + B.gun(e.baslangic)); return a; };
  const seansGorunumu = (e, s) => ({ ...e, baslangic: s.baslangic, saatVar: s.saatVar, mekan: s.mekan,
    url: s.url || e.url, biletUrl: s.biletUrl || e.biletUrl, gorsel: s.gorsel || e.gorsel });
  const kayitOzeti = (e) => Object.values(durum.kayitli).find((k) => anahtar(k) === anahtar(e));
  const kayitliMi = (e) => kimlikler(e).some((id) => durum.favori.has(id)) || !!kayitOzeti(e);
  const gittikMi = (e) => durum.gidilen.some((g) => kimlikler(e).includes(g.id));
  const ozet = (e, secim) => ({ id: e.id, ad: e.ad, kategori: e.kategori, baslangic: e.baslangic, saatVar: e.saatVar, bitis: e.bitis || null,
    mekan: { ...e.mekan }, url: e.url || null, biletUrl: e.biletUrl || null, gorsel: e.gorsel || null, kaynak: e.kaynak, ucretsiz: e.ucretsiz ?? null, secim: !!secim });

  /* Geçmiş günlerin özetleri atılır; yalnızca kimliği tutulmuş eski kayıtların özeti, etkinlik listede görüldüğünde yazılır. */
  function kayitTamamla() {
    let yeni = false;
    const bugun = B.gun(Date.now());
    for (const [id, k] of Object.entries(durum.kayitli)) if (B.gun(k.bitis || k.baslangic) < bugun) { delete durum.kayitli[id]; yeni = true; }
    for (const e of durum.veri.etkinlikler) {
      if (kimlikler(e).some((id) => durum.favori.has(id)) && !kayitOzeti(e)) { durum.kayitli[e.id] = ozet(e); yeni = true; }
    }
    if (yeni) depo.yaz('kayitli', durum.kayitli);
  }

  /* Bugünden sonraki bütün kayıtlar; saat seçilerek kaydedildiyse o seans gösterilir. */
  function kaydedilenler() {
    const bugun = B.gun(Date.now());
    const akista = durum.veri.etkinlikler.filter(kayitliMi);
    const bulunan = new Set(akista.map(anahtar));
    const secili = akista.map((e) => {
      const k = kayitOzeti(e), s = k?.secim && seanslari(e).find((x) => x.baslangic === k.baslangic);
      return s ? seansGorunumu(e, s) : e;
    });
    return secili.concat(Object.values(durum.kayitli).filter((k) => !bulunan.has(anahtar(k))))
      .filter((e) => B.gun(e.bitis || e.baslangic) >= bugun)
      .sort((a, b) => new Date(a.baslangic) - new Date(b.baslangic));
  }

  /* Kaydedilen etkinliğin kaynaktaki durumu. Karar lib.js'tedir; burada yalnızca "anladım" denenler elenir. */
  const degisiklikYazisi = (d) => d.tur === 'saat' ? `Saati değişmiş görünüyor: ${d.eski} yerine ${d.yeni}.`
    : d.tur === 'tarih' ? `Tarihi değişmiş görünüyor: ${uzunGun(d.yeniGun)} için listede.`
      : 'Artık listede görünmüyor. İptal edilmiş ya da listeden kalkmış olabilir.';
  function degisiklikler() {
    const v = durum.veri;
    if (!v || v.ornek || ONIZLEME) return [];
    return Object.values(durum.kayitli).map((k) => ({ k, d: B.kayitDegisikligi(k, v.etkinlikler, v.kaynaklar, v.uretildi, Date.now()) }))
      .filter((x) => x.d).map((x) => ({ ...x, yazi: degisiklikYazisi(x.d) })).filter((x) => durum.degisiklikOnay[x.k.id] !== x.yazi)
      .sort((a, b) => new Date(a.k.baslangic) - new Date(b.k.baslangic));
  }
  const degisiklikOnayla = (x, sonra) => { durum.degisiklikOnay[x.k.id] = x.yazi; depo.yaz('degisiklikOnay', durum.degisiklikOnay); sonra(); };
  function degisiklikSerit() {
    const x = degisiklikler()[0];
    if (!x) return null;
    return el('div', { class: 'acil', role: 'status' },
      el('div', {}, el('b', {}, 'Kaydettiğin etkinlik'), ' ', `${x.k.ad}: ${x.yazi}`,
        el('small', {}, 'Liste her etkinliği kapsamaz; bilet sitesinden ya da mekândan doğrula. '),
        el('button', { type: 'button', class: 'metin-dugme', onclick: () => kayitAc() }, 'Kaydettiklerim')),
      el('button', { type: 'button', 'aria-label': 'Anladım, uyarıyı kapat', onclick: () => degisiklikOnayla(x, ciz) }, '×'));
  }

  function kayitSayisi() {
    const n = durum.veri ? kaydedilenler().length : 0;
    const uyari = degisiklikler().length;
    $('kayit-sayi').textContent = n; $('kayit-sayi').hidden = !n; $('kayit-sayi').classList.toggle('uyari', uyari > 0);
    $('kayit-ac').setAttribute('aria-label', n ? `Kaydettiklerim, ${n} etkinlik${uyari ? `, ${uyari} etkinlikte değişiklik olabilir` : ''}` : 'Kaydettiklerim');
  }

  /* Kalp satırlarda ve ayrıntıda bulunur; hepsi birlikte değişir. */
  function kaydetDugmesi(e, genis, secim) {
    const yaz = (b, secili) => { b.textContent = genis ? (secili ? '♥ Kaydedildi' : '♡ Kaydet') : (secili ? '♥' : '♡'); b.setAttribute('aria-pressed', String(secili)); };
    const b = el('button', { type: 'button', class: genis ? 'dugme genis kaydet' : 'kalp', 'aria-label': genis ? null : 'Kaydet: ' + e.ad, onclick: () => {
      const vardi = kayitliMi(e);
      for (const [id, k] of Object.entries(durum.kayitli)) if (anahtar(k) === anahtar(e)) delete durum.kayitli[id];
      kimlikler(e).forEach((id) => durum.favori.delete(id));
      if (!vardi) { kimlikler(e).forEach((id) => durum.favori.add(id)); durum.kayitli[e.id] = ozet(e, secim); }
      const yazildi = depo.yaz('favori', [...durum.favori]) && depo.yaz('kayitli', durum.kayitli);
      zevkYaz(e);
      document.querySelectorAll('[data-kayit]').forEach((x) => { if (x.dataset.kayit === anahtar(e)) x.guncelle(!vardi); });
      kayitSayisi();
      ipucu(!yazildi ? 'Tarayıcı kaydetmeye izin vermiyor; sayfa kapanınca kayıt silinir.' : vardi ? 'Kaydedilenlerden çıkarıldı.' : 'Kaydedildi. Üstteki kalpten hepsini görebilirsin.');
    } });
    b.dataset.kayit = anahtar(e);
    b.guncelle = (secili) => yaz(b, secili);
    yaz(b, kayitliMi(e));
    return b;
  }

  function kayitAc() {
    const liste = kaydedilenler(), bugun = B.gun(Date.now());
    const iphone = /iP(hone|ad|od)/.test(navigator.userAgent);
    const simgeden = navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
    const degisenler = degisiklikler();
    pencereAc('Kaydettiklerim',
      degisenler.map((x) => el('div', { class: 'durum degisiklik' }, el('b', {}, x.k.ad), el('p', {}, x.yazi + ' Bilet sitesinden ya da mekândan doğrula.'),
        el('div', { class: 'sira' }, dugme('Anladım', () => degisiklikOnayla(x, () => { kayitSayisi(); kayitAc(); }), 'hayalet')))),
      liste.length ? [
        el('ul', { class: 'liste' }, liste.map((e) => { const suruyor = B.gun(e.baslangic) < bugun; return satir(e, suruyor, null, suruyor ? null : gunKisa(B.gun(e.baslangic)), kayitAc); })),
        el('div', { class: 'sira' }, dugme(liste.length > 1 ? 'Hepsini telefon takvimine ekle' : 'Telefon takvimine ekle',
          () => { icsIndir(...kaydedilenler()); ipucu(ONIZLEME ? 'Önizlemede dosya indirilemez.' : 'Takvim dosyası hazırlandı.'); }, 'ana genis'))
      ] : el('p', { class: 'bos' }, 'Henüz yaklaşan bir kaydın yok. Bir etkinliğin kalbine dokun.'),
      iphone && !simgeden ? el('p', { class: 'durum' }, 'iPhone için: Safari’de Paylaş’a dokun, “Ana Ekrana Ekle”yi seç ve uygulamayı hep o simgeden aç. Safari’de kaydettiklerin simgeden açılan uygulamaya geçmez; orada bir kez daha kaydet.') : null,
      el('p', { class: 'alt-yazi', style: 'margin-top:8px' }, 'Kayıtlar yalnızca bu cihazda durur; telefonla bilgisayar arasında aktarılmaz.'));
  }

  /* Kaydedilen ve gidilen etkinliklerin türleri; etkinlik listeden düşse de hatırlanır. */
  function zevkYaz(e) {
    if (kayitliMi(e) || gittikMi(e)) durum.zevk[e.id] = e.kategori; else kimlikler(e).forEach((id) => delete durum.zevk[id]);
    depo.yaz('zevk', durum.zevk);
  }

  /* Afişler kaynağın adresinden gösterilir; depoya kopyalanmaz. */
  const afis = (e) => B.afisUrl(e.gorsel);
  const afisResmi = (e, ozellik) => el('img', { src: afis(e), alt: '', decoding: 'async', referrerpolicy: 'no-referrer', onerror: (o) => o.target.remove(), ...ozellik });
  /* Görsel yoksa ya da açılamazsa yerinde adın ilk harfi kalır; satırlar hizalı durur. */
  const afisKutu = (e) => el('span', { class: 'afis-kutu', 'aria-hidden': 'true' },
    (String(e.ad).match(/[\p{L}\p{N}]/u)?.[0] || '').toLocaleUpperCase('tr'), afis(e) ? afisResmi(e, { loading: 'lazy' }) : null);
  /* Hiç görseli olmayan listede (örnek veri) yer ayrılmaz. */
  let afisBakilan = null, afisliVeri = false;
  const afisVar = () => {
    if (afisBakilan !== durum.veri) { afisBakilan = durum.veri; afisliVeri = durum.veri.etkinlikler.some(afis); }
    return afisliVeri;
  };

  function satir(e, suren, nedenler, gunYazi, donus) {
    const kalp = kaydetDugmesi(e);
    const seansSaatleri = (liste) => [...new Set(liste.filter((s) => s.saatVar).map((s) => B.saat(s.baslangic)))];
    const saatler = seansSaatleri(seanslari(e));
    /* Gün içinde bir kısmı başladıysa satırda kalan saatler yazılır. */
    const kalan = seansSaatleri(seanslari(e).filter((s) => new Date(s.baslangic) >= Date.now()));
    const yazilacak = kalan.length && kalan.length < saatler.length ? kalan : saatler;
    const salonlar = new Set(seanslari(e).map((s) => s.mekan?.ad).filter(Boolean)).size;
    const baslik = `${saatler.length} seans${yazilacak.length < saatler.length ? ', kalan' : ''}`;
    const seansYazi = saatler.length > 1 ? `${baslik}: ${yazilacak.slice(0, 5).join(', ')}${yazilacak.length > 5 ? ' …' : ''}${salonlar > 1 ? ` (${salonlar} salon)` : ''}` : null;
    if (!nedenler) { const s = dinlenen(e); if (s) nedenler = [dinlemeYazi(e, s)]; }
    const bilgi = [e.kategori, e.ucretsiz === true ? 'Ücretsiz' : null,
      suren ? 'Devam ediyor' : (gecti(e) ? 'Başladı' : null)].filter(Boolean).join(' · ');
    const yer = yerYazi(e.mekan);
    const gorselli = afisVar();
    const saatYazi = suren || !e.saatVar ? (gorselli ? null : '—') : B.saat(e.baslangic);
    const saat = gunYazi || saatYazi ? el('span', { class: 'saat' }, gunYazi ? [el('small', {}, gunYazi), saatYazi] : saatYazi) : null;
    return el('li', { class: 'satir' + (gorselli ? ' afisli' : '') + (!suren && gecti(e) ? ' gecti' : '') },
      gorselli ? null : saat,
      el('button', { type: 'button', class: 'ac', onclick: () => detay(e, donus) },
        gorselli ? afisKutu(e) : null,
        el('span', { class: 'ac-yazi' }, gorselli ? saat : null, el('h3', {}, e.ad),
          e.mekan?.ad ? el('span', { class: 'yer' }, yer) : el('span', { class: 'yer yok' }, ['Yer listede yok', bolge(e.mekan)].filter(Boolean).join(' · ')),
          el('span', { class: 'alt-yazi' }, bilgi),
          seansYazi ? el('span', { class: 'alt-yazi' }, seansYazi) : null,
          nedenler?.length ? el('span', { class: 'neden' }, nedenler.slice(0, 2).join(' · ')) : null)),
      kalp);
  }

  /* ---------- karşılama ve günün önerisi ---------- */
  const RUHLAR = { 'Enerjiğim': ['Konser', 'Festival', 'Spor'], 'Sakinim': ['Sergi', 'Film'], 'Gülmek istiyorum': ['Stand-up', 'Film', 'Sahne'], 'Sahne havasındayım': ['Sahne'] };
  const GULME_BOLUMLERI = [[3, 'Stand-up ve komedi'], [2, 'Film'], [1, 'Diğer sahne oyunları']];
  const GULME_NEDENI = { 3: 'Komedi', 2: 'Film', 1: 'Sahne oyunu; komedi olduğu belirtilmemiş' };
  /* Rehber sayfaları sabit bağlantı; içeriklerini yayıncıları günceller. */
  const REHBERLER = [['Oggusto: en yeni mekânlar', 'https://www.oggusto.com/gastronomi/istanbul/istanbulun-en-yeni-mekanlari'],
    ['theMagger: yeni açılanlar', 'https://www.themagger.com/istanbulda-yeni-acilan-mekanlar/']];
  let oneriSirasi = 0;

  /* Seçilmiş sahne ve arenalar: [ad, ilçe, tür, durum]. 1 Aralık 2026'da web aramasıyla derlendi.
     durum: boş = ilçesi bir kaynakta görüldü, 'teyitsiz' = ilçe kontrol edilmedi, 'eski' = bulunan kaynak eski.
     Harita ve program bağlantıları yalnızca ad ve ilçeyle yapılan aramalardır. */
  const SAHNELER = [
    ['Çelik Gülersoy Kültür ve Sanat Merkezi', 'Adalar', 'Kültür merkezi', 'eski'],
    ['Arnavutköy Kültür Merkezi', 'Arnavutköy', 'Konferans ve tiyatro salonu'],
    ['Ülker Spor ve Etkinlik Salonu', 'Ataşehir', 'Arena'],
    ['JJ Arena Ataşehir', 'Ataşehir', 'Arena'],
    ['DasDas', 'Ataşehir', 'Tiyatro ve sahne'],
    ['Avcılar Barış Manço Kültür Merkezi', 'Avcılar', 'Tiyatro ve konser'],
    ['Bağcılar Kültür Merkezi', 'Bağcılar', 'Kültür merkezi', 'eski'],
    ['Nurettin Topçu Kültür Merkezi', 'Bahçelievler', 'Tiyatro ve konser'],
    ['İBB Cem Karaca Kültür Merkezi', 'Bakırköy', 'Kültür merkezi', 'eski'],
    ['İBB Başakşehir Kültür Merkezi', 'Başakşehir', 'Kültür merkezi', 'eski'],
    ['Bayrampaşa Kültür Merkezi', 'Bayrampaşa', 'Kültür merkezi', 'eski'],
    ['Zorlu PSM', 'Beşiktaş', 'Konser ve sahne'],
    ['IF Performance Hall Beşiktaş', 'Beşiktaş', 'Canlı müzik'],
    ['Mustafa Kemal Kültür Merkezi', 'Beşiktaş', 'Kültür merkezi'],
    ['Ahmet Mithat Efendi Kültür Merkezi', 'Beykoz', 'Tiyatro'],
    ['Beylikdüzü Atatürk Kültür ve Sanat Merkezi', 'Beylikdüzü', 'Kültür merkezi'],
    ['Salon İKSV', 'Beyoğlu', 'Canlı müzik ve sahne'],
    ['Atatürk Kültür Merkezi (AKM)', 'Beyoğlu', 'Opera, konser, sahne', 'teyitsiz'],
    ['Büyükçekmece Atatürk Kültür Merkezi', 'Büyükçekmece', 'Kültür merkezi', 'eski'],
    ['Nazım Özbay Kültür Merkezi', 'Çatalca', 'Kültür merkezi'],
    ['Turgut Özal Kültür Merkezi', 'Çekmeköy', 'Kültür merkezi'],
    ['İBB Prof. Dr. Adem Baştürk Kültür Merkezi', 'Esenler', 'Kültür merkezi', 'eski'],
    ['Esenyurt Kültür Merkezi', 'Esenyurt', 'Kültür merkezi', 'eski'],
    ['Eyüpsultan Kültür Sanat Merkezi', 'Eyüpsultan', 'Tiyatro ve salon'],
    ['İBB Ali Emiri Efendi Kültür Merkezi', 'Fatih', 'Kültür merkezi', 'eski'],
    ['Gaziosmanpaşa Sahnesi (Şehir Tiyatroları)', 'Gaziosmanpaşa', 'Tiyatro'],
    ['İBB Erdem Bayazıt Kültür Merkezi', 'Güngören', 'Kültür merkezi', 'eski'],
    ['Süreyya Operası', 'Kadıköy', 'Opera ve konser'],
    ['Moda Sahnesi', 'Kadıköy', 'Tiyatro, sinema, konser'],
    ['Baba Sahne', 'Kadıköy', 'Tiyatro'],
    ['Tiyatro Açıkça', 'Kadıköy', 'Tiyatro'],
    ['Dorock XL Kadıköy', 'Kadıköy', 'Canlı müzik'],
    ['Barış Manço Kültür Merkezi', 'Kadıköy', 'Kültür merkezi', 'eski'],
    ['Bostancı Gösteri Merkezi', 'Kadıköy', 'Gösteri merkezi', 'teyitsiz'],
    ['Sadabad Sahnesi', 'Kağıthane', 'Tiyatro', 'eski'],
    ['Jolly Joker Kartal', 'Kartal', 'Canlı müzik'],
    ['İBB Bülent Ecevit Kültür Merkezi', 'Kartal', 'Kültür merkezi', 'eski'],
    ['Cennet Kültür ve Sanat Merkezi', 'Küçükçekmece', 'Tiyatro'],
    ['Yahya Kemal Beyatlı Gösteri Merkezi', 'Küçükçekmece', 'Gösteri merkezi'],
    ['Prof. Dr. Türkan Saylan Kültür Merkezi', 'Maltepe', 'Konser ve tiyatro'],
    ['Pendik Yunus Emre Kültür Sanat Merkezi', 'Pendik', 'Kültür merkezi'],
    ['İBB Sancaktepe Eyüp Sultan Kültür Merkezi', 'Sancaktepe', 'Kültür merkezi', 'eski'],
    ['Volkswagen Arena', 'Sarıyer', 'Arena'],
    ['Maximum Uniq Açıkhava', 'Sarıyer', 'Açık hava'],
    ['Silivri Belediyesi Kültür Sanat Merkezi', 'Silivri', 'Tiyatro'],
    ['İBB Necmettin Erbakan Kültür Merkezi', 'Sultanbeyli', 'Kültür merkezi', 'eski'],
    ['Hoca Ahmet Yesevi Sahnesi', 'Sultangazi', 'Tiyatro', 'eski'],
    ['İBB Şile Kültür Merkezi', 'Şile', 'Kültür merkezi', 'eski'],
    ['Babylon', 'Şişli', 'Canlı müzik'],
    ['KüçükÇiftlik Park', 'Şişli', 'Açık hava'],
    ['Cemal Reşit Rey Konser Salonu', 'Şişli', 'Konser salonu'],
    ['Harbiye Cemil Topuzlu Açıkhava', 'Şişli', 'Açık hava', 'teyitsiz'],
    ['İBB İdris Güllüce Kültür Merkezi', 'Tuzla', 'Kültür merkezi', 'eski'],
    ['İBB Şehit Kaymakam M. Fatih Safitürk Kültür Merkezi', 'Ümraniye', 'Kültür merkezi', 'eski'],
    ['Bağlarbaşı Kongre ve Kültür Merkezi', 'Üsküdar', 'Kültür merkezi'],
    ['Musahipzade Celal Sahnesi', 'Üsküdar', 'Tiyatro'],
    ['Kerem Yılmazer Sahnesi', 'Üsküdar', 'Tiyatro'],
    ['Zeytinburnu Kültür ve Sanat Merkezi', 'Zeytinburnu', 'Konser ve kültür merkezi']
  ];
  const SAHNE_NOTU = { teyitsiz: 'ilçeyi gitmeden kontrol et', eski: 'açık olduğunu gitmeden kontrol et' };
  /* Bar ve restoranlar saklanmaz: her kutu o anki Google Haritalar aramasını açar. */
  const KESFET = [['Restoran', 'restoran'], ['Meyhane', 'meyhane'], ['Bar', 'bar'], ['Kahve', 'kahve'], ['Kahvaltı', 'kahvaltı'],
    ['Canlı müzik', 'canlı müzik mekanı'], ['Sinema', 'sinema'], ['Tiyatro', 'tiyatro sahnesi'], ['Müze', 'müze'], ['Yeni açılanlar', 'yeni açılan mekanlar']];
  let ilceSecimi = null;

  function kesfetBolumu() {
    if (ilceSecimi === null) ilceSecimi = ILCELER.find((i) => durum.tercih.ilceler.includes(i)) || 'Kadıköy';
    const secim = el('select', { id: 'sahne-ilce', 'aria-label': 'İlçe seç', onchange: (o) => { ilceSecimi = o.target.value; ciz(); } },
      el('option', { value: '' }, 'Tüm İstanbul'), ILCELER.map((x) => el('option', { value: x }, x)));
    secim.value = ilceSecimi;
    const nerede = ilceSecimi ? ilceSecimi + ' İstanbul' : 'İstanbul';
    return el('section', { id: 'kesfet' }, el('h2', {}, 'Nereye gidelim?'), secim,
      el('div', { class: 'kesfet' }, KESFET.map(([ad, aranan]) => dis(ad, haritaAra(`${aranan} ${nerede}`)))),
      el('p', { class: 'alt-yazi', style: 'margin-top:8px' }, 'Google Haritalar’da o anki sonuçlar açılır.'));
  }

  function sahneBolumu() {
    const satir_ = ([ad, ilce, tur, not]) => el('li', { class: 'sahne' },
      el('div', {}, el('strong', {}, ad), el('span', { class: 'alt-yazi' }, tur + (not ? ' · ' + SAHNE_NOTU[not] : ''))),
      el('div', { class: 'baglar' },
        el('button', { type: 'button', class: 'metin-dugme', onclick: () => { durum.filtre.mekan = ad; durum.filtre.ilce = ''; depo.yaz('filtre', durum.filtre); sekmeAc('bugun'); } }, 'Etkinlikleri'),
        dis('Harita', haritaAra(`${ad} ${ilce} İstanbul`)),
        dis('Program', 'https://www.google.com/search?q=' + encodeURIComponent(`${ad} etkinlik programı`))));
    const liste_ = (ilce) => el('ul', { class: 'liste' }, SAHNELER.filter((x) => x[1] === ilce).map(satir_));
    return el('section', { id: 'sahneler' }, el('h2', {}, ilceSecimi ? `${ilceSecimi} sahneleri` : 'Sahneler ve arenalar'),
      ilceSecimi ? liste_(ilceSecimi) : ILCELER.map((i) => el('details', { class: 'ilce-grubu' },
        el('summary', {}, `${i} (${SAHNELER.filter((x) => x[1] === i).length})`), liste_(i))),
      el('p', { class: 'alt-yazi', style: 'margin-top:10px' }, 'Elle derlenmiş bir listedir; İstanbul’daki her sahne burada değildir.'));
  }

  /* ---------- Ulaşım sekmesi ----------
     Sefer saatleri, eczane nöbetleri ve ATM konumları uygulamada saklanmaz: bu bilgiler gün, dönem ve özel duruma göre değişir
     ve eski kalırsa kullanıcıyı yanıltır. Her seferinde resmi sayfa açılır. Canlı olan tek şey, haber akışından süzülen ulaşım başlıklarıdır. */
  /* Metro İstanbul bağlantıları metro.istanbul menüsünden alındı (2 Aralık 2026). Sefer Tarifeleri sayfasında hat, istasyon ve
     güzergah seçilir; "Şimdi", "Sonra" ve "İlk ve Son Tren" görünür. Metro, tramvay, füniküler ve teleferik aynı sayfadadır. */
  const METRO = 'https://www.metro.istanbul';
  const ULASIM_SAYFALARI = [
    ['Metro İstanbul', 'Hat ve istasyon seç: sıradaki trenler ile ilk ve son tren saati. Metro, tramvay, füniküler ve teleferik aynı sayfada.', [
      ['Sefer saatleri', METRO + '/SeferDurumlari/SeferDetaylari'], ['Arızalar', METRO + '/SeferDurumlari/Ariza'],
      ['Duyurular', METRO + '/Home/Duyurular'], ['Ağ haritası', METRO + '/YolcuHizmetleri/AgHaritalari'],
      ['Erişilebilirlik', METRO + '/icerik/erişilebilirlik-hizmetleri']]],
    ['Marmaray', 'TCDD Taşımacılık: Halkalı–Gebze tren saatleri', [['Aç', 'https://www.tcddtasimacilik.gov.tr/']]],
    ['Şehir Hatları', 'Vapur tarifeleri ve iptal edilen seferler', [['Aç', 'https://sehirhatlari.istanbul/']]]
  ];
  const ECZANE_SAYFALARI = [
    ['İstanbul Eczacı Odası', 'Nöbet çizelgesini hazırlayan kurumun resmi sayfası. İlçe seç ya da konuma izin ver.', [['Aç', 'https://www.istanbuleczaciodasi.org.tr/nobetci-eczane/']]],
    ['İBB Eczane', 'İlçe ve mahalle seçerek yakındaki eczaneleri listeler, açık olanları gösterir.', [['Aç', 'https://eczane.ibb.istanbul/']]]
  ];

  function ulasimGorunumu() {
    const haberler = haberListesi().filter((h) => B.ulasimHaberiMi(h.ad, h.ist)).slice(0, 6);
    const eski = durum.veri.uretildi && Date.now() - new Date(durum.veri.uretildi) > 6 * 36e5;
    const kart = ([ad, aciklama, baglar]) => el('li', { class: 'sahne' + (baglar.length > 1 ? ' cok' : '') },
      el('div', {}, el('strong', {}, ad), el('span', { class: 'alt-yazi' }, aciklama)),
      el('div', { class: 'baglar' }, baglar.map(([ad_, url]) => dis(ad_, url))));
    return [
      el('h2', {}, 'Ulaşım haberleri'),
      haberler.length
        ? el('ul', { class: 'gundem-yazilar' }, haberler.map((h) => el('li', {}, dis(h.ad, h.url), el('span', { class: 'alt-yazi' }, `${h.kaynak}, ${haberZamani(h.tarih)}`))))
        : el('p', { class: 'bos' }, 'Son saatlerde ulaşımla ilgili haber görünmüyor. Bu, aksama olmadığı anlamına gelmez; aşağıdaki resmi sayfalara bak.'),
      el('p', { class: 'alt-yazi ulasim-not' }, eski
        ? `Haberler ${new Date(durum.veri.uretildi).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'long' })} tarihinde alındı; daha yeni olabilir. Başlıklar tahminle seçilir.`
        : 'Başlıklar haber kaynaklarından tahminle seçilir; kaçırılan olabilir.'),
      el('h2', {}, 'Sefer saatleri'),
      el('ul', { class: 'liste ulasim-liste' }, ULASIM_SAYFALARI.map(kart)),
      el('p', { class: 'alt-yazi ulasim-not' }, 'Saatler yaz ve kış tarifesine, hafta sonuna ve özel günlere göre değişir. Yanlış saat vermemek için burada saat tutulmaz; resmi sayfa açılır.'),
      el('h2', {}, 'Nöbetçi eczane'),
      el('ul', { class: 'liste ulasim-liste' }, ECZANE_SAYFALARI.map(kart)),
      el('p', { class: 'alt-yazi ulasim-not' }, 'Liste her gün değişir, bu yüzden burada tutulmaz. Gitmeden önce eczaneyi telefonla doğrula. Acil durumda 112.'),
      el('h2', {}, 'ATM'),
      el('ul', { class: 'liste ulasim-liste' }, el('li', { class: 'sahne' },
        el('div', {}, el('strong', {}, 'Yakınımdaki ATM’ler'), el('span', { class: 'alt-yazi' }, 'Google Haritalar telefonunun konumuna göre açar. Çalışıp çalışmadığını kontrol etmez.')),
        el('div', { class: 'baglar' }, dis('Haritada ara', haritaAra('ATM')))))
    ];
  }

  /* ---------- bugün: manzara, öneri, gündem kartı ---------- */
  const kucukHarf = (x) => String(x || '').toLocaleLowerCase('tr');
  const havaTaze = (h) => !!h && (ONIZLEME || durum.veri.ornek || Date.now() - new Date(h.zaman) < 3 * 36e5);

  /* Üç saatten eski sıcaklık "şu an" gibi gösterilmez; o zaman günün tahmini yazılır. */
  function manzaraKarti() {
    const simdi = Date.now(), bugun = B.gun(simdi), ad = C.seda?.ad || '';
    const h = durum.hava, g = h?.gunler?.find((x) => x.gun === bugun), taze = havaTaze(h);
    const tur = B.havaTuru(taze ? h.simdi.kod : g?.kod), evre = B.gunEvresi(simdi);
    const resim = el('div', { class: 'manzara-resim', 'aria-hidden': 'true' });
    resim.innerHTML = window.BAN_MANZARA.manzara(tur, evre); /* sabit çizim; dış metin içermez */
    return el('section', { id: 'manzara', class: `manzara tur-${tur} evre-${evre}`, 'aria-label': 'Karşılama ve Kadıköy havası' }, resim,
      el('div', { class: 'manzara-yazi' },
        el('h2', {}, `${B.selam(B.saat(simdi))}${ad ? ', ' + ad : ''}`),
        el('p', { class: 'gun-sozu' }, B.gunSozu(simdi)),
        taze || g ? el('div', { class: 'hava-ozet' },
          el('p', { class: 'derece' }, `${taze ? h.simdi.sicaklik : g.enYuksek}°`),
          el('div', {},
            el('p', { class: 'hava-satiri' }, taze ? `${HAVA_YERI.ad}, ${kucukHarf(h.simdi.durum)}` : `${HAVA_YERI.ad}, günün en yükseği`),
            g ? el('p', { class: 'hava-ogut' }, [`${g.enDusuk}° ile ${g.enYuksek}° arası.`, B.havaOzeti(h, bugun).ogut].filter(Boolean).join(' ')) : null))
          : el('p', { class: 'hava-satiri' }, `${HAVA_YERI.ad} havası şu an alınamadı.`),
        el('div', { class: 'manzara-dugmeler' },
          h && (taze || g) ? el('button', { type: 'button', class: 'hava-dugme', onclick: havaAc }, '5 günlük hava') : null,
          calmaVar() ? el('button', { type: 'button', class: 'hava-dugme', onclick: calmaAc }, C.calmaListesi?.baslik || 'Sana bir liste') : null)));
  }

  function oneriBolumu() {
    const bugun = B.gun(Date.now());
    const kayit = depo.al('ruh', null);
    const ruh = kayit?.gun === bugun && RUHLAR[kayit.deger] ? kayit.deger : '';
    const gulme = ruh === 'Gülmek istiyorum';
    const adaylar = (g) => {
      const liste = gununListesiTum(g).filter((e) => !gecti(e) && (!ruh || (gulme ? B.gulmeSirasi(e) > 0 : RUHLAR[ruh].includes(e.kategori))));
      const sayac = {};
      for (const k of Object.values(durum.zevk)) sayac[k] = (sayac[k] || 0) + 1;
      const yerler = gidilenYerler();
      /* Eşit puanlılar her gün farklı sırayla gelir. */
      const karisik = (e) => [...(g + e.id)].reduce((a, h) => (a * 31 + h.charCodeAt(0)) % 100003, 7);
      return liste.map((e) => ({ e, ...B.oneri(e, durum.tercih, yerler, sayac, durum.sanatcilar) }))
        .sort((a, b) => (gulme ? B.gulmeSirasi(b.e) - B.gulmeSirasi(a.e) : 0) || b.puan - a.puan || karisik(a.e) - karisik(b.e));
    };
    let havuz = adaylar(bugun), yarin = false;
    if (!havuz.length) { havuz = adaylar(B.gunEkle(bugun, 1)); yarin = true; }
    const x = havuz.length ? havuz[oneriSirasi % havuz.length] : null;
    const yenile = () => { kutu.replaceWith(oneriBolumu()); };
    const satirlar = (parca) => el('ul', { class: 'liste' }, [...parca].sort((a, b) => new Date(a.e.baslangic) - new Date(b.e.baslangic))
      .map((y) => satir(y.e, false, null, yarin ? 'Yarın' : null)));
    /* Bir hava seçiliyse uyanların hepsi de açılıp görülebilir. */
    const hepsi = () => {
      const d = el('details', { class: 'ruh-hepsi', open: durum.ruhAcik, ontoggle: (o) => { durum.ruhAcik = o.target.open; } },
        el('summary', {}, `${yarin ? 'Yarın uyanların' : 'Uyanların'} hepsini gör (${havuz.length})`),
        gulme ? GULME_BOLUMLERI.map(([sira, ad]) => {
          const parca = havuz.filter((y) => B.gulmeSirasi(y.e) === sira);
          return parca.length ? [el('h3', { class: 'bolum' }, `${ad} (${parca.length})`), satirlar(parca)] : null;
        }).flat(Infinity).filter(Boolean) : satirlar(havuz));
      return d;
    };
    const kutu = el('section', { id: 'oneri' },
      el('h2', {}, 'Bugün nasılsın?'),
      el('div', { class: 'cipler ruhlar', role: 'group', 'aria-label': 'Ruh hali' }, Object.keys(RUHLAR).map((r) =>
        el('button', { type: 'button', class: 'cip', 'aria-pressed': String(r === ruh), onclick: () => {
          depo.yaz('ruh', { gun: bugun, deger: r === ruh ? '' : r }); oneriSirasi = 0; yenile();
        } }, r))),
      x ? el('div', { class: 'oneri' + (afis(x.e) ? ' afisli' : '') },
        afis(x.e) ? afisKutu(x.e) : null,
        afis(x.e) ? null : el('span', { class: 'saat' }, x.e.saatVar ? B.saat(x.e.baslangic) : '—'),
        el('h3', {}, x.e.ad),
        el('span', { class: 'yer' }, (yarin ? 'Yarın. ' : '') + (afis(x.e) && x.e.saatVar ? B.saat(x.e.baslangic) + ' · ' : '') + (yerYazi(x.e.mekan) || x.e.kategori)),
        el('span', { class: 'neden' }, [gulme ? GULME_NEDENI[B.gulmeSirasi(x.e)] : null, ...x.nedenler].filter(Boolean).slice(0, 2).join(' · ') || 'Senin için bunu seçtim'),
        el('div', { class: 'sira' }, dugme('Ayrıntılar', () => detay(x.e), 'ana'),
          havuz.length > 1 && dugme('Başka öner', () => { oneriSirasi++; yenile(); })))
        : el('p', { class: 'bos' }, ruh ? 'Bu havaya uyan bir etkinlik bulamadım. Başka birini seç.' : 'Şu an önerecek bir etkinlik görünmüyor.'),
      ruh && havuz.length > 1 ? hepsi() : null,
      gulme && !havuz.some((y) => y.e.kategori === 'Film') ? el('div', { class: 'sira' },
        dis('Vizyondaki komedi filmlerine bak', 'https://www.google.com/search?q=' + encodeURIComponent('İstanbul vizyondaki komedi filmleri seans'), 'dugme')) : null);
    return kutu;
  }

  /* Hiç tercih yoksa listenin içinde kısa bir hatırlatma durur. */
  const tercihDaveti = () => (durum.tercih.turler.length || durum.tercih.ilceler.length || durum.tercih.kelimeler.length ? null
    : el('button', { type: 'button', class: 'metin-dugme', onclick: tercihAc }, 'Neleri sevdiğini seç, öneriler sana göre olsun'));

  const HABER_KAYNAKLARI = ['CNN Türk', 'Habertürk', 'bianet', 'Medyascope', 'Diken'];
  const HABER_KATEGORILERI = ['İstanbul', 'Türkiye', 'Dünya', 'Ekonomi', 'Spor', 'Kültür-sanat'];
  const haberListesi = () => (durum.veri.gundem?.canli || []).filter((h) => B.guvenliUrl(h.url) && !durum.haberKapali.includes(h.kaynak));
  /* Son 8 saatteki acil uyarı (deprem, kod uyarısı, sefer iptali, okul tatili). Kapatılan bir daha çıkmaz. */
  const acilHaber = () => haberListesi().find((h) => h.acil && Date.now() - new Date(h.tarih) < 8 * 36e5 && h.url !== durum.acilKapali);
  function acilSerit() {
    const h = acilHaber();
    if (!h) return null;
    return el('div', { class: 'acil', role: 'alert' },
      el('div', {}, el('b', {}, 'Uyarı'), ' ', dis(h.ad, h.url), el('small', {}, `${h.kaynak}, ${haberZamani(h.tarih)}. Başlığa göre seçildi; haberi aç.`)),
      el('button', { type: 'button', 'aria-label': 'Uyarıyı kapat', onclick: () => { durum.acilKapali = h.url; depo.yaz('acilKapali', h.url); ciz(); } }, '×'));
  }
  const haberZamani = (t) => (B.gun(t) === B.gun(Date.now()) ? '' : uzunGun(B.gun(t)) + ' ') + B.saat(t);

  function gundemKarti() {
    const g = durum.veri.gundem || {};
    const haber = haberListesi()[0], yazi = (g.yazilar || [])[0];
    if (!g.ses && !haber && !yazi) return null;
    const yeni = yeniHaberler().length;
    const oge = (baslik, alt) => el('span', { class: 'gk-oge' }, el('strong', {}, baslik), el('small', {}, alt));
    return el('button', { type: 'button', class: 'gundem-karti', onclick: () => sekmeAc('gundem') },
      el('span', { class: 'gk-ust' }, 'Gündem', yeni ? el('span', { class: 'yeni' }, `${yeni} yeni`) : null, el('span', { class: 'gk-git' }, 'Tümünü aç')),
      g.ses ? oge(g.ses.ad, `${g.ses.kaynak}, ${B.gun(g.ses.tarih) === B.gun(Date.now()) ? 'bugünün sesli bölümü' : 'son sesli bölüm'}`)
        : yazi ? oge(yazi.ad, yazi.kaynak) : null,
      haber ? oge(haber.ad, `${haber.kaynak}, ${haberZamani(haber.tarih)}`) : null);
  }

  function kesifBolumu() {
    const haberler = (durum.veri.mekanHaberleri || []).filter((h) => B.guvenliUrl(h.url));
    return [el('h2', {}, 'Mekân yazıları'),
      haberler.length ? el('ul', { class: 'liste' }, haberler.map((h) => el('li', { class: 'kart' }, el('h3', {}, dis(h.ad, h.url)),
        el('p', { class: 'alt-yazi' }, [h.kaynak, uzunGun(B.gun(h.tarih))].filter(Boolean).join(' · '))))) : null,
      el('div', { class: 'sira' }, REHBERLER.map(([ad, url]) => dis(ad, url, 'dugme')))];
  }

  /* ---------- Spotify sekmesi ---------- */
  function sevilenKonserler(gunSayisi) {
    const bugun = B.gun(Date.now()), son = gunSayisi ? B.gunEkle(bugun, gunSayisi - 1) : null, gorulen = new Set();
    return durum.veri.etkinlikler.filter((e) => B.gun(e.baslangic) >= bugun && (!son || B.gun(e.baslangic) <= son) && !gecti(e) && dinlenen(e))
      .sort((a, b) => new Date(a.baslangic) - new Date(b.baslangic))
      .filter((e) => { const k = B.sade(e.ad); if (gorulen.has(k)) return false; gorulen.add(k); return true; });
  }
  const konserListesi = (liste) => el('ul', { class: 'liste' }, liste.map((e) => satir(e, false, null, gunKisa(B.gun(e.baslangic)))));

  /* Ana ekranda yalnızca yedi gün içinde eşleşme varsa görünür. */
  function sevilenBolumu() {
    const liste = sevilenKonserler(7);
    if (!liste.length) return null;
    return el('section', { class: 'sana sevilen' }, el('h2', {}, 'Sevdiklerin sahnede'), konserListesi(liste.slice(0, 3)),
      el('p', { class: 'alt-yazi' }, 'Etkinlik adından eşleştirildi. ',
        el('button', { type: 'button', class: 'metin-dugme', onclick: () => sekmeAc('spotify') }, 'Sanatçılarım')));
  }

  function sanatciKaydet(liste) {
    durum.sanatcilar = liste;
    depo.yaz('sanatcilar', liste);
    muzikCiz();
  }
  const SP_SANATCI = /https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?artist\/([A-Za-z0-9]{10,40})[^\s,;]*/g;
  /* Spotify'ın anahtarsız oEmbed adresi: sanatçının adı ve kapak resmi. Alınamazsa null. */
  async function spotifyBilgi(id) {
    try {
      const r = await fetch('https://open.spotify.com/oembed?url=' + encodeURIComponent('https://open.spotify.com/artist/' + id),
        { signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
      if (!r.ok) return null;
      const j = await r.json();
      const ad = String(j.title || '').trim().replace(/\s+/g, ' ').slice(0, 60);
      return ad ? { ad, resim: B.afisUrl(j.thumbnail_url) } : null;
    } catch { return null; }
  }
  /* Virgülle birkaç ad birden yazılabilir; Spotify sanatçı bağlantısı da yapıştırılabilir ("Teoman bağlantı" ya da yalnızca bağlantı).
     Alan temizlenebilecekse true döner. */
  async function sanatciEkle(metin) {
    const baglar = [...String(metin).matchAll(SP_SANATCI)].map((x) => x[1]);
    const adlar = String(metin).replace(SP_SANATCI, ' ').split(/[,;\n]/).map((x) => x.trim().replace(/\s+/g, ' ').slice(0, 60)).filter(Boolean);
    const adaylar = [];
    if (baglar.length === 1 && adlar.length <= 1) {
      const bilgi = adlar[0] ? null : await spotifyBilgi(baglar[0]);
      const ad = adlar[0] || bilgi?.ad;
      if (!ad) { ipucu('Bağlantıdan sanatçı adını alamadım. Adı da yazıp bağlantıyla birlikte ekle.'); return false; }
      adaylar.push({ ad, spotify: baglar[0], resim: bilgi?.resim || null });
    } else {
      for (const id of baglar) { const b = await spotifyBilgi(id); if (b) adaylar.push({ ad: b.ad, spotify: id, resim: b.resim }); }
      if (baglar.length && baglar.length > adaylar.length) { ipucu('Bazı bağlantılardan ad alınamadı. Tek tek, adıyla birlikte ekle.'); }
      adaylar.push(...adlar.map((ad) => ({ ad })));
    }
    if (!adaylar.length) return false;
    let liste = durum.sanatcilar.slice(), elenen = 0, eklenen = 0, guncel = 0;
    const yeniler = [];
    for (const a of adaylar) {
      if (!B.eslesebilir(a.ad)) { elenen++; continue; }
      const k = B.sade(a.ad), var_ = liste.findIndex((x) => B.sade(x.ad) === k);
      if (var_ < 0) { const y = a.spotify ? a : { ad: a.ad }; liste = [y, ...liste]; yeniler.push(y); eklenen++; }
      else if (a.spotify && !liste[var_].spotify) { liste[var_] = { ...liste[var_], spotify: a.spotify, resim: a.resim || null }; guncel++; }
    }
    if (!eklenen && !guncel) { ipucu(elenen ? 'Bu ad konser adlarında ayırt edilemiyor.' : 'Zaten listende.'); return !elenen; }
    sanatciKaydet(liste.slice(0, 100));
    const konserli = sevilenKonserler().some((e) => yeniler.includes(dinlenen(e)));
    ipucu(`${eklenen === 1 ? yeniler[0].ad : eklenen > 1 ? eklenen + ' sanatçı' : 'Spotify bağlantısı'} eklendi.${konserli ? ' Konseri aşağıda.' : ''}${elenen ? ' Ayırt edilemeyen adlar atlandı.' : ''}`);
    return true;
  }

  /* Spotify'ın kendi oynatıcısı uygulamanın içinde açılır; giriş bilgisi bize gelmez. */
  const spotifyGomme = (oge, baslik) => (ONIZLEME
    ? el('p', { class: 'alt-yazi' }, 'Önizlemede oynatıcı açılmaz; yayında burada görünür.')
    : el('iframe', { src: oge.gomme, title: baslik, height: String(oge.yukseklik), loading: 'lazy', allow: 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture' }));

  const yazAlani = (ozellik, gonder) => el('input', { autocomplete: 'off', enterkeyhint: 'done', ...ozellik,
    onkeydown: (o) => { if (o.key === 'Enter' && !o.isComposing) { o.preventDefault(); gonder(); } } });

  /* Bölümün iskeleti bir kez kurulur: yazılan metin ve çalan liste ekran yenilenince kaybolmaz. */
  function muzikKur() {
    const ekle = async () => { if (await sanatciEkle(girdi.value)) girdi.value = ''; girdi.focus(); };
    const girdi = yazAlani({ type: 'text', id: 'sanatci-ad', placeholder: 'Ad ya da Spotify bağlantısı', 'aria-labelledby': 'sanatci-baslik' }, ekle);
    $('muzik').append(
      el('div', { class: 'muzik-kart' }, el('h2', {}, 'Spotify hesabın'),
        el('p', {}, 'Spotify kendi uygulamasında ya da sayfasında açılır. Giriş bilgin buraya gelmez.'),
        el('div', { class: 'sira' }, dis('Spotify’ı aç', 'https://open.spotify.com/', 'dugme ana'))),
      el('h2', { id: 'sanatci-baslik' }, 'Sevdiğin sanatçılar'),
      el('p', { class: 'alt-yazi' }, 'Ekle; konseri listeye düşünce burada ve “Bugün”de öne çıkar. Virgülle birkaç ad yazabilirsin. Spotify’da sanatçı sayfasının bağlantısını yapıştırırsan kapağı gelir ve şarkılarını burada dinlersin.'),
      el('div', { class: 'ekle-satiri' }, girdi, dugme('Ekle', ekle, 'ana')),
      el('ul', { id: 'sanatcilar', class: 'sanatcilar', 'aria-label': 'Eklediğin sanatçılar' }),
      el('div', { id: 'sanatci-oynatici' }),
      el('div', { id: 'sevilen-konserler' }),
      el('div', { id: 'benim-listem' }));
    listemCiz();
  }
  function muzikCiz() {
    const kutu = $('muzik');
    kutu.hidden = durum.sekme !== 'spotify';
    if (kutu.hidden) return;
    if (!kutu.childElementCount) muzikKur();
    $('sanatcilar').replaceChildren(...durum.sanatcilar.map((s) => el('li', { class: s.resim ? 'resimli' : '' },
      s.resim ? el('img', { src: s.resim, alt: '', width: 36, height: 36, loading: 'lazy', referrerpolicy: 'no-referrer' }) : null,
      s.spotify ? el('button', { type: 'button', class: 'sp-dinle', 'aria-pressed': String(durum.spAcik === s.spotify), 'aria-label': `${s.ad}: Spotify’da burada dinle`,
        onclick: () => { durum.spAcik = durum.spAcik === s.spotify ? '' : s.spotify; muzikCiz(); } }, s.ad)
        : dis(s.ad, spotifyAra(s.ad)),
      el('button', { type: 'button', 'aria-label': 'Çıkar: ' + s.ad, onclick: () => {
        if (durum.spAcik === s.spotify) durum.spAcik = '';
        sanatciKaydet(durum.sanatcilar.filter((x) => x !== s)); $('sanatci-ad').focus(); ipucu(`${s.ad} çıkarıldı.`);
      } }, '×'))));
    const acik = durum.sanatcilar.find((x) => x.spotify && x.spotify === durum.spAcik);
    const oge = acik && B.spotifyOge('https://open.spotify.com/artist/' + acik.spotify);
    $('sanatci-oynatici').replaceChildren(...(oge ? [spotifyGomme(oge, acik.ad + ' (Spotify)'), el('div', { class: 'sira' }, dis('Spotify’da aç', oge.url, 'dugme'))] : []));
    const konser = sevilenKonserler();
    $('sevilen-konserler').replaceChildren(...(durum.sanatcilar.length ? [el('h2', {}, 'Sahnede'), konser.length
      ? konserListesi(konser.slice(0, 10))
      : el('p', { class: 'alt-yazi' }, 'Eklediklerinin yaklaşan konseri bu listede görünmüyor. Adı bir konser başlığında geçince burada çıkar.')] : []));
  }

  /* Kullanıcının kendi çalma listesi: bağlantı yapıştırılır, Spotify'ın oynatıcısı açılır. */
  function listemCiz() {
    const liste = B.spotifyOge(durum.calmam);
    const sakla = (adres) => { durum.calmam = adres; depo.yaz('calmam', adres); listemCiz(); };
    const baslik = el('h2', { id: 'liste-baslik' }, 'Çalma listen');
    if (liste) return $('benim-listem').replaceChildren(baslik,
      spotifyGomme(liste, 'Çalma listen'),
      el('div', { class: 'sira' }, dis('Spotify’da aç', liste.url, 'dugme'), dugme('Listeyi değiştir', () => { sakla(''); $('liste-adresi').focus(); }, 'hayalet')));
    const uyari = el('p', { class: 'durum', role: 'alert', hidden: true }, 'Bu bir Spotify bağlantısı değil. open.spotify.com adresli liste, albüm, sanatçı ya da parça bağlantısını yapıştır.');
    const ekle = () => {
      const yeni = B.spotifyOge(girdi.value);
      if (!yeni) { uyari.hidden = false; return girdi.focus(); }
      sakla(yeni.url); ipucu('Spotify bağlantın eklendi.');
    };
    const girdi = yazAlani({ type: 'url', id: 'liste-adresi', placeholder: 'Spotify bağlantısını yapıştır', 'aria-labelledby': 'liste-baslik' }, ekle);
    $('benim-listem').replaceChildren(baslik,
      el('p', { class: 'alt-yazi' }, 'Spotify’da çalma listesi, albüm, sanatçı ya da parça için “Paylaş” menüsünden bağlantıyı kopyala ve buraya yapıştır; oynatıcı burada açılır.'),
      el('div', { class: 'ekle-satiri' }, girdi, dugme('Ekle', ekle, 'ana')), uyari);
  }

  /* Hediye çalma listesi manzaradaki düğmeyle açılır. Ayrı bir bölümde durur; ekran yenilenince müzik kesilmez. */
  const calmaListesi = () => B.spotifyListe(C.calmaListesi?.adres);
  const calmaVar = () => !!calmaListesi() || ONIZLEME;
  function calmaCiz() {
    const kutu = $('calma');
    kutu.hidden = durum.sekme !== 'bugun' || !kutu.childElementCount;
  }
  function calmaAc() {
    const kutu = $('calma'), liste = calmaListesi(), baslik = C.calmaListesi?.baslik || 'Sana bir liste';
    if (!kutu.childElementCount) {
      kutu.append(el('div', { class: 'calma-ust' }, el('h2', {}, baslik),
        dugme('Listeyi kapat', () => { kutu.replaceChildren(); kutu.hidden = true; }, 'hayalet')),
        liste && !ONIZLEME
          ? el('iframe', { src: liste.gomme, title: baslik, height: '352', loading: 'lazy', allow: 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture' })
          : el('p', { class: 'alt-yazi' }, liste ? 'Önizlemede oynatıcı açılmaz; yayında burada çalar.' : 'Örnek alan: çalma listesi bağlantısı eklenince oynatıcı burada açılır.'));
      if (liste) kutu.append(el('div', { class: 'sira' }, dis('Spotify’da aç', liste.url, 'dugme')));
    }
    kutu.hidden = false;
    kutu.scrollIntoView({ block: 'nearest' });
  }

  /* ---------- gündem ---------- */
  function gundemCiz() {
    const kutu = $('gundem');
    const calan = kutu.querySelector('audio');
    if (calan && !calan.paused) return; /* dinlerken yenileme sesi kesmesin */
    const g = durum.veri.gundem || {};
    const sabah = B.dilim(B.saat(Date.now())) === 'Sabah';
    const bugun = B.gun(Date.now());
    const sesUrl = g.ses && B.guvenliUrl(g.ses.url);
    const yazilar = (g.yazilar || []).filter((y) => B.guvenliUrl(y.url));
    const tumu = haberListesi();
    const kat = HABER_KATEGORILERI.includes(durum.haberKat) ? durum.haberKat : '';
    /* Ana kaynaklar: Aposto (ses ve yazı) ile Medyascope üstte ayrı durur; aynı haber alttaki karışık listede tekrarlanmaz. */
    const anaAposto = yazilar.slice(0, 3), anaMedya = tumu.filter((h) => h.kaynak === 'Medyascope').slice(0, 3);
    const anaUrl = new Set([...anaAposto, ...anaMedya].map((h) => h.url));
    const canli = tumu.filter((h) => !anaUrl.has(h.url) && (!kat || (kat === 'İstanbul' ? h.ist : h.kat === kat)));
    const yeniler = new Set(yeniHaberler().map((h) => h.url));
    /* Özeti olan haberde başlığa basınca kaynağın kısa özeti açılır; özeti yoksa başlık doğrudan haberi açar. */
    const baslikOgesi = (y) => {
      if (!y.ozet) return dis(y.ad, y.url);
      const acik = durum.haberAcik.has(y.url), alan = 'ozet-' + durum.haberKimlik(y.url);
      return el('span', {}, el('button', { type: 'button', class: 'haber-baslik', 'aria-expanded': String(acik), 'aria-controls': alan,
        onclick: () => { if (acik) durum.haberAcik.delete(y.url); else durum.haberAcik.add(y.url); gundemCiz(); } }, y.ad),
      acik ? el('div', { class: 'haber-ozet', id: alan }, el('p', {}, y.ozet), dis(`Haberin tamamı: ${y.kaynak}`, y.url)) : null);
    };
    const satirlar = (liste, zaman) => el('ul', { class: 'gundem-yazilar' }, liste.map((y) => el('li', {}, baslikOgesi(y),
      el('span', { class: 'alt-yazi' }, yeniler.has(y.url) ? [el('span', { class: 'yeni' }, 'Yeni'), ' '] : null, `${y.kaynak}, ${zaman(y.tarih)}`))));
    const cip = (ad, basili, fn) => el('button', { type: 'button', class: 'cip', 'aria-pressed': String(basili), onclick: fn }, ad);
    const kategoriSec = (k) => { durum.haberKat = k; durum.haberSayi = 15; depo.yaz('haberKat', k); gundemCiz(); };
    const eskiVeri = durum.veri.uretildi && Date.now() - new Date(durum.veri.uretildi) > 6 * 36e5;
    const gosterilen = canli.slice(0, durum.haberSayi);
    kutu.replaceChildren(...[
      el('h2', {}, sabah ? 'Sabah gündemi' : 'Gündem'),
      el('p', { class: 'alt-yazi' }, 'Ana kaynaklar: Aposto, Medyascope ve Bundle.'),
      /* Gündem açıkken kendini yeniler; veri sunucuda yarım saatte bir derlenir, burada o saat görünür. */
      el('p', { class: 'alt-yazi guncel' }, durum.veri.uretildi ? `Son güncelleme ${B.saat(durum.veri.uretildi)}. Açıkken kendini yeniler. ` : '',
        el('button', { type: 'button', class: 'metin-dugme', onclick: () => { yukleYenile(false, 0); } }, 'Şimdi yenile')),
      g.ses ? el('div', { class: 'gundem-ses' },
        el('p', { class: 'alt-yazi' }, [B.gun(g.ses.tarih) === bugun ? 'Bugünün bölümü' : 'Son bölüm: ' + uzunGun(B.gun(g.ses.tarih)), g.ses.kaynak].join(' · ')),
        el('h3', {}, g.ses.ad),
        sesUrl ? el('audio', { controls: true, preload: 'none', src: sesUrl, 'aria-label': 'Gündemi dinle' })
          : el('p', { class: 'alt-yazi' }, 'Örnekte ses yok. Yayında burada oynatıcı çıkar.')) : null,
      anaAposto.length ? [el('p', { class: 'kaynak-baslik' }, 'Aposto'), satirlar(anaAposto, (t) => uzunGun(B.gun(t)))] : null,
      anaMedya.length ? [el('p', { class: 'kaynak-baslik' }, 'Medyascope'), satirlar(anaMedya, haberZamani)] : null,
      el('div', { class: 'sira' }, dis('Bundle’da oku', 'https://www.bundle.app', 'dugme'), dis('Aposto’yu aç', 'https://aposto.com', 'dugme'), dis('Medyascope’u aç', 'https://medyascope.tv', 'dugme')),
      tumu.length ? [el('h2', {}, 'Son dakika'),
        el('div', { class: 'cipler', role: 'group', 'aria-label': 'Haber türü' }, cip('Hepsi', !kat, () => kategoriSec('')),
          HABER_KATEGORILERI.map((k) => cip(k, kat === k, () => kategoriSec(kat === k ? '' : k)))),
        eskiVeri ? el('p', { class: 'alt-yazi' }, `Haberler en son ${B.saat(durum.veri.uretildi)} sıralarında alındı; daha yenileri olabilir. Güncel hâli için kaynağın sitesine bak.`) : null,
        gosterilen.length ? satirlar(gosterilen, haberZamani) : el('p', { class: 'bos' }, 'Bu türde haber görünmüyor.'),
        canli.length > gosterilen.length ? el('div', { class: 'sira' }, dugme(`Daha fazla (${canli.length - gosterilen.length})`, () => { durum.haberSayi += 15; gundemCiz(); }, 'hayalet')) : null,
        el('p', { class: 'alt-yazi' }, 'Başlık ve bağlantı kaynağın akışından gelir; haberin tamamı kaynağın sitesinde açılır. Tür ve “İstanbul” başlığa bakılarak tahmin edilir.'),
        el('div', { class: 'sira' }, dugme('Haber kaynakları', haberAyariAc, 'hayalet'))] : null,
      yazilar.length > 3 ? [el('h2', {}, 'Okumalık'), satirlar(yazilar.slice(3), (t) => uzunGun(B.gun(t)))] : null,
      !g.ses && !tumu.length && !yazilar.length ? el('p', { class: 'bos' }, 'Gündem şu an alınamadı. Yukarıdaki bağlantılardan Bundle, Aposto ya da Medyascope’u açabilirsin.') : null
    ].flat().filter(Boolean));
  }

  /* ---------- hava durumu ---------- */
  const HAVA_YERI = C.hava || { ad: 'Kadıköy', lat: 40.9903, lng: 29.0275 };
  let havaAlindi = 0;

  /* Önce yayınla gelen kayıt gösterilir, sonra canlı değer istenir. Bir günden eski kayıt kullanılmaz. */
  async function havaYukle() {
    const kayit = durum.veri.hava;
    const kullanilir = kayit && (ONIZLEME || durum.veri.ornek || Date.now() - new Date(kayit.zaman) < 864e5);
    if (kullanilir && (!durum.hava || new Date(kayit.zaman) > new Date(durum.hava.zaman))) durum.hava = kayit;
    havaGoster();
    if (ONIZLEME || Date.now() - havaAlindi < 15 * 6e4) return;
    try {
      const y = await fetch(B.havaAdresi(HAVA_YERI));
      const yeni = y.ok && B.havaDonustur(await y.json());
      if (yeni) { durum.hava = yeni; havaAlindi = Date.now(); havaGoster(); }
    } catch { /* bağlantı yoksa eldeki kayıt kalır */ }
  }
  function havaGoster() {
    const m = $('manzara');
    if (m) m.replaceWith(manzaraKarti());
  }
  function simge(kod) {
    const kap = el('span', {});
    kap.innerHTML = window.BAN_MANZARA.simge(B.havaTuru(kod)); /* sabit çizim */
    return kap.firstChild;
  }
  function havaAc() {
    const h = durum.hava, baslik = `${HAVA_YERI.ad} hava durumu`;
    if (!h) return alert2(baslik, 'Hava durumu şu an alınamadı. Bağlantını kontrol edip biraz sonra tekrar dene.');
    const bugun = B.gun(Date.now()), ozet = B.havaOzeti(h, bugun), taze = havaTaze(h);
    const gunler = h.gunler.filter((g) => g.gun >= bugun).slice(0, 5);
    const enAz = Math.min(...gunler.map((g) => g.enDusuk)), enCok = Math.max(...gunler.map((g) => g.enYuksek));
    const yuzde = (x) => (100 * x) / Math.max(1, enCok - enAz);
    const gunAdi = (g) => (g === bugun ? 'Bugün' : uzunGun(g).split(' ').pop());
    pencereAc(baslik,
      taze ? el('div', { class: 'derece-buyuk' }, simge(h.simdi.kod), el('b', {}, `${h.simdi.sicaklik}°`),
        el('p', {}, [h.simdi.durum, h.simdi.hissedilen != null ? `hissedilen ${h.simdi.hissedilen}°` : null, h.simdi.ruzgar != null ? `rüzgâr ${h.simdi.ruzgar} km/sa` : null].filter(Boolean).join(', '))) : null,
      ozet?.ogut ? el('p', { style: 'margin-top:8px;clear:both' }, ozet.ogut) : null,
      el('ul', { class: 'gunluk' }, gunler.map((g) => el('li', {}, simge(g.kod),
        el('span', { class: 'gun-adi' }, gunAdi(g.gun), el('small', {}, [kucukHarf(g.durum), g.yagis >= 20 ? `yağış %${g.yagis}` : null].filter(Boolean).join(', '))),
        el('span', { class: 'az' }, `${g.enDusuk}°`),
        el('span', { class: 'aralik', 'aria-hidden': 'true' }, el('i', { style: `left:${yuzde(g.enDusuk - enAz)}%;right:${yuzde(enCok - g.enYuksek)}%` })),
        el('span', {}, `${g.enYuksek}°`)))),
      el('p', { class: 'alt-yazi', style: 'margin-top:10px' }, `Alındığı an: ${uzunGun(B.gun(h.zaman))} ${B.saat(h.zaman)}. `,
        h.kaynak === 'Open-Meteo' ? ['Hava verisi: ', dis('Open-Meteo.com', 'https://open-meteo.com'), ' (CC BY 4.0)'] : 'Önizleme için alınmış sabit değer.'));
  }

  /* ---------- uyarılar ---------- */
  const uygulamaAdresi = () => location.href.split(/[?#]/)[0];
  function sabahTakvimi(saat) {
    const [s, d] = saat.split(':');
    const yarin = B.gunEkle(B.gun(Date.now()), 1).replace(/-/g, '');
    const metin = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//bu-aksam-nereye//TR', 'BEGIN:VEVENT', 'UID:sabah-hatirlatma@bu-aksam-nereye',
      `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d{3}/g, '')}`, `DTSTART:${yarin}T${s}${d}00`, 'DURATION:PT15M', 'RRULE:FREQ=DAILY',
      'SUMMARY:Günaydın! Entracte’de bugün ne var?', `URL:${uygulamaAdresi()}`, `DESCRIPTION:Hava\\, gündem ve günün önerisi: ${uygulamaAdresi()}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Günaydın! Entracte’de bugün ne var?', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = el('a', { href: URL.createObjectURL(new Blob([metin], { type: 'text/calendar' })), download: 'sabah-hatirlatma.ics' });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  function googleSabah(saat) {
    const bas = B.gunEkle(B.gun(Date.now()), 1).replace(/-/g, '') + 'T' + saat.replace(':', '') + '00';
    return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: 'Günaydın! Entracte’de bugün ne var?',
      dates: `${bas}/${bas}`, ctz: 'Europe/Istanbul', recur: 'RRULE:FREQ=DAILY', details: uygulamaAdresi() });
  }
  function uyariAc() {
    const saat = el('input', { type: 'time', id: 'u-saat', value: depo.al('sabahSaati', '08:30') });
    const google = dis('Google Takvim’e ekle', googleSabah(saat.value), 'dugme');
    saat.addEventListener('input', () => { if (saat.value) { depo.yaz('sabahSaati', saat.value); google.href = googleSabah(saat.value); } });
    const izinVar = 'Notification' in window && !ONIZLEME;
    const durumYazi = el('p', { class: 'alt-yazi' }, izinVar && Notification.permission === 'granted' ? 'Açık.' : '');
    pencereAc('Uyarılar',
      el('h3', {}, 'Her sabah hatırlat'),
      el('label', { for: 'u-saat' }, 'Saat'), saat,
      el('div', { class: 'sira' }, dugme('Telefon takvimine ekle', () => sabahTakvimi(saat.value || '08:30'), 'ana'), google),
      ONIZLEME ? el('p', { class: 'alt-yazi' }, 'Önizlemede dosya indirilemez; yayında çalışır.') : null,
      el('h3', { style: 'margin-top:20px' }, 'Telefona sabah özeti ve gündem bildirimi'),
      el('p', {}, 'Her sabah hava, gündem ve etkinlik sayısı; gün içinde yeni haber çıktıkça bildirim.'),
      el('ol', {}, el('li', {}, 'Telefona ücretsiz ntfy uygulamasını kur.'), el('li', {}, '“+” ile abone ol ve sana verilen gizli konu adını yaz.')),
      el('div', { class: 'sira' }, dis('ntfy’yi tanı', 'https://ntfy.sh', 'dugme')),
      el('p', { class: 'alt-yazi', style: 'margin-top:8px' }, 'Kurulum yapılmadıysa bildirim gelmez. Saatler yaklaşıktır; gecikebilir.'),
      el('h3', { style: 'margin-top:20px' }, 'Uygulama açıkken'),
      el('p', {}, 'Yeni haber gelince alttaki Gündem düğmesinde işaret çıkar.'),
      izinVar ? el('div', { class: 'sira' }, dugme('Telefon bildirimi olarak da göster', async () => {
        const izin = await Notification.requestPermission();
        durumYazi.textContent = izin === 'granted' ? 'Açık.' : 'İzin verilmedi. Tarayıcı ayarlarından açabilirsin.';
      })) : null, durumYazi);
  }

  function haberAyariAc() {
    const kutular = HABER_KAYNAKLARI.map((ad) => {
      const k = el('input', { type: 'checkbox', id: 'hk-' + ad, checked: !durum.haberKapali.includes(ad) });
      return { ad, k, satir: el('label', { class: 'secenek', for: 'hk-' + ad }, k, ' ', ad) };
    });
    pencereAc('Haber kaynakları',
      el('p', { class: 'alt-yazi' }, 'Kapattığın kaynağın haberleri ne listede ne uyarılarda görünür.'),
      el('div', { class: 'secenekler' }, kutular.map((x) => x.satir)),
      el('div', { class: 'sira' }, dugme('Kaydet', () => {
        durum.haberKapali = kutular.filter((x) => !x.k.checked).map((x) => x.ad);
        depo.yaz('haberKapali', durum.haberKapali); pencere.close(); ciz(); ipucu('Haber kaynakları kaydedildi.');
      }, 'ana')));
  }

  /* İlk açılışta mevcut haberler görülmüş sayılır. */
  function yeniHaberler() {
    /* Çok kaynak olduğundan yalnızca acil ve İstanbul haberleri "yeni" sayılır (etiketsiz eski kayıtlar da). */
    const canli = haberListesi().filter((h) => h.kat === undefined || h.acil || h.ist);
    if (!canli.length) return [];
    const gorulen = depo.al('gorulenHaber', null);
    if (!gorulen) { depo.yaz('gorulenHaber', canli.map((h) => h.url)); return []; }
    return canli.filter((h) => !gorulen.includes(h.url));
  }
  function haberleriGorduSay() {
    const hepsi = new Set(haberListesi().map((h) => h.url).concat(depo.al('gorulenHaber', [])));
    depo.yaz('gorulenHaber', [...hepsi].slice(0, 60));
    $('gundem-rozet').hidden = true;
  }
  function canliUyari() {
    const yeni = yeniHaberler();
    $('gundem-rozet').hidden = !yeni.length;
    if (!yeni.length) return;
    if ('Notification' in window && Notification.permission === 'granted' && depo.al('bildirilen', '') !== yeni[0].url) {
      depo.yaz('bildirilen', yeni[0].url);
      navigator.serviceWorker?.getRegistration().then((r) => r?.showNotification('Gündem', { body: yeni[0].ad, icon: 'icons/icon-192.png' })).catch(() => {});
    }
  }

  /* ---------- sana göre ---------- */
  const gidilenYerler = () => [
    ...mekanlar().filter((m) => m.gittik),
    ...durum.gidilen.filter((g) => g.mekan?.ad).map((g) => ({ ...g.mekan, semt: g.mekan.semt || g.mekan.ilce }))
  ];

  function sanaGore(liste, adet) {
    const yerler = gidilenYerler();
    const sayac = {};
    for (const k of Object.values(durum.zevk)) sayac[k] = (sayac[k] || 0) + 1;
    const gorulen = new Set();
    return liste.filter((e) => !gecti(e))
      .map((e) => ({ e, ...B.oneri(e, durum.tercih, yerler, sayac, durum.sanatcilar) }))
      .filter((x) => x.puan >= 2)
      .sort((a, b) => b.puan - a.puan || new Date(a.e.baslangic) - new Date(b.e.baslangic))
      .filter(({ e }) => { const k = B.sade(e.ad); if (gorulen.has(k)) return false; gorulen.add(k); return true; })
      .slice(0, adet);
  }

  function sanaGoreBolumu(liste, adet) {
    const secilen = sanaGore(liste, adet);
    return secilen.length ? el('section', { class: 'sana' }, el('h2', {}, 'Sana göre'),
      el('ul', { class: 'liste' }, secilen.map((x) => satir(x.e, false, x.nedenler)))) : null;
  }

  function tercihAc() {
    const turler = new Set(durum.tercih.turler), ilceler = new Set(durum.tercih.ilceler);
    const secenekler = (liste, kume, ad) => el('div', { class: 'secenekler', role: 'group', 'aria-label': ad }, liste.map((x) => {
      const b = el('button', { type: 'button', class: 'cip', 'aria-pressed': String(kume.has(x)), onclick: () => {
        kume.has(x) ? kume.delete(x) : kume.add(x);
        b.setAttribute('aria-pressed', String(kume.has(x)));
      } }, x);
      return b;
    }));
    const kelime = el('input', { type: 'text', id: 't-kelime', value: durum.tercih.kelimeler.join(', '), placeholder: 'Örneğin: caz, sergi turu, sevdiğin bir sanatçı' });
    pencereAc('Tercihlerim',
      el('h3', {}, 'Sevdiğim türler'), secenekler(KATEGORILER.filter((k) => k !== 'Diğer'), turler, 'Türler'),
      el('label', { for: 't-kelime' }, 'Sevdiğim sanatçılar ya da konular (virgülle ayır)'), kelime,
      el('h3', { style: 'margin-top:16px' }, 'Gitmesi kolay ilçeler'), secenekler(ILCELER, ilceler, 'İlçeler'),
      el('div', { class: 'sira' }, dugme('Kaydet', () => {
        durum.tercih = { turler: [...turler], ilceler: [...ilceler], kelimeler: kelime.value.split(',').map((x) => x.trim()).filter(Boolean) };
        depo.yaz('tercih', durum.tercih); pencere.close(); ciz(); ipucu('Tercihlerin kaydedildi.');
      }, 'ana')));
  }

  const uzunGun = (g) => new Intl.DateTimeFormat('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(g + 'T12:00:00Z'));

  function gununListesi(g) {
    const baslayan = [], suren = [];
    for (const e of durum.veri.etkinlikler) {
      if (!uyar(e)) continue;
      const t = B.gundeMi(e, g);
      if (t === 'baslayan') baslayan.push(e); else if (t === 'suren') suren.push(e);
    }
    baslayan.sort((a, b) => new Date(a.baslangic) - new Date(b.baslangic));
    return { baslayan, suren };
  }

  /* Karşılamadaki öneri filtrelerden etkilenmez. */
  const gununListesiTum = (g) => durum.veri.etkinlikler.filter((e) => B.gundeMi(e, g) === 'baslayan');

  const DILIMLER = ['Sabah', 'Öğleden sonra', 'Akşam'];
  const ILK_ADET = 8;

  /* Günün dilimlerine ayrılmış liste. Uzun dilimler kısaltılır; aramada hepsi görünür. */
  function dilimliListe(hamListe, gunAnahtari) {
    const liste = [...hamListe].sort((a, b) => new Date(a.baslangic) - new Date(b.baslangic));
    return ['Gece', ...DILIMLER, 'Saati belli değil'].flatMap((ad) => {
      const grup = liste.filter((e) => (e.saatVar ? B.dilim(B.saat(e.baslangic)) : 'Saati belli değil') === ad);
      if (!grup.length) return [];
      const anahtar = gunAnahtari + ad;
      const gosterilen = durum.filtre.ara || durum.acik.has(anahtar) ? grup : grup.slice(0, ILK_ADET);
      return [el('h2', {}, ad), el('ul', { class: 'liste' }, gosterilen.map((e) => satir(e))),
        grup.length > gosterilen.length ? dugme(`${grup.length - gosterilen.length} etkinlik daha göster`, () => { durum.acik.add(anahtar); sonuclariCiz(); }, 'daha') : null];
    });
  }

  function sonuclariCiz() {
    const kutu = $('sonuclar');
    if (!kutu) return;
    if (durum.filtre.mekan) { kutu.replaceChildren(...sahneSonuclari()); return; }
    const bugun = B.gun(Date.now());
    const hafta = durum.sekme === 'hafta';
    const g = B.gunEkle(bugun, hafta ? durum.haftaGunu : 0);
    const { baslayan, suren } = gununListesi(g);
    const gelecek = baslayan.filter((e) => !gecti(e)), baslamis = baslayan.filter(gecti);
    const parca = [];
    if (durum.filtre.ilce || durum.filtre.mekan) parca.push(el('p', { class: 'alt-yazi' }, 'Salonu bilinmeyen etkinlikler bu süzgeçte görünmez.'));
    if (hafta) parca.push(sanaGoreBolumu(gelecek, 3));
    parca.push(...dilimliListe(gelecek, g));
    if (!gelecek.length && baslamis.length) parca.push(el('p', { class: 'bos' }, 'Bu seçimle başlamamış etkinlik kalmadı.'));
    if (baslamis.length) parca.push(el('details', {}, el('summary', {}, `Daha önce başlayanlar (${baslamis.length})`),
      el('ul', { class: 'liste' }, baslamis.map((e) => satir(e)))));
    if (suren.length) parca.push(el('h2', {}, 'Süren etkinlikler'), el('ul', { class: 'liste' }, suren.map((e) => satir(e, true))));
    if (!baslayan.length && !suren.length) parca.push(el('p', { class: 'bos' }, hafta
      ? 'Bu güne ait etkinlik görünmüyor. Başka bir gün seç ya da filtreyi kaldır.'
      : 'Bu seçimle bugün etkinlik görünmüyor. Filtreyi kaldır ya da “Hafta” bölümüne bak.'));
    const filmler = durum.veri.filmler || [];
    if (!hafta && filmler.length && (!durum.filtre.kategori || durum.filtre.kategori === 'Film')) {
      parca.push(el('h2', {}, 'Vizyondaki filmler'), el('ul', { class: 'liste' }, filmler.map((f) => el('li', { class: 'satir' },
        el('span', { class: 'saat' }, 'Film'),
        el('div', {}, el('h3', {}, f.ad)),
        dis('Seans ara', 'https://www.google.com/search?q=' + encodeURIComponent(f.ad + ' seans İstanbul'))))));
    }
    const f = durum.filtre;
    const suzulu = f.ara || f.kategori || f.yaka || f.ilce || f.mekan || f.ucretsiz;
    const yan = hafta || suzulu ? [] : [gundemKarti(), sevilenBolumu(), tercihDaveti()].filter(Boolean);
    kutu.replaceChildren(...parca.filter(Boolean));
    if (!yan.length) return;
    /* Yan kartlar ilk zaman dilimi bitince, ikinci başlıktan önce durur. */
    const ikinci = kutu.querySelectorAll(':scope > h2')[1];
    if (ikinci) ikinci.before(...yan); else kutu.append(...yan);
  }

  function filtreDegis(k, v) {
    durum.filtre[k] = v;
    depo.yaz('filtre', durum.filtre);
    if (k === 'ara') sonuclariCiz(); else ciz();
  }

  function gunSecici() {
    const bugun = B.gun(Date.now());
    return el('div', { class: 'cipler gunler', role: 'group', 'aria-label': 'Gün seç' }, [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const g = B.gunEkle(bugun, i);
      return el('button', { type: 'button', class: 'cip', id: 'gun-' + i, 'aria-pressed': String(durum.haftaGunu === i), 'aria-label': uzunGun(g),
        onclick: () => { durum.haftaGunu = i; ciz(); } },
        el('span', {}, i === 0 ? 'Bugün' : new Intl.DateTimeFormat('tr-TR', { weekday: 'short', timeZone: 'UTC' }).format(new Date(g + 'T12:00:00Z'))),
        el('b', {}, String(Number(g.slice(8)))));
    }));
  }

  /* Sahne seçici: etkinliği görünen sahneler önce (sayısıyla), sonra bilinen diğer sahneler.
     Bilinen sahneler: veriyle gelen salon listesi ve elle derlenen SAHNELER. */
  function sahneSecenekleri(ilce) {
    const bugun = B.gun(Date.now()), sayim = new Map(), ilceDe = new Map();
    for (const e of durum.veri.etkinlikler) {
      if (B.gun(e.baslangic) < bugun) continue;
      for (const ad of new Set(seanslari(e).map((s) => s.mekan?.ad).filter(Boolean))) sayim.set(ad, (sayim.get(ad) || 0) + 1);
    }
    for (const e of durum.veri.etkinlikler) for (const s of seanslari(e)) if (s.mekan?.ad && s.mekan.ilce) ilceDe.set(s.mekan.ad, s.mekan.ilce);
    for (const s of durum.veri.salonlar || []) if (s?.ad && s.ilce && !ilceDe.has(s.ad)) ilceDe.set(s.ad, s.ilce);
    for (const [ad, i] of SAHNELER) if (!ilceDe.has(ad)) ilceDe.set(ad, i);
    const tumAdlar = [...new Set([...sayim.keys(), ...(durum.veri.salonlar || []).map((s) => s?.ad), ...SAHNELER.map((x) => x[0])].filter(Boolean))]
      .filter((ad) => !ilce || !ilceDe.get(ad) || B.sade(ilceDe.get(ad)) === B.sade(ilce));
    const sirali = (l) => l.sort((a, b) => a.localeCompare(b, 'tr'));
    const var_ = tumAdlar.filter((ad) => sayim.get(ad)).sort((a, b) => sayim.get(b) - sayim.get(a) || a.localeCompare(b, 'tr'));
    return { sayim, var_, diger: sirali(tumAdlar.filter((ad) => !sayim.get(ad))), tum: tumAdlar };
  }
  function sahneSecici(deger, { sayim, var_, diger }) {
    const s = el('select', { id: 'mekan', 'aria-label': 'Sahne ve mekân', onchange: (o) => filtreDegis('mekan', o.target.value) },
      el('option', { value: '' }, 'Tüm sahne ve arenalar'),
      var_.length ? el('optgroup', { label: 'Etkinliği görünenler' }, var_.map((ad) => el('option', { value: ad }, `${ad} (${sayim.get(ad)})`))) : null,
      diger.length ? el('optgroup', { label: 'Listedeki diğer sahneler' }, diger.map((ad) => el('option', { value: ad }, ad))) : null);
    s.value = deger;
    return s;
  }
  /* Bir sahne seçilince gün sekmesine bakılmaz: önümüzdeki günlerin hepsi gün gün listelenir. */
  function sahneSonuclari() {
    const f = durum.filtre, bugun = B.gun(Date.now()), parca = [];
    let toplam = 0;
    for (let i = 0; i < 8; i++) {
      const g = B.gunEkle(bugun, i), liste = gununListesi(g).baslayan.filter((e) => !gecti(e));
      if (!liste.length) continue;
      toplam += liste.length;
      parca.push(el('h2', {}, i === 0 ? 'Bugün' : uzunGun(g)), el('ul', { class: 'liste' }, liste.map((e) => satir(e))));
    }
    const suren = gununListesi(bugun).suren;
    if (suren.length) parca.push(el('h2', {}, 'Süren etkinlikler'), el('ul', { class: 'liste' }, suren.map((e) => satir(e, true))));
    const ara = (ek) => 'https://www.google.com/search?q=' + encodeURIComponent(`${ek}${f.mekan}`);
    const baslik = el('p', { class: 'alt-yazi' }, `${f.mekan}: önümüzdeki 8 günde listede görünenler. Salonu bilinmeyen etkinlikler burada çıkmaz.`);
    const kaldir = el('div', { class: 'sira' }, dugme('Sahne seçimini kaldır', () => filtreDegis('mekan', ''), 'hayalet'));
    if (!toplam && !suren.length) return [baslik,
      el('p', { class: 'bos' }, `${f.mekan} için bu listede etkinlik görünmüyor. Liste her etkinliği kapsamıyor.`),
      el('div', { class: 'sira' }, dis('Programına bak', ara('') + ' etkinlik programı', 'dugme'), dis('Biletix’te ara', ara('site:biletix.com '), 'dugme'), dis('Passo’da ara', ara('site:passo.com.tr '), 'dugme')),
      kaldir];
    return [baslik, ...parca, kaldir];
  }

  function etkinlikGorunumu() {
    const f = durum.filtre;
    const hafta = durum.sekme === 'hafta';
    const sirala = (liste) => [...new Set(liste.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
    /* Kaynakta ilçe bilgisi varsa 39 ilçenin hepsi seçilebilir. */
    const ilceVar = durum.veri.etkinlikler.some((e) => e.mekan?.ilce);
    const ilceler = ilceVar ? sirala([...ILCELER, ...durum.veri.etkinlikler.map((e) => e.mekan?.ilce)
      .filter((x) => x && !ILCELER.some((i) => B.sade(i) === B.sade(x)))]) : [];
    if (f.ilce && !ilceler.includes(f.ilce)) f.ilce = '';
    const sahneBilgisi = sahneSecenekleri(f.ilce);
    if (f.mekan && !sahneBilgisi.tum.includes(f.mekan)) f.mekan = '';
    /* Kaynakta bulunmayan bilgiye ait filtre gösterilmez ve uygulanmaz. */
    const yakaVar = durum.veri.etkinlikler.some((e) => B.yaka(e.mekan?.lat, e.mekan?.lng));
    const ucretVar = durum.veri.etkinlikler.some((e) => e.ucretsiz === true);
    if (!yakaVar) f.yaka = '';
    if (!ucretVar) f.ucretsiz = false;
    /* Yalnızca seçili günde karşılığı olan türler gösterilir. */
    const gunu = B.gunEkle(B.gun(Date.now()), hafta ? durum.haftaGunu : 0);
    const eldeki = new Set(durum.veri.etkinlikler.filter((e) => B.gundeMi(e, gunu)).map((e) => e.kategori));
    const cip = (metin, basili, fn) => el('button', { type: 'button', class: 'cip', 'aria-pressed': String(basili), onclick: fn }, metin);
    const secim = (id, ad, deger, secenekler) => {
      const s = el('select', { id, 'aria-label': ad, onchange: (o) => filtreDegis(id, o.target.value) },
        el('option', { value: '' }, ad), secenekler.map((x) => el('option', { value: x }, x)));
      s.value = deger;
      return s;
    };
    const ek = [
      yakaVar && secim('yaka', 'İki yaka', f.yaka, ['Anadolu', 'Avrupa']),
      ilceler.length > 0 && secim('ilce', 'Tüm ilçeler', f.ilce, ilceler),
      sahneBilgisi.tum.length > 0 && sahneSecici(f.mekan, sahneBilgisi),
      ucretVar && cip('Ücretsiz', f.ucretsiz, () => filtreDegis('ucretsiz', !f.ucretsiz))].filter(Boolean);
    return [
      f.mekan ? el('h2', {}, f.mekan) : hafta ? gunSecici() : el('h2', {}, 'Bugün ne var?'),
      el('div', { class: 'cipler', role: 'group', 'aria-label': 'Tür' },
        cip('Hepsi', !f.kategori, () => filtreDegis('kategori', '')),
        KATEGORILER.filter((k) => eldeki.has(k) || f.kategori === k).map((k) => cip(k, f.kategori === k, () => filtreDegis('kategori', f.kategori === k ? '' : k)))),
      el('input', { type: 'search', id: 'ara', placeholder: 'Etkinlik ya da mekân ara', 'aria-label': 'Ara', value: f.ara, oninput: (o) => filtreDegis('ara', o.target.value) }),
      ek.length ? el('div', { class: 'sira' }, ek) : null,
      el('div', { id: 'sonuclar' })
    ];
  }

  /* ---------- detay ve yakında ne yenir ---------- */
  function takvimUrl(e) {
    const z = (d) => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, '');
    const bas = new Date(e.baslangic);
    return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({
      action: 'TEMPLATE', text: e.ad, dates: `${z(bas)}/${z(+bas + 2 * 36e5)}`, location: tamAdres(e.mekan) });
  }
  const tamAdres = (m) => [m?.ad, m?.adres, m?.semt, m?.ilce, 'İstanbul'].filter(Boolean).join(', ');

  /* Telefonun kendi takvimi (Apple Takvim vb.) için .ics dosyası. Saati belli olmayan, tüm gün olarak yazılır. */
  function icsIndir(...liste) {
    const z = (d) => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, '');
    const k = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
    const olay = (e) => {
      const bas = new Date(e.baslangic), gunu = B.gun(bas).replace(/-/g, '');
      return ['BEGIN:VEVENT', `UID:${e.id}@bu-aksam-nereye`, `DTSTAMP:${z(Date.now())}`,
        e.saatVar ? `DTSTART:${z(bas)}` : `DTSTART;VALUE=DATE:${gunu}`,
        e.saatVar ? `DTEND:${z(e.bitis || +bas + 2 * 36e5)}` : null,
        `SUMMARY:${k(e.ad)}`, `LOCATION:${k(tamAdres(e.mekan))}`, e.url ? `URL:${e.url}` : null, 'END:VEVENT'];
    };
    const metin = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//bu-aksam-nereye//TR', ...liste.flatMap(olay), 'END:VCALENDAR'].filter(Boolean).join('\r\n');
    icsDosya(metin, liste.length > 1 ? 'kaydettiklerim.ics' : 'etkinlik.ics');
  }
  function icsDosya(metin, ad) {
    const a = el('a', { href: URL.createObjectURL(new Blob([metin], { type: 'text/calendar' })), download: ad });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  /* Bilet için hatırlatıcı: kullanıcı gün ve saat seçer, telefon takvimine uyarılı kısa bir olay eklenir. */
  function hatirlatAc(e) {
    const bugun = B.gun(Date.now()), olay = B.gun(e.baslangic);
    const gunGirdi = el('input', { type: 'date', id: 'h-gun', value: B.gunEkle(bugun, 1) <= olay ? B.gunEkle(bugun, 1) : bugun, min: bugun, max: olay });
    const saatGirdi = el('input', { type: 'time', id: 'h-saat', value: '12:00' });
    const sonuc = el('p', { class: 'alt-yazi', role: 'status' });
    pencereAc('Bilet almayı hatırlat', el('p', {}, e.ad),
      el('label', { for: 'h-gun' }, 'Gün'), gunGirdi, el('label', { for: 'h-saat' }, 'Saat'), saatGirdi,
      el('div', { class: 'sira' }, dugme('Telefon takvimine ekle', () => {
        const metin = gunGirdi.value >= bugun && gunGirdi.value <= olay ? B.hatirlatmaIcs(e, gunGirdi.value, saatGirdi.value, Date.now()) : null;
        if (!metin) { sonuc.textContent = `${uzunGun(bugun)} ile ${uzunGun(olay)} arasında bir gün ve saat seç.`; return; }
        icsDosya(metin, 'bilet-hatirlatma.ics');
        sonuc.textContent = ONIZLEME ? 'Önizlemede dosya indirilemez.' : 'Takvim dosyası hazırlandı; açınca hatırlatma eklenir.';
      }, 'ana genis')), sonuc,
      el('p', { class: 'alt-yazi' }, 'Satın almadan önce biletin iade ve hizmet bedeli koşullarını oku.'));
  }

  /* "Eve dönüyorum" mesajı: telefonun paylaşım menüsü ya da WhatsApp açılır; konum gönderilmez, yalnızca mekân bağlantısı. */
  function donusMesaji(e) {
    const metin = ['Etkinlik bitti, eve dönüyorum.', e.ad, yerYazi(e.mekan), 'Haritada: ' + haritaAra(tamAdres(e.mekan))].filter(Boolean).join('\n');
    if (navigator.share) navigator.share({ text: metin }).catch(() => {});
    else window.open('https://wa.me/?text=' + encodeURIComponent(metin), '_blank', 'noopener');
  }

  function paylasMetni(e) {
    return ['Buna gidelim mi?', e.ad, tarihYazi(e),
      yerYazi(e.mekan), B.guvenliUrl(e.url) || B.guvenliUrl(e.biletUrl)].filter(Boolean).join('\n');
  }

  /* Detaydaki eylemler amaca göre gruplanır. */
  function uygulamalar(e) {
    const m = e.mekan || {};
    const yerVar = !!(m.ad || m.adres) && m.ad !== 'Çevrim içi';
    const hedef = Number.isFinite(m.lat) ? `${m.lat},${m.lng}` : tamAdres(m);
    const konu = e.ad.split(/\s[-–|:]\s/)[0];
    const sanatci = dinlenen(e);
    const grup = (ad, ...ogeler) => el('div', { class: 'eylem' }, el('h3', {}, ad), el('div', { class: 'sira' }, ogeler));
    const spOge = sanatci?.spotify && B.spotifyOge('https://open.spotify.com/artist/' + sanatci.spotify);
    const oynatici = el('div', { class: 'oynatici' });
    return el('div', { class: 'uygulamalar' },
      grup('Birlikte gidelim', dugme('Davet kartı hazırla', () => davetAc(e)),
        dis('WhatsApp’tan yaz', 'https://wa.me/?text=' + encodeURIComponent(paylasMetni(e)), 'dugme')),
      grup('Takvime ekle', dis('Google Takvim', takvimUrl(e), 'dugme'), dugme('Telefon takvimi', () => { icsIndir(e); ipucu(ONIZLEME ? 'Önizlemede dosya indirilemez.' : 'Takvim dosyası indirildi.'); }),
        e.ucretsiz !== true && B.gun(e.baslangic) > B.gun(Date.now()) ? dugme('Bilet için hatırlat', () => hatirlatAc(e)) : null),
      yerVar ? grup('Yol tarifi', dis('Google Haritalar', 'https://www.google.com/maps/dir/?' + new URLSearchParams({ api: '1', destination: tamAdres(m) }), 'dugme'),
        dis('Apple Haritalar', 'https://maps.apple.com/?' + new URLSearchParams({ daddr: hedef }), 'dugme')) : null,
      yerVar ? grup('Eve dönüş', dis('Buradan eve (toplu taşıma)', 'https://www.google.com/maps/dir/?' + new URLSearchParams({ api: '1', origin: tamAdres(m), travelmode: 'transit' }), 'dugme'),
        dugme('Yakınıma haber ver', () => donusMesaji(e)),
        e.saatVar && Number(B.saat(e.baslangic).slice(0, 2)) >= 19 ? dis('Son sefer saatleri', 'https://www.google.com/search?q=' + encodeURIComponent('İstanbul gece metro marmaray vapur son sefer saati'), 'dugme') : null) : null,
      e.kategori === 'Konser' || sanatci ? grup('Önce dinle', dis(sanatci ? `Spotify’da ${sanatci.ad}` : 'Spotify’da ara',
        spotifyAra(sanatci ? sanatci.ad : konu), 'dugme'),
        spOge ? dugme('Burada dinle', () => oynatici.replaceChildren(...(oynatici.childElementCount ? [] : [spotifyGomme(spOge, sanatci.ad + ' (Spotify)')])), 'hayalet') : null) : null,
      spOge ? oynatici : null,
      yerVar && m.ad ? grup('Mekân erişimi', dis('Erişim bilgisini ara', 'https://www.google.com/search?q=' + encodeURIComponent(`${m.ad} ${m.ilce || ''} engelli erişimi asansör rampa`), 'dugme')) : null,
      e.kategori === 'Film' ? grup('Filme bak', dis('Letterboxd’da ara', 'https://letterboxd.com/search/' + encodeURIComponent(konu) + '/', 'dugme')) : null);
  }

  /* Bilet: kaynak bağlantı verdiyse doğrudan; vermediyse etkinlik sayfası ve satıcıda arama. */
  function biletBolumu(e) {
    const bilet = B.guvenliUrl(e.biletUrl), sayfa = B.guvenliUrl(e.url), m = e.mekan || {};
    if (!bilet && !sayfa && durum.veri.ornek)
      return el('div', { class: 'bilet' }, el('button', { type: 'button', class: 'dugme genis', disabled: true }, 'Örnekte bilet bağlantısı yok'));
    const alan = (u) => new URL(u).hostname.replace(/^www\./, '');
    const ucretsiz = e.ucretsiz === true;
    if (bilet) return el('div', { class: 'bilet' }, dis(ucretsiz ? 'Kayıt sayfasını aç' : 'Bilet al', bilet, 'dugme ana genis'),
      el('p', { class: 'alt-yazi' }, `${alan(bilet)} açılır. ${ucretsiz ? 'Ayrıntıları orada gör.' : 'Fiyatı ve yer durumunu orada gör; satın almadan önce iade ve hizmet bedeli koşullarını oku.'}`),
      sayfa && sayfa !== bilet ? el('div', { class: 'sira' }, dis('Etkinlik sayfası', sayfa, 'dugme')) : null);
    const yerEksik = !(m.ad || m.ilce || m.semt);
    const yerAra = yerEksik ? dis('Salon ve fiyatı ara', 'https://www.google.com/search?q=' + encodeURIComponent(`${B.aramaAdi(e.ad)} İstanbul ${uzunGun(B.gun(e.baslangic))} bilet salon`), 'dugme') : null;
    const eksikler = [yerEksik ? 'salon' : null, e.ucretsiz == null ? 'fiyat' : null].filter(Boolean);
    const eksik = eksikler.length ? `${eksikler.join(', ')} ve bilet bağlantısı` : 'bilet bağlantısı';
    return el('div', { class: 'bilet' }, sayfa ? dis('Etkinlik sayfası', sayfa, 'dugme ana genis') : null,
      ucretsiz ? [el('p', { class: 'alt-yazi' }, sayfa ? 'Ücretsiz etkinlik. Ayrıntı için etkinlik sayfasına bak.' : 'Ücretsiz etkinlik. Bu listede bağlantı yok.'), yerAra ? el('div', { class: 'sira' }, yerAra) : null] : [
        el('div', { class: 'ikili' }, B.biletAramalari(e.ad).map((a) => dis(`${a.satici}’${a.satici === 'Passo' ? 'da' : 'te'} ara`, a.url, 'dugme')), yerAra),
        el('p', { class: 'alt-yazi' }, `Bu listede ${eksik} yok. Aramalar Google’da açılır; etkinlik orada satılmıyor olabilir.`)]);
  }

  /* ---------- davet kartı: hikâye boyutunda (1080×1920) görsel ---------- */
  /* Manzara çiziminin renkleri sayfadan geldiği için görsele çevirmeden önce çizimin içine yazılır. */
  async function manzaraResmi(tur, evre) {
    const kap = el('div', { class: `manzara tur-${tur} evre-${evre}`, style: 'position:fixed;left:-2000px;top:0;width:360px;height:320px' });
    kap.innerHTML = window.BAN_MANZARA.manzara(tur, evre); /* sabit çizim */
    document.body.append(kap);
    try {
      const svg = kap.querySelector('svg');
      /* Yağmur ve kar çizimi görselin ortasında kesildiği için karta alınmaz. */
      svg.querySelectorAll('.damla, .tane').forEach((n) => n.remove());
      svg.querySelectorAll('*').forEach((n) => { n.style.animation = 'none'; });
      svg.querySelectorAll('*').forEach((n) => {
        const s = getComputedStyle(n);
        for (const k of ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'opacity', 'transform']) {
          const v = s.getPropertyValue(k);
          if (v && !(k === 'transform' && v === 'none')) n.style.setProperty(k, v);
        }
      });
      svg.setAttribute('width', '1080'); svg.setAttribute('height', '960'); svg.removeAttribute('style');
      const resim = new Image();
      resim.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
      await resim.decode();
      const s = getComputedStyle(kap), r = (ad) => s.getPropertyValue(ad).trim();
      return { resim, gok1: r('--gok-1'), gok2: r('--gok-2'), yazi: r('--yazi') };
    } finally { kap.remove(); }
  }

  /* Uzun adı satırlara böler; sığmayan kısım "…" ile kısalır. */
  function satirlara(c, metin, en, enCok) {
    const satirlar = [''];
    for (const kelime of String(metin).split(/\s+/)) {
      const son = satirlar[satirlar.length - 1], deneme = (son + ' ' + kelime).trim();
      if (c.measureText(deneme).width <= en || !son) satirlar[satirlar.length - 1] = deneme; else satirlar.push(kelime);
    }
    if (satirlar.length > enCok) { satirlar.length = enCok; satirlar[enCok - 1] += '…'; }
    return satirlar.map((x) => { let y = x; while (c.measureText(y).width > en && y.length > 2) y = y.slice(0, -2) + '…'; return y; });
  }

  async function davetGorseli(e) {
    const g = durum.hava?.gunler?.find((x) => x.gun === B.gun(e.baslangic));
    const evre = B.gunEvresi(e.saatVar ? e.baslangic : B.gun(e.baslangic) + 'T14:00:00+03:00');
    const m = await manzaraResmi(g ? B.havaTuru(g.kod) : 'parcali', evre);
    await Promise.all(['700 100px "Kadikoy Baslik"', '600 64px Outfit', '400 48px Outfit'].map((f) => document.fonts.load(f).catch(() => {})));
    const tuval = el('canvas', { width: 1080, height: 1920 }), c = tuval.getContext('2d');
    const gok = c.createLinearGradient(0, 0, 0, 1700);
    gok.addColorStop(0, m.gok1); gok.addColorStop(1, m.gok2);
    c.fillStyle = gok; c.fillRect(0, 0, 1080, 1920);
    c.drawImage(m.resim, 0, 960, 1080, 960);
    c.fillStyle = m.yazi; c.textBaseline = 'alphabetic';
    /* Hikâyelerde üst ve alt kenar uygulama düğmelerinin altında kalır; yazılar bu payların içinde. */
    c.font = '700 44px "Kadikoy Baslik", sans-serif'; c.fillText('Entracte', 80, 300);
    c.font = '700 136px "Kadikoy Baslik", sans-serif'; c.fillText('Gidelim mi?', 80, 460);
    c.font = '600 72px Outfit, sans-serif';
    let y = 600;
    for (const s of satirlara(c, e.ad, 920, 4)) { c.fillText(s, 80, y); y += 86; }
    c.font = '700 54px "Kadikoy Baslik", sans-serif';
    c.fillText(tarihYazi(e), 80, y + 36, 920);
    if (yerYazi(e.mekan)) { c.font = '400 46px Outfit, sans-serif'; c.fillText(satirlara(c, yerYazi(e.mekan), 920, 1)[0], 80, y + 106); }
    return new Promise((tamam, olmadi) => tuval.toBlob((b) => (b ? tamam(b) : olmadi(new Error('görsel yok'))), 'image/png'));
  }

  let davetAdresi = null;
  async function davetAc(e) {
    const geri = dugme('Etkinliğe dön', () => detay(e), 'hayalet');
    pencereAc('Davet kartı', el('p', { class: 'alt-yazi', style: 'margin-top:10px' }, 'Hazırlanıyor…'), geri);
    let blob;
    try { blob = await davetGorseli(e); }
    catch { return pencereAc('Davet kartı', el('p', { class: 'durum' }, 'Görsel bu cihazda hazırlanamadı. “WhatsApp’tan yaz” ile metin olarak gönderebilirsin.'), geri); }
    if (!pencere.open || $('pencere-baslik').textContent !== 'Davet kartı') return; /* bu arada kapatıldıysa */
    /* data: adresi önizlemede ve basılı tutup kaydetmede de çalışır. */
    davetAdresi = await new Promise((tamam) => { const o = new FileReader(); o.onload = () => tamam(o.result); o.readAsDataURL(blob); });
    const dosya = new File([blob], 'davet.png', { type: 'image/png' });
    const gonderilir = !!navigator.canShare?.({ files: [dosya] });
    pencereAc('Davet kartı',
      el('img', { class: 'davet-gorsel', src: davetAdresi, alt: `Davet kartı: Gidelim mi? ${e.ad}` }),
      el('div', { class: 'sira' },
        gonderilir ? dugme('Görseli gönder', () => navigator.share({ files: [dosya], text: paylasMetni(e) })
          .catch((h) => { if (h.name !== 'AbortError') ipucu('Gönderilemedi. Görsele basılı tutup kaydet.'); }), 'ana') : null,
        ONIZLEME ? null : el('a', { class: 'dugme' + (gonderilir ? '' : ' ana'), href: davetAdresi, download: 'davet.png' }, 'Görseli indir'),
        geri),
      el('p', { class: 'alt-yazi', style: 'margin-top:8px' }, 'İstersen görsele basılı tutup kaydet; hikâye boyutundadır.'));
  }

  function bilgiKutusu(e) {
    const m = e.mekan || {};
    const satirlar = [
      ['Yer', m.ad ? (m.kaynak === 'duyuru' ? `${m.ad} (duyuru metninden; gitmeden kontrol et)` : m.ad) : (m.adres ? null : 'Listede yok. Etkinliğin sayfasında yer bilgisi olabilir.')], ['Adres', m.adres], ['Semt', m.semt], ['İlçe / il', [m.ilce, m.il].filter(Boolean).join(', ')],
      ['Fiyat', e.ucretsiz === true ? 'Ücretsiz' : e.ucretsiz === false ? 'Ücretli. Tutar bilet sayfasında.' : null]
    ].filter(([, v]) => v);
    return satirlar.length ? el('dl', { class: 'bilgi' }, satirlar.map(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])) : null;
  }

  function gittikDugmesi(e) {
    const var_ = () => gittikMi(e);
    const b = dugme(var_() ? '✓ Gittik' : 'Buna gittik', () => {
      durum.gidilen = var_() ? durum.gidilen.filter((g) => !kimlikler(e).includes(g.id))
        : durum.gidilen.concat({ id: e.id, ad: e.ad, kategori: e.kategori, baslangic: e.baslangic, mekan: { ...e.mekan } });
      depo.yaz('gidilen', durum.gidilen); zevkYaz(e);
      b.textContent = var_() ? '✓ Gittik' : 'Buna gittik';
      sonuclariCiz();
      ipucu(var_() ? 'Gittiğimiz etkinliklere eklendi.' : 'Gidilenlerden çıkarıldı.');
    }, 'hayalet');
    return b;
  }
  const haritaAra = (sorgu) => 'https://www.google.com/maps/search/?' + new URLSearchParams({ api: '1', query: sorgu });

  /* secilen: birden çok seansı olan etkinlikte dokunulan saat. */
  function detay(ana, donus, secilen) {
    const e = secilen ? seansGorunumu(ana, secilen) : ana;
    const m = e.mekan || {};
    const yer = [m.ad, m.semt, m.ilce, 'İstanbul'].filter(Boolean).join(' ');
    const yerBilinir = !!(m.ad || m.semt || m.ilce) && m.ad !== 'Çevrim içi';
    const sanatci = dinlenen(e);
    const yakin = mekanlar()
      .map((x) => ({ m: x, km: B.mesafeKm(m, x) }))
      .filter(({ m: x, km }) => km != null ? km <= 1.5 : (x.semt && [m.semt, m.ilce].some((b) => b && B.sade(b) === B.sade(x.semt))))
      .sort((a, b) => Number(!!b.m.gittik) - Number(!!a.m.gittik) || (a.km ?? 9) - (b.km ?? 9));
    const canli = el('div', {});
    const ayni = (a, b) => a.baslangic === b.baslangic && (a.mekan?.ad || '') === (b.mekan?.ad || '');
    const seans = seanslari(ana).filter((s, i, hepsi) => s.saatVar && hepsi.findIndex((x) => ayni(x, s)) === i);
    const salonFarkli = new Set(seans.map((s) => s.mekan?.ad || '')).size > 1;
    pencereAc(e.ad,
      donus ? dugme('Kaydettiklerime dön', donus, 'metin-dugme') : null,
      el('p', {}, `${tarihYazi(e)} · ${e.kategori}`),
      seans.length > 1 ? el('div', { class: 'secenekler', role: 'group', 'aria-label': 'Aynı günün seansları' }, seans.map((s) =>
        el('button', { type: 'button', class: 'cip', 'aria-pressed': String(ayni(s, e)), onclick: () => detay(ana, donus, s) },
          B.saat(s.baslangic) + (salonFarkli && s.mekan?.ad ? ' ' + s.mekan.ad : '')))) : null,
      el('div', { class: 'sira' }, kaydetDugmesi(e, true, !!secilen)),
      afis(e) ? afisResmi(e, { class: 'afis' }) : null,
      sanatci ? el('p', { class: 'neden' }, dinlemeYazi(e, sanatci)) : null,
      bilgiKutusu(e),
      biletBolumu(e),
      uygulamalar(e),
      el('div', { class: 'sira' }, gittikDugmesi(e)),
      el('p', { class: 'alt-yazi', style: 'margin-top:8px' }, 'Kaynak: ' + (e.kaynaklar || [e.kaynak]).join(', ')),
      el('h2', {}, 'Yakınında ne yenir?'),
      yerBilinir ? [
        yakin.length ? yakin.map(({ m: x, km }) => mekanKarti(x, km)) : el('p', { class: 'alt-yazi' }, 'Listemizde bu civarda bir yer yok.'),
        el('div', { class: 'sira' },
          aramaBaglantilari(yer),
          C.googleMapsKey && Number.isFinite(m.lat) && dugme('Çevreyi burada göster', () => cevre(m, canli))),
        canli
      ] : semtSor());
  }

  const aramaBaglantilari = (yer) => ['Restoran', 'Bar', 'Bistro'].map((t) => dis(`${t} ara`, haritaAra(`${t} yakınında ${yer}`), 'dugme'));

  function semtSor() {
    const sonuc = el('div', {});
    const goster = (deger) => {
      const s = B.sade(deger);
      if (!s) return sonuc.replaceChildren();
      const bizim = mekanlar().filter((m) => B.sade(m.semt) === s);
      sonuc.replaceChildren(...(bizim.length ? bizim.map((m) => mekanKarti(m)) : [el('p', { class: 'alt-yazi' }, 'Listemizde bu semtte bir yer yok.')]),
        el('div', { class: 'sira' }, aramaBaglantilari(deger.trim() + ' İstanbul')));
    };
    return [el('p', { class: 'alt-yazi' }, 'Semti yaz, yakındaki yerlere bakalım.'),
      el('label', { for: 'semt-sor' }, 'Semt'),
      el('input', { type: 'text', id: 'semt-sor', placeholder: 'Örneğin Moda', oninput: (o) => goster(o.target.value) }), sonuc];
  }

  /* ---------- Google (yalnızca anahtar varsa). Google verisi saklanmaz. ---------- */
  let googleSozu;
  function google_() {
    if (!googleSozu) googleSozu = new Promise((tamam, hata) => {
      window.__banHarita = () => tamam(window.google);
      window.gm_authFailure = () => $('durum') && ($('durum').hidden = false, $('durum').textContent = 'Google anahtarı reddedildi. Kısıtlamaları ve faturalandırmayı kontrol et.');
      const s = el('script', { src: 'https://maps.googleapis.com/maps/api/js?' + new URLSearchParams({ key: C.googleMapsKey, loading: 'async', callback: '__banHarita', language: 'tr', region: 'TR' }) });
      s.onerror = () => { googleSozu = null; s.remove(); hata(new Error('yüklenemedi')); };
      document.head.append(s);
    });
    return googleSozu;
  }

  async function cevre(merkez, kutu) {
    kutu.replaceChildren(el('p', {}, 'Yakındaki yerler aranıyor…'));
    try {
      const g = await google_();
      const [{ Map: Harita }, { AdvancedMarkerElement }, { Place, SearchNearbyRankPreference }] =
        await Promise.all(['maps', 'marker', 'places'].map((k) => g.maps.importLibrary(k)));
      const konum = { lat: merkez.lat, lng: merkez.lng };
      const { places } = await Place.searchNearby({
        fields: ['id', 'displayName', 'location', 'businessStatus', 'googleMapsURI', 'attributions'],
        locationRestriction: { center: konum, radius: 700 },
        includedTypes: ['restaurant', 'bar', 'cafe'], maxResultCount: 20,
        rankPreference: SearchNearbyRankPreference.DISTANCE });
      const acik = places.filter((p) => !p.businessStatus || p.businessStatus === 'OPERATIONAL');
      const tuval = el('div', { class: 'harita' });
      kutu.replaceChildren(tuval, el('p', { class: 'alt-yazi' }, acik.length ? 'Sonuçlar: Google Maps' : 'Bu civarda sonuç çıkmadı.'),
        el('ul', { class: 'liste' }, acik.map((p) => el('li', { class: 'kart' },
          el('h3', {}, p.displayName),
          el('div', { class: 'sira' }, B.guvenliUrl(p.googleMapsURI) && dis('Google Haritalar’da aç', p.googleMapsURI),
            dugme('Listemize ekle', () => mekanFormu({ placeId: p.id }), 'hayalet')),
          (p.attributions || []).map((a) => el('p', { class: 'alt-yazi' }, a.provider || ''))))));
      const harita = new Harita(tuval, { center: konum, zoom: 16, mapId: C.haritaId || 'DEMO_MAP_ID' });
      for (const p of acik) new AdvancedMarkerElement({ map: harita, position: p.location, title: p.displayName });
    } catch (h) {
      console.error(h);
      kutu.replaceChildren(el('p', { class: 'durum' }, 'Google sonuçları alınamadı. Yukarıdaki arama bağlantıları çalışır.'));
    }
  }

  async function bizimHarita(liste, kutu) {
    try {
      const g = await google_();
      const [{ Map: Harita }, { AdvancedMarkerElement, PinElement }] = await Promise.all(['maps', 'marker'].map((k) => g.maps.importLibrary(k)));
      const tuval = el('div', { class: 'harita' });
      kutu.replaceChildren(tuval, el('p', { class: 'alt-yazi' }, 'Renkli iğne: gittik. Beyaz: gideceğiz.'));
      const harita = new Harita(tuval, { center: { lat: 41.015, lng: 29.0 }, zoom: 11, mapId: C.haritaId || 'DEMO_MAP_ID' });
      const renk = (ad) => getComputedStyle(document.documentElement).getPropertyValue(ad).trim();
      for (const m of liste) {
        const igne = new PinElement({ background: m.gittik ? renk('--cerceve') : '#ffffff', borderColor: renk('--sekme'), glyphColor: renk('--sekme') });
        const im = new AdvancedMarkerElement({ map: harita, position: { lat: m.lat, lng: m.lng }, title: m.ad, content: igne.element, gmpClickable: true });
        im.addListener('click', () => mekanFormu(m));
      }
    } catch { kutu.replaceChildren(el('p', { class: 'durum' }, 'Harita yüklenemedi.')); }
  }

  /* ---------- mekânlar ---------- */
  function mekanKarti(m, km) {
    const ig = String(m.instagram || '').replace(/^.*instagram\.com\//, '').replace(/^@/, '').split(/[/?]/)[0];
    const son = durum.veri.instagram?.[ig];
    const harita = B.guvenliUrl(m.harita) || (haritaAra(`${m.ad} ${m.semt || ''} İstanbul`) + (m.placeId ? '&query_place_id=' + encodeURIComponent(m.placeId) : ''));
    return el('div', { class: 'kart' },
      el('h3', {}, m.ad),
      el('p', { class: 'alt-yazi' }, [m.tur, m.semt, km != null ? `yaklaşık ${Math.round(km * 1000 / 50) * 50} m` : null, m.gittik ? 'Gittik' : 'Gideceğiz'].filter(Boolean).join(' · ')),
      m.ye && el('p', { class: 'ye' }, m.ye),
      m.not && el('p', {}, m.not),
      son && B.guvenliUrl(son.url) && el('p', { class: 'alt-yazi' }, 'Son paylaşım: ', dis((son.metin || 'Instagram’da gör').slice(0, 90), son.url)),
      el('div', { class: 'sira' }, dis('Harita', harita), /^[\w.]{1,30}$/.test(ig) && dis('Instagram', `https://www.instagram.com/${ig}/`),
        dugme('Düzenle', () => mekanFormu(m), 'hayalet')));
  }

  function mekanFormu(m = {}) {
    let konum = Number.isFinite(m.lat) ? { lat: m.lat, lng: m.lng } : {};
    const alan = (id, ad, deger, ek) => [el('label', { for: 'm-' + id }, ad), el('input', { type: 'text', id: 'm-' + id, value: deger || '', ...ek })];
    const tur = el('select', { id: 'm-tur' }, ['Bar', 'Restoran', 'Bistro', 'Meyhane', 'Kafe', 'Diğer'].map((t) => el('option', {}, t)));
    tur.value = m.tur || 'Bar';
    const gittik = el('input', { type: 'checkbox', id: 'm-gittik', checked: !!m.gittik });
    const konumYazi = el('span', { class: 'alt-yazi' }, konum.lat ? 'Konum kayıtlı' : 'Konum yok');
    const form = el('form', { onsubmit: (o) => {
      o.preventDefault();
      const v = (id) => $('m-' + id).value.trim();
      if (!v('ad')) return $('m-ad').focus();
      mekanKaydet({ ...m, ...konum, id: m.id || 'm-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        ad: v('ad'), semt: v('semt'), tur: tur.value, ye: v('ye'), not: v('not'), instagram: v('instagram'), harita: v('harita'), gittik: gittik.checked });
      pencere.close();
      durum.sekme = 'mekanlar';
      ciz();
    } },
      alan('ad', 'Mekânın adı', m.ad, { required: true }),
      alan('semt', 'Semt', m.semt), el('label', { for: 'm-tur' }, 'Tür'), tur,
      alan('ye', 'Burada ne yenir, ne içilir?', m.ye), alan('not', 'Notumuz', m.not),
      alan('instagram', 'Instagram kullanıcı adı', m.instagram), alan('harita', 'Google Haritalar bağlantısı', m.harita),
      el('label', { class: 'onay' }, gittik, 'Gittik'),
      el('div', { class: 'sira' }, dugme('Şu an buradayım, konumu ekle', () => {
        if (!navigator.geolocation) return (konumYazi.textContent = 'Bu cihaz konum vermiyor.');
        konumYazi.textContent = 'Konum alınıyor…';
        navigator.geolocation.getCurrentPosition(
          (p) => { konum = { lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5) }; konumYazi.textContent = 'Konum eklendi'; },
          () => { konumYazi.textContent = 'Konum alınamadı. Tarayıcı iznini kontrol et.'; }, { timeout: 10000 });
      }), konumYazi),
      el('div', { class: 'sira' }, el('button', { type: 'submit', class: 'dugme ana' }, 'Kaydet'),
        m.id && dugme('Listeden sil', (o) => {
          const b = o.currentTarget;
          if (!b.dataset.emin) { b.dataset.emin = '1'; b.textContent = 'Silmek için tekrar bas'; return; }
          mekanKaydet({ ...m, silindi: true }); pencere.close(); ciz();
        })));
    pencereAc(m.id ? 'Mekânı düzenle' : 'Mekân ekle', form);
  }

  /* Ortak liste: sunucu yok. Kod ya da bağlantı gönderilir, karşı taraf ekler. */
  const kodla = (x) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(x)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const coz = (s) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));

  function listePaylas() {
    const kod = kodla(durum.benim.filter((m) => !m.ornek));
    const metin = !ONIZLEME && /^https?:/.test(location.protocol) ? `${location.origin}${location.pathname}#liste=${kod}` : kod;
    const kutu = el('textarea', { id: 'paylas', rows: 4, readOnly: true, value: metin, 'aria-label': 'Paylaşım metni' });
    const bilgi = el('p', { class: 'alt-yazi' });
    pencereAc('Listeyi gönder', el('p', {}, 'Bunu mesajla gönder. Karşı taraf bağlantıyı açar ya da “Liste ekle” kutusuna yapıştırır. Notlarınız bu metnin içindedir.'), kutu,
      el('div', { class: 'sira' }, dugme('Kopyala', async () => {
        try { await navigator.clipboard.writeText(metin); bilgi.textContent = 'Kopyalandı.'; }
        catch { kutu.select(); bilgi.textContent = 'Metin seçildi, elle kopyala.'; }
      }, 'ana'), bilgi));
  }

  function iceAktar(ham) {
    let gelen;
    try { gelen = coz(String(ham).trim().replace(/^.*#liste=/, '')); if (!Array.isArray(gelen)) throw 0; }
    catch { return alert2('Liste okunamadı', 'Metnin tamamını kopyaladığından emin ol.'); }
    let n = 0;
    for (const m of gelen) {
      if (!m || typeof m.id !== 'string' || typeof m.ad !== 'string') continue;
      const var_ = durum.benim.find((x) => x.id === m.id);
      if (var_ && (var_.guncellendi || 0) >= (m.guncellendi || 0)) continue;
      durum.benim = durum.benim.filter((x) => x.id !== m.id).concat(m); n++;
    }
    depo.yaz('mekanlar', durum.benim);
    durum.sekme = 'mekanlar'; ciz();
    alert2('Liste eklendi', `${n} mekân eklendi ya da güncellendi.`);
  }

  function listeAl() {
    const kutu = el('textarea', { id: 'al', rows: 5, 'aria-label': 'Gelen bağlantı ya da kod' });
    pencereAc('Liste ekle', el('p', {}, 'Sana gelen bağlantıyı ya da kodu yapıştır.'), kutu,
      el('div', { class: 'sira' }, dugme('Listeye ekle', () => iceAktar(kutu.value), 'ana')));
  }

  function mekanGorunumu() {
    const hepsi = mekanlar();
    const liste = hepsi.filter((m) => durum.mekanFiltre === '' || (durum.mekanFiltre === 'gittik') === !!m.gittik)
      .sort((a, b) => a.ad.localeCompare(b.ad, 'tr'));
    const konumlu = liste.filter((m) => Number.isFinite(m.lat));
    const harita = el('div', {});
    return [
      kesfetBolumu(),
      el('h2', {}, 'Mekânlarımız'),
      hepsi.length ? el('div', { class: 'cipler' }, [['', 'Hepsi'], ['gittik', 'Gittik'], ['gidecegiz', 'Gideceğiz']].map(([v, ad]) =>
        el('button', { type: 'button', class: 'cip', 'aria-pressed': String(durum.mekanFiltre === v), onclick: () => { durum.mekanFiltre = v; ciz(); } }, ad))) : null,
      liste.length ? liste.map((m) => mekanKarti(m)) : el('p', { class: 'alt-yazi' }, hepsi.length ? 'Bu bölümde mekân yok.' : 'Henüz mekân yok. İlk ortak yerinizi ekleyin.'),
      el('div', { class: 'sira' },
        dugme('Mekân ekle', () => mekanFormu(), 'ana'),
        liste.length > 0 && dugme('Bize bir yer seç', () => { const m = liste[Math.floor(Math.random() * liste.length)]; pencereAc('Bugünkü yerimiz', mekanKarti(m)); }),
        C.googleMapsKey && konumlu.length > 0 && dugme('Haritada gör', () => bizimHarita(konumlu, harita))),
      el('div', { class: 'sira' }, hepsi.length > 0 && dugme('Listeyi gönder', listePaylas, 'hayalet'), dugme('Gelen listeyi ekle', listeAl, 'hayalet')),
      harita,
      durum.gidilen.length && durum.mekanFiltre !== 'gidecegiz' ? [el('h2', {}, 'Gittiğimiz etkinlikler'),
        [...durum.gidilen].sort((a, b) => new Date(b.baslangic) - new Date(a.baslangic)).map((g) => el('div', { class: 'kart' },
          el('h3', {}, g.ad),
          el('p', { class: 'alt-yazi' }, [uzunGun(B.gun(g.baslangic)), g.kategori, yerYazi(g.mekan)].filter(Boolean).join(' · ')),
          el('div', { class: 'sira' }, dugme('Listeden çıkar', () => {
            durum.gidilen = durum.gidilen.filter((x) => x.id !== g.id); depo.yaz('gidilen', durum.gidilen); zevkYaz(g); ciz();
          }, 'hayalet'))))] : null,
      sahneBolumu(),
      kesifBolumu()
    ];
  }

  /* ---------- çizim ---------- */
  function ciz() {
    const odak = document.activeElement?.id;
    document.querySelectorAll('[data-sekme]').forEach((b) => b.dataset.sekme === durum.sekme ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
    $('karsilama').replaceChildren(...[acilSerit(), degisiklikSerit(), ...(durum.sekme === 'bugun' ? [manzaraKarti(), oneriBolumu()] : [])].filter(Boolean));
    calmaCiz();
    muzikCiz();
    $('gundem').hidden = durum.sekme !== 'gundem';
    if (durum.sekme === 'gundem') { gundemCiz(); haberleriGorduSay(); }
    const gorunum = durum.sekme === 'mekanlar' ? mekanGorunumu() : durum.sekme === 'ulasim' ? ulasimGorunumu() : ['gundem', 'spotify'].includes(durum.sekme) ? [] : etkinlikGorunumu();
    $('ana').replaceChildren(...gorunum.flat(Infinity).filter(Boolean));
    sonuclariCiz();
    kayitSayisi();
    if (odak) $(odak)?.focus();
  }

  function altBilgi() {
    const k = durum.veri.kaynaklar || [];
    const tamam = k.filter((x) => x.durum === 'tamam').map((x) => `${x.ad} (${x.adet})`);
    $('alt').replaceChildren(
      el('p', {}, durum.veri.ornek ? 'Kaynak bağlanmadı.' : `Son güncelleme: ${new Date(durum.veri.uretildi).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul' })}. Kaynaklar: ${tamam.join(', ')}.`),
      k.some((x) => x.ad.startsWith('Etkinlik.io') && x.durum === 'tamam') ? el('p', {}, 'Etkinlik listesi: ', dis('Etkinlik.io', 'https://etkinlik.io')) : '',
      el('p', {}, 'Liste İstanbul’daki her etkinliği kapsamaz. Ayrıca bak: ', dis('Passo', 'https://www.passo.com.tr'), ', ', dis('Biletix', 'https://www.biletix.com'), '.'),
      k.some((x) => x.ad === 'Oggusto' && x.durum === 'tamam') ? el('p', {}, 'Mekân yazıları: ', dis('Oggusto', 'https://www.oggusto.com')) : '',
      k.some((x) => x.ad === 'Aposto' && x.durum === 'tamam') ? el('p', {}, 'Gündem: ', dis('Aposto', 'https://aposto.com')) : '',
      k.some((x) => HABER_KAYNAKLARI.includes(x.ad) && x.durum === 'tamam') ? el('p', {}, 'Son dakika başlıkları: ', k.filter((x) => HABER_KAYNAKLARI.includes(x.ad) && x.durum === 'tamam').map((x) => x.ad).join(', '), '.') : '',
      k.some((x) => x.ad === 'Open-Meteo' && x.durum === 'tamam') ? el('p', {}, 'Hava: ', dis('Open-Meteo.com', 'https://open-meteo.com'), ' (CC BY 4.0)') : '',
      (durum.veri.filmler || []).length ? el('p', {}, 'Film listesi TMDB API kullanır; TMDB tarafından onaylanmış ya da sertifikalanmış değildir.') : '');
  }

  function sekmeAc(ad) { durum.sekme = ad; ciz(); window.scrollTo(0, 0); if (ad === 'gundem') yukleYenile(true, 60e3); }
  document.querySelectorAll('[data-sekme]').forEach((b) => b.addEventListener('click', () => sekmeAc(b.dataset.sekme)));
  $('ayar-ac').addEventListener('click', ayarAc);
  $('kayit-ac').addEventListener('click', kayitAc);
  $('uyari-ac').addEventListener('click', uyariAc);

  yukle().then(() => {
    $('tarih').textContent = uzunGun(B.gun(Date.now())); $('motto').textContent = C.motto || '';
    ciz(); altBilgi(); havaYukle(); canliUyari();
    const gelen = location.hash.startsWith('#liste=') ? location.hash : '';
    if (gelen) {
      history.replaceState(null, '', location.pathname);
      pencereAc('Sana bir liste geldi', el('p', {}, 'Bu mekânları listene eklemek ister misin?'),
        el('div', { class: 'sira' }, dugme('Listeye ekle', () => iceAktar(gelen), 'ana')));
    } else if (!ONIZLEME && !depo.al('not-goruldu', false)) notGoster();
    else if (!ONIZLEME && kurulumGerekli()) setTimeout(() => { if (!pencere.open) kurulumAc(true); }, 1500);
    /* Uygulama açık kalırsa gün değişimini yakala. */
    /* Uygulamaya her dönüşte (ana ekrandan açma, sekmeye geri gelme) selam yeniden hesaplanır, veri bir dakikadan eskiyse yenilenir. */
    const doneldi = () => { if (!document.hidden) yukleYenile(false, 60e3); };
    document.addEventListener('visibilitychange', doneldi);
    window.addEventListener('pageshow', (o) => { if (o.persisted) doneldi(); });
    window.addEventListener('focus', doneldi);
    /* Açık kalan uygulamada selam, gün evresi ve tarih dakikada bir kontrol edilir; veri en çok 5 dakikada bir (Gündem açıkken 2 dakikada bir) yenilenir. */
    if (!ONIZLEME) setInterval(() => { if (!pencere.open) yukleYenile(true, (durum.sekme === 'gundem' ? 2 : 5) * 60e3); }, 60e3);
  });
  /* Ekranın zamana bağlı kısmı: gün, selam (sabah/gün/akşam/gece) ve manzara evresi. Değişince ekran yeniden çizilir. */
  const zamanAnahtari = () => `${B.gun(Date.now())}|${B.selam(B.saat(Date.now()))}|${B.gunEvresi(Date.now())}`;
  let sonYenileme = Date.now(), cizilenAnahtar = zamanAnahtari(), yenileniyor = false;
  async function yukleYenile(sessiz = false, aralik = 60e3) {
    if (yenileniyor) return;
    yenileniyor = true;
    try {
      const onceki = durum.veri.uretildi, veriYenilenecek = Date.now() - sonYenileme >= aralik;
      if (veriYenilenecek) { sonYenileme = Date.now(); await yukle(); }
      const anahtar = zamanAnahtari();
      if (!sessiz || durum.veri.uretildi !== onceki || anahtar !== cizilenAnahtar) {
        cizilenAnahtar = anahtar; $('tarih').textContent = uzunGun(B.gun(Date.now())); ciz(); altBilgi();
      }
      if (veriYenilenecek) { havaYukle(); canliUyari(); }
    } finally { yenileniyor = false; }
  }

  if (!ONIZLEME && 'serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
