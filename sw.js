// Cache: app offline; conteúdo do dia busca da rede primeiro e guarda cópia
const V = 'chelki-v1';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'tools/avot.json'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const mesmo = u.origin === location.origin;
  if (!mesmo && !u.hostname.endsWith('sefaria.org') && !u.hostname.includes('fonts.g')) return;
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: mesmo && u.pathname.endsWith('/') }))
  );
});
