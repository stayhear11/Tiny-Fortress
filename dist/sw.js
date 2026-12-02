importScripts('./version.js');

const CACHE_PREFIX='one-tile-fortress-';
const CACHE=CACHE_PREFIX+GAME_VERSION;
const CATALOG='./towers.html';
const ASSETS=['./',CATALOG,'./catalog.css','./catalog.mjs','./tower-art.css','./tower-art.mjs','./style.css','./app.mjs','./board.mjs','./engine.mjs','./stages.mjs','./map.mjs','./towers.mjs','./manifest.webmanifest',
  ...['bow','cannon','frost','lightning','flame','foot','shield','runner'].map(type=>'./art/'+type+'.webp'),
  './art/tower-bases.webp','./art/tower-heads.webp',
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
    const page=new URL(request.url).pathname===new URL(CATALOG,self.registration.scope).pathname?CATALOG:'./';
    event.respondWith(fetch(request).catch(()=>caches.match(page)));
  }else if(ASSETS.some(asset=>new URL(asset,self.registration.scope).href===request.url)){
    event.respondWith(caches.match(request).then(cached=>cached??fetch(request)));
  }
});
