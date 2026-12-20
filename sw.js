/* Service Worker — офлайн и мгновенное повторное открытие (ТЗ 4.1.3, §9).
 * При обновлении версии игры поднять CACHE — старый кеш удалится сам. */
var CACHE = 'slova-v37';
var CORE = [
  './', './index.html','./assets/mobile.css?v=37','./src/mobile.js?v=37','./src/sound.js?v=37',
  './src/friend-duel.css?v=37','./src/friend-duel.js?v=37','./src/friend-view.js?v=37',
  './assets/slova-mark.svg?v=37','./assets/slova-180.png?v=37','./app.webmanifest?v=37',
  './src/rules.js?v=37', './src/morph.js?v=37', './src/dict.js?v=37',
  './src/stats.js?v=37', './src/storage.js?v=37', './src/sharecard.js?v=37',
  './src/score.js?v=37', './src/bot.js?v=37', './src/wiki.js?v=37', './src/ui.js?v=37',
'./fonts/ptserif-400-cyrillic.woff2', './fonts/playfairdisplay-800-latin.woff2', './fonts/playfairdisplay-700-cyrillic.woff2', './fonts/playfairdisplay-800-cyrillic.woff2', './fonts/playfairdisplay-700-latin.woff2', './fonts/ptserif-400-latin.woff2', './fonts/ptserif-700-cyrillic.woff2', './fonts/ptserif-700-latin.woff2',
  './data/dict-data.js?v=37', './data/themes.js?v=37', './data/attrs.js?v=37'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    // Атомарный кеш: при обрыве оставляем предыдущий рабочий набор файлов.
    return c.addAll(CORE);
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { if (/^slova-v[0-9]+$/.test(k) && k !== CACHE) return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // чужое (telegram CDN) — как есть

  var isNav = req.mode === 'navigate' || (req.headers.get('accept') || '').indexOf('text/html') !== -1;
  if (isNav) {
    // HTML — network-first: свежая версия сразу, когда онлайн; кеш — только офлайн.
    // Так каждая правка доходит с первого захода, а игра работает без сети.
    e.respondWith(
      fetch(req).then(function (resp) {
        if(!resp.ok)return resp; var copy = resp.clone();
        caches.open(CACHE).then(function (c) { c.put('./index.html', copy); });
        return resp;
      }).catch(function () {
        return caches.match('./index.html', { ignoreSearch: true }).then(function (h) { return h || caches.match(req, { ignoreSearch: true }); });
      })
    );
    return;
  }

  // Остальное (скрипты, словарь) — cache-first по ТОЧНОМУ url: ?v= различает версии,
  // поэтому новая версия всегда промахивается мимо кеша и качается заново.
  e.respondWith(
    caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (resp) {
        if (resp && resp.status === 200) {
          var copy = resp.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
        }
        return resp;
      });
    })
  );
});
