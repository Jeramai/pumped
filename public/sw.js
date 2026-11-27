const VERSION = 'dev';
const PRECACHE = [];
const CACHE = `pumped-${VERSION}`;

const scoped = (path) => new URL(path, self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE.map(scoped)))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => keys.filter((key) => key.startsWith('pumped-') && key !== CACHE))
      .then((old) => Promise.all(old.map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// GitHub Pages cannot send these headers; without them ONNX Runtime falls back to one thread.
function isolated(response) {
  if (!response || response.status === 0) return response;
  const headers = new Headers(response.headers);
  headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

// The runtime and the model are too large for the install, so they are kept on first use.
const keep = (request) => (response) => {
  if (response.ok && /\.(wasm|onnx)$/.test(new URL(request.url).pathname)) {
    const copy = response.clone();
    caches.open(CACHE).then((cache) => cache.put(request, copy));
  }
  return response;
};

// A cached response keeps its own URL, so rewrap it: workers read their config from the request URL.
const cached = (request) => caches.match(request, { ignoreSearch: true }).then(isolated);

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(isolated)
        .catch(() => cached(request).then((hit) => hit ?? caches.match(scoped('404.html')).then(isolated))),
    );
    return;
  }
  event.respondWith(cached(request).then((hit) => hit ?? fetch(request).then(keep(request)).then(isolated)));
});
