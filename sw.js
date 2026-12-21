/* Service Worker — офлайн и мгновенное повторное открытие (ТЗ 4.1.3, §9).
 * При обновлении версии игры поднять CACHE — старый кеш удалится сам. */
var CACHE = 'slova-v40';
var LEX='slova-lex-d1',WORDS=['dict-data','themes','attrs'];
function wordUrl(n){return './data/'+n+'.js?lex=d1';}
var CORE = [
  './', './index.html','./assets/letterpress.css?v=40','./assets/online.css?v=40','./src/online-config.js?v=40','./src/online-client.js?v=40','./src/online-view.js?v=40','./assets/mobile.css?v=40','./src/mobile.js?v=40','./src/sound.js?v=40',
  './src/friend-duel.css?v=40','./src/friend-duel.js?v=40','./src/friend-view.js?v=40',
  './assets/slova-mark.svg?v=40','./assets/slova-180.png?v=40','./app.webmanifest?v=40',
  './src/rules.js?v=40', './src/morph.js?v=40', './src/dict.js?v=40',
  './src/stats.js?v=40', './src/storage.js?v=40', './src/sharecard.js?v=40',
  './src/score.js?v=40', './src/bot.js?v=40', './src/wiki.js?v=40', './src/ui.js?v=40',
'./fonts/ptserif-400-cyrillic.woff2', './fonts/playfairdisplay-800-latin.woff2', './fonts/playfairdisplay-700-cyrillic.woff2', './fonts/playfairdisplay-800-cyrillic.woff2', './fonts/playfairdisplay-700-latin.woff2', './fonts/ptserif-400-latin.woff2', './fonts/ptserif-700-cyrillic.woff2', './fonts/ptserif-700-latin.woff2'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    // Атомарный кеш: при обрыве оставляем предыдущий рабочий набор файлов.
    return c.addAll(CORE);
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil((async function(){
    var keys=await caches.keys(),lex=await caches.open(LEX);
    var olds=keys.filter(function(k){return /^slova-v(36|37|38)$/.test(k);}).sort().reverse();
    // These releases ship the same word data; preserve already downloaded files
    // before pruning old app shells. Fresh online-only installs transfer none.
    for(var n of WORDS){var dest=wordUrl(n);if(await lex.match(dest))continue;
      for(var k of olds){var existing=await (await caches.open(k)).match('./data/'+n+'.js',{ignoreSearch:true});
        if(existing){await lex.put(dest,existing);break;}}}
    await Promise.all(keys.filter(function(k){return /^slova-v[0-9]+$/.test(k)&&k!==CACHE;}).map(function(k){return caches.delete(k);}));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // чужое (telegram CDN) — как есть

  if(url.searchParams.get('lex')==='d1'&&WORDS.some(function(n){return url.pathname.endsWith('/data/'+n+'.js');})){
    e.respondWith((async function(){var c=await caches.open(LEX),hit=await c.match(req);
      if(hit)return hit;var res=await fetch(req);if(res.ok){try{await c.put(req,res.clone());}catch(e){}}return res;})());
    return;
  }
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
