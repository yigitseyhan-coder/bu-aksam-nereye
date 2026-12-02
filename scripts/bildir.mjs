// Telefona bildirim (ntfy.sh). Konu adı gizlidir: yalnızca NTFY_KONU ortam değişkeninden okunur, kayda yazılmaz.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import '../lib.js';

const B = globalThis.BAN;
const KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/* Gönderilecek bir şey yoksa null döner. mod: 'sabah' | 'gundem' | 'deneme' */
export function bildirimHazirla({ mod, veri, onceki, simdi = new Date(), ad = '', adres = '' }) {
  const bugun = B.gun(simdi);
  const canli = (veri?.gundem?.canli || []).filter((h) => B.guvenliUrl(h.url));
  const tikla = B.guvenliUrl(adres) || undefined;
  if (mod === 'deneme') return { title: 'Deneme', message: 'Matine Suare uyarıları çalışıyor.', click: tikla };
  if (mod === 'sabah') {
    const hava = B.havaOzeti(veri?.hava, bugun);
    const ses = veri?.gundem?.ses && B.gun(veri.gundem.ses.tarih) === bugun ? veri.gundem.ses.ad : null;
    const baslik = ses || canli[0]?.ad;
    const sayi = B.gunlukBirlestir((veri?.etkinlikler || []).filter((e) => B.gundeMi(e, bugun) === 'baslayan')).length;
    return { title: `Günaydın${ad ? ' ' + ad : ''}`, click: tikla, message: [
      hava ? `Kadıköy: ${hava.metin}. ${hava.ogut}`.trim() : null,
      baslik ? `Gündem: ${baslik}` : null,
      sayi ? `Bugün ${sayi} etkinlik var.` : null,
      'Günün önerisi uygulamada.'].filter(Boolean).join('\n') };
  }
  if (mod === 'gundem') {
    const saat = Number(B.saat(simdi).slice(0, 2));
    /* Gece uyarı yok. Önceki yayın okunamadıysa neyin yeni olduğu bilinemez. */
    if (saat < 8 || saat >= 23 || !onceki?.gundem?.canli?.length) return null;
    const eski = new Set(onceki.gundem.canli.map((h) => h.url));
    const sinir = onceki.gundem.canli.reduce((a, h) => (h.tarih > a ? h.tarih : a), '');
    /* Çok kaynak olduğundan yalnızca acil ve İstanbul haberleri bildirilir (etiketsiz eski kayıtlar da geçer). */
    const yeni = canli.filter((h) => !eski.has(h.url) && h.tarih > sinir && (h.kat === undefined || h.acil || h.ist));
    if (!yeni.length) return null;
    return { title: `Gündem · ${yeni[0].kaynak}`, click: yeni[0].url,
      message: yeni[0].ad + (yeni.length > 1 ? `\nve ${yeni.length - 1} yeni haber daha` : '') };
  }
  return null;
}

export async function gonder(env, { kok = KOK } = {}) {
  const mod = env.BILDIRIM_MODU;
  if (!mod) return 'mod yok';
  if (!env.NTFY_KONU) return 'konu yok';
  if (!/^[A-Za-z0-9_-]{12,64}$/.test(env.NTFY_KONU)) { console.error('NTFY_KONU en az 12 karakter olmalı (harf, rakam, - ve _).'); return 'konu geçersiz'; }
  const oku = async (d) => { try { return JSON.parse(await readFile(path.join(kok, d), 'utf8')); } catch { return null; } };
  let ayar = '';
  try { ayar = await readFile(path.join(kok, 'config.js'), 'utf8'); } catch { /* ad olmadan gönderilir */ }
  const ad = ayar.match(/seda:\s*\{\s*ad:\s*'([^']*)'/)?.[1] || '';
  const ileti = bildirimHazirla({ mod, veri: await oku('data/events.json'), onceki: await oku('data/onceki.json'), ad, adres: env.SITE_URL });
  if (!ileti) return 'gönderilecek yok';
  try {
    const r = await fetch('https://ntfy.sh/', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ topic: env.NTFY_KONU, ...ileti }), signal: AbortSignal.timeout(20000) });
    if (!r.ok) { console.error('ntfy: HTTP ' + r.status); return 'hata'; }
  } catch { console.error('ntfy: bağlantı kurulamadı'); return 'hata'; }
  return 'gönderildi';
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log('Bildirim: ' + await gonder(process.env));
}
