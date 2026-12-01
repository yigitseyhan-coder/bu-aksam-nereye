// Bilgisayarında denemek için: node scripts/serve.mjs  →  http://localhost:8080
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// "node scripts/serve.mjs dist" derlenmiş klasörü sunar.
const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', process.argv[2] || '.');
const TUR = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.ttf': 'font/ttf', '.otf': 'font/otf' };
const port = Number(process.env.PORT) || 8080;

createServer(async (istek, yanit) => {
  try {
    let yol = decodeURIComponent(new URL(istek.url, 'http://x').pathname);
    if (yol.endsWith('/')) yol += 'index.html';
    const dosya = path.join(KOK, yol);
    // Gizli dosyalar (.env gibi) ve klasör dışı yollar sunulmaz.
    if (!dosya.startsWith(KOK + path.sep) || yol.split('/').some((p) => p.startsWith('.')) || !TUR[path.extname(dosya)]) throw new Error('yok');
    const icerik = await readFile(dosya);
    yanit.writeHead(200, { 'Content-Type': TUR[path.extname(dosya)] + '; charset=utf-8', 'Cache-Control': 'no-store' });
    yanit.end(icerik);
  } catch {
    yanit.writeHead(404).end('Bulunamadı');
  }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
