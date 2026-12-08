// Etkinlikleri resmi API'lerden çeker ve data/events.json dosyasını yazar. Bağımlılık yok (Node 20+).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import '../lib.js';

const B = globalThis.BAN;
const KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const GUN_SAYISI = 8;
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

/* Hata mesajlarında adres yazılmaz: adreslerde anahtar olabilir. */
async function iste(url, basliklar = {}, deneme = 3, bicim = 'json') {
  for (let i = 1; ; i++) {
    let r;
    try { r = await fetch(url, { headers: { Accept: 'application/json', ...basliklar }, signal: AbortSignal.timeout(20000) }); }
    catch { if (i >= deneme) throw new Error(`${new URL(url).host}: bağlantı kurulamadı`); await bekle(1000 * i); continue; }
    if (r.ok) return bicim === 'metin' ? r.text() : r.json();
    if ((r.status === 429 || r.status >= 500) && i < deneme) { await bekle(1500 * i); continue; }
    throw new Error(`${new URL(url).host}: HTTP ${r.status}`);
  }
}

const sayi = (x) => (x === null || x === undefined || x === '' || !Number.isFinite(Number(x)) ? null : Number(x));
const metin = (x) => (typeof x === 'string' ? x : x?.name ?? null);

export function tmDonustur(e) {
  const d = e.dates?.start || {};
  if (!d.localDate && !d.dateTime) return null;
  if (['cancelled', 'canceled', 'postponed'].includes(e.dates?.status?.code)) return null;
  const v = e._embedded?.venues?.[0] || {};
  if (!B.sade(v.city?.name).includes('istanbul')) return null;
  const saatVar = !!(d.dateTime || d.localTime) && !d.noSpecificTime && !d.timeTBA;
  const baslangic = d.dateTime || `${d.localDate}T${d.localTime || '12:00:00'}+03:00`;
  const ham = (e.classifications || []).flatMap((c) => [c.genre?.name, c.subGenre?.name, c.segment?.name, c.family ? 'Family' : null]).filter((x) => x && x !== 'Undefined');
  const gorsel = (e.images || []).filter((i) => i.width >= 600).sort((a, b) => a.width - b.width)[0];
  const url = B.guvenliUrl(e.url);
  return {
    id: 'tm-' + e.id, kaynak: 'Ticketmaster', ad: e.name, baslangic, saatVar,
    bitis: e.dates?.end?.dateTime || null, hamKategori: ham, kategori: B.kategoriBul(ham, e.name),
    mekan: { ad: v.name || null, semt: null, ilce: null, il: v.city?.name || null, adres: v.address?.line1 || null, lat: sayi(v.location?.latitude), lng: sayi(v.location?.longitude) },
    url, biletUrl: url, gorsel: B.afisUrl(gorsel?.url), ucretsiz: null
  };
}

const tarih = (s) => {
  if (!s) return null;
  const t = String(s).replace(' ', 'T');
  const tam = /([zZ]|[+-]\d{2}:?\d{2})$/.test(t) ? t : t + '+03:00';
  return Number.isNaN(Date.parse(tam)) ? null : tam;
};

/* Alan adları resmi OpenAPI belgesine göre (api-docs.etkinlik.io, sürüm 2.0.12). */
function etkinlikMekani(e) {
  if (e.venue_type === 'ONLINE') return { ad: 'Çevrim içi', semt: null, ilce: null, il: null, adres: null, lat: null, lng: null };
  const v = e.venue_data || e.venue || {};
  return {
    ad: v.name || null, semt: metin(v.neighborhood) || v.neighborhood_name || null,
    ilce: metin(v.district) || v.district_name || null, il: metin(v.city) || v.city_name || null,
    adres: v.address || null, lat: sayi(v.lat), lng: sayi(v.lng)
  };
}

