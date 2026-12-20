/* Network first, cache as fallback, so the site keeps working on weak venue Wi-Fi
   after one visit. Bump VERSION when you publish a change you want everyone to get. */
var VERSION = 'disha-explorer-v3';
var CORE = ['./', 'index.html', 'app.css', 'app.js', 'data.js',
  'assets/img/disha-logo-en.png', 'assets/img/implementer-lockup.png', 'assets/img/funder-strip.png', 'assets/img/favicon.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(CORE); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var url = new URL(e.request.url);
  var sameOrigin = url.origin === self.location.origin;
  var font = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!sameOrigin && !font) return;
  e.respondWith(fetch(e.request).then(function (res) {
    if (res.ok && res.status === 200) {
      var copy = res.clone();
      caches.open(VERSION).then(function (c) { c.put(e.request, copy); });
    }
    return res;
  }).catch(function () {
    return caches.match(e.request, { ignoreSearch: true }).then(function (r) { return r || caches.match('index.html'); });
  }));
});
