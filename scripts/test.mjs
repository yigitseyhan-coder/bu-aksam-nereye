// node --test scripts/test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import '../lib.js';
import { calistir, tmDonustur, etkinlikDonustur, rssAyikla, mekanHaberAyikla, gundemSesiAyikla, gundemYazilariAyikla, canliHaberAyikla, haberAyikla, HABER_AKISLARI } from './fetch-events.mjs';
import { bildirimHazirla, gonder } from './bildir.mjs';

const B = globalThis.BAN;

test('çocuk etkinlikleri elenir', () => {
  for (const ad of ['Çocuk Tiyatrosu: Kırmızı Balık', 'ÇOCUKLAR İÇİN SERAMİK', 'KIDS Festival', 'Bebekler için konser', 'Ebeveyn atölyesi', 'Resim Atölyesi 4-6 yaş', 'Çocuklara masal'])
    assert.equal(B.cocukMu({ ad }), true, ad);
  assert.equal(B.cocukMu({ ad: 'Masal', hamKategori: ["Children's Theatre"] }), true);
  assert.equal(B.cocukMu({ ad: 'Gösteri', hamKategori: ['Family'] }), true);
});

test('yetişkin etkinlikleri yanlışlıkla elenmez', () => {
  for (const ad of ['Bebek Sahilinde Caz', 'Bebek konserleri: Boğaz serisi', 'Addams Ailesi Müzikali', 'Çocukluk Hatıraları Sergisi', 'Taş Bebek', 'Aile Arasında'])
    assert.equal(B.cocukMu({ ad }), false, ad);
});

test('yaka tahmini', () => {
  const anadolu = [[40.9826, 29.0252], [41.0255, 29.0155], [40.9575, 29.0872], [41.12, 29.095], [41.075, 29.062]];
  const avrupa = [[41.0243, 28.9768], [41.0429, 29.0058], [41.077, 29.043], [41.167, 29.05], [41.009, 28.975]];
  for (const [a, b] of anadolu) assert.equal(B.yaka(a, b), 'Anadolu', `${a},${b}`);
  for (const [a, b] of avrupa) assert.equal(B.yaka(a, b), 'Avrupa', `${a},${b}`);
  assert.equal(B.yaka(null, null), null);
});

test('gün hesabı İstanbul saatine göre', () => {
  assert.equal(B.gun('2026-12-01T22:30:00Z'), '2026-12-02');
  assert.equal(B.gunEkle('2026-12-31', 1), '2027-01-01');
  assert.equal(B.gundeMi({ baslangic: '2026-11-20T10:00:00+03:00', bitis: '2026-12-10T18:00:00+03:00' }, '2026-12-01'), 'suren');
  assert.equal(B.gundeMi({ baslangic: '2026-11-20T10:00:00+03:00' }, '2026-12-01'), null);
});

test('aynı etkinlik tek kart, farklı seans iki kart', () => {
  const e = (id, kaynak, s, ek = {}) => ({ id, kaynak, ad: 'Caz Gecesi', saatVar: true, baslangic: `2026-12-01T${s}:00+03:00`, mekan: { ad: 'Salon İKSV' }, ...ek });
  const r = B.tekillestir([e('a', 'A', '20:00'), e('b', 'B', '20:00', { biletUrl: 'https://x.test/b' }), e('c', 'A', '22:00')]);
  assert.equal(r.length, 2);
  assert.deepEqual(r[0].kaynaklar, ['A', 'B']);
  assert.equal(r[0].biletUrl, 'https://x.test/b');
});

test('adında stand up geçen gösteri tiyatro etiketli olsa da stand-up sayılır', () => {
  assert.equal(B.kategoriBul(['Tiyatro'], 'Ali Veli Stand-Up Gösterisi'), 'Stand-up');
  assert.equal(B.kategoriBul(['Spor'], 'Stand Up Paddle Turu'), 'Spor');
  assert.equal(B.kategoriBul(['Tiyatro'], 'Hamlet'), 'Sahne');
});

test('gülme sırası: komedi, sonra film, sonra diğer sahne', () => {
  const s = (kategori, ad, metin) => B.gulmeSirasi({ kategori, ad, komik: B.komikMi(kategori, ad, metin) });
  assert.equal(s('Stand-up', 'Gece'), 3);
  assert.equal(s('Sahne', 'Evlilik Oyunu', 'Kahkaha dolu iki perdelik bir komedi.'), 3);
  assert.equal(s('Film', 'Uzun Yol'), 2);
  assert.equal(s('Sahne', 'Trajikomik Olmayan Oyun', 'Ağır bir dram.'), 1);
  assert.equal(s('Sahne', 'Aile Dramı', 'Kavgaları, kahkahaları ve kırgınlıkları ile bir aile.'), 1);
  assert.equal(s('Konser', 'Komik Şarkılar'), 0);
});

test('salon adı: yalnızca ad ya da "orada" kullanımı; belirsizse boş', () => {
  const S = [{ ad: 'Zorlu PSM', ilce: 'Beşiktaş' }, { ad: 'Jolly Joker', sube: true }, { ad: 'Babylon', ilce: 'Şişli', baglam: true },
    { ad: 'The Wall', sube: true, baglam: true }, { ad: 'Süreyya Operası', ilce: 'Kadıköy' }];
  const bul = (ad, metin) => B.salonBul(ad, metin, S);
  assert.deepEqual(bul('Konser', 'Grup 3 Aralık’ta Zorlu PSM’de sahnede.'), { ad: 'Zorlu PSM', ilce: 'Beşiktaş' });
  assert.deepEqual(bul('Süreyya Operası Resitali', ''), { ad: 'Süreyya Operası', ilce: 'Kadıköy' });
  assert.deepEqual(bul('Konser', 'Sanatçı 4 Aralık’ta Jolly Joker Atakent Tema’da...'), { ad: 'Jolly Joker Atakent Tema', ilce: null });
  assert.deepEqual(bul('Konser', 'Jolly Joker’da bu hafta.'), { ad: 'Jolly Joker', ilce: null });
  assert.deepEqual(bul('Konser', 'Sevilen grup 3 Aralık akşamı Jolly Joker Kartal İstMarina sahnesinde.'), { ad: 'Jolly Joker Kartal İstMarina', ilce: 'Kartal' });
  assert.deepEqual(bul('Konser', '3 Aralık akşamı Zorlu PSM Turkcell Platinum Sahnesi’nde.'), { ad: 'Zorlu PSM', ilce: 'Beşiktaş' });
  assert.equal(bul('Pink Floyd The Wall Gecesi', 'Albüm baştan sona.'), null);
  assert.equal(bul('Konser', 'Daha önce Babylon ve Zorlu çevresinde çalan grup.'), null);
  assert.equal(bul('Turne', 'Önce Zorlu PSM’de, ertesi hafta Süreyya Operası’nda.'), null);
  assert.equal(bul('Konser', '3 Aralık akşamı Ana sahnesinde.'), null);
});