export function etkinlikDonustur(e) {
  const baslangic = tarih(e.start_r001 || e.start);
  if (!baslangic || !e.name) return null;
  const ham = [metin(e.format), metin(e.category)].filter(Boolean);
  const etiketler = (e.tags || []).map(metin).filter(Boolean);
  return {
    id: 'eio-' + e.id, kaynak: 'Etkinlik.io', ad: e.name, baslangic, saatVar: true,
    /* Eski "end" alanı bitiş yoksa uydurma bir saat veriyor; yalnızca end_r001 kullanılır. */
    bitis: tarih(e.end_r001),
    hamKategori: [...ham, ...etiketler.filter((t) => /çocuk|cocuk|kids/i.test(t))], kategori: B.kategoriBul(ham, e.name),
    mekan: etkinlikMekani(e),
    url: B.guvenliUrl(e.url), biletUrl: B.guvenliUrl(e.ticket_url), gorsel: B.afisUrl(e.poster_url),
    ucretsiz: typeof e.is_free === 'boolean' ? e.is_free : null
  };
}

async function ticketmaster(anahtar, bas, son) {
  const hepsi = [];
  const z = (d) => d.toISOString().slice(0, 19) + 'Z';
  for (let sayfa = 0; sayfa < 10; sayfa++) {
    const q = new URLSearchParams({ apikey: anahtar, countryCode: 'TR', locale: '*', size: '100', page: String(sayfa), sort: 'date,asc', startDateTime: z(bas), endDateTime: z(son) });
    const j = await iste('https://app.ticketmaster.com/discovery/v2/events.json?' + q);
    if (!j.page) throw new Error('Ticketmaster: beklenmeyen yanıt');
    hepsi.push(...(j._embedded?.events || []));
    if (sayfa + 1 >= j.page.totalPages) break;
    if (sayfa === 9) console.warn('Uyarı: Ticketmaster sayfa sınırına ulaşıldı, liste eksik olabilir.');
    await bekle(300);
  }
  return hepsi.map(tmDonustur).filter(Boolean);
}

const dizi = (j) => (Array.isArray(j) ? j : j?.items || j?.data);

async function etkinlikio(token, bas, son, tani) {
  const h = { 'X-Etkinlik-Token': token };
  const sehirler = dizi(await iste('https://etkinlik.io/api/v2/cities', h));
  const ist = sehirler?.find((c) => B.sade(c.name) === 'istanbul');
  if (!ist) throw new Error('Etkinlik.io: İstanbul şehir kaydı bulunamadı');
  const hepsi = [];
  for (let sayfa = 0; sayfa < 40; sayfa++) {
    const q = new URLSearchParams({ city_ids: String(ist.id), sort_by: 'upcoming', take: '100', skip: String(sayfa * 100) });
    const j = dizi(await iste('https://etkinlik.io/api/v2/events?' + q, h));
    if (!j) throw new Error('Etkinlik.io: beklenmeyen yanıt');
    if (tani && sayfa === 0) console.log('Örnek kayıt:', JSON.stringify(j[0], null, 2));
    const donusen = j.map(etkinlikDonustur).filter(Boolean);
    hepsi.push(...donusen.filter((e) => new Date(e.baslangic) <= son && new Date(e.bitis || e.baslangic) >= bas));
    if (j.length < 100 || (donusen.length && donusen.every((e) => new Date(e.baslangic) > son))) break;
    if (sayfa === 39) console.warn('Uyarı: Etkinlik.io sayfa sınırına ulaşıldı, liste eksik olabilir.');
    await bekle(300);
  }
  return hepsi;
}

/* Etkinlik.io RSS: kayıt ve anahtar istemez. Her adres en fazla 50 yaklaşan etkinlik verdiği için
   İstanbul listesi tür ve kategori bazında ayrı ayrı alınır. Mekân ve semt bilgisi akışta yoktur. */
const RSS_ISTANBUL = 'https://etkinlik.io/rss/sorgu?sehirIds=40';
export const RSS_SORGULARI = ['',
  ...[19, 7, 1, 21, 14, 28, 24, 10, 5, 3, 2, 4, 12].map((i) => '&turIds=' + i),
  ...[1423, 291, 3974, 3984, 170, 5286, 3975, 63, 300, 5471, 3964].map((i) => '&kategoriIds=' + i)];

