import { fallback, key, owner, route, shell } from './assets/offline-cache.js';

const scope = self.registration.scope;
const name = key(scope);
const address = path => new URL(path, scope).href;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(name).then(cache => cache.addAll(shell.map(address))));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(id => id !== name && id.startsWith(owner(scope))).map(id => caches.delete(id)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'activate-update') event.waitUntil(self.skipWaiting());
});

self.addEventListener('fetch', event => {
  const path = route(scope, event.request);
  if (path === null) return;
  event.respondWith((async () => {
    const cache = await caches.open(name);
    const local = await cache.match(address(path));
    if (local) return local;
    try {
      return await fetch(event.request);
    } catch (error) {
      if (event.request.mode === 'navigate') {
        const offline = await cache.match(address(fallback));
        const markup = (await offline.text()).replace('<head>', '<head><base href="' + scope + '">');
        return new Response(markup, {
          status: 503,
          headers: { 'Content-Type': 'text/html; charset=utf-8' },
        });
      }
      throw error;
    }
  })());
});