test('aynı günün aynı adlı kayıtları tek etkinlik olur; sıradaki seans görünür', () => {
  const e = (id, saat, ek = {}) => ({ id, ad: 'Buz Seansı', baslangic: `2026-12-01T${saat}:00+03:00`, saatVar: true, mekan: { ad: null }, url: 'https://x.test/' + id, ...ek });
  let simdi = Date.parse('2026-12-01T09:00:00+03:00');
  const liste = [e('b', '14:00', { gorsel: 'https://x.test/b.jpg' }), e('a', '11:00'), e('c', '18:00', { mekan: { ad: 'Buz Adası' } }),
    e('d', '11:00', { baslangic: '2026-12-02T11:00:00+03:00' })];
  const r = B.gunlukBirlestir(liste, () => simdi);
  assert.deepEqual(r.map((x) => x.id), ['a', 'd']);
  assert.deepEqual(r[0].idler, ['a', 'b', 'c']);
  assert.equal(B.saat(r[0].baslangic), '11:00');
  assert.equal(r[0].mekan.ad, 'Buz Adası');
  assert.equal(r[0].gorsel, 'https://x.test/b.jpg');
  simdi = Date.parse('2026-12-01T12:00:00+03:00');
  assert.equal(B.saat(r[0].baslangic), '14:00');
  assert.equal(r[0].url, 'https://x.test/b');
  simdi = Date.parse('2026-12-01T23:00:00+03:00');
  assert.equal(B.saat(r[0].baslangic), '18:00');
  assert.equal(B.gunlukBirlestir(r, () => simdi)[0].seanslar.length, 3);
});

test('güvensiz bağlantılar reddedilir', () => {
  assert.equal(B.guvenliUrl('javascript:alert(1)'), null);
  assert.equal(B.guvenliUrl('data:text/html,x'), null);
});

const tmKayit = (ek = {}) => ({ id: '1', name: 'Konser', url: 'https://www.biletix.com/etkinlik/X', dates: { start: { dateTime: '2026-12-01T17:00:00Z', localDate: '2026-12-01' }, status: { code: 'onsale' } },
  classifications: [{ segment: { name: 'Music' } }], _embedded: { venues: [{ name: 'Salon', city: { name: 'İstanbul' }, location: { latitude: '41.02', longitude: '28.97' } }] }, ...ek });

test('Ticketmaster dönüşümü', () => {
  const e = tmDonustur(tmKayit());
  assert.equal(e.kategori, 'Konser');
  assert.equal(e.mekan.lat, 41.02);
  assert.equal(tmDonustur(tmKayit({ dates: { start: { localDate: '2026-12-01' }, status: { code: 'cancelled' } } })), null);
  assert.equal(tmDonustur(tmKayit({ _embedded: { venues: [{ city: { name: 'Ankara' } }] } })), null);
});

test('Etkinlik.io dönüşümü', () => {
  const kayit = { id: 5, name: 'Oyun', start: '2026-12-01T20:00:00+0300', start_r001: '2026-12-01T17:00:00+00:00', end: '2026-12-01T22:00:00+0300', end_r001: null,
    category: { name: 'Tiyatro' }, is_free: false, ticket_url: 'javascript:x', venue_type: 'VENUE',
    venue_data: { name: 'Sahne', lat: '40.99', lng: '29.02', city: { name: 'İstanbul' }, district: { name: 'Kadıköy' }, neighborhood: { name: 'Moda' }, address: 'Adres 1' } };
  const e = etkinlikDonustur(kayit);
  assert.equal(e.kategori, 'Sahne');
  assert.deepEqual(e.mekan, { ad: 'Sahne', semt: 'Moda', ilce: 'Kadıköy', il: 'İstanbul', adres: 'Adres 1', lat: 40.99, lng: 29.02 });
  assert.equal(e.baslangic, '2026-12-01T17:00:00+00:00');
  assert.equal(e.bitis, null);
  assert.equal(e.ucretsiz, false);
  assert.equal(e.biletUrl, null);
  const elle = etkinlikDonustur({ ...kayit, venue_type: 'MANUAL', venue_data: { name: 'Salon', neighborhood_name: 'Cihangir', district_name: 'Beyoğlu', city_name: 'İstanbul', address: 'Adres 2' } });
  assert.deepEqual([elle.mekan.ilce, elle.mekan.semt, elle.mekan.lat], ['Beyoğlu', 'Cihangir', null]);
  assert.equal(etkinlikDonustur({ ...kayit, venue_type: 'ONLINE', venue_data: null }).mekan.ad, 'Çevrim içi');
});

test('sana göre: tercih ve gidilen yerler puan getirir', () => {
  const e = { ad: 'Caz Gecesi', kategori: 'Konser', mekan: { ad: 'Salon', ilce: 'Kadıköy', semt: 'Moda' } };
  assert.equal(B.oneri(e).puan, 0);
  const r = B.oneri(e, { turler: ['Konser'], ilceler: ['Kadıköy'], kelimeler: ['caz'] }, [{ ad: 'salon' }], { Konser: 5 });
  assert.equal(r.puan, 4 + 3 + 2 + 2 + 2);
  assert.equal(r.nedenler[0], 'Daha önce gittiğiniz yer');
  assert.equal(B.oneri(e, { kelimeler: ['az'] }).puan, 0);
  assert.equal(B.oneri(e, {}, [{ ad: 'Bar', semt: 'Moda' }]).puan, 1);
});

test('uçtan uca (sahte API): dosya yazılır, hata halinde eskisi korunur, anahtar sızmaz', async (t) => {
  const kok = await mkdtemp(path.join(os.tmpdir(), 'ban-'));
  await mkdir(path.join(kok, 'data'));
  await writeFile(path.join(kok, 'data/mekanlar.json'), '[]');
  const gercek = globalThis.fetch;
  const kayitlar = [];
  t.mock.method(console, 'error', (...a) => kayitlar.push(a.join(' ')));
  t.mock.method(console, 'log', () => {});
  t.mock.method(console, 'table', () => {});
  const yarin = B.gunEkle(B.gun(Date.now()), 1);
  try {
    globalThis.fetch = async () => Response.json({ page: { totalPages: 1 }, _embedded: { events: [
      tmKayit({ dates: { start: { dateTime: `${yarin}T17:00:00Z` } } }),
      tmKayit({ id: '2', name: 'Çocuk Oyunu', dates: { start: { dateTime: `${yarin}T10:00:00Z` } } })] } });
    assert.equal(await calistir({ TM_API_KEY: 'GIZLI123', ETKINLIK_RSS: 'kapali' }, { kok }), 0);
    const ilk = await readFile(path.join(kok, 'data/events.json'), 'utf8');
    assert.equal(JSON.parse(ilk).etkinlikler.length, 1);
    assert.ok(!ilk.includes('GIZLI123'));
    globalThis.fetch = async () => new Response('', { status: 401 });
    assert.equal(await calistir({ TM_API_KEY: 'GIZLI123', ETKINLIK_RSS: 'kapali' }, { kok }), 1);
    assert.equal(await readFile(path.join(kok, 'data/events.json'), 'utf8'), ilk);
    assert.ok(kayitlar.length && !kayitlar.join(' ').includes('GIZLI123'));
    await rm(path.join(kok, 'data/events.json'));
    assert.equal(await calistir({ ETKINLIK_RSS: 'kapali' }, { kok }), 0);
    assert.equal(existsSync(path.join(kok, 'data/events.json')), false);
  } finally {
    globalThis.fetch = gercek;
    await rm(kok, { recursive: true, force: true });
  }
});

