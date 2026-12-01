// node --test scripts/test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import '../lib.js';
import { calistir, tmDonustur, etkinlikDonustur, rssAyikla, mekanHaberAyikla, gundemSesiAyikla, gundemYazilariAyikla, canliHaberAyikla } from './fetch-events.mjs';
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

test('Spotify eşleşmesi: yalnızca konserde, tam adla', () => {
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

test('Spotify eşleşmesi öneriyi öne alır ve nedenini yazar', () => {
  const o = B.oneri({ ad: 'Duman Konseri', kategori: 'Konser', mekan: {} }, {}, [], {}, [{ ad: 'Duman' }]);
  assert.ok(o.puan >= 6);
  assert.match(o.nedenler[0], /dinliyorsun: Duman/);
  assert.equal(B.oneri({ ad: 'Duman', kategori: 'Konser', mekan: {} }, {}, [], {}, [{ ad: 'Duman' }]).nedenler[0], 'Spotify’da dinliyorsun');
  assert.equal(B.oneri({ ad: 'Duman', kategori: 'Konser', mekan: {} }, {}, [], {}).puan, 0);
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

/* spotify.js tarayıcı nesneleriyle, sahte yanıtlarla denenir. Gerçek Spotify'a istek gitmez. */
async function spotifyKur(yanitla) {
  const depo = new Map(), istekler = [];
  const ortam = {
    BAN_CONFIG: { spotifyKimlik: 'a'.repeat(32) }, BAN: B, crypto: globalThis.crypto, btoa, TextEncoder,
    localStorage: { getItem: (k) => depo.get(k) ?? null, setItem: (k, v) => depo.set(k, v), removeItem: (k) => depo.delete(k) },
    location: { origin: 'https://ornek.github.io', pathname: '/uygulama/', search: '', hash: '', assign(u) { this.giden = u; } },
    history: { replaceState() { ortam.location.search = ''; } },
    fetch: async (u, o) => { istekler.push([String(u), o]); const [kod, govde] = yanitla(String(u), o); return { ok: kod < 300, status: kod, json: async () => govde }; }
  };
  const kod = await readFile(new URL('../spotify.js', import.meta.url), 'utf8');
  new Function('globalThis', kod)(ortam);
  return { S: ortam.BAN_SPOTIFY, ortam, depo, istekler };
}
const spotifyYanit = (u) => u.includes('/api/token') ? [200, { access_token: 'e1', refresh_token: 'y1', expires_in: 3600 }]
  : u.includes('/me/top/') ? [200, { items: [{ id: '1', name: 'Duman', external_urls: { spotify: 'https://open.spotify.com/artist/1' } }] }]
    : [200, { artists: { items: [{ id: '1', name: 'Duman' }, { id: '2', name: 'Moğollar' }], cursors: { after: null } } }];

test('Spotify girişi: PKCE adresi, dönüş, sanatçılar ve bağlantıyı kesme', async () => {
  const { S, ortam, depo, istekler } = await spotifyKur(spotifyYanit);
  assert.equal(S.hazir(), true);
  assert.equal(await S.donus(), null);
  await S.baglan();
  const giden = new URL(ortam.location.giden), p = giden.searchParams;
  assert.equal(giden.origin + giden.pathname, 'https://accounts.spotify.com/authorize');
  assert.equal(p.get('redirect_uri'), 'https://ornek.github.io/uygulama/');
  assert.equal(p.get('code_challenge_method'), 'S256');
  assert.equal(p.get('scope'), 'user-top-read user-follow-read');
  assert.equal(p.has('client_secret'), false);
  ortam.location.search = `?code=abc&state=${p.get('state')}`;
  assert.equal(await S.donus(), 'tamam');
  assert.equal(ortam.location.search, '');
  const d = S.durum();
  assert.equal(d.bagli, true);
  assert.deepEqual(d.sanatcilar.map((x) => [x.ad, x.takip]), [['Duman', false], ['Moğollar', true]]);
  assert.match(String(istekler[0][1].body), /code_verifier=/);
  S.kes();
  assert.equal(S.durum().bagli, false);
  assert.equal(depo.size, 0);
});

test('Spotify: yanlış işaretli dönüş yok sayılır, izin reddi bildirilir', async () => {
  const { S, ortam, istekler } = await spotifyKur(spotifyYanit);
  await S.baglan();
  ortam.location.search = '?code=abc&state=baskasi';
  assert.equal(await S.donus(), 'yarim');
  assert.equal(istekler.length, 0);
  await S.baglan();
  ortam.location.search = `?error=access_denied&state=${new URL(ortam.location.giden).searchParams.get('state')}`;
  assert.equal(await S.donus(), 'vazgecti');
  assert.equal(S.durum().bagli, false);
});

test('Spotify: süresi dolan giriş kopar, geçici hatada liste kalır, listede olmayan hesap bildirilir', async () => {
  let kip = 'iyi';
  const { S, ortam, depo } = await spotifyKur((u) => kip === 'iyi' ? spotifyYanit(u)
    : kip === 'kopuk' ? [500, {}] : kip === 'sure' ? [400, { error: 'invalid_grant' }] : [403, {}]);
  const baglan = async () => { kip = 'iyi'; await S.baglan(); ortam.location.search = `?code=abc&state=${new URL(ortam.location.giden).searchParams.get('state')}`; await S.donus(); };
  await baglan();
  kip = 'kopuk';
  assert.equal(await S.guncelle(true), 'baglanti');
  assert.equal(S.durum().bagli, true);
  assert.equal(S.durum().sanatcilar.length, 2);
  const kayit = JSON.parse(depo.get('ban:spotify'));
  depo.set('ban:spotify', JSON.stringify({ ...kayit, bitis: 0 }));
  kip = 'sure';
  assert.equal(await S.guncelle(true), 'sure');
  assert.deepEqual([S.durum().bagli, S.durum().sorun], [false, 'sure']);
  await baglan();
  kip = 'yasak';
  assert.equal(await S.guncelle(true), 'izin');
  assert.equal(S.durum().bagli, false);
});

test('Spotify: güncelleme sürerken bağlantı kesilirse iz kalmaz', async () => {
  let ac;
  const kapi = new Promise((t) => { ac = t; });
  let beklet = false;
  const { S, ortam, depo, istekler } = await spotifyKur(spotifyYanit);
  await S.baglan();
  ortam.location.search = `?code=abc&state=${new URL(ortam.location.giden).searchParams.get('state')}`;
  await S.donus();
  const asil = ortam.fetch;
  ortam.fetch = async (u, o) => { if (beklet) await kapi; return asil(u, o); };
  beklet = true;
  const soz = S.guncelle(true);
  S.kes(); ac();
  assert.equal(await soz, 'yok');
  assert.equal(depo.size, 0);
  assert.equal(istekler.some(([, o]) => String(o?.body).includes('refresh_token=undefined')), false);
});

test('derleme Spotify kimliğini ve listeyi yalnızca dist içine yazar', async () => {
  const kok = new URL('..', import.meta.url);
  const once = await readFile(new URL('config.js', kok), 'utf8');
  const { execFileSync } = await import('node:child_process');
  const kopya = await mkdtemp(path.join(os.tmpdir(), 'ban-derle-'));
  const { cp } = await import('node:fs/promises');
  const { fileURLToPath } = await import('node:url');
  await cp(fileURLToPath(kok), kopya, { recursive: true, filter: (k) => !/(\.env$|\.git$|node_modules)/.test(k) });
  execFileSync(process.execPath, [path.join(kopya, 'scripts', 'build.mjs')], { env: { ...process.env, SPOTIFY_CLIENT_ID: 'b'.repeat(32), CALMA_LISTESI: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M' } });
  const cikti = await readFile(path.join(kopya, 'dist', 'config.js'), 'utf8');
  const ortam = {}; new Function('window', cikti)(ortam);
  assert.equal(ortam.BAN_CONFIG.spotifyKimlik, 'b'.repeat(32));
  assert.equal(ortam.BAN_CONFIG.calmaListesi.baslik, 'Sana bir liste');
  assert.ok(B.spotifyListe(ortam.BAN_CONFIG.calmaListesi.adres));
  assert.ok(existsSync(path.join(kopya, 'dist', 'spotify.js')));
  assert.equal(await readFile(new URL('config.js', kok), 'utf8'), once);
  await rm(kopya, { recursive: true, force: true });
});