function xmlMetin(s) {
  const t = String(s ?? '').trim();
  const cdata = t.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  if (cdata) return cdata[1].trim();
  const ad = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  return t.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (tum, k) => {
    if (k[0] !== '#') return ad[k.toLowerCase()];
    const n = k[1].toLowerCase() === 'x' ? parseInt(k.slice(2), 16) : Number(k.slice(1));
    return n <= 0x10ffff ? String.fromCodePoint(n) : tum;
  });
}

/* Duyuru metni yalnızca salon ve tür ipucu için okunur; saklanmaz. */
const duzMetin = (s) => xmlMetin(xmlMetin(s).replace(/<[^>]+>/g, ' ').replace(/&(r|l)squo;/g, '’').replace(/&nbsp;/g, ' ')).replace(/\s+/g, ' ');

export function rssAyikla(xml, salonlar = []) {
  return [...String(xml).matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, blok]) => {
    // Açıklama gövdesindeki etiketler alanlarla karışmasın.
    const govdesiz = blok.replace(/<(description|content:encoded)>[\s\S]*?<\/\1>/g, '');
    const alan = (a) => xmlMetin(govdesiz.match(new RegExp(`<${a}>([\\s\\S]*?)</${a}>`))?.[1]);
    const ad = alan('title'), url = B.guvenliUrl(alan('link')), zaman = Date.parse(alan('pubDate'));
    const kimlik = url?.match(/\/etkinlik\/(\d+)/)?.[1];
    if (!ad || !kimlik || Number.isNaN(zaman)) return null;
    const ham = [...govdesiz.matchAll(/<category>([\s\S]*?)<\/category>/g)].map((m) => xmlMetin(m[1]));
    const baslangic = new Date(zaman).toISOString();
    const govde = duzMetin(blok.match(/<content:encoded>([\s\S]*?)<\/content:encoded>/)?.[1] || blok.match(/<description>([\s\S]*?)<\/description>/)?.[1] || '');
    const kategori = B.kategoriBul(ham, ad), salon = B.salonBul(ad, govde, salonlar);
    return {
      id: 'eio-' + kimlik, kaynak: 'Etkinlik.io', ad, baslangic, saatVar: B.saat(baslangic) !== '23:59', bitis: null,
      hamKategori: ham, kategori, komik: B.komikMi(kategori, ad, govde),
      mekan: { ad: salon?.ad || null, semt: null, ilce: salon?.ilce || null, lat: null, lng: null, ...(salon ? { kaynak: 'duyuru' } : {}) }, url, biletUrl: null,
      gorsel: B.afisUrl(xmlMetin(govdesiz.match(/<enclosure\b[^>]*\burl="([^"]*)"/)?.[1])), ucretsiz: null
    };
  }).filter(Boolean);
}

async function etkinlikRss(bas, son, aralik, salonlar) {
  const hepsi = new Map();
  let hata = 0;
  for (const sorgu of RSS_SORGULARI) {
    try {
      const xml = await iste(RSS_ISTANBUL + sorgu, { Accept: 'application/rss+xml, application/xml' }, 3, 'metin');
      if (!xml.includes('<rss')) throw new Error('beklenmeyen yanıt');
      for (const e of rssAyikla(xml, salonlar)) hepsi.set(e.id, e);
    } catch (h) { hata++; console.error(`Etkinlik.io RSS ${sorgu || '(genel)'}: ${h.message}`); }
    await bekle(aralik);
  }
  /* Akışın mekân süzgeci: numarası bilinen her salon için o salonun etkinlikleri sorulur ve listedekiler işaretlenir.
     Bu sorgular düşerse etkinlik listesi etkilenmez. */
  for (const salon of salonlar.filter((s) => s.eio?.length)) {
    try {
      const xml = await iste(`https://etkinlik.io/rss/sorgu?mekanIds=${salon.eio.map(Number).join(',')}`, { Accept: 'application/rss+xml, application/xml' }, 2, 'metin');
      for (const { id } of rssAyikla(xml)) {
        const e = hepsi.get(id);
        if (e) e.mekan = { ...e.mekan, ad: salon.ad, ilce: salon.ilce || null, kaynak: 'liste' };
      }
    } catch (h) { console.warn(`Salon sorgusu (${salon.ad}): ${h.message}`); }
    await bekle(aralik);
  }
  const liste = [...hepsi.values()].filter((e) => new Date(e.baslangic) >= bas && new Date(e.baslangic) <= son);
  if (!liste.length) throw new Error('hiç etkinlik alınamadı');
  return { liste, hata };
}