const rssOrnek = (ek = '') => `<?xml version="1.0"?><rss><channel><title>x</title>
<item><title>Caz &amp; Şiir</title><description><![CDATA[<category>sahte</category>]]></description>
<pubDate>${new Date(Date.now() + 3600e3).toUTCString()}</pubDate><link>https://etkinlik.io/etkinlik/1/caz</link>
<enclosure type="image/avif" length="1" url="https://x.test/a.avif"/><category><![CDATA[Konser]]></category></item>
<item><title><![CDATA[Keloğlan]]></title><pubDate>${new Date(Date.now() + 3600e3).toUTCString()}</pubDate>
<link>https://etkinlik.io/etkinlik/2/keloglan</link><category><![CDATA[Çocuk Tiyatrosu]]></category></item>${ek}</channel></rss>`;

test('RSS okunur', () => {
  const [a, b] = rssAyikla(rssOrnek('<item><title>bozuk</title></item>'));
  assert.equal(rssAyikla(rssOrnek('<item><title>bozuk</title></item>')).length, 2);
  assert.equal(a.ad, 'Caz & Şiir');
  assert.equal(a.kategori, 'Konser');
  assert.deepEqual(a.hamKategori, ['Konser']);
  assert.equal(a.gorsel, 'https://x.test/a.avif');
  assert.equal(B.cocukMu(b), true);
});

test('RSS duyurusundan salon ve komedi ipucu çıkar; duyuru metni saklanmaz', () => {
  const xml = rssOrnek().replace('</category></item>', '</category><content:encoded><![CDATA[<p>Kahkaha dolu gece. Ekip 3 Aralık&rsquo;ta <b>Zorlu PSM</b>&rsquo;de.</p>]]></content:encoded></item>')
    .replace('<category><![CDATA[Konser]]>', '<category><![CDATA[Tiyatro]]>');
  const [a] = rssAyikla(xml, [{ ad: 'Zorlu PSM', ilce: 'Beşiktaş' }]);
  assert.deepEqual([a.mekan.ad, a.mekan.ilce, a.mekan.kaynak, a.komik], ['Zorlu PSM', 'Beşiktaş', 'duyuru', true]);
  assert.ok(!JSON.stringify(a).includes('Kahkaha'));
});

test('salon numarası bilinen mekân, akışın mekân süzgeciyle işaretlenir; sorgu düşse de liste yazılır', async (t) => {
  const kok = await mkdtemp(path.join(os.tmpdir(), 'ban-'));
  await mkdir(path.join(kok, 'data'));
  await writeFile(path.join(kok, 'data/mekanlar.json'), '[]');
  await writeFile(path.join(kok, 'data/salonlar.json'), JSON.stringify([{ ad: 'Arter', eio: [1271] }, { ad: 'Kapalı Salon', eio: [5] }]));
  const gercek = globalThis.fetch;
  for (const k of ['error', 'log', 'table', 'warn']) t.mock.method(console, k, () => {});
  const sorulan = [];
  try {
    globalThis.fetch = async (u) => {
      sorulan.push(String(u));
      return String(u).endsWith('mekanIds=5') ? new Response('', { status: 404 }) : new Response(rssOrnek());
    };
    assert.equal(await calistir({ GUNDEM: 'kapali', HAVA: 'kapali', MEKAN_HABER: 'kapali' }, { kok, aralik: 0 }), 0);
    const v = JSON.parse(await readFile(path.join(kok, 'data/events.json'), 'utf8'));
    assert.deepEqual([v.etkinlikler[0].mekan.ad, v.etkinlikler[0].mekan.kaynak], ['Arter', 'liste']);
    assert.ok(sorulan.includes('https://etkinlik.io/rss/sorgu?mekanIds=1271'));
    assert.deepEqual(v.salonlar, [{ ad: 'Arter' }, { ad: 'Kapalı Salon' }]);
  } finally {
    globalThis.fetch = gercek;
    await rm(kok, { recursive: true, force: true });
  }
});

test('depodaki salon listesi okunur ve her satırın adı vardır', async () => {
  const s = JSON.parse(await readFile(new URL('../data/salonlar.json', import.meta.url), 'utf8'));
  assert.ok(s.some((x) => x.ad === 'Zorlu PSM' && x.adlar.includes('Zorlu Performans Sanatları Merkezi')));
  assert.ok(s.length > 30 && s.every((x) => x.ad && (!x.ilce || B.ILCELER.includes(x.ilce)) && (!x.eio || x.eio.every(Number.isInteger))));
});

test('anahtarsız çalışır: RSS verisi yazılır, bir liste düşerse bildirilir', async (t) => {
  const kok = await mkdtemp(path.join(os.tmpdir(), 'ban-'));
  await mkdir(path.join(kok, 'data'));
  await writeFile(path.join(kok, 'data/mekanlar.json'), '[]');
  const gercek = globalThis.fetch;
  for (const k of ['error', 'log', 'table']) t.mock.method(console, k, () => {});
  try {
    globalThis.fetch = async (u) => (String(u).endsWith('turIds=19') ? new Response('', { status: 404 }) : new Response(rssOrnek()));
    assert.equal(await calistir({}, { kok, aralik: 0 }), 0);
    const v = JSON.parse(await readFile(path.join(kok, 'data/events.json'), 'utf8'));
    assert.deepEqual(v.etkinlikler.map((e) => e.ad), ['Caz & Şiir']);
    assert.deepEqual(v.kaynaklar.filter((k) => k.ad.startsWith('Etkinlik.io') && k.durum !== 'kapali').map((k) => k.durum), ['tamam', 'hata']);
    globalThis.fetch = async () => new Response('<html>engel</html>');
    assert.equal(await calistir({}, { kok, aralik: 0 }), 1);
  } finally {
    globalThis.fetch = gercek;
    await rm(kok, { recursive: true, force: true });
  }
});

test('selam saate göre', () => {
  assert.deepEqual(['05:00', '11:59', '12:00', '18:00', '23:00', '02:00'].map(B.selam), ['Günaydın', 'Günaydın', 'İyi günler', 'İyi akşamlar', 'İyi geceler', 'İyi geceler']);
});

