// Mise en mémoire de l'application pour qu'elle s'ouvre sans réseau.
// Pour forcer une mise à jour chez tous les appareils, changer V.
// Seuls les caches « myfilms- » sont gérés ici : d'autres sites du même compte partagent le même espace de stockage.
const V = 'myfilms-v68';
// Affiches (v68) : une boîte par période de 75 jours, et seules les deux dernières sont gardées. Une affiche a donc 150 jours au plus (TMDB interdit de dépasser six mois).
// « myfilms-img-v1 » est la boîte d'avant la v68, remplie depuis le 9 novembre 2026 : gardée jusqu'au 31 mars 2027, le temps que ses affiches soient renouvelées.
const boites = () => { const n = Math.floor(Date.now() / (75 * 86400000)), b = ['myfilms-img-p' + n, 'myfilms-img-p' + (n - 1)]; if (Date.now() < Date.UTC(2027, 3, 1)) b.push('myfilms-img-v1'); return b; };
const menage = () => { const b = boites(); return caches.keys().then(k => Promise.all(k.filter(n => n.indexOf('myfilms-img-') === 0 && b.indexOf(n) < 0).map(n => caches.delete(n)))); };
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'confidentialite.html', 'mentions-legales.html'];

self.addEventListener('install', e => {
  // 'reload' : on ignore la copie gardée par le navigateur (GitHub Pages la garde jusqu'à 10 minutes).
  e.waitUntil(caches.open(V)
    .then(c => Promise.all(SHELL.map(u => fetch(new Request(u, { cache: 'reload' })).then(r => { if (!r.ok) throw new Error(u); return c.put(u, r); }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(n => n.indexOf('myfilms-') === 0 && n.indexOf('myfilms-img-') !== 0 && n !== V).map(n => caches.delete(n))))
    .then(menage)
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  if (u.origin === location.origin) {
    if (r.mode === 'navigate') e.waitUntil(menage().catch(() => {}));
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
    // Affiches : gardées après le premier affichage pour rester visibles hors ligne. Une affiche de la période d'avant s'affiche tout de suite, puis elle est redemandée et change de boîte.
    const b = boites();
    e.respondWith(caches.open(b[0]).then(c => c.match(r).then(hit => hit || Promise.all(b.slice(1).map(n => caches.match(r, { cacheName: n }))).then(l => {
      const old = l.find(Boolean);
      // D'abord une demande dont on peut lire la réponse : une erreur de TMDB ne remplace jamais une affiche.
      const net = fetch(r.url, { mode: 'cors', credentials: 'omit', cache: 'no-cache' }).catch(() => fetch(r)).then(res => {
        if (!res || !(res.ok || res.type === 'opaque')) return res;
        const cp = res.clone();
        const range = c.put(r, cp).then(() => old && Promise.all(b.slice(1).map(n => caches.has(n).then(h => h && caches.open(n).then(x => x.delete(r)))))).catch(() => {});
        e.waitUntil(range);
        return res;
      });
      if (old) { e.waitUntil(net.catch(() => {})); return old; }
      return net;
    }))));
  }
});