/* Yeni mekân yazıları: Oggusto'nun sitesinde duyurduğu RSS akışı. Yalnızca başlık, bağlantı ve tarih alınır. */
export function mekanHaberAyikla(xml) {
  return [...String(xml).matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, blok]) => {
    const govdesiz = blok.replace(/<(description|content:encoded)>[\s\S]*?<\/\1>/g, '');
    const alan = (a) => xmlMetin(govdesiz.match(new RegExp(`<${a}>([\\s\\S]*?)</${a}>`))?.[1]);
    const ad = alan('title'), url = B.guvenliUrl(alan('link')), zaman = Date.parse(alan('pubDate'));
    if (!ad || !url || Number.isNaN(zaman)) return null;
    const baslik = B.sade(ad);
    const yer = /(^| )(mekan|restoran|meyhane|bistro|kokteyl|kahve|kafe|lezzet|bar)/.test(baslik);
    const istanbul = new URL(url).pathname.startsWith('/gastronomi/istanbul/') || (yer && /istanbul/.test(baslik));
    const yeni = /yeni (acilan|mekan)/.test(baslik) && !/(londra|paris|ankara|izmir|bodrum)/.test(baslik);
    return istanbul || yeni ? { ad, url, kaynak: 'Oggusto', tarih: new Date(zaman).toISOString() } : null;
  }).filter(Boolean).slice(0, 8);
}

async function mekanHaberleri() {
  const xml = await iste('https://www.oggusto.com/rss/posts.xml', { Accept: 'application/rss+xml, application/xml', 'User-Agent': 'bu-aksam-nereye/1.0 (kisisel uygulama)' }, 2, 'metin');
  if (!xml.includes('<rss')) throw new Error('Oggusto: beklenmeyen yanıt');
  return mekanHaberAyikla(xml);
}

/* Gündem: Aposto'nun açık RSS akışları. Yalnızca başlık, tarih ve bağlantı alınır; ses yayıncının adresinden çalınır. */
const APOSTO_SES = 'https://feeds.megaphone.fm/PFC3270786384';
const APOSTO_YAZI = 'https://api.aposto.com/public/rss?newsletter=5e2e0f12d362c20bb9c95190&model=article&language=tr';

function* rssOgeleri(xml) {
  for (const [, blok] of String(xml).matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)) {
    const govdesiz = blok.replace(/<(description|content:encoded|itunes:summary)\b[^>]*>[\s\S]*?<\/\1>/g, '');
    const alan = (a) => xmlMetin(govdesiz.match(new RegExp(`<${a}>([\\s\\S]*?)</${a}>`))?.[1]);
    const zaman = Date.parse(alan('pubDate'));
    if (alan('title') && !Number.isNaN(zaman)) yield {
      ad: alan('title'), link: alan('link'), tarih: new Date(zaman).toISOString(),
      aciklama: xmlMetin(blok.match(/<description\b[^>]*>([\s\S]*?)<\/description>/)?.[1]),
      ses: xmlMetin(govdesiz.match(/<enclosure\b[^>]*\burl="([^"]*)"/)?.[1])
    };
  }
}

