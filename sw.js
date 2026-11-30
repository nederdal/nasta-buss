const prefix = 'nasta-buss:' + self.registration.scope + ':';
const cacheName = prefix + 'v10';
const shell = [
  './', './index.html', './style.css', './app.js', './departures.js',
  './manifest.webmanifest', './icons/buss-192.png', './icons/buss-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(prefix) && key !== cacheName).map(key => caches.delete(key)),
  )));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;

  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(cacheName);
      return cache.match('./');
    }));
    return;
  }

  const isShellAsset = shell.some(path => new URL(path, self.registration.scope).href === request.url);
  if (isShellAsset) {
    event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(request)) ?? fetch(request)));
  }
});
