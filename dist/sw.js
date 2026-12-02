importScripts('./version.js');

const CACHE_PREFIX='one-tile-fortress-';
const CACHE=CACHE_PREFIX+GAME_VERSION;
const ASSETS=['./','./style.css','./app.mjs','./board.mjs','./engine.mjs','./stages.mjs','./map.mjs','./towers.mjs','./manifest.webmanifest',
  ...['bow','cannon','frost','lightning','flame','foot','shield','runner'].map(type=>'./art/'+type+'.webp'),
  './art/icon-192.png','./art/icon-512.png'];
self.addEventListener('install',event=>event.waitUntil(
  caches.open(CACHE).then(cache=>cache.addAll(ASSETS.map(asset=>new Request(new URL(asset,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting())
));
self.addEventListener('activate',event=>event.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(CACHE_PREFIX)&&key!==CACHE).map(key=>caches.delete(key))))
    .then(()=>self.clients.claim())
));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||new URL(request.url).origin!==location.origin)return;
  if(request.mode==='navigate'){
    event.respondWith(fetch(request).catch(()=>caches.match('./')));
  }else if(ASSETS.some(asset=>new URL(asset,self.registration.scope).href===request.url)){
    event.respondWith(caches.match(request).then(cached=>cached??fetch(request)));
  }
});
