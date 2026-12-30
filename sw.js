// Prvo mreža, a bez mreže spremljena kopija. Briše samo vlastite stare kopije,
// jer na istoj github.io adresi žive i druge aplikacije.
// Kod svake objave povećaj broj ovdje i ?v= u index.html i svim .js datotekama (sve isti broj).
const PREFIX = 'punjenja-';
const CACHE = PREFIX + 'v15';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'parser.js', 'i18n.js', 'guide.js', 'countries.js', 'manifest.json', 'icon-192.png', 'splash.jpg', 'splash-w.jpg'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(n => n.startsWith(PREFIX) && n !== CACHE).map(n => caches.delete(n))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  const own = u.origin === location.origin;
  if (e.request.method !== 'GET' || !(own || u.hostname === 'unpkg.com' || u.hostname === 'cdn.jsdelivr.net')) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const r = await (own ? fetch(e.request, { cache: 'no-cache' }) : fetch(e.request));
      if (r.ok) c.put(e.request, r.clone());
      return r;
    } catch (err) {
      const hit = await c.match(e.request, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});
