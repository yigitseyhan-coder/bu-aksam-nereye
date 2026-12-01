// Yayımlanacak dosyaları dist/ klasörüne kopyalar ve varsa Google tarayıcı anahtarını ekler.
import { cp, mkdir, rm, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import path from 'node:path';

const KOK = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CIKTI = path.join(KOK, 'dist');
await rm(CIKTI, { recursive: true, force: true });
await mkdir(path.join(CIKTI, 'data'), { recursive: true });
for (const d of ['index.html', 'app.css', 'app.js', 'lib.js', 'manzara.js', 'fonts', 'sample.js', 'config.js', 'sw.js', 'manifest.webmanifest', 'icons', 'data/mekanlar.json', 'data/events.json']) {
  if (existsSync(path.join(KOK, d))) await cp(path.join(KOK, d), path.join(CIKTI, d), { recursive: true });
}
/* Yayın ayarından gelen değerler dist/config.js sonuna eklenir; depoya yazılmaz. */
const ekler = [];
const { GOOGLE_MAPS_KEY, GOOGLE_MAP_ID, CALMA_LISTESI } = process.env;
if (GOOGLE_MAPS_KEY) {
  ekler.push(`window.BAN_CONFIG.googleMapsKey = ${JSON.stringify(GOOGLE_MAPS_KEY)};`);
  if (GOOGLE_MAP_ID) ekler.push(`window.BAN_CONFIG.haritaId = ${JSON.stringify(GOOGLE_MAP_ID)};`);
}
if (CALMA_LISTESI) ekler.push(`window.BAN_CONFIG.calmaListesi = { ...window.BAN_CONFIG.calmaListesi, adres: ${JSON.stringify(CALMA_LISTESI.trim())} };`);
if (ekler.length) {
  const ayar = await readFile(path.join(CIKTI, 'config.js'), 'utf8');
  await writeFile(path.join(CIKTI, 'config.js'), `${ayar}\n${ekler.join('\n')}\n`);
}
/* Her dosya içeriğinin izini adresinde taşır: yeni sürümde tarayıcı eski stil ya da kodu yeni sayfayla karıştırmaz. */
let sayfa = await readFile(path.join(CIKTI, 'index.html'), 'utf8');
for (const [tum, ozellik, dosya] of [...sayfa.matchAll(/(href|src)="([\w-]+\.(?:css|js))"/g)]) {
  const iz = createHash('sha256').update(await readFile(path.join(CIKTI, dosya))).digest('hex').slice(0, 10);
  sayfa = sayfa.replace(tum, `${ozellik}="${dosya}?v=${iz}"`);
}
await writeFile(path.join(CIKTI, 'index.html'), sayfa);
console.log('dist/ hazır');
