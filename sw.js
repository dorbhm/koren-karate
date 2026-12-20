/* KOREN KARATE — sw.js
   Keeps a copy of the app on the device after the first visit, so it opens
   even with a weak signal or none (in the dojo, in the car).
   - The page itself: from the network when there is one (so updates arrive
     at once), otherwise the saved copy.
   - Scripts, styles, icons and the font: the files carry a version number
     in their address, so a saved copy is always the right one. */
var CACHE = 'koren-karate-v6';
var V = '?v=6';
var CORE = [
  './', 'index.html', 'manifest.webmanifest',
  'css/app.css' + V,
  'js/rig.js' + V, 'js/motion.js' + V, 'js/ex-kihon.js' + V, 'js/ex-stances.js' + V,
  'js/ex-kata.js' + V, 'js/ex-kumite.js' + V, 'js/render2d.js' + V, 'js/app.js' + V,
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-64.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET') return;
  var url = new URL(r.url);
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(function (res) {
      if (res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put('index.html', copy); }); }
      return res;
    }).catch(function () { return caches.match('index.html'); }));
    return;
  }
  var mine = url.origin === self.location.origin, font = /(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!mine && !font) return;
  e.respondWith(caches.match(r).then(function (hit) {
    return hit || fetch(r).then(function (res) {
      if (res.ok || res.type === 'opaque') { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(r, copy); }); }
      return res;
    });
  }));
});
