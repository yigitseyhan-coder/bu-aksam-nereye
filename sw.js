/* Önce ağ: güncel veri gösterilir; bağlantı yoksa son kopya açılır. Google istekleri saklanmaz. */
const KASA = 'ban-v3';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (o) => o.waitUntil(
  caches.keys().then((a) => Promise.all(a.filter((k) => k !== KASA).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (o) => {
  const u = new URL(o.request.url);
  if (o.request.method !== 'GET' || u.origin !== location.origin) return;
  o.respondWith((async () => {
    const kasa = await caches.open(KASA);
    try {
      /* Tarayıcının kısa süreli belleği sunucuya sorulmadan kullanılmaz; değişmeyen dosya yeniden indirilmez. */
      const yanit = await fetch(o.request, { cache: 'no-cache' });
      if (yanit.ok) {
        /* Aynı dosyanın eski sürümü saklanmaz. */
        await kasa.delete(o.request, { ignoreSearch: true });
        await kasa.put(o.request, yanit.clone());
      }
      return yanit;
    } catch (h) {
      const eski = await kasa.match(o.request) || await kasa.match(o.request, { ignoreSearch: true });
      if (eski) return eski;
      throw h;
    }
  })());
});
self.addEventListener('notificationclick', (o) => {
  o.notification.close();
  o.waitUntil(self.clients.matchAll({ type: 'window' }).then((a) => (a[0] ? a[0].focus() : self.clients.openWindow('./'))));
});
