/* Spotify: kullanıcının kendi hesabı. PKCE ile giriş yapılır, gizli anahtar yoktur.
   Giriş bilgisi ve sanatçı adları yalnızca bu tarayıcıda durur; bağlantı kesilince silinir. */
(function (g) {
  'use strict';
  const C = g.BAN_CONFIG || {};
  const ONIZLEME = !!g.BAN_ONIZLEME;
  const KAPSAM = 'user-top-read user-follow-read';
  const ANAHTAR = 'ban:spotify', GIRIS = 'ban:spotify-giris';
  const GUN = 864e5;
  /* Önizlemede gerçek hesap bağlanamaz; deneyim bu açıkça "örnek" olan listeyle gösterilir. */
  const ORNEK = [{ ad: 'Tanita Tikaram', url: 'https://open.spotify.com/search/Tanita%20Tikaram' },
    { ad: 'Levent Yüksel', url: 'https://open.spotify.com/search/Levent%20Y%C3%BCksel', takip: true }];

  let bellek = {};
  /* Liste uzun olabilir: metin değişmedikçe yeniden çözülmez. */
  let hamMetin = null, cozulmus = null;
  const oku = () => {
    try {
      const ham = g.localStorage.getItem(ANAHTAR);
      if (ham !== hamMetin) { hamMetin = ham; cozulmus = JSON.parse(ham); }
      return cozulmus || bellek;
    } catch { return bellek; }
  };
  const yaz = (k) => { bellek = k; try { g.localStorage.setItem(ANAHTAR, JSON.stringify(k)); } catch { /* depolama kapalıysa oturum boyunca bellekte */ } };
  const sil = () => { bellek = {}; try { g.localStorage.removeItem(ANAHTAR); g.localStorage.removeItem(GIRIS); } catch { /* yok */ } };

  const kimlik = () => String(C.spotifyKimlik || '').trim();
  const hazir = () => ONIZLEME || /^[A-Za-z0-9]{16,64}$/.test(kimlik());
  /* Spotify panelindeki "Redirect URI" ile harfi harfine aynı olmalı. */
  const donusAdresi = () => g.location.origin + g.location.pathname.replace(/index\.html$/, '');

  const harfler = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const rastgele = (n) => Array.from(g.crypto.getRandomValues(new Uint8Array(n)), (x) => harfler[x % harfler.length]).join('');
  const b64url = (buf) => g.btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const hata = (kod) => Object.assign(new Error('Spotify: ' + kod), { kod });

  function durum() {
    const k = oku();
    return { bagli: !!k.yenileme, sanatcilar: k.sanatcilar || [], alindi: k.alindi || 0, sorun: k.sorun || null, ornek: !!k.ornek };
  }

  async function baglan() {
    if (ONIZLEME) { yaz({ yenileme: 'ornek', ornek: true, sanatcilar: ORNEK, alindi: Date.now() }); return true; }
    if (!hazir()) return false;
    const dogrulayici = rastgele(64), isaret = rastgele(24);
    const ozet = await g.crypto.subtle.digest('SHA-256', new TextEncoder().encode(dogrulayici));
    g.localStorage.setItem(GIRIS, JSON.stringify({ dogrulayici, isaret }));
    g.location.assign('https://accounts.spotify.com/authorize?' + new URLSearchParams({ client_id: kimlik(), response_type: 'code',
      redirect_uri: donusAdresi(), scope: KAPSAM, state: isaret, code_challenge_method: 'S256', code_challenge: b64url(ozet) }));
    return false;
  }

  async function jeton(alanlar) {
    let y;
    try {
      y = await g.fetch('https://accounts.spotify.com/api/token', { method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: kimlik(), ...alanlar }) });
    } catch { throw hata('baglanti'); }
    const j = await y.json().catch(() => ({}));
    if (!y.ok || !j.access_token) throw hata(j.error === 'invalid_grant' ? 'sure' : 'baglanti');
    return j;
  }
  const jetonKaydi = (j, eski) => ({ ...eski, erisim: j.access_token, bitis: Date.now() + (j.expires_in || 3600) * 1000,
    yenileme: j.refresh_token || eski.yenileme, sorun: null });

  /* Aynı anda iki yenileme yapılmaz: yenileme jetonu her seferinde değişebilir. */
  const gecerli = (k) => !!k.erisim && Date.now() < k.bitis - 60000;
  async function yenile() {
    const k = oku();
    if (!k.yenileme) throw hata('kesildi');
    if (gecerli(k)) return k.erisim; /* beklerken başka sekme yenilemiş olabilir */
    let j;
    try { j = await jeton({ grant_type: 'refresh_token', refresh_token: k.yenileme }); }
    catch (h) {
      const simdi = oku();
      if (h.kod === 'sure' && simdi.yenileme !== k.yenileme && gecerli(simdi)) return simdi.erisim;
      throw h;
    }
    if (!oku().yenileme) throw hata('kesildi');
    const yeni = jetonKaydi(j, oku()); yaz(yeni); return yeni.erisim;
  }
  let yenilemeSozu = null;
  async function erisim() {
    const k = oku();
    if (!k.yenileme) throw hata('kesildi');
    if (gecerli(k)) return k.erisim;
    /* Tarayıcı destekliyorsa açık sekmeler sırayla yeniler. */
    if (!yenilemeSozu) yenilemeSozu = Promise.resolve(g.navigator?.locks ? g.navigator.locks.request('ban-spotify', yenile) : yenile())
      .finally(() => { yenilemeSozu = null; });
    return yenilemeSozu;
  }

  async function iste(yol) {
    const anahtar = await erisim();
    let y;
    try { y = await g.fetch('https://api.spotify.com/v1' + yol, { headers: { Authorization: 'Bearer ' + anahtar } }); }
    catch { throw hata('baglanti'); }
    if (y.status === 403) throw hata('izin');
    if (y.status === 401) { yaz({ ...oku(), erisim: null }); throw hata('baglanti'); }
    if (!y.ok) throw hata('baglanti');
    return y.json();
  }

  async function sanatcilariAl() {
    const liste = new Map();
    const ekle = (a, takip) => { if (a?.name && !liste.has(a.id || a.name)) liste.set(a.id || a.name, { ad: a.name, url: a.external_urls?.spotify || null, takip }); };
    for (const aralik of ['short_term', 'medium_term', 'long_term'])
      (await iste(`/me/top/artists?limit=50&time_range=${aralik}`)).items?.forEach((a) => ekle(a, false));
    let sonra = '';
    try {
      for (let i = 0; i < 4; i++) {
        const s = (await iste('/me/following?type=artist&limit=50' + (sonra ? '&after=' + encodeURIComponent(sonra) : ''))).artists;
        s?.items?.forEach((a) => ekle(a, true));
        sonra = s?.cursors?.after;
        if (!sonra) break;
      }
    } catch (h) {
      /* İlk bağlantıda yalnızca takip listesi alınamazsa dinlenenler yine kaydedilir. */
      if (h.kod !== 'baglanti' || oku().sanatcilar?.length || !liste.size) throw h;
      return { sanatcilar: [...liste.values()], sorun: 'baglanti' };
    }
    return { sanatcilar: [...liste.values()], sorun: null };
  }

  /* Günde bir kez (ya da istenince) sanatçı listesini tazeler. Sonuç: 'tamam', 'taze', 'yok' ya da hata kodu. */
  async function guncelle(zorla) {
    const k = oku();
    if (!k.yenileme) return 'yok';
    if (k.ornek) return 'taze';
    if (!zorla && !k.sorun && Date.now() - (k.alindi || 0) < GUN) return 'taze';
    try {
      const sonuc = await sanatcilariAl();
      if (!oku().yenileme) return 'yok';
      yaz({ ...oku(), ...sonuc, alindi: Date.now() });
      return 'tamam';
    } catch (h) {
      const kod = h.kod || 'baglanti';
      /* Güncelleme sürerken bağlantı kesildiyse hiçbir şey yazılmaz. */
      if (kod === 'kesildi' || !oku().yenileme) return 'yok';
      /* Süresi dolan ya da izni olmayan hesap bağlı sayılmaz; geçici hatada eldeki liste kalır. */
      if (kod === 'sure' || kod === 'izin') yaz({ sorun: kod });
      else yaz({ ...oku(), sorun: kod });
      return kod;
    }
  }

  /* Spotify'dan geri dönüşü işler. Dönüş yoksa null verir. */
  async function donus() {
    if (ONIZLEME) return null;
    const p = new URLSearchParams(g.location.search);
    if (!p.has('state') || !(p.has('code') || p.has('error'))) return null;
    let kayit = null;
    try { kayit = JSON.parse(g.localStorage.getItem(GIRIS)); g.localStorage.removeItem(GIRIS); } catch { /* yok */ }
    g.history.replaceState(null, '', g.location.pathname + g.location.hash);
    if (!kayit || kayit.isaret !== p.get('state')) return 'yarim';
    if (p.has('error')) return 'vazgecti';
    try {
      const j = await jeton({ grant_type: 'authorization_code', code: p.get('code'), redirect_uri: donusAdresi(), code_verifier: kayit.dogrulayici });
      yaz(jetonKaydi(j, {}));
    } catch (h) { return h.kod === 'sure' ? 'yarim' : h.kod; }
    return guncelle(true);
  }

  g.BAN_SPOTIFY = { hazir, durum, baglan, donus, guncelle, kes: sil };
})(globalThis);