export function gundemSesiAyikla(xml) {
  const adaylar = [];
  for (const o of rssOgeleri(xml)) {
    const url = B.guvenliUrl(o.ses);
    /* Günlük bölümlerin başlığı tarihle biter; özel programlar alınmaz. */
    if (url?.startsWith('https:') && /\|\s*\d{1,2} \p{L}+ \d{4}$/u.test(o.ad)) {
      adaylar.push({ ad: o.ad.replace(/\s*\|[^|]*$/, ''), url, tarih: o.tarih, kaynak: 'Aposto Altı Otuz' });
    }
    if (adaylar.length >= 5) break;
  }
  return adaylar.sort((a, b) => b.tarih.localeCompare(a.tarih))[0] || null;
}

export function gundemYazilariAyikla(xml) {
  const gorulen = new Set();
  return [...rssOgeleri(xml)].map((o) => ({ ad: o.ad, url: B.guvenliUrl(o.link), tarih: o.tarih, kaynak: 'Aposto Gündem', ozet: B.haberOzeti(o.aciklama, o.ad) }))
    .filter((o) => o.url).sort((a, b) => b.tarih.localeCompare(a.tarih))
    .filter((o) => !gorulen.has(o.ad) && gorulen.add(o.ad)).slice(0, 5)
    .map(({ ozet, ...o }) => (ozet ? { ...o, ozet } : o));
}

/* Son dakika: haber sitelerinin açık RSS akışları. Yalnızca başlık, tarih ve bağlantı alınır; haber kaynağın kendi sitesinde açılır. */
const BIANET = 'https://bianet.org/rss/bianet';
export const HABER_AKISLARI = [
  { ad: 'CNN Türk', adres: 'https://www.cnnturk.com/feed/rss/all/news', alan: 'cnnturk.com' },
  { ad: 'Habertürk', adres: 'https://www.haberturk.com/rss', alan: 'haberturk.com' },
  { ad: 'bianet', adres: BIANET, alan: 'bianet.org' },
  { ad: 'Medyascope', adres: 'https://medyascope.tv/feed/', alan: 'medyascope.tv' },
  { ad: 'Diken', adres: 'https://www.diken.com.tr/feed/', alan: 'diken.com.tr' }
];
/* Bağlantı yalnızca akışın kendi alan adına (ya da alt alan adına) gidebilir. */
const alanUygun = (url, alan) => { const h = new URL(url).hostname; return h === alan || h === 'www.' + alan || h.endsWith('.' + alan); };
export function haberAyikla(xml, kaynak, alan) {
  const gorulen = new Set();
  return [...rssOgeleri(xml)].map((o) => ({ ad: o.ad.trim(), url: B.guvenliUrl(o.link), tarih: o.tarih, kaynak, aciklama: o.aciklama }))
    .filter((o) => o.url?.startsWith('https://') && alanUygun(o.url, alan) && B.haberTemiz(o.ad))
    .sort((a, b) => b.tarih.localeCompare(a.tarih))
    .filter((o) => !gorulen.has(o.url) && gorulen.add(o.url))
    .map(({ aciklama, ...o }) => ({ ...o, ...B.haberEtiketle(o.ad), ...(B.haberOzeti(aciklama, o.ad) ? { ozet: B.haberOzeti(aciklama, o.ad) } : {}) }));
}
export const canliHaberAyikla = (xml) => haberAyikla(xml, 'bianet', 'bianet.org').slice(0, 6);

/* Hava: Open-Meteo (anahtarsız, ticari olmayan kullanım, CC BY 4.0). Yer config.js ile aynıdır. */
const KADIKOY = { lat: 40.9903, lng: 29.0275 };
async function havaDurumu() {
  const h = B.havaDonustur(await iste(B.havaAdresi(KADIKOY), {}, 2));
  if (!h) throw new Error('Open-Meteo: beklenmeyen yanıt');
  return h;
}

