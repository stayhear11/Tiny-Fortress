import {ELEMENT_TYPES,RANKED_TYPES} from './towers.mjs';

export const ATLAS_GRID=9;
export const ATLAS_FRAME=160;
export const TOWER_ART=[
  {type:'arrow',tier:1},
  ...ELEMENT_TYPES.map(type=>({type,tier:2})),
  ...[3,4,5].flatMap(tier=>RANKED_TYPES.map(type=>({type,tier}))),
];
const keyOf=tower=>tower.tier+':'+tower.type;
const frameIndex=new Map(TOWER_ART.map((tower,index)=>[keyOf(tower),index]));
// Six tier-1/2 AI assets. Higher tiers deliberately retain the existing atlas.
export const AI_TOWER_ART=Object.freeze({
  "1:arrow": {
    "type": "arrow",
    "tier": 1,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "base": "./art/towers/arrow-t01-base.webp",
    "head": "./art/towers/arrow-t01-head.webp",
    "muzzles": [
      [
        0.5,
        0.07083333333333336
      ]
    ],
    "recoil": {
      "distance": 0.025,
      "durationMs": 150
    }
  },
  "2:bow": {
    "type": "bow",
    "tier": 2,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "base": "./art/towers/bow-t02-base.webp",
    "head": "./art/towers/bow-t02-head.webp",
    "muzzles": [
      [
        0.5,
        0.05263157894736842
      ]
    ],
    "recoil": {
      "distance": 0.025,
      "durationMs": 150
    }
  },
  "2:frost": {
    "type": "frost",
    "tier": 2,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "body": "./art/towers/frost-t02-body.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "2:lightning": {
    "type": "lightning",
    "tier": 2,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "body": "./art/towers/lightning-t02-body.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "2:flame": {
    "type": "flame",
    "tier": 2,
    "mode": "fixed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "body": "./art/towers/flame-t02-body.webp",
    "emitters": [
      [
        0.5,
        0.5
      ]
    ]
  },
  "2:cannon": {
    "type": "cannon",
    "tier": 2,
    "mode": "aimed",
    "frameSize": 160,
    "pivot": [
      0.5,
      0.5
    ],
    "muzzles": [
      [
        0.5,
        0.09837962962962965
      ]
    ],
    "recoil": {
      "distance": 0.04,
      "durationMs": 150
    },
    "base": "./art/towers/cannon-t02-base.webp",
    "head": "./art/towers/cannon-t02-head.webp"
  }
});
export const CANNON_ART=AI_TOWER_ART['2:cannon'];
const FIXED_TYPES=new Set(['frost','flame','lightning']);
// Only explicitly approved directional coil designs should be added here.
const AIMED_OVERRIDES=new Set();
export function towerArtMode(tower){
  const key=keyOf(tower);
  return AI_TOWER_ART[key]?.mode??(!AIMED_OVERRIDES.has(key)&&FIXED_TYPES.has(tower.type.split('-')[0])?'fixed':'aimed');
}
function load(src){
  if(typeof Image==='undefined')return null;
  const img=new Image();img.src=src;return img;
}
const baseImage=load('./art/tower-bases-2x.webp');
const headImage=load('./art/tower-heads-2x.webp');
const images=new Map(Object.values(AI_TOWER_ART).flatMap(art=>[art.body,art.base,art.head].filter(Boolean)).map(src=>[src,load(src)]));
const ready=img=>Boolean(img?.naturalWidth);
function readyArt(tower){
  const art=AI_TOWER_ART[keyOf(tower)];
  if(!art)return null;
  return (art.mode==='fixed'?ready(images.get(art.body)):ready(images.get(art.base))&&ready(images.get(art.head)))?art:null;
}
function frame(tower){
  const index=frameIndex.get(keyOf(tower));
  return [index%ATLAS_GRID,Math.floor(index/ATLAS_GRID)];
}
export function towerArtMarkup(tower){
  const [col,row]=frame(tower);
  const art=AI_TOWER_ART[keyOf(tower)];
  const extra=art?' tower-art--ai tower-art--'+art.type+'-t'+String(art.tier).padStart(2,'0')+(art.mode==='fixed'?' tower-art--fixed':''):'';
  return '<span class="tower-art'+extra+'" aria-hidden="true" style="--art-x:'+col*12.5+'%;--art-y:'+row*12.5+'%"></span>';
}
export function towerRecoil(tower,size,age){
  if(towerArtMode(tower)==='fixed'||!Number.isFinite(age)||age<0)return 0;
  const art=readyArt(tower);
  return Math.max(0,1-age/(art?.recoil.durationMs??150))*(art?size*art.recoil.distance:5);
}
export function towerShotOrigin(tower,x,y,size,angle,recoil=0){
  const art=readyArt(tower);
  if(towerArtMode(tower)==='fixed'){
    const [u,v]=art?.emitters?.[0]??[.5,.5];
    return {x:x+(u-.5)*size,y:y+(v-.5)*size};
  }
  if(!art)return {x:x+Math.sin(angle)*22,y:y-Math.cos(angle)*22};
  const [u,v]=art.muzzles[0], [px,py]=art.pivot;
  const lx=(u-px)*size,ly=(v-py)*size+recoil;
  return {x:x+lx*Math.cos(angle)-ly*Math.sin(angle),y:y+lx*Math.sin(angle)+ly*Math.cos(angle)};
}
export function drawTower(ctx,tower,x,y,size,angle=0,recoil=0){
  const art=readyArt(tower);
  if(art){
    if(art.mode==='fixed'){
      ctx.drawImage(images.get(art.body),x-size/2,y-size/2,size,size);
      return;
    }
    const [px,py]=art.pivot;
    ctx.drawImage(images.get(art.base),x-px*size,y-py*size,size,size);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.drawImage(images.get(art.head),-px*size,-py*size+recoil,size,size);
    ctx.restore();
    return;
  }
  // Preserve the original 81-frame atlas for higher tiers and loading/error fallback.
  if(!ready(baseImage)||!ready(headImage))return;
  const [col,row]=frame(tower);
  const source=[col*ATLAS_FRAME,row*ATLAS_FRAME,ATLAS_FRAME,ATLAS_FRAME];
  ctx.drawImage(baseImage,...source,x-size/2,y-size/2,size,size);
  if(towerArtMode(tower)==='fixed'){
    ctx.drawImage(headImage,...source,x-size/2,y-size/2,size,size);
    return;
  }
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.drawImage(headImage,...source,-size/2,-size/2+recoil,size,size);
  ctx.restore();
}
