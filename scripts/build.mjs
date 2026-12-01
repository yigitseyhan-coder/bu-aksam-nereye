// Yayımlanacak dosyaları dist/ klasörüne kopyalar ve varsa Google tarayıcı anahtarını ekler.
import { cp, mkdir, rm, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CIKTI = path.join(KOK, 'dist');
await rm(CIKTI, { recursive: true, force: true });
await mkdir(path.join(CIKTI, 'data'), { recursive: true });
for (const d of ['index.html', 'app.css', 'app.js', 'lib.js', 'manzara.js', 'spotify.js', 'fonts', 'sample.js', 'config.js', 'sw.js', 'manifest.webmanifest', 'icons', 'data/mekanlar.json', 'data/events.json']) {
  if (existsSync(path.join(KOK, d))) await cp(path.join(KOK, d), path.join(CIKTI, d), { recursive: true });
}
/* Yayın ayarından gelen değerler dist/config.js sonuna eklenir; depoya yazılmaz. */
const ekler = [];
const { GOOGLE_MAPS_KEY, GOOGLE_MAP_ID, SPOTIFY_CLIENT_ID, CALMA_LISTESI } = process.env;
if (GOOGLE_MAPS_KEY) {
  ekler.push(`window.BAN_CONFIG.googleMapsKey = ${JSON.stringify(GOOGLE_MAPS_KEY)};`);
  if (GOOGLE_MAP_ID) ekler.push(`window.BAN_CONFIG.haritaId = ${JSON.stringify(GOOGLE_MAP_ID)};`);
}
if (SPOTIFY_CLIENT_ID) ekler.push(`window.BAN_CONFIG.spotifyKimlik = ${JSON.stringify(SPOTIFY_CLIENT_ID.trim())};`);
if (CALMA_LISTESI) ekler.push(`window.BAN_CONFIG.calmaListesi = { ...window.BAN_CONFIG.calmaListesi, adres: ${JSON.stringify(CALMA_LISTESI.trim())} };`);
if (ekler.length) {
  const ayar = await readFile(path.join(CIKTI, 'config.js'), 'utf8');
  await writeFile(path.join(CIKTI, 'config.js'), `${ayar}\n${ekler.join('\n')}\n`);
}
console.log('dist/ hazır');
