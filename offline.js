// The entire lecture, including its media, lives in one self-contained document.
const home = new URL('./', self.location.href);
const key = new URL('index.html', home).href;
const cacheName = 'drbae-kit-lecture-offline-v1';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const initial = new URL(home);
    initial.search = self.location.search;
    const response = await fetch(initial, {cache: 'reload'});
    if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) {
      throw new Error('Lecture unavailable');
    }
    await (await caches.open(cacheName)).put(key, response);
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || request.mode !== 'navigate' ||
      url.origin !== home.origin || ![home.pathname, home.pathname + 'index.html'].includes(url.pathname)) return;

  // Prefer the current publication. Save a complete copy for the next disconnected visit.
  const live = fetch(request, {cache:'no-cache'});
  const page = live.then(response => {
    if (response.ok && response.headers.get('content-type')?.includes('text/html')) {
      const copy = response.clone();
      return {response, saved: caches.open(cacheName).then(cache => cache.put(key, copy))};
    }
    return {response};
  });
  event.waitUntil(page.then(result => result.saved).catch(() => {}));
  event.respondWith((async () => {
    let result;
    try { result = await page; } catch {}
    if (result && result.response.status < 500) return result.response;
    const backup = await caches.match(key, {cacheName});
    return backup || (result ? result.response : Response.error());
  })());
});
