// Speichert die ganze Seite auf dem Handy. FILES schreibt tools/build.js (npm run build).
const FILES = {"css/style.css":"3e900bd91f91bdda","icon-180.png":"4d423127f62ea051","icon-512.png":"1d34880a59286ac5","index.html":"c203ba3e8085d99f","js/app.js":"38ad5930ca3e0db6","js/cards.js":"fe1f84956aec2d78","js/engine.js":"c96b996107e1cb51","js/games/arschloch.js":"35d6bc3bb7428b9f","js/games/busfahrer.js":"62506e94841d076f","js/games/doppelkopf.js":"6a11770f1864fee7","js/games/durak.js":"65bf218be04bd0e8","js/games/herzeln.js":"1d8472792e06e52b","js/games/index.js":"b377e95f223e7be3","js/games/luegen.js":"f730f7a8daf02490","js/games/maumau.js":"6137b08739bf4b08","js/games/poker.js":"56ff9a0643fec920","js/games/quartett.js":"42e868b08740a95b","js/games/schwarzerpeter.js":"a9c9f1f5cbe8cef1","js/games/schwimmen.js":"858eda4d26bda9cb","js/games/siebzehnvier.js":"1da82f9ea71a15d1","js/games/stiche.js":"ade875db04936cba","js/net.js":"c963f57446afa44c","js/room.js":"0175ad5d2713b02a","manifest.webmanifest":"4910453be41a0b84","vendor/barlow-condensed-latin-600-normal.woff2":"19ab0af84e88287a","vendor/barlow-condensed-latin-800-normal.woff2":"9ed3c73ccd2e8947","vendor/barlow-latin-500-normal.woff2":"00428572dc56b3f1","vendor/barlow-latin-700-normal.woff2":"343952784f870f14","vendor/mqtt.min.js":"c73b6adefa3f04e5","vendor/qrcode.js":"79ec86f82856005b"};
const CACHE = 'huettenkarten-' + Object.values(FILES).join('').replace(/[^\w]/g, '').split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36);
const hash = async buf => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');

self.addEventListener('install', ev => ev.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  // Prüfsumme vergleichen, damit nie alte und neue Dateien gemischt gespeichert werden
  await Promise.all(Object.entries(FILES).map(async ([path, want]) => {
    const res = await fetch(path, { cache: 'reload' });
    if (!res.ok || await hash(await res.clone().arrayBuffer()) !== want) throw new Error('Noch nicht vollständig: ' + path);
    await cache.put(path, res);
  }));
  await self.skipWaiting();
})()));
self.addEventListener('activate', ev => ev.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('huettenkarten-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', ev => {
  const u = new URL(ev.request.url);
  if (ev.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = ev.request.mode === 'navigate' ? 'index.html' : u.origin + u.pathname;
  ev.respondWith(caches.open(CACHE).then(c => c.match(key)).then(r => r || fetch(ev.request)));
});