async function gundem() {
  const al = (u) => iste(u, { Accept: 'application/rss+xml, application/xml', 'User-Agent': 'bu-aksam-nereye/1.0 (kisisel uygulama)' }, 2, 'metin');
  const [s, y] = await Promise.allSettled([al(APOSTO_SES), al(APOSTO_YAZI)]);
  const ses = s.status === 'fulfilled' ? gundemSesiAyikla(s.value) : null;
  const yazilar = y.status === 'fulfilled' ? gundemYazilariAyikla(y.value) : [];
  if (!ses && !yazilar.length) throw new Error('gündem alınamadı');
  return { ses, yazilar };
}

async function tmdb(token) {
  const j = await iste('https://api.themoviedb.org/3/movie/now_playing?language=tr-TR&region=TR&page=1', { Authorization: 'Bearer ' + token });
  if (!Array.isArray(j.results)) throw new Error('TMDB: beklenmeyen yanıt');
  return j.results.slice(0, 20).map((f) => ({ ad: f.title }));
}

/* İsteğe bağlı: yalnızca işletme / içerik üretici hesapları okunur. */
async function instagram(kimlik, token, mekanlar) {
  const sonuc = {};
  let hata = 0;
  const adlar = [...new Set(mekanlar.map((m) => String(m.instagram || '').replace(/^.*instagram\.com\//, '').replace(/^@/, '').split(/[/?]/)[0]).filter((a) => /^[\w.]{1,30}$/.test(a)))];
  for (const ad of adlar) {
    try {
      const q = new URLSearchParams({ fields: `business_discovery.username(${ad}){media.limit(1){permalink,caption,timestamp}}`, access_token: token });
      const j = await iste(`https://graph.facebook.com/v27.0/${encodeURIComponent(kimlik)}?${q}`);
      const m = j.business_discovery?.media?.data?.[0];
      if (m) sonuc[ad] = { url: m.permalink, metin: (m.caption || '').slice(0, 140), zaman: m.timestamp };
    } catch { hata++; }
  }
  if (adlar.length && hata === adlar.length) throw new Error('Instagram: hiçbir hesap okunamadı');
  return sonuc;
}

export async function calistir(env = process.env, { tani = false, kok = KOK, aralik = 500 } = {}) {
  let salonlar = [];
  try { salonlar = JSON.parse(await readFile(path.join(kok, 'data/salonlar.json'), 'utf8')); }
  catch (h) { if (h.code !== 'ENOENT') console.error('data/salonlar.json okunamadı: ' + h.message); }
  const rssAcik = env.ETKINLIK_RSS !== 'kapali';
  if (!env.TM_API_KEY && !env.ETKINLIK_TOKEN && !rssAcik) {
    console.log('Etkinlik kaynağı yok: uygulama örnek veriyle çalışır.');
    return 0;
  }
  const bugun = B.gun(Date.now());
  const bas = new Date(bugun + 'T00:00:00+03:00');
  const son = new Date(B.gunEkle(bugun, GUN_SAYISI - 1) + 'T23:59:59+03:00');
  const kaynaklar = [];
  const dene = async (ad, acik, is, bos) => {
    if (!acik) { kaynaklar.push({ ad, durum: 'kapali', adet: 0 }); return bos; }
    try {
      const x = await is();
      kaynaklar.push({ ad, durum: 'tamam', adet: Array.isArray(x) ? x.length : Object.keys(x).length });
      return x;
    } catch (h) { console.error(`${ad}: ${h.message}`); kaynaklar.push({ ad, durum: 'hata', adet: 0 }); return bos; }
  };
  const tm = await dene('Ticketmaster', env.TM_API_KEY, () => ticketmaster(env.TM_API_KEY, bas, son), []);
  const eio = await dene('Etkinlik.io', env.ETKINLIK_TOKEN, () => etkinlikio(env.ETKINLIK_TOKEN, bas, son, tani), []);
  /* API anahtarıyla veri geldiyse RSS'e gerek yok. */
  let rss = [];
  if (rssAcik && !kaynaklar.some((k) => k.ad === 'Etkinlik.io' && k.durum === 'tamam')) {
    try {
      const s = await etkinlikRss(bas, son, aralik, salonlar);
      const anahtar = (e) => [B.sade(e.ad), B.gun(e.baslangic), B.saat(e.baslangic)].join('|');
      const varOlan = new Set(tm.map(anahtar));
      rss = s.liste.filter((e) => !varOlan.has(anahtar(e)));
      kaynaklar.push({ ad: 'Etkinlik.io RSS', durum: 'tamam', adet: rss.length });
      if (s.hata) kaynaklar.push({ ad: `Etkinlik.io (${s.hata} liste)`, durum: 'hata', adet: 0 });
    } catch (h) { console.error('Etkinlik.io RSS: ' + h.message); kaynaklar.push({ ad: 'Etkinlik.io RSS', durum: 'hata', adet: 0 }); }
  }
  if (!kaynaklar.some((k) => k.durum === 'tamam')) {
    console.error('Hiçbir etkinlik kaynağı alınamadı. Eski dosyaya dokunulmadı.');
    return 1;
  }
  const haberler = await dene('Oggusto', env.MEKAN_HABER !== 'kapali', mekanHaberleri, []);
  const aposto = await dene('Aposto', env.GUNDEM !== 'kapali', gundem, null);
  /* Bir akış bozulursa diğerleri çalışmaya devam eder. */
  const haberListeleri = [];
  for (const a of HABER_AKISLARI) {
    haberListeleri.push(await dene(a.ad, env.GUNDEM !== 'kapali', async () => {
      const l = haberAyikla(await iste(a.adres, { Accept: 'application/rss+xml, application/xml', 'User-Agent': 'bu-aksam-nereye/1.0 (kisisel uygulama)' }, 2, 'metin'), a.ad, a.alan);
      if (!l.length) throw new Error(`${a.ad}: haber alınamadı`);
      return l;
    }, []));
  }
  const canli = B.haberBirlestir(haberListeleri.flat());
  const gundemi = aposto || canli.length ? { ses: null, yazilar: [], ...aposto, canli } : null;
  const hava = await dene('Open-Meteo', env.HAVA !== 'kapali', havaDurumu, null);
  const filmler = await dene('TMDB', env.TMDB_TOKEN, () => tmdb(env.TMDB_TOKEN), []);
  let mekanlar = [];
  try { mekanlar = JSON.parse(await readFile(path.join(kok, 'data/mekanlar.json'), 'utf8')); }
  catch (h) { console.error('data/mekanlar.json okunamadı: ' + h.message); return 1; }
  const ig = await dene('Instagram', env.IG_USER_ID && env.IG_TOKEN, () => instagram(env.IG_USER_ID, env.IG_TOKEN, mekanlar), {});

  const elenen = [], kalan = [];
  for (const e of [...tm, ...eio, ...rss]) (B.cocukMu(e) ? elenen : kalan).push(e);
  const etkinlikler = B.tekillestir(kalan).map(({ hamKategori, ...e }) => e);

  await mkdir(path.join(kok, 'data'), { recursive: true });
  await writeFile(path.join(kok, 'data/events.json'), JSON.stringify({ ornek: false, uretildi: new Date().toISOString(), kaynaklar, salonlar: salonlar.map(({ ad, ilce }) => (ilce ? { ad, ilce } : { ad })), etkinlikler, filmler, instagram: ig, mekanHaberleri: haberler, gundem: gundemi, hava }, null, 1));
  await writeFile(path.join(kok, 'data/elenenler.json'), JSON.stringify(elenen.map((e) => ({ ad: e.ad, kategori: e.hamKategori, kaynak: e.kaynak })), null, 1));
  const biletix = tm.filter((e) => /biletix\./i.test(e.url || '')).length;
  console.log(`${etkinlikler.length} etkinlik yazıldı, ${elenen.length} çocuk etkinliği elendi.`);
  console.log(`Ticketmaster: ${tm.length} İstanbul kaydı, ${biletix} tanesi biletix bağlantılı.`);
  console.table(kaynaklar);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await calistir(process.env, { tani: process.argv.includes('--tani') });
}
