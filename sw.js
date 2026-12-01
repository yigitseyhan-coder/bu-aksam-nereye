/* Önce ağ: güncel veri gösterilir; bağlantı yoksa son kopya açılır. Google istekleri saklanmaz. */
const KASA = 'ban-v3';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (o) => o.waitUntil(
  caches.keys().then((a) => Promise.all(a.filter((k) => k !== KASA).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (o) => {
  const u = new URL(o.request.url);
  if (o.request.method !== 'GET' || u.origin !== location.origin) return;
  o.respondWith((async () => {
    /* Telefonda depo dolu ya da kapalıysa kopya tutulamaz; sayfa yine de açılmalı. */
    const kasa = await caches.open(KASA).catch(() => null);
    try {
      /* Tarayıcının kısa süreli belleği sunucuya sorulmadan kullanılmaz; değişmeyen dosya yeniden indirilmez. */
      const yanit = await fetch(o.request, { cache: 'no-cache' });
      if (yanit.ok && kasa) {
        try {
          /* Aynı dosyanın eski sürümü saklanmaz. */
          await kasa.delete(o.request, { ignoreSearch: true });
          await kasa.put(o.request, yanit.clone());
        } catch { /* kopya yazılamadı */ }
      }
      return yanit;
    } catch (h) {
      const eski = kasa && (await kasa.match(o.request) || await kasa.match(o.request, { ignoreSearch: true }));
      if (eski) return eski;
      throw h;
    }
  })());
});
self.addEventListener('notificationclick', (o) => {
  o.notification.close();
  o.waitUntil(self.clients.matchAll({ type: 'window' }).then((a) => (a[0] ? a[0].focus() : self.clients.openWindow('./'))));
});
