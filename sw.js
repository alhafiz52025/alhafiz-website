// sw.js - Service Worker لتشغيل الموقع والمجمع الطبي بدون إنترنت
const CACHE_NAME = 'alhafiz-offline-v10';
const CACHE_NAME = 'alhafiz-offline-v12';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './waiting-screen.html',
  './style.css',
  './config.js',
  './egypt-data.js',
  './i18n.js',
  './medical-catalog.js',
  './projects-and-installments.js',
  './wizard.js',
  './app-core.js',
  './medical-complex.js',
  './medical-reports.js',
  './field-and-clinic-addons.js',
  './dashboards.js',
  './offline-realtime-engine.js',
  './security-hardening.js',
  './waiting-screen-ui.js',
  './logo.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.url.includes('/rest/v1/') || req.url.includes('/rpc/')) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        return res;
      })
      .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
  );
});
