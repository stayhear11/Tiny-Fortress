import {ELEMENT_TYPES,RANKED_TYPES} from './towers.mjs';

export const ATLAS_GRID=9;
export const ATLAS_FRAME=160;
export const TOWER_ART=[
  {type:'arrow',tier:1},
  ...ELEMENT_TYPES.map(type=>({type,tier:2})),
  ...[3,4,5].flatMap(tier=>RANKED_TYPES.map(type=>({type,tier}))),
];
const frameIndex=new Map(TOWER_ART.map(({type,tier},index)=>[tier+':'+type,index]));
const baseImage=typeof Image==='undefined'?null:new Image();
const headImage=typeof Image==='undefined'?null:new Image();
if(baseImage){
  baseImage.src='./art/tower-bases-2x.webp';
  headImage.src='./art/tower-heads-2x.webp';
}

function frame(tower){
  const index=frameIndex.get(tower.tier+':'+tower.type);
  return [index%ATLAS_GRID,Math.floor(index/ATLAS_GRID)];
}

export function towerArtMarkup(tower){
  const [col,row]=frame(tower);
  return '<span class="tower-art" aria-hidden="true" style="--art-x:'+col*12.5+'%;--art-y:'+row*12.5+'%"></span>';
}

export function drawTower(ctx,tower,x,y,size,angle,recoil){
  if(!baseImage?.naturalWidth||!headImage?.naturalWidth)return;
  const [col,row]=frame(tower);
  const source=[col*ATLAS_FRAME,row*ATLAS_FRAME,ATLAS_FRAME,ATLAS_FRAME];
  ctx.drawImage(baseImage,...source,x-size/2,y-size/2,size,size);
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.drawImage(headImage,...source,-size/2,-size/2+recoil,size,size);
  ctx.restore();
}
