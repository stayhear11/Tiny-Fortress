import {ELEMENT_TYPES,RANKED_TYPES} from './towers.mjs';

export const ATLAS_GRID=9;
export const ATLAS_FRAME=160;
export const TOWER_ART=[
  {type:'arrow',tier:1},
  ...ELEMENT_TYPES.map(type=>({type,tier:2})),
  ...[3,4,5].flatMap(tier=>RANKED_TYPES.map(type=>({type,tier}))),
];
const frameIndex=new Map(TOWER_ART.map(({type,tier},index)=>[tier+':'+type,index]));
const keyOf=tower=>tower.tier+':'+tower.type;
const FIXED_TYPES=new Set(['frost','flame','lightning']);
// Only approved directional coil designs should be added to this set.
const AIMED_OVERRIDES=new Set();
const PILOT_KEY='2:cannon';
export const CANNON_ART=Object.freeze({
  mode:'aimed',frameSize:160,pivot:[.5,.5],muzzles:[[.5,.09837962962962965]],
  recoil:{distance:.04,durationMs:150},
  base:'./art/towers/cannon-t02-base.webp',head:'./art/towers/cannon-t02-head.webp'
});
export function towerArtMode(tower){
  return !AIMED_OVERRIDES.has(keyOf(tower))&&FIXED_TYPES.has(tower.type.split('-')[0])?'fixed':'aimed';
}
function load(src){
  if(typeof Image==='undefined')return null;
  const img=new Image();img.src=src;return img;
}
const baseImage=load('./art/tower-bases-2x.webp');
const headImage=load('./art/tower-heads-2x.webp');
const pilotBase=load(CANNON_ART.base);
const pilotHead=load(CANNON_ART.head);
const ready=img=>Boolean(img?.naturalWidth);
function pilotReady(tower){return keyOf(tower)===PILOT_KEY&&ready(pilotBase)&&ready(pilotHead);}
function frame(tower){
  const index=frameIndex.get(keyOf(tower));
  return [index%ATLAS_GRID,Math.floor(index/ATLAS_GRID)];
}
export function towerArtMarkup(tower){
  const [col,row]=frame(tower);
  const pilot=keyOf(tower)===PILOT_KEY?' tower-art--cannon-preview':'';
  return '<span class="tower-art'+pilot+'" aria-hidden="true" style="--art-x:'+col*12.5+'%;--art-y:'+row*12.5+'%"></span>';
}
export function towerRecoil(tower,size,age){
  if(towerArtMode(tower)==='fixed'||!Number.isFinite(age)||age<0)return 0;
  const pilot=pilotReady(tower);
  return Math.max(0,1-age/(pilot?CANNON_ART.recoil.durationMs:150))*(pilot?size*CANNON_ART.recoil.distance:5);
}
export function towerShotOrigin(tower,x,y,size,angle,recoil=0){
  if(towerArtMode(tower)==='fixed')return {x,y};
  if(!pilotReady(tower))return {x:x+Math.sin(angle)*22,y:y-Math.cos(angle)*22};
  const [u,v]=CANNON_ART.muzzles[0], [px,py]=CANNON_ART.pivot;
  const lx=(u-px)*size,ly=(v-py)*size+recoil;
  return {x:x+lx*Math.cos(angle)-ly*Math.sin(angle),y:y+lx*Math.sin(angle)+ly*Math.cos(angle)};
}
export function drawTower(ctx,tower,x,y,size,angle=0,recoil=0){
  if(pilotReady(tower)){
    ctx.drawImage(pilotBase,x-size/2,y-size/2,size,size);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.drawImage(pilotHead,-size/2,-size/2+recoil,size,size);
    ctx.restore();
    return;
  }
  if(!ready(baseImage)||!ready(headImage))return;
  const [col,row]=frame(tower);
  const source=[col*ATLAS_FRAME,row*ATLAS_FRAME,ATLAS_FRAME,ATLAS_FRAME];
  ctx.drawImage(baseImage,...source,x-size/2,y-size/2,size,size);
  if(towerArtMode(tower)==='fixed'){
    // The legacy atlas still has two layers. Draw both at the same fixed origin.
    ctx.drawImage(headImage,...source,x-size/2,y-size/2,size,size);
    return;
  }
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.drawImage(headImage,...source,-size/2,-size/2+recoil,size,size);
  ctx.restore();
}
