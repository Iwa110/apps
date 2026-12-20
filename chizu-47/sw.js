// 保存ずみの画面をすぐ出し、通信があれば裏で新しい版を取りこむ(次に開いたとき反映)
const APP = 'chizu-47::', CACHE = APP + 'v1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  ...Array.from({length: 47}, (_, i) => `photos/${String(i + 1).padStart(2, '0')}.jpg`)];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'}))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith(APP) && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  const nav = r.mode === 'navigate', key = nav ? './' : r;
  const cached = caches.open(CACHE).then(c => c.match(key));
  const fresh = fetch(nav ? './' : r.url, {cache: 'no-cache'}).then(async res => {
    if (res.ok) await (await caches.open(CACHE)).put(key, res.clone());
    return res;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(cached.then(hit => hit || fresh));
});
