const CACHE_NAME = 'alhafiz-offline-v15';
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
  './hr-payroll-dashboard.js',
  './logo.jpg'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(CORE_ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  e.respondWith(
    caches.match(req).then((cached) => {
      const netFetch = fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        return res;
      }).catch(() => cached || caches.match('./index.html'));
      return cached || netFetch;
    })
  );
});
