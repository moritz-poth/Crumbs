// Offline support: online the app always loads fresh files (cheap revalidation, 304 when unchanged),
// offline it falls back to the copy cached here. Bump VERSION with every release.
const VERSION = 'crumbs-0.21.0';
const SHELL = [
  './', 'index.html', 'css/app.css', 'js/app.js', 'js/core.js', 'js/store.js', 'js/github.js', 'js/i18n.js', 'js/sample.js', 'js/pdf.js', 'js/icons.js', 'js/vendor/sortable.esm.js',
  'site.webmanifest', 'icons/favicon.svg', 'icons/favicon.ico', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' skips the browser's HTTP cache – GitHub Pages keeps files there for 10 minutes,
  // which once packed the previous release into a new cache
  e.waitUntil(caches.open(VERSION)
    .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  // keep the photo cache: photos are not part of a release
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== 'crumbs-photos').map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/__photos/')) return; // GitHub API never touches this cache
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    try {
      const res = await fetch(e.request, { cache: 'no-cache' });
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    } catch {
      return (await cache.match(e.request, { ignoreSearch: true })) || Response.error();
    }
  })());
});
