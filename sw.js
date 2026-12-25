// Mise en mémoire de l'application pour qu'elle s'ouvre sans réseau.
// Pour forcer une mise à jour chez tous les appareils, changer V.
// Seuls les caches « myfilms- » sont gérés ici : d'autres sites du même compte partagent le même espace de stockage.
const V = 'myfilms-v61', IMG = 'myfilms-img-v1';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'confidentialite.html', 'mentions-legales.html'];

self.addEventListener('install', e => {
  // 'reload' : on ignore la copie gardée par le navigateur (GitHub Pages la garde jusqu'à 10 minutes).
  e.waitUntil(caches.open(V)
    .then(c => Promise.all(SHELL.map(u => fetch(new Request(u, { cache: 'reload' })).then(r => { if (!r.ok) throw new Error(u); return c.put(u, r); }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(n => n.indexOf('myfilms-') === 0 && n !== V && n !== IMG).map(n => caches.delete(n))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.origin === location.origin) {
    // Page et fichiers de l'application : copie immédiate, mise à jour en arrière-plan.
    e.respondWith(caches.match(r, { ignoreSearch: true, cacheName: V }).then(hit => {
      const net = fetch(r, { cache: 'no-cache' }).then(res => {
        if (res && res.ok) { const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); }
        return res;
      });
      if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
      return net;
    }));
  } else if (u.hostname === 'image.tmdb.org') {
    // Affiches : gardées après le premier affichage pour rester visibles hors ligne.
    e.respondWith(caches.open(IMG).then(c => c.match(r).then(hit => hit || fetch(r).then(res => {
      if (res && (res.ok || res.type === 'opaque')) c.put(r, res.clone());
      return res;
    }))));
  }
});
