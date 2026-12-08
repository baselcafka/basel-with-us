var CACHE = 'bwu-v7';
var SHELL = [
  './',
  './index.html',
  './styles.css',
  './i18n.js',
  './app.js',
  './lib-data.js',
  './lib-views.js',
  './lib-tools.js',
  './lib-parse.js',
  './basel.js',
  './lib-voice.js',
  './lib-run.js',
  './lib-flows.js',
  './lib-plus.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(req).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); });
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        return hit || caches.match('./index.html');
      });
    })
  );
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var id = e.notification.data && e.notification.data.id;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if ('focus' in list[i]) { list[i].postMessage({ type: 'iqaa-alarm', id: id }); return list[i].focus(); }
    }
    return self.clients.openWindow('./?alarm=' + encodeURIComponent(id || ''));
  }));
});