test('mekân yazıları süzülür', () => {
  const m = (ad, yol) => `<item><title>${ad}</title><link>https://www.oggusto.com${yol}</link><pubDate>Tue, 01 Dec 2026 10:00:00 +0000</pubDate></item>`;
  const r = mekanHaberAyikla(m('En Romantik Adresler', '/gastronomi/istanbul/a') + m("İstanbul'da Yeni Açılan Barlar", '/lifestyle/b') +
    m('Londra’da Yeni Açılan Mekanlar', '/seyahat/c') + m('İstanbul Etkinlik Rehberi', '/lifestyle/d') + m('Bangkok Restoranları', '/gastronomi/e'));
  assert.deepEqual(r.map((x) => x.url.slice(-1)), ['a', 'b']);
});

test('günün dilimleri', () => {
  assert.deepEqual(['00:30', '05:00', '11:59', '12:00', '17:59', '18:00'].map(B.dilim), ['Gece', 'Sabah', 'Sabah', 'Öğleden sonra', 'Öğleden sonra', 'Akşam']);
});

test('gündem akışları ayıklanır', () => {
  const m = (ad, gun, ek) => `<item><title>${ad}</title><description><![CDATA[<title>yanlış</title>]]></description><pubDate>${gun} Dec 2026 03:30:00 -0000</pubDate>${ek}</item>`;
  const ses = (u) => `<enclosure url="${u}" length="0" type="audio/mpeg"/>`;
  const r = gundemSesiAyikla(m('Özel Program | Konuk', '02', ses('https://a.example/ozel.mp3')) +
    m('İki konu, bir başlık | 1 Aralık 2026', '01', ses('https://a.example/1.mp3?a=1&amp;b=2')) + m('Eski | 30 Kasım 2026', '01', ses('http://a.example/eski.mp3')));
  assert.equal(r.ad, 'İki konu, bir başlık');
  assert.equal(r.url, 'https://a.example/1.mp3?a=1&b=2');
  const y = gundemYazilariAyikla(m('Haftalık', '01', '<link>https://a.example/eski</link>') + m('Haftalık', '05', '<link>https://a.example/yeni</link>') + m('Bağlantısız', '04', '<link>javascript:x</link>'));
  assert.deepEqual(y.map((x) => x.url), ['https://a.example/yeni']);
  const oz = gundemYazilariAyikla('<item><title>Konu başlığı</title><link>https://a.example/k</link><pubDate>05 Dec 2026 03:30:00 -0000</pubDate><description><![CDATA[<p>Bu yazı bir konuyu iki üç cümleyle anlatan kısa bir özettir.</p>]]></description></item>');
  assert.equal(oz[0].ozet, 'Bu yazı bir konuyu iki üç cümleyle anlatan kısa bir özettir.');
  assert.equal('ozet' in y[0], false);
});

test('hava yanıtı dönüştürülür', () => {
  const j = { current: { temperature_2m: 5.5, apparent_temperature: 2.4, weather_code: 3, wind_speed_10m: 18.2 },
    daily: { time: ['2026-12-01', '2026-12-02'], weather_code: [61, 0], temperature_2m_max: [7, null], temperature_2m_min: [4.4, 3], precipitation_probability_max: [60, 10] } };
  const h = B.havaDonustur(j);
  assert.deepEqual([h.simdi.sicaklik, h.simdi.hissedilen, h.simdi.durum, h.gunler.length], [6, 2, 'Kapalı', 1]);
  assert.deepEqual(B.havaOzeti(h, '2026-12-01'), { metin: '4–7°, hafif yağmur, yağış ihtimali %60', ogut: 'Şemsiye al. Kalın giyin.' });
  assert.equal(B.havaOzeti(h, '2026-12-09'), null);
  assert.equal(B.havaDonustur({ error: true }), null);
  assert.match(B.havaAdresi({ lat: 40.99, lng: 29.02 }), /^https:\/\/api\.open-meteo\.com\/v1\/forecast\?latitude=40\.99&longitude=29\.02/);
});

test('manzara türü ve günün evresi', () => {
  assert.deepEqual([0, 2, 3, 48, 51, 82, 73, 86, 95, null].map(B.havaTuru), ['acik', 'parcali', 'bulutlu', 'sis', 'yagmur', 'yagmur', 'kar', 'kar', 'firtina', 'bulutlu']);
  const evre = (s) => B.gunEvresi(new Date(`2026-12-01T${s}:00+03:00`));
  assert.deepEqual(['03:00', '08:10', '12:00', '17:20', '18:30'].map(evre), ['gece', 'safak', 'gunduz', 'aksam', 'gece']);
});

test('manzara her hava ve saat için çizilir', async () => {
  await import('../manzara.js');
  for (const tur of ['acik', 'parcali', 'bulutlu', 'sis', 'yagmur', 'kar', 'firtina']) {
    for (const evre of ['safak', 'gunduz', 'aksam', 'gece']) assert.doesNotMatch(globalThis.BAN_MANZARA.manzara(tur, evre), /undefined|NaN/);
    assert.match(globalThis.BAN_MANZARA.simge(tur), /^<svg/);
  }
});

test('son haberler yalnızca bianet bağlantılarıdır', () => {
  const m = (ad, link, saat) => `<item><title><![CDATA[${ad}]]></title><link>${link}</link><pubDate>Tue, 01 Dec 2026 ${saat}:00 +0300</pubDate></item>`;
  const r = canliHaberAyikla(m('Eski', 'https://bianet.org/haber/a', '09:00') + m('Yeni', 'https://bianet.org/haber/b', '10:00') + m('Dış', 'https://baska.example/c', '11:00'));
  assert.deepEqual(r.map((x) => x.ad), ['Yeni', 'Eski']);
});

test('bildirimler: sabah özeti, yalnızca yeni haber, gece sessiz', () => {
  const h = (n, saat) => ({ ad: 'Haber ' + n, url: 'https://bianet.org/haber/' + n, tarih: `2026-12-01T${saat}:00.000Z`, kaynak: 'bianet' });
  const veri = { etkinlikler: [], gundem: { ses: null, canli: [h(3, '09:00'), h(2, '08:00'), h(1, '07:00')] } };
  const ogle = new Date('2026-12-01T12:23:00+03:00');
  const r = bildirimHazirla({ mod: 'gundem', veri, onceki: { gundem: { canli: [h(1, '07:00')] } }, simdi: ogle });
  assert.equal(r.message, 'Haber 3\nve 1 yeni haber daha');
  assert.equal(r.click, 'https://bianet.org/haber/3');
  assert.equal(bildirimHazirla({ mod: 'gundem', veri, onceki: veri, simdi: ogle }), null);
  assert.equal(bildirimHazirla({ mod: 'gundem', veri, onceki: null, simdi: ogle }), null);
  assert.equal(bildirimHazirla({ mod: 'gundem', veri, onceki: { gundem: { canli: [] } }, simdi: ogle }), null);
  assert.equal(bildirimHazirla({ mod: 'gundem', veri, onceki: { gundem: { canli: [h(1, '07:00')] } }, simdi: new Date('2026-12-01T23:23:00+03:00') }), null);
  const s = bildirimHazirla({ mod: 'sabah', veri, simdi: new Date('2026-12-01T07:47:00+03:00'), ad: 'Seda' });
  assert.equal(s.title, 'Günaydın Seda');
  assert.match(s.message, /Gündem: Haber 3/);
});

