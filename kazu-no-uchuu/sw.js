// 保存ずみの画面をすぐ出し、電波があれば裏で新しい版を取りこむ(次に開いたとき反映)
const CACHE = 'kazu-no-uchuu::v1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, {cache: 'reload'}))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('kazu-no-uchuu::') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  const key = r.mode === 'navigate' ? './' : r;
  const cached = caches.open(CACHE).then(c => c.match(key));
  const fresh = fetch(r.mode === 'navigate' ? './' : r.url, {cache: 'no-cache'}).then(async res => {
    if (res.ok) await (await caches.open(CACHE)).put(key, res.clone());
    return res;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(cached.then(hit => hit || fresh));
});
