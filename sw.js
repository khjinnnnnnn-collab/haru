// 앱 파일만 저장한다. 사용자 기록은 IndexedDB에 있고 여기서 다루지 않는다.
const CACHE = 'haru-v2';
const SHELL = ['./', 'index.html', 'app.css', 'store.js', 'app.js', 'manifest.json',
  'fonts/nanum-400.woff2', 'fonts/nanum-700.woff2', 'fonts/nanum-800.woff2',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('haru-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (/\/(fonts|icons)\//.test(u.pathname)) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
    return;
  }
  // 온라인이면 새 버전, 오프라인이거나 3초 넘게 걸리면 저장된 버전
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const cached = await c.match(e.request, { ignoreSearch: true });
    const net = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (!cached) return net;
    net.catch(() => {});
    return Promise.race([net.catch(() => cached), new Promise(r => setTimeout(() => r(cached), 3000))]);
  })());
});