test('bildirim gizli konu olmadan gönderilmez', async () => {
  const gercek = globalThis.fetch;
  const giden = [];
  globalThis.fetch = async (u, o) => { giden.push([u, JSON.parse(o.body)]); return new Response('{}'); };
  try {
    assert.equal(await gonder({ BILDIRIM_MODU: 'deneme' }), 'konu yok');
    assert.equal(await gonder({ BILDIRIM_MODU: 'deneme', NTFY_KONU: 'kisa' }), 'konu geçersiz');
    assert.equal(await gonder({ NTFY_KONU: 'deneme-konusu-123456' }), 'mod yok');
    assert.equal(giden.length, 0);
    assert.equal(await gonder({ BILDIRIM_MODU: 'deneme', NTFY_KONU: 'deneme-konusu-123456' }), 'gönderildi');
    assert.equal(giden[0][1].topic, 'deneme-konusu-123456');
  } finally { globalThis.fetch = gercek; }
});

test('sanatçı eşleşmesi: yalnızca konserde, tam adla', () => {
  const s = [{ ad: 'Duman' }, { ad: 'Levent Yüksel', takip: true }, { ad: 'Moğollar' }, { ad: 'Madrigal' }, { ad: 'DJ' }];
  const bak = (ad, kategori = 'Konser') => B.sanatciEslesmesi({ ad, kategori }, s)?.ad || null;
  assert.equal(bak('Duman Konseri'), 'Duman');
  assert.equal(bak('Duman'), 'Duman');
  assert.equal(bak('Duman Altında Bir Gece'), null);
  assert.equal(bak('LEVENT YÜKSEL - Akustik'), 'Levent Yüksel');
  assert.equal(bak('Alternatif Pazar- Moğollar 60. Yıl'), 'Moğollar');
  assert.equal(bak('Yeni Yıl Kasabası: Madrigal - Od Band'), 'Madrigal');
  assert.equal(bak('Levent Yüksel Şarkıları'), null);
  assert.equal(bak('Duman Tribute Night'), null);
  assert.equal(bak('Duman', 'Sahne'), null);
  assert.equal(bak('Geçmişten Günümüze Pop - DJ Can Giray'), null);
  assert.equal(B.sanatciEslesmesi({ ad: 'Duman', kategori: 'Konser' }, []), null);
  for (const ad of ['Duman Harbiye Konseri', 'Duman Açıkhava Konseri', 'Duman Yılbaşı Konseri', 'Duman Yeni Yıl Konseri', 'Duman @ Volkswagen Arena', 'Duman İstanbul', 'Duman’la Yılbaşı'])
    assert.equal(bak(ad), 'Duman', ad);
  for (const ad of ['Levent Yüksel Şarkılarıyla Bir Gece', 'Levent Yüksel Gecesi - Ayşe Yılmaz', 'Levent Yüksel Anma Konseri', 'Levent Yüksel’i Anıyoruz', 'Levent Yüksel Türküleri',
    'Levent Yüksel’e Saygı Gecesi', 'Levent Yüksel Tributes by Echoes', 'The Music of Levent Yüksel', 'Levent Yüksel Kültür Merkezi Yeni Yıl Konseri'])
    assert.equal(bak(ad), null, ad);
});

test('sevilen sanatçı öneriyi öne alır ve nedenini yazar', () => {
  const o = B.oneri({ ad: 'Duman Konseri', kategori: 'Konser', mekan: {} }, {}, [], {}, [{ ad: 'Duman' }]);
  assert.ok(o.puan >= 6);
  assert.equal(o.nedenler[0], 'Sevdiğin sanatçı: Duman');
  assert.equal(B.oneri({ ad: 'Duman', kategori: 'Konser', mekan: {} }, {}, [], {}, [{ ad: 'Duman' }]).nedenler[0], 'Sevdiğin sanatçı');
  assert.equal(B.oneri({ ad: 'Duman', kategori: 'Konser', mekan: {} }, {}, [], {}).puan, 0);
});

test('afiş yalnızca https ise ve boş varsayılan görsel değilse gösterilir', () => {
  assert.equal(B.afisUrl('https://x.test/EtkinlikAfis/a.avif'), 'https://x.test/EtkinlikAfis/a.avif');
  for (const kotu of [null, '', 'http://x.test/a.jpg', 'javascript:alert(1)', 'data:image/png;base64,AA', 'https://x.test/EtkIO/PublicSite/VarsayilanAfisler/4.jpg'])
    assert.equal(B.afisUrl(kotu), null, String(kotu));
});

test('çok kısa ya da genel adlar eşleştirmeye alınmaz', () => {
  for (const ad of ['Duman', 'Sezen Aksu', 'MFÖ']) assert.equal(B.eslesebilir(ad), true, ad);
  for (const ad of ['', 'Ay', 'DJ', 'Caz', '!!!']) assert.equal(B.eslesebilir(ad), false, ad);
});

test('bilet araması satıcıyla sınırlıdır ve ay ekini atar', () => {
  assert.equal(B.aramaAdi('Dansın Ritmi - Aralık Ayı Etkinlikleri'), 'Dansın Ritmi');
  assert.equal(B.aramaAdi('Bu Gece Boğazdayız - Aralık'), 'Bu Gece Boğazdayız');
  assert.equal(B.aramaAdi('Can Güngör - Elektrikli Tam Kadro'), 'Can Güngör - Elektrikli Tam Kadro');
  const a = B.biletAramalari('Tanita "T" Tikaram');
  assert.deepEqual(a.map((x) => x.satici), ['Biletix', 'Passo']);
  assert.equal(new URL(a[0].url).hostname, 'www.google.com');
  assert.equal(new URL(a[0].url).searchParams.get('q'), 'site:biletix.com Tanita T Tikaram');
  assert.match(new URL(a[1].url).searchParams.get('q'), /^site:passo\.com\.tr /);
});

test('çalma listesi yalnızca Spotify bağlantısından okunur', () => {
  const id = '37i9dQZF1DXcBWIGoYBM5M';
  assert.deepEqual(B.spotifyListe(`https://open.spotify.com/intl-tr/playlist/${id}?si=abc`),
    { url: `https://open.spotify.com/playlist/${id}`, gomme: `https://open.spotify.com/embed/playlist/${id}` });
  for (const kotu of ['', 'https://example.com/playlist/' + id, 'http://open.spotify.com/playlist/' + id, 'https://open.spotify.com/track/' + id, 'javascript:alert(1)'])
    assert.equal(B.spotifyListe(kotu), null, kotu);
});

