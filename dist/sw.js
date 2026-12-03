importScripts('./version.js');

const CACHE_PREFIX='one-tile-fortress-';
const CACHE=CACHE_PREFIX+GAME_VERSION;
const CATALOG='./towers.html';
const ASSETS=['./',CATALOG,'./catalog.css?v='+GAME_VERSION,'./catalog.mjs?v='+GAME_VERSION,'./tower-art.css?v='+GAME_VERSION,'./tower-art.mjs?v='+GAME_VERSION,'./style.css?v='+GAME_VERSION,'./app.mjs?v='+GAME_VERSION,'./board.mjs?v='+GAME_VERSION,'./engine.mjs?v='+GAME_VERSION,'./stages.mjs?v='+GAME_VERSION,'./map.mjs?v='+GAME_VERSION,'./towers.mjs?v='+GAME_VERSION,'./manifest.webmanifest?v='+GAME_VERSION,
  ...['bow','cannon','frost','lightning','flame','foot','shield','runner'].map(type=>'./art/'+type+'.webp'),
  './art/tower-bases-2x.webp','./art/tower-heads-2x.webp',
  './art/towers/arrow-t01-base.webp','./art/towers/arrow-t01-head.webp','./art/towers/bow-t02-base.webp','./art/towers/bow-t02-head.webp','./art/towers/frost-t02-body.webp','./art/towers/lightning-t02-body.webp','./art/towers/flame-t02-body.webp','./art/towers/cannon-t02-base.webp','./art/towers/cannon-t02-head.webp',
  './art/towers/t03-bow-bases.webp','./art/towers/t03-bow-head.webp','./art/towers/t03-frost-bases.webp','./art/towers/t03-cannon-bases.webp','./art/towers/t03-cannon-head.webp','./art/towers/t03-lightning-bases.webp','./art/towers/t03-flame-bases.webp',
  './art/towers/t04-bow-bases.webp','./art/towers/t04-bow-head.webp','./art/towers/t04-frost-bases.webp','./art/towers/t04-cannon-bases.webp','./art/towers/t04-cannon-head.webp','./art/towers/t04-lightning-bases.webp','./art/towers/t04-flame-bases.webp',
  './art/towers/t05-bow-bases.webp','./art/towers/t05-bow-head.webp','./art/towers/t05-frost-bases.webp','./art/towers/t05-cannon-bases.webp','./art/towers/t05-cannon-head.webp','./art/towers/t05-lightning-bases.webp','./art/towers/t05-flame-bases.webp',
  './art/icon-192.png?v='+GAME_VERSION,'./art/icon-512.png?v='+GAME_VERSION];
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
