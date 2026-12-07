importScripts('./version.js?v=0.16.15');

importScripts('./tier-six-art-cache.js?v=0.16.15');
importScripts('./tower-redesign-cache.js?v=0.16.15');
const CACHE_PREFIX='one-tile-fortress-';
const CACHE=CACHE_PREFIX+GAME_VERSION;
const CATALOGS=['./towers','./monsters','./cards'];
const ASSETS=['./','./tower-redesign-cache.js?v='+GAME_VERSION,'./tower-redesign.mjs?v='+GAME_VERSION,'./tower-redesign-data.mjs?v='+GAME_VERSION,...TOWER_REDESIGN_ASSETS,'./tier-six-art.mjs?v='+GAME_VERSION,'./tier-six-art-cache.js?v='+GAME_VERSION,...TIER_SIX_ART_ASSETS,'./client-update.mjs?v='+GAME_VERSION,'./card-catalog.mjs?v='+GAME_VERSION,'./reward-cards.mjs?v='+GAME_VERSION,'./reward-card-layout.css?v='+GAME_VERSION,
  ...Array.from({length:52},(_,index)=>'./art/cards/'+String(index+1).padStart(2,'0')+'.webp'),...CATALOGS,'./monster-catalog.mjs?v='+GAME_VERSION,'./monster-roster.mjs?v='+GAME_VERSION,'./catalog.css?v='+GAME_VERSION,'./catalog.mjs?v='+GAME_VERSION,'./tower-art.css?v='+GAME_VERSION,'./tower-art.mjs?v='+GAME_VERSION,'./style.css?v='+GAME_VERSION,'./app.mjs?v='+GAME_VERSION,'./tower-action-effects.mjs?v='+GAME_VERSION,'./board.mjs?v='+GAME_VERSION,'./gold-effects.mjs?v='+GAME_VERSION,'./combat-effects.mjs?v='+GAME_VERSION,'./art/combat-effects.webp','./art/elemental-fusion.webp','./art/gold-coin.webp','./engine.mjs?v='+GAME_VERSION,'./battle-session.mjs?v='+GAME_VERSION,'./stages.mjs?v='+GAME_VERSION,'./map.mjs?v='+GAME_VERSION,'./towers.mjs?v='+GAME_VERSION,'./manifest.webmanifest?v='+GAME_VERSION,
  './art/tower-attributes.webp',
  ...['bow','cannon','frost','lightning','flame'].map(type=>'./art/'+type+'.webp'),
  './missions.mjs?v='+GAME_VERSION,
  ...Array.from({length:7},(_,index)=>'./art/missions/'+(index+1)+'.webp'),
  './art/missions/8.svg',
  ...Array.from({length:8},(_,index)=>'./art/mission-deaths/'+(index+1)+'.webp'),
  ...[1,2,3].map(index=>'./art/monster-deaths/atlas-'+index+'.webp'),
  ...Array.from({length:75},(_,index)=>'./art/monsters/'+(Math.floor(index/5)+1)+'-'+(index%5+1)+'.webp'),
  './art/towers/rapid-cannon-fx.webp','./art/towers/action-parts.webp',
  ...[3,4,5].map(tier=>'./art/towers/rapid-cannon-t0'+tier+'-head.webp'),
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
self.addEventListener('message',event=>{
  if(event.data?.type==='GET_GAME_VERSION'){
    event.source?.postMessage({type:'GAME_VERSION',version:GAME_VERSION});
  }
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||new URL(request.url).origin!==location.origin)return;
  if(request.mode==='navigate'){
    const pathname=new URL(request.url).pathname.replace(/\.html$/,'');
    const catalog=CATALOGS.find(page=>new URL(page,self.registration.scope).pathname===pathname);
    const page=catalog??'./';
    const target=catalog?new URL(catalog,self.registration.scope):request;
    event.respondWith(fetch(target,{cache:'no-store'}).then(async response=>
      response.ok?response:(await caches.match(page))??response,()=>caches.match(page)));
  }else if(ASSETS.some(asset=>new URL(asset,self.registration.scope).href===request.url)){
    event.respondWith(caches.match(request).then(cached=>cached??fetch(request)));
  }
});