test('derleme hediye listesini yalnızca dist içine yazar', async () => {
  const kok = new URL('..', import.meta.url);
  const once = await readFile(new URL('config.js', kok), 'utf8');
  const { execFileSync } = await import('node:child_process');
  const kopya = await mkdtemp(path.join(os.tmpdir(), 'ban-derle-'));
  const { cp } = await import('node:fs/promises');
  const { fileURLToPath } = await import('node:url');
  await cp(fileURLToPath(kok), kopya, { recursive: true, filter: (k) => !/(\.env$|\.git$|node_modules)/.test(k) });
  execFileSync(process.execPath, [path.join(kopya, 'scripts', 'build.mjs')], { env: { ...process.env, CALMA_LISTESI: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M' } });
  const cikti = await readFile(path.join(kopya, 'dist', 'config.js'), 'utf8');
  const ortam = {}; new Function('window', cikti)(ortam);
  assert.equal(ortam.BAN_CONFIG.calmaListesi.baslik, 'Sana bir liste');
  assert.ok(B.spotifyListe(ortam.BAN_CONFIG.calmaListesi.adres));
  for (const d of ['index.html', 'app.js', 'lib.js']) assert.ok(existsSync(path.join(kopya, 'dist', d)), d);
  /* Sayfadaki her stil ve kod adresi, o dosyanın içeriğine bağlı bir sürüm izi taşır. */
  const sayfa = await readFile(path.join(kopya, 'dist', 'index.html'), 'utf8');
  const adresler = [...sayfa.matchAll(/(?:href|src)="([\w-]+\.(?:css|js))(\?v=[0-9a-f]{10})?"/g)];
  assert.ok(adresler.length >= 6);
  const { createHash } = await import('node:crypto');
  for (const [, dosya, iz] of adresler) {
    assert.ok(iz, dosya);
    assert.equal(iz.slice(3), createHash('sha256').update(await readFile(path.join(kopya, 'dist', dosya))).digest('hex').slice(0, 10), dosya);
  }
  assert.equal(await readFile(new URL('config.js', kok), 'utf8'), once);
  await rm(kopya, { recursive: true, force: true });
});

test('haber başlıkları: temizlik, etiket, birleştirme', () => {
  assert.equal(B.haberTemiz('YARIN OKULLAR TATİL Mİ 3 ARALIK PERŞEMBE?'), false);
  assert.equal(B.haberTemiz('Son dakika deprem mi oldu? Az önce deprem nerede oldu?'), false);
  assert.equal(B.haberTemiz('Bakan Fidan NATO toplantısına katılacak'), true);
  assert.equal(B.haberTemiz('x'.repeat(151)), false);
  assert.deepEqual(B.haberEtiketle('İstanbul için soğuk hava ve poyraz uyarısı'), { kat: 'Türkiye', ist: true, acil: false });
  assert.equal(B.haberEtiketle('19 il için sarı kod! Sağanak yağmur, kar ve fırtına var').acil, true);
  assert.equal(B.haberEtiketle('Kadıköy’de vapur seferleri iptal edildi').acil, true);
  assert.equal(B.haberEtiketle('Fatih Terim açıklama yaptı').ist, false);
  assert.equal(B.haberEtiketle('Galatasaray maçı sonrası transfer iddiası').kat, 'Spor');
  assert.equal(B.haberEtiketle('Dolar ve borsa güne nasıl başladı').kat, 'Ekonomi');
  assert.equal(B.haberEtiketle('Yeni sergi bu hafta açılıyor').kat, 'Kültür-sanat');
  assert.equal(B.haberEtiketle('Trump ve Putin görüştü').kat, 'Dünya');
  const simdi = '2026-12-02T12:00:00.000Z', h = (ad, url, tarih, kaynak) => ({ ad, url, tarih, kaynak });
  const r = B.haberBirlestir([
    h('Aynı haber', 'https://a.example/1', '2026-12-02T11:00:00.000Z', 'A'),
    h('Aynı haber', 'https://b.example/2', '2026-12-02T10:00:00.000Z', 'B'),
    h('Çok eski', 'https://a.example/3', '2026-11-30T11:00:00.000Z', 'A'),
    h('Gelecekte', 'https://a.example/4', '2026-12-02T20:00:00.000Z', 'A'),
    h('Yeni', 'https://b.example/5', '2026-12-02T11:30:00.000Z', 'B')], simdi);
  assert.deepEqual(r.map((x) => x.ad), ['Yeni', 'Aynı haber']);
  const cok = Array.from({ length: 20 }, (_, i) => h('Haber ' + i, 'https://a.example/' + i, `2026-12-02T11:${String(10 + i).padStart(2, '0')}:00.000Z`, 'A'));
  assert.equal(B.haberBirlestir(cok, simdi).length, 12);
});

test('haber akışı: yalnızca kendi alan adına giden bağlantılar, etiketli', () => {
  const m = (ad, link) => `<item><title><![CDATA[${ad}]]></title><link>${link}</link><pubDate>Wed, 02 Dec 2026 10:00:00 +0300</pubDate></item>`;
  const trt = HABER_AKISLARI.find((a) => a.ad === 'CNN Türk');
  const r = haberAyikla(m('İstanbul için soğuk hava ve poyraz uyarısı', 'https://www.cnnturk.com/turkiye/x-1') + m('Dış bağlantı', 'https://baska.example/x') + m('http bağlantı', 'http://www.cnnturk.com/y') + m('BÜYÜK HARFLİ BAŞLIK TAMAMEN BÜYÜK', 'https://www.cnnturk.com/z'), trt.ad, trt.alan);
  assert.deepEqual(r.map((x) => [x.ad, x.kaynak, x.ist]), [['İstanbul için soğuk hava ve poyraz uyarısı', 'CNN Türk', true]]);
  assert.deepEqual(HABER_AKISLARI.map((a) => a.ad), ['CNN Türk', 'Habertürk', 'bianet', 'Medyascope', 'Diken']);
});

test('haber özeti: kaynağın açıklaması temizlenir ve kısaltılır', () => {
  const baslik = 'Bakan Fidan NATO toplantısına katılacak';
  assert.equal(B.haberOzeti('<p>Dışişleri Bakanı Hakan Fidan, yarın Brüksel&#39;de yapılacak toplantıya katılacak.&nbsp;Toplantıda savunma harcamaları görüşülecek. Üçüncü cümle gelmez.</p>', baslik),
    'Dışişleri Bakanı Hakan Fidan, yarın Brüksel\'de yapılacak toplantıya katılacak. Toplantıda savunma harcamaları görüşülecek.');
  assert.equal(B.haberOzeti(baslik, baslik), null);
  assert.equal(B.haberOzeti('Kısa.', baslik), null);
  assert.equal(B.haberOzeti(baslik + ' - Toplantı yarın Brüksel\'de başlayacak ve iki gün sürecek.', baslik), 'Toplantı yarın Brüksel\'de başlayacak ve iki gün sürecek.');
  assert.ok(B.haberOzeti('Uzun ' + 'kelime '.repeat(80), baslik).length <= 260);
  const m = `<item><title>${baslik}</title><link>https://www.cnnturk.com/h/1</link><pubDate>Wed, 02 Dec 2026 10:00:00 +0300</pubDate><description><![CDATA[<p>Dışişleri Bakanı yarın Brüksel'e gidecek ve toplantıya katılacak.</p>]]></description></item>`;
  const [h] = haberAyikla(m, 'CNN Türk', 'cnnturk.com');
  assert.equal(h.ozet, "Dışişleri Bakanı yarın Brüksel'e gidecek ve toplantıya katılacak.");
  assert.equal('aciklama' in h, false);
});

test('haber özeti: yorum içinde görsel + CDATA, paragraflı açıklama ve arama motoru metni', () => {
  const trt = '\n<!--<img src="x.jpg" alt="Başlık"/>--><![CDATA[İstanbul\'da önümüzdeki üç gün soğuk hava etkili olacak. Poyraz bekleniyor.]]>';
  assert.equal(B.haberOzeti(trt, 'Başlık'), 'İstanbul\'da önümüzdeki üç gün soğuk hava etkili olacak. Poyraz bekleniyor.');
  assert.equal(B.haberOzeti('3 Aralık Perşembe okullar tatil mi, kar tatili son dakika, valilik duyuruları. Peki, yarın okullar tatil mi?', 'x'), null);
  assert.equal(B.haberOzeti('', 'x'), null);
});

test('spotify bağlantısı: liste, albüm, sanatçı, parça; başka adres reddedilir', () => {
  const id = '0TnOYISbd1XYRBk9myaseg';
  assert.deepEqual(['playlist', 'album', 'artist', 'track', 'show', 'episode'].map((t) => B.spotifyOge(`https://open.spotify.com/${t}/${id}?si=abc`)?.tur), ['playlist', 'album', 'artist', 'track', 'show', 'episode']);
  assert.equal(B.spotifyOge(`https://open.spotify.com/intl-tr/artist/${id}`).gomme, `https://open.spotify.com/embed/artist/${id}`);
  assert.equal(B.spotifyOge(`https://open.spotify.com/track/${id}`).yukseklik, 152);
  assert.equal(B.spotifyOge(`https://open.spotify.com/artist/${id}`).yukseklik, 352);
  for (const k of [`http://open.spotify.com/artist/${id}`, `https://evil.example/artist/${id}`, `https://open.spotify.com/user/${id}`, `https://open.spotify.com.evil.example/artist/${id}`, '', null]) assert.equal(B.spotifyOge(k), null);
  assert.equal(B.spotifyListe(`https://open.spotify.com/playlist/${id}`).gomme, `https://open.spotify.com/embed/playlist/${id}`);
});

test('haber özeti: Diken ve Medyascope açıklamaları (ilk paragraf özet, artıklar atılır)', () => {
  const diken = '<a href="https://www.diken.com.tr/bes-ilde-egitime-ara/">Beş ilde eğitime ara</a> 02.12.2026 <a href="https://www.diken.com.tr">Diken</a><p>Olumsuz hava koşulları nedeniyle beş ilde eğitime ara verildi.</p><p>The post <a href="x">Beş ilde eğitime ara</a> appeared first on #site_linkat 02.12.2026 .</p>';
  assert.equal(B.haberOzeti(diken, 'Beş ilde eğitime ara'), 'Olumsuz hava koşulları nedeniyle beş ilde eğitime ara verildi.');
  const medya = '<p>Donald Trump, Türkiye’nin S-400 hava savunma sistemlerinden vazgeçmeyi kabul ettiğini söyledi.</p><p><a href="x">Donald Trump başlık</a> <a href="y">Medyascope</a></p>';
  assert.equal(B.haberOzeti(medya, 'Donald Trump başlık'), 'Donald Trump, Türkiye’nin S-400 hava savunma sistemlerinden vazgeçmeyi kabul ettiğini söyledi.');
  assert.equal(B.haberOzeti('<p>Kısa</p><p>The post x appeared first on Diken.</p>', 'x'), null);
});

test('ulaşım haberi: İstanbul adları tek başına, genel sözcükler İstanbul işaretiyle', () => {
  assert.equal(B.ulasimHaberiMi('Marmaray seferleri gece 02.00’ye kadar uzatıldı', false), true);
  assert.equal(B.ulasimHaberiMi('Şehir Hatları vapur seferleri iptal edildi', true), true);
  assert.equal(B.ulasimHaberiMi('Kadıköy’de metro hattında arıza', true), true);
  assert.equal(B.ulasimHaberiMi('Ankara’da metro seferleri aksadı', false), false);
  assert.equal(B.ulasimHaberiMi('Galatasaray maçı için ek sefer', false), false);
  assert.equal(B.ulasimHaberiMi('Dolar güne yükselişle başladı', true), false);
});

test('kaydedilen etkinlik: saat, tarih ve listeden düşme yalnızca güvenilir durumda söylenir', () => {
  const simdi = new Date('2026-12-02T15:00:00Z').getTime();
  const e = (id, ad, baslangic, ek = {}) => ({ id, ad, baslangic, saatVar: true, kaynak: 'Etkinlik.io', kaynaklar: ['Etkinlik.io'], ...ek });
  const k = e('eio-1', 'Ragıb Narin', '2026-12-05T21:00:00+03:00');
  const tamam = [{ ad: 'Etkinlik.io RSS', durum: 'tamam', adet: 3 }], taze = new Date(simdi - 36e5).toISOString();
  const ufukta = e('eio-9', 'Başka', '2026-12-09T20:00:00+03:00');
  const D = (liste, kaynaklar = tamam, uretildi = taze, kayit = k) => B.kayitDegisikligi(kayit, liste, kaynaklar, uretildi, simdi);
  assert.equal(D([k, ufukta]), null);
  assert.deepEqual(D([e('eio-1', 'Ragıb Narin', '2026-12-05T20:00:00+03:00'), ufukta]), { tur: 'saat', eski: '21:00', yeni: '20:00' });
  assert.equal(D([e('eio-1', 'Ragıb Narin', '2026-12-05T20:00:00+03:00', { seanslar: [{ baslangic: '2026-12-05T20:00:00+03:00', saatVar: true }, { baslangic: '2026-12-05T21:00:00+03:00', saatVar: true }] }), ufukta]), null);
  assert.deepEqual(D([e('eio-1', 'Ragıb Narin', '2026-12-06T21:00:00+03:00'), ufukta]), { tur: 'tarih', yeniGun: '2026-12-06' });
  assert.deepEqual(D([e('eio-2', 'Ragıb Narin', '2026-12-07T21:00:00+03:00'), ufukta]), { tur: 'tarih', yeniGun: '2026-12-07' });
  assert.deepEqual(D([ufukta]), { tur: 'yok' });
  assert.equal(D([ufukta], [{ ad: 'Etkinlik.io RSS', durum: 'hata', adet: 0 }]), null);
  assert.equal(D([ufukta], tamam, new Date(simdi - 20 * 36e5).toISOString()), null);
  assert.equal(D([e('eio-9', 'Başka', '2026-12-05T20:00:00+03:00')]), null);
  assert.deepEqual(D([ufukta], tamam, taze, { ...k, secim: true }), { tur: 'yok' });
  assert.equal(D([k, ufukta], tamam, taze, { ...k, secim: true, baslangic: '2026-12-05T22:00:00+03:00' }), null);
  assert.equal(D([ufukta], tamam, taze, { ...k, baslangic: '2026-12-01T21:00:00+03:00' }), null);
});

test('bilet hatırlatıcısı .ics: İstanbul saati UTC’ye çevrilir, hatırlatma başlangıçta çalar', () => {
  const m = B.hatirlatmaIcs({ id: 'eio-1', ad: 'Ragıb Narin, canlı', url: 'https://example.com/a' }, '2026-12-03', '12:00', Date.UTC(2026, 11, 2));
  assert.ok(m.includes('DTSTART:20261203T090000Z') && m.includes('TRIGGER:PT0M') && m.includes('SUMMARY:Bilet al: Ragıb Narin\\, canlı') && m.includes('URL:https://example.com/a'));
  assert.equal(B.hatirlatmaIcs({ id: 'x', ad: 'A' }, 'yanlış', '12:00', 0), null);
  assert.ok(!B.hatirlatmaIcs({ id: 'x', ad: 'A', url: 'javascript:alert(1)' }, '2026-12-03', '12:00', 0).includes('javascript'));
});

test('selam günün saatine göre değişir', () => {
  const S = (s) => B.selam(s);
  assert.deepEqual(['04:59', '05:00', '11:59', '12:00', '17:59', '18:00', '22:59', '23:00', '00:30'].map(S),
    ['İyi geceler', 'Günaydın', 'Günaydın', 'İyi günler', 'İyi günler', 'İyi akşamlar', 'İyi akşamlar', 'İyi geceler', 'İyi geceler']);
});

test('yedek: yalnızca kullanıcının seçtikleri girer, geçici değerler girmez', () => {
  const y = B.yedekHazirla({ favori: ['a'], kayitli: { x: { ad: 'A' } }, calmam: '', bildirilen: { z: 1 }, 'not-goruldu': true, tercih: null, haberKat: 5 }, Date.UTC(2026, 11, 8));
  assert.equal(y.uygulama, 'Entracte');
  assert.deepEqual(Object.keys(y.veri).sort(), ['calmam', 'favori', 'kayitli']);
  assert.equal(y.tarih, '2026-12-08T00:00:00.000Z');
});

test('yedek: geri yükleme yedekten yedeğe aynı veriyi verir', () => {
  const veri = { favori: ['a', 'b'], kayitli: { x: { ad: 'A' } }, sanatcilar: [{ ad: 'Sezen Aksu' }], renk2: 'gece', ruh: { gun: '2026-12-08', deger: 'x' } };
  const c = B.yedekCoz(JSON.stringify(B.yedekHazirla(veri, 0)));
  assert.equal(c.tamam, true);
  assert.deepEqual(c.veri, veri);
  assert.equal(c.adet, 5);
  assert.deepEqual(B.yedekOzeti(c.veri), { kayit: 1, favori: 2, gidilen: 0, mekan: 0, sanatci: 1 });
});

test('yedek: bozuk, yabancı ya da zararlı dosya reddedilir ya da süzülür', () => {
  const hata = (m) => B.yedekCoz(m).tamam === false;
  assert.ok(hata('') && hata('{bozuk') && hata('[]') && hata('{"uygulama":"Baska","surum":1,"veri":{"favori":[]}}'));
  assert.ok(hata('{"uygulama":"Entracte","surum":2,"veri":{"favori":[]}}'));
  assert.ok(hata('{"uygulama":"Entracte","surum":1,"veri":{}}'));
  assert.ok(hata('{"uygulama":"Entracte","surum":1,"veri":{"favori":"dizi değil"}}'));
  assert.ok(hata(' '.repeat(3 * 1024 * 1024) + '{}'));
  const c = B.yedekCoz('{"uygulama":"Entracte","surum":1,"veri":{"favori":["a"],"__proto__":{"x":1},"constructor":[],"bilinmeyen":[1],"tercih":[]}}');
  assert.equal(c.tamam, true);
  assert.deepEqual(c.veri, { favori: ['a'] });
  assert.equal({}.x, undefined);
});

test('karşılama cümlesi günün diliminden ve haftanın gününden seçilir', () => {
  const ist = (g, sa) => Date.parse(`2026-12-${g}T${sa}:00+03:00`);
  /* 8 Aralık 2026 salı, 11 cuma, 12 cumartesi, 13 pazar, 14 pazartesi */
  assert.equal(B.gunSozu(ist('08', '09:00')), 'Bugün şehirde neler olduğuna bak.');
  assert.equal(B.gunSozu(ist('08', '14:00')), 'Akşam için hâlâ vakit var.');
  assert.equal(B.gunSozu(ist('08', '20:00')), 'Bu akşam için seçenekler burada.');
  assert.equal(B.gunSozu(ist('08', '23:30')), 'Geç oldu. Yarına bakabilirsin.');
  assert.equal(B.gunSozu(ist('08', '02:00')), 'Geç oldu. Yarına bakabilirsin.');
  assert.equal(B.gunSozu(ist('11', '20:00')), 'Cuma akşamı, şehir açık.');
  assert.equal(B.gunSozu(ist('12', '10:00')), 'Cumartesi sabahı, acele yok.');
  assert.match(B.gunSozu(ist('13', '15:00')), /Matine/);
  assert.match(B.gunSozu(ist('13', '19:00')), /Hafta sekmesinde/);
  assert.match(B.gunSozu(ist('14', '08:00')), /Hafta sekmesinde/);
  assert.equal(B.gunSozu(ist('14', '15:00')), 'Akşam için hâlâ vakit var.');
  /* Her gün ve her dilim için boş olmayan bir cümle vardır. */
  for (let g = 7; g <= 13; g++) for (const sa of ['03', '08', '14', '20', '23']) assert.ok(B.gunSozu(ist(String(g).padStart(2, '0'), `${sa}:00`)).length > 10);
});
