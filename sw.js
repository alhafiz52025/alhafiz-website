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

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || event.request.url.includes('supabase.co')) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(cached => cached || fetch(event.request))
  );
});
