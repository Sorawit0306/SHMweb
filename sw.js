const CACHE = 'shm-v1', FILES = ['./', 'manifest.webmanifest', 'icon-512.png'], PAGE = new URL('./', self.registration.scope).href;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('shm-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || !url.href.startsWith(PAGE)) return;
  const rest = url.href.slice(PAGE.length).split(/[?#]/)[0];
  const key = rest === '' || rest === 'index.html' ? PAGE : FILES.includes(rest) ? PAGE + rest : null;
  if (!key) return;

  const fresh = fetch(e.request.url, { cache: 'no-cache' }).then(async res => {
    if (res.ok) await (await caches.open(CACHE)).put(key, res.clone());
    return res;
  });
  const saved = () => caches.match(key);
  const slow = new Promise(ok => setTimeout(ok, 4000)).then(saved);
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(Promise.race([fresh.then(res => res.ok ? res : saved().then(c => c || res)), slow.then(c => c || fresh)])
    .catch(async err => (await saved()) || Promise.reject(err)));
});
