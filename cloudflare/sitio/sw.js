/* COLBily · notificaciones (service worker)
   Solo recibe las notificaciones y abre la app al tocarlas. No guarda nada
   ni intercepta la red: la app sigue funcionando igual sin esto. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { cuerpo: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'COLBily', {
    body: d.cuerpo || '',
    icon: 'icons/icon-192.png',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    data: { url: d.url || './' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  // la app está en /app (en la raíz está la página de inicio): un aviso con './?aviso=…' abre la app
  let u = new URL((e.notification.data && e.notification.data.url) || './app', self.registration.scope);
  if (u.pathname === new URL(self.registration.scope).pathname) u = new URL('app' + u.search + u.hash, self.registration.scope);
  const url = u.href;
  const id = u.searchParams.get('aviso');
  e.waitUntil((async () => {
    const abiertas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of abiertas) {
      if (c.url.startsWith(new URL('app', self.registration.scope).href) && 'focus' in c) {
        await c.focus();
        if (id) c.postMessage({ aviso: id });
        return;
      }
    }
    await self.clients.openWindow(url);
  })());
});
