// Yayımlanacak dosyaları dist/ klasörüne kopyalar ve varsa Google tarayıcı anahtarını ekler.
import { cp, mkdir, rm, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CIKTI = path.join(KOK, 'dist');
await rm(CIKTI, { recursive: true, force: true });
await mkdir(path.join(CIKTI, 'data'), { recursive: true });
for (const d of ['index.html', 'app.css', 'app.js', 'lib.js', 'manzara.js', 'fonts', 'sample.js', 'config.js', 'sw.js', 'manifest.webmanifest', 'icons', 'data/mekanlar.json', 'data/events.json']) {
  if (existsSync(path.join(KOK, d))) await cp(path.join(KOK, d), path.join(CIKTI, d), { recursive: true });
}
if (process.env.GOOGLE_MAPS_KEY) {
  const ayar = await readFile(path.join(CIKTI, 'config.js'), 'utf8');
  await writeFile(path.join(CIKTI, 'config.js'),
    `${ayar}\nwindow.BAN_CONFIG.googleMapsKey = ${JSON.stringify(process.env.GOOGLE_MAPS_KEY)};\n` +
    (process.env.GOOGLE_MAP_ID ? `window.BAN_CONFIG.haritaId = ${JSON.stringify(process.env.GOOGLE_MAP_ID)};\n` : ''));
}
console.log('dist/ hazır');
