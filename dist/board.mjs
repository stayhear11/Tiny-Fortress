import {towerMotion} from './tower-redesign.mjs?v=0.16.13';
import {enemySpritePath} from './missions.mjs?v=0.16.13';
import {cardEffects} from './reward-cards.mjs?v=0.16.13';
import {TOWERS,ENEMIES,elementalLinks,inRange,streamEndpoint,towerPattern,towerStats,BUILD_TOWER,buildTier,frostStacksAt} from './engine.mjs?v=0.16.13';
import {drawTower,towerIdleAppearance,towerRecoil,towerShotOrigin,towerShotOrigins} from './tower-art.mjs?v=0.16.13';
import {drawAscensionFields,drawShot,drawStatuses,drawElementalImpact,drawElementalZones,drawSustainedAttack,drawPlasmaDischarge,drawSteamCloud,drawTowerIdle} from './combat-effects.mjs?v=0.16.13';
import {BELT_EDGE_MARGIN,BELT_TURN_RADIUS,FIELD,FLOW_LINES,flowEntries,iceBeltRates,MAP_SIZE,ROAD,ENTRY_PROTECTION_END,EXIT_PROTECTION_START,distance,roadPoint,towerFacing,towerPoint} from './map.mjs?v=0.16.13';

const {width:WIDTH,height:HEIGHT,tile:TILE,originX:ORIGIN_X,originY:ORIGIN_Y}=FIELD;
const project=({x,y})=>({x:ORIGIN_X+x*TILE,y:ORIGIN_Y+y*TILE});
const SLAT_SPACING=14, BELT_CYCLE=SLAT_SPACING*4;
const TREAD_WIDTH=28, TURN_RADIUS=BELT_TURN_RADIUS;
const beltPoints=ROAD.map(project);
const playableLeft=beltPoints[1].x-BELT_EDGE_MARGIN;
const playableRight=beltPoints[3].x+BELT_EDGE_MARGIN;
const playableWidth=playableRight-playableLeft;
let routeDistance=0;
const beltSegments=beltPoints.slice(1).map((end,i)=>{
  const start=beltPoints[i];
  const length=distance(start,end);
  const angle=Math.atan2(end.y-start.y,end.x-start.x);
  const lead=i===0?0:TURN_RADIUS;
  const tail=i===beltPoints.length-2?0:TURN_RADIUS;
  const segment={start,offset:routeDistance,length,angle,lead,tail};
  routeDistance+=length;
  return segment;
});
const art={};
const deathAtlases=Array.from({length:3},(_,index)=>{
  const img=new Image();
  img.src='./art/monster-deaths/atlas-'+(index+1)+'.webp';
  return img;
});
const missionDeathArt=Array.from({length:8},(_,index)=>{
  const img=new Image();
  img.src='./art/mission-deaths/'+(index+1)+'.webp';
  return img;
});
function drawDeath(ctx,effect,age){
  const enemy=ENEMIES[effect.type];
  const mission=/^mission-([1-8])$/.exec(effect.type);
  if(mission){
    if(age<0||age>=1200||!enemy)return;
    const image=missionDeathArt[Number(mission[1])-1];
    if(!image?.naturalWidth)return;
    const {x,y}=project(effect),size=(enemy.size??36)*1.18;
    ctx.save();
    ctx.globalAlpha=Math.min(1,(1200-age)/400);
    ctx.drawImage(image,x-size/2,y+5-size/2,size,size);
    ctx.restore();
    return;
  }
  const match=/^monsters\/(\d+)-(\d+)$/.exec(enemy?.art??'');
  if(!match||age<0||age>=1200)return;
  const stage=Number(match[1]),slot=Number(match[2]);
  if(stage<1||stage>15||slot<1||slot>5)return;
  const atlas=deathAtlases[Math.floor((stage-1)/5)];
  if(!atlas?.naturalWidth)return;
  const {x,y}=project(effect),size=(enemy.size??36)*1.18;
  ctx.save();
  ctx.globalAlpha=Math.min(1,(1200-age)/400);
  ctx.drawImage(atlas,(slot-1)*128,((stage-1)%5)*128,128,128,x-size/2,y+5-size/2,size,size);
  ctx.restore();
}
// Cache both full-silhouette textures. The stack count controls their opacity.
const iceSkins=new WeakMap();
function iceSkin(image){
  if(iceSkins.has(image))return iceSkins.get(image);
  const frost=document.createElement('canvas');
  const ice=document.createElement('canvas');
  const scale=Math.min(1,160/Math.max(image.width,image.height));
  const w=Math.max(1,Math.round(image.width*scale));
  const h=Math.max(1,Math.round(image.height*scale));
  frost.width=ice.width=w;
  frost.height=ice.height=h;
  const frostCtx=frost.getContext('2d');
  const iceCtx=ice.getContext('2d');
  frostCtx.drawImage(image,0,0,w,h);
  const frosted=frostCtx.getImageData(0,0,w,h);
  const solid=iceCtx.createImageData(w,h);
  const powder=frosted.data, glass=solid.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4;
    const alpha=powder[i+3];
    if(!alpha)continue;
    const luma=.24*powder[i]+.62*powder[i+1]+.14*powder[i+2];
    const grain=((x*17+y*31+x*y*13)%41)-20;
    powder[i]=193+luma*.18+grain;
    powder[i+1]=220+luma*.11+grain;
    powder[i+2]=235+luma*.08+grain;
    powder[i+3]=alpha*(.48+(grain+20)*.011);
    const u=x/w+y/h*.25,v=y/h-x/w*.38;
    const a=u*7+Math.sin(v*19)*.21,b=v*9+Math.sin(u*15)*.16;
    const facet=(a%1+b%1>1?19:-11)+14*Math.cos(Math.floor(a)*2+Math.floor(b));
    const seamDistance=Math.abs(a+b-Math.round(a+b));
    const sheen=Math.max(0,1-seamDistance/.13)*53;
    glass[i]=31+.63*luma+facet+sheen;
    glass[i+1]=110+.52*luma+facet+sheen;
    glass[i+2]=159+.40*luma+facet+sheen;
    glass[i+3]=alpha;
  }
  frostCtx.putImageData(frosted,0,0);
  iceCtx.putImageData(solid,0,0);
  const skin={frost,ice};
  iceSkins.set(image,skin);
  return skin;
}

function drawIceSkin(ctx,image,x,foot,w,h,stacks){
  const {frost,ice}=iceSkin(image);
  const progress=Math.min(1,stacks/10);
  const solid=Math.max(0,(progress-.18)/.82);
  ctx.save();
  const alpha=ctx.globalAlpha;
  ctx.globalAlpha=alpha*(.09+.74*Math.sqrt(progress));
  ctx.drawImage(frost,x-w/2,foot-h,w,h);
  if(solid>0){
    ctx.globalAlpha=alpha*solid**1.35;
    ctx.drawImage(ice,x-w/2,foot-h,w,h);
  }
  ctx.restore();
}

function sprite(ctx,type,x,y,size,alpha=1,stacks=0){
  if(!art[type]){
    art[type]=new Image();
    art[type].src=enemySpritePath(type);
  }
  const image=art[type];
  if(!image?.naturalWidth) return;
  const scale=size/Math.max(image.width,image.height);
  const w=image.width*scale,h=image.height*scale;
  ctx.globalAlpha=alpha;
  ctx.drawImage(image,x-w/2,y-h,w,h);
  if(stacks>0)drawIceSkin(ctx,image,x,y,w,h,stacks);
  ctx.globalAlpha=1;
}

function box(ctx,x,y,w,h,r,fill,stroke) {
  ctx.beginPath();
  ctx.roundRect(x,y,w,h,r);
  if(fill){ctx.fillStyle=fill;ctx.fill();}
  if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
}

function ellipse(ctx,x,y,rx,ry,color){
  ctx.beginPath();
  ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  ctx.fillStyle=color;
  ctx.fill();
}

function trace(ctx,points){
  ctx.beginPath();
  points.forEach(({x,y},i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
}

function terrain(ctx,{left,top,width,height}){
  const gradient=ctx.createLinearGradient(0,top,0,top+height);
  gradient.addColorStop(0,'#263a33');
  gradient.addColorStop(1,'#15251f');
  ctx.fillStyle=gradient;
  ctx.fillRect(left,top,width,height);

  let seed=64179;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<480;i++){
    ctx.fillStyle=i%3?'#9fa98520':'#0e171b38';
    ctx.fillRect(left+rand()*width,top+rand()*height,2+rand()*8,1+rand()*3);
  }
  drawBeltFrame(ctx,left);

  ctx.lineWidth=2;
  box(ctx,ORIGIN_X-7,ORIGIN_Y-7,TILE*MAP_SIZE+14,TILE*MAP_SIZE+14,7,'#192921','#73816b');
  for(let row=0;row<MAP_SIZE;row++){
    for(let col=0;col<MAP_SIZE;col++){
      const x=ORIGIN_X+col*TILE,y=ORIGIN_Y+row*TILE;
      box(ctx,x+1,y+1,TILE-2,TILE-2,5,'#2f4235','#62745e');
      box(ctx,x+5,y+5,TILE-10,TILE-10,4,(row+col)%2?'#3b503f':'#425744');
      for(let n=0;n<16;n++){
        ctx.fillStyle=n%3?'#9eaa782a':'#16271d38';
        ctx.fillRect(x+8+rand()*(TILE-20),y+8+rand()*(TILE-20),2+rand()*9,1+rand()*2);
      }
      ctx.strokeStyle='#d6dfb125';
      const cx=x+TILE/2,cy=y+TILE/2;
      trace(ctx,[{x:cx-5,y:cy},{x:cx+5,y:cy}]);
      ctx.stroke();
      trace(ctx,[{x:cx,y:cy-5},{x:cx,y:cy+5}]);
      ctx.stroke();
    }
  }
}

function metal(ctx,y,height,stops){
  const finish=ctx.createLinearGradient(0,y,0,y+height);
  for(const [position,color] of stops)finish.addColorStop(position,color);
  return finish;
}

function drawBeltFrame(ctx,left){
  ctx.lineCap='round';
  ctx.lineJoin='round';
  trace(ctx,beltPoints);
  ctx.lineWidth=51;
  ctx.strokeStyle='#1019169c';
  ctx.stroke();

  for(const {start,angle,length} of beltSegments){
    ctx.save();
    ctx.translate(start.x,start.y);
    ctx.rotate(angle);
    const rail=metal(ctx,-22,44,[[0,'#d4bc91'],[.08,'#776950'],[.2,'#2b2925'],
      [.8,'#2b2925'],[.88,'#9e8156'],[1,'#3c3023']]);
    box(ctx,-3,-22,length+6,44,6,rail,'#201d18');
    box(ctx,-2,-16,length+4,32,3,'#171e1e','#292c25');
    for(let x=34;x<length-24;x+=34){
      for(const y of [-19,19]){
        ellipse(ctx,x,y,2.6,2.6,'#302a21');
        ellipse(ctx,x-.4,y-.5,1.2,1.2,'#c3a97e');
      }
    }
    ctx.restore();
  }

  for(const {x,y} of beltPoints.slice(1,-1)){
    const rim=ctx.createRadialGradient(x-7,y-8,3,x,y,23);
    rim.addColorStop(0,'#dfc69b');
    rim.addColorStop(.75,'#a68b61');
    rim.addColorStop(1,'#3d3328');
    ellipse(ctx,x,y,23,23,'#191b18');
    ellipse(ctx,x,y,22,22,rim);
    ellipse(ctx,x,y,19,19,'#222a28');
    for(const [dx,dy] of [[-14,-14],[-14,14],[14,-14],[14,14]]){
      ellipse(ctx,x+dx,y+dy,2.3,2.3,'#272821');
      ellipse(ctx,x+dx-.3,y+dy-.5,1,1,'#e7d2aa');
    }
  }

  for(const [index,color] of [[0,'#98e0b2'],
    [beltPoints.length-1,'#ff9b79']]){
    const {y}=beltPoints[index];
    for(const offset of [-20,20])ellipse(ctx,left+9,y+offset,2.8,2.8,color);
  }
}

function drawBeltSlats(slats,ctx){
  const scale=3, width=SLAT_SPACING*scale, height=TREAD_WIDTH*scale;
  slats.width=width*3;
  slats.height=height;
  ctx.scale(scale,scale);
  for(const mark of [0,1,2]){
    ctx.save();
    ctx.translate(mark*SLAT_SPACING,0);
    const steel=metal(ctx,0,TREAD_WIDTH,[[0,'#90a19a'],[.08,'#536560'],[.24,'#455651'],
      [.76,'#3a4946'],[.92,'#63736b'],[1,'#293333']]);
    box(ctx,0,0,SLAT_SPACING-1.5,TREAD_WIDTH,2,steel);
    ctx.fillStyle='#c6d1bc44';
    ctx.fillRect(1,3,1,TREAD_WIDTH-6);
    ctx.fillStyle='#1c2826';
    ctx.fillRect(4,4,6,1);
    ctx.fillRect(4,TREAD_WIDTH-5,6,1);
    if(mark){
      const tip=mark===2?4:9, edge=mark===2?9:4;
      ctx.lineJoin='round';
      ctx.lineWidth=2.5;
      trace(ctx,[{x:edge,y:9},{x:tip,y:14},{x:edge,y:19}]);
      ctx.strokeStyle=mark===2?'#ff666c':'#d4af70';
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawBelt(ctx,slats,travel,segmentOffsets,reversed,rollback){
  const slatPixels=slats.width/3;
  for(const [index,{start,offset,length,angle,lead,tail}] of beltSegments.entries()){
    ctx.save();
    ctx.translate(start.x,start.y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.rect(lead,-TREAD_WIDTH/2,length-lead-tail,TREAD_WIDTH);
    ctx.clip();
    const phase=((travel+segmentOffsets[index]-offset-lead)%BELT_CYCLE+BELT_CYCLE)%BELT_CYCLE;
    const first=lead+phase-BELT_CYCLE;
    for(let x=first,slat=0;x<length-tail;x+=SLAT_SPACING,slat++){
      const sourceX=slat%4===0?slatPixels*(reversed.has(index)?2:1):0;
      ctx.drawImage(slats,sourceX,0,slatPixels,slats.height,x,-TREAD_WIDTH/2,SLAT_SPACING,TREAD_WIDTH);
    }
    ctx.restore();
  }

  for(const {x,y} of beltPoints.slice(1,-1)){
    ctx.save();
    ctx.translate(x,y);
    // Six identical ribs repeat after one belt cycle.
    ctx.rotate((travel+segmentOffsets[0])/BELT_CYCLE*Math.PI/3);
    ellipse(ctx,0,0,16.5,16.5,'#485a54');
    for(let i=0;i<6;i++){
      box(ctx,6,-2.5,9,5,1,'#25312e');
      ctx.fillStyle='#85948a';
      ctx.fillRect(7,-2,7,1);
      ctx.rotate(Math.PI/3);
    }
    ellipse(ctx,0,0,5,5,'#252924');
    ellipse(ctx,0,0,3,3,rollback?'#ff666c':'#c4a473');
    ctx.restore();
  }
}

function drawShutdownLights(ctx,ms) {
  for(const [index,{x,y}] of beltPoints.slice(1,-1).entries()){
    ctx.save();
    ctx.translate(x,y);
    const angle=ms/145+index*Math.PI/3;
    const glow=ctx.createRadialGradient(0,0,2,0,0,36);
    glow.addColorStop(0,'#ff735ab0');
    glow.addColorStop(1,'#ff302500');
    ellipse(ctx,0,0,36,36,glow);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0,0);
    ctx.arc(0,0,30,-.36,.36);
    ctx.closePath();
    ctx.fillStyle='#ff594b77';
    ctx.fill();
    ellipse(ctx,0,0,7,7,'#7a251f');
    ellipse(ctx,0,0,4,4,'#ffad80');
    ctx.restore();
  }
}

const networkColors={
  lightning:'#c5b1ff',
  flame:'#ffa060',
  frost:'#79dbff',
};

function drawElementalNetworks(ctx,board,hiddenCells){
  const links=elementalLinks(board).filter(({from,to})=>!hiddenCells.has(from)&&!hiddenCells.has(to));
  if(!links.length)return;
  const tiles=new Map();
  const half=TILE/2-4;
  ctx.save();
  ctx.lineCap='butt';
  ctx.lineJoin='round';
  for(const {element,from,to} of links){
    tiles.set(from,element);
    tiles.set(to,element);
  }
  for(const [cell,element] of tiles){
    const {x,y}=project(towerPoint(cell));
    ctx.lineWidth=2.5;
    box(ctx,x-half,y-half,half*2,half*2,5,null,networkColors[element]);
  }
  for(const {element,from,to} of links){
    const a=project(towerPoint(from)),b=project(towerPoint(to));
    const horizontal=a.y===b.y;
    const dx=horizontal?half:0,dy=horizontal?0:half;
    trace(ctx,[{x:a.x+dx,y:a.y+dy},{x:b.x-dx,y:b.y-dy}]);
    ctx.strokeStyle='#1d2421';
    ctx.lineWidth=6;
    ctx.stroke();
    ctx.strokeStyle=networkColors[element];
    ctx.lineWidth=2.5;
    ctx.stroke();
  }
  ctx.restore();
}

export function createBoard(canvas){
  const ctx=canvas.getContext('2d');
  const scenery=document.createElement('canvas');
  const slats=document.createElement('canvas');
  const slatsContext=slats.getContext('2d');
  const frame=canvas.parentElement.style;
  const flowTargets=[...canvas.parentElement.querySelectorAll('.flow-target')].map(button=>{
    const {segment}=FLOW_LINES[button.dataset.line];
    const {start,angle,length,lead,tail}=beltSegments[segment];
    const along=(lead+length-tail)/2;
    return {button,x:start.x+Math.cos(angle)*along,y:start.y+Math.sin(angle)*along,
      width:segment===FLOW_LINES.east.segment?TREAD_WIDTH+8:length-lead-tail,
      height:segment===FLOW_LINES.east.segment?length-lead-tail:TREAD_WIDTH+8};
  });
  const exit=project(ROAD.at(-1));
  const sceneryContext=scenery.getContext('2d');
  const contexts=[ctx,sceneryContext,slatsContext];
  const portrait=window.matchMedia('(max-width:680px) and (orientation:portrait)');
  frame.setProperty('--field-ratio',WIDTH+' / '+HEIGHT);
  let resolutionDirty=true, previousDpr=0;
  let view={left:0,top:0,width:WIDTH,height:HEIGHT},scaleX=1,scaleY=1;
  let beltTravel=0;
  const segmentOffsets=beltSegments.map(()=>0);

  function invalidate(){
    resolutionDirty=true;
  }

  portrait.addEventListener('change',invalidate);
  new ResizeObserver(invalidate).observe(canvas);
  for(const surface of [canvas,scenery,slats]){
    surface.addEventListener('contextlost',invalidate);
    surface.addEventListener('contextrestored',invalidate);
  }

  function updateResolution(){
    const dpr=Math.min(3,window.devicePixelRatio||1);
    if(!resolutionDirty&&previousDpr===dpr)return;
    resolutionDirty=false;
    previousDpr=dpr;
    const cssWidth=Math.max(1,canvas.clientWidth);
    const cssHeight=Math.max(1,canvas.clientHeight);
    const pixelWidth=Math.max(1,Math.round(cssWidth*dpr));
    const pixelHeight=Math.max(1,Math.round(cssHeight*dpr));
    canvas.width=scenery.width=pixelWidth;
    canvas.height=scenery.height=pixelHeight;

    // Keep the sprites, tiles and targeting overlay on the same uniform projection.
    const scale=Math.min(cssWidth/(portrait.matches?playableWidth:WIDTH),cssHeight/HEIGHT);
    const width=cssWidth/scale,height=cssHeight/scale;
    const left=Math.min(playableLeft,Math.max(playableRight-width,(WIDTH-width)/2));
    const top=(HEIGHT-height)/2;
    view={left,top,width,height};
    scaleX=pixelWidth/width;
    scaleY=pixelHeight/height;
    sceneryContext.setTransform(scaleX,0,0,scaleY,-left*scaleX,-top*scaleY);
    ctx.imageSmoothingQuality='high';
    terrain(sceneryContext,view);
    drawBeltSlats(slats,slatsContext);
    frame.setProperty('--grid-left',100*(ORIGIN_X-left)/width+'%');
    frame.setProperty('--grid-top',100*(ORIGIN_Y-top)/height+'%');
    frame.setProperty('--grid-width',100*TILE*MAP_SIZE/width+'%');
    frame.setProperty('--grid-height',100*TILE*MAP_SIZE/height+'%');
    frame.setProperty('--exit-left',100*18/width+'%');
    frame.setProperty('--exit-top',100*(exit.y-top)/height+'%');
    for(const target of flowTargets){
      const style=target.button.style;
      style.left=100*(target.x-left)/width+'%';
      style.top=100*(target.y-top)/height+'%';
      style.width=100*target.width/width+'%';
      style.height=100*target.height/height+'%';
    }
  }

  function highlight(tower,cell,modifiers){
    const radius=towerStats(tower,modifiers).range*TILE;
    const center=project(towerPoint(cell));
    const color=TOWERS[tower.type].color;
    ctx.lineWidth=1.5;
    ctx.beginPath();
    ctx.arc(center.x,center.y,radius,0,Math.PI*2);
    ctx.fillStyle=color+'16';ctx.fill();
    ctx.strokeStyle=color+'80';ctx.stroke();
    // Show the portions of the road this tower can actually hit.
    ctx.lineWidth=12;
    ctx.strokeStyle=color+'bf';
    ctx.save();
    ctx.lineCap='butt';
    ctx.beginPath();
    let drawing=false;
    for(let d=ENTRY_PROTECTION_END;d<EXIT_PROTECTION_START;d+=.035){
      const point=roadPoint(d);
      if(inRange(tower,cell,point,modifiers)){
        const p=project(point);
        if(drawing)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);
        drawing=true;
      }else drawing=false;
    }
    ctx.stroke();
    ctx.restore();
    box(ctx,center.x-TILE/2+2,center.y-TILE/2+2,TILE-4,TILE-4,6,null,'#ffe6a1');
  }

  function projectCoin(point){
    const {x,y}=project(point);
    return {x:(x-view.left)/view.width,y:(y+10-view.top)/view.height};
  }

  function render(state,battle,selected,effects,ms,buildPreviews,beltDistance,hiddenActionCells,promotionTargets,rollbackDistance=0){
    if(contexts.some(context=>context.isContextLost?.())){
      invalidate();
      return;
    }
    updateResolution();
    ctx.resetTransform();
    const boardFilter=promotionTargets?'grayscale(1) brightness(.67)':'none';
    ctx.filter=boardFilter;
    ctx.drawImage(scenery,0,0);
    ctx.setTransform(scaleX,0,0,scaleY,-view.left*scaleX,-view.top*scaleY);
    ctx.lineCap='round';
    const flow=battle?battle.flow:state.flow;
    const rollback=(battle?battle.rollback:state.rollback)>0;
    const localReversed=new Set(flowEntries(flow).map(({line})=>FLOW_LINES[line].segment));
    const reversed=rollback?new Set(beltSegments.map((_,index)=>index)):localReversed;
    const travel=beltDistance*TILE, reverseTravel=rollbackDistance*TILE;
    const rates=battle?iceBeltRates(battle.iceZones):[];
    beltTravel=(beltTravel+travel)%BELT_CYCLE;
    for(const index of beltSegments.keys()){
      const backwards=reverseTravel+(localReversed.has(index)?travel-reverseTravel:0);
      const localTravel=(travel-2*backwards)*(rates[index]??1);
      segmentOffsets[index]=(segmentOffsets[index]+localTravel-travel)%BELT_CYCLE;
    }
    drawBelt(ctx,slats,beltTravel,segmentOffsets,reversed,rollback);
    if(battle)drawElementalZones(ctx,battle,project,roadPoint);
    if((battle?battle.shutdown:state.shutdown)>0)drawShutdownLights(ctx,ms);
    drawElementalNetworks(ctx,state.board,hiddenActionCells);
    const tower=state.board[selected];
    const modifiers=battle?.modifiers??(tower||buildPreviews?.size?cardEffects(state):{});
    if(tower)highlight(tower,selected,modifiers);
    if(buildPreviews.size){
      // All construction tiers share the same neutral arrow-tower placement preview.
      if(buildTier(state)===1)highlight(BUILD_TOWER,Array.from(buildPreviews).at(-1),modifiers);
      ctx.save();
      ctx.globalAlpha=.5;
      for(const cell of buildPreviews){
        const {x,y}=project(towerPoint(cell));
        drawTower(ctx,BUILD_TOWER,x,y,TILE-11+BUILD_TOWER.tier*2,towerFacing(cell));
      }
      ctx.restore();
    }

    const active=new Map(battle?.towers.map(tower=>[tower.cell,tower])??[]);
    state.board.forEach((figure,cell)=>{
      if(!figure||hiddenActionCells.has(cell))return;
      const {x,y}=project(towerPoint(cell));
      const shot=effects.findLast(effect=>effect.kind==='shot'&&!effect.wave&&!effect.zone&&effect.networkSource===undefined&&effect.cell===cell&&effect.tower===figure);
      const tower=active.get(cell);
      const aim=tower?.aim??towerFacing(cell);
      const size=TILE-11+figure.tier*2;
      const age=shot?ms-shot.ms:Infinity;
      const recoil=towerRecoil(figure,size,age);
      const windup=tower?.volley?towerPattern(tower,battle.modifiers)?.windup??0:0;
      if(promotionTargets?.has(cell))ctx.filter='none';
      drawTower(ctx,figure,x,y,size,aim,recoil,towerMotion(tower,battle?.time??0,windup,age,shot?.finisher));
      const ambient=towerIdleAppearance(figure);
      if(ambient)drawTowerIdle(ctx,ambient,x,y,size,(ms/1000)+cell*.41);
      if(promotionTargets)ctx.filter=boardFilter;
    });

    drawAscensionFields(ctx,battle,project,hiddenActionCells,ms);
    for(const effect of effects){
      if(effect.kind==='death')drawDeath(ctx,effect,ms-effect.ms);
    }
    for(const effect of effects){
      if(effect.kind==='steam-cloud')drawSteamCloud(ctx,project(effect),effect.radius*TILE,ms-effect.ms);
    }
    for(const figure of battle?.enemies??[]){
      const {x,y}=project(figure);
      const foot=y+10;
      const enemy=ENEMIES[figure.type];
      const size=enemy.size??36;
      ellipse(ctx,x,foot,size/3,size/9,'#151a17aa');
      sprite(ctx,enemy.art??figure.type,x,foot,size,battle.time-figure.hit<.1?.65:1,frostStacksAt(figure,battle.time));
      drawStatuses(ctx,figure,{x,y:foot},size,battle.time);
    }

    for(const tower of active.values()){
      const volley=tower.volley;
      if(!volley||battle.time<volley.start||battle.time>=volley.end)continue;
      const pattern=towerPattern(tower,battle.modifiers);
      const {x,y}=project(tower.origin);
      const from=towerShotOrigin(tower,x,y,TILE-11+tower.tier*2,tower.aim);
      if(pattern.stream==='plasma'){
        const elapsed=battle.time-volley.start;
        const shot=effects.findLast(effect=>effect.stream==='plasma'&&effect.cell===tower.cell&&
          effect.tower===tower.placement&&ms-effect.ms<=Math.min(elapsed,pattern.spacing*1.3)*1000+1);
        const enemy=shot&&battle.enemies.find(unit=>unit.id===shot.plasmaTarget);
        const endpoint=project(enemy??streamEndpoint(tower));
        drawPlasmaDischarge(ctx,from,endpoint,battle.time+tower.cell*.41,elapsed,enemy?shot.plasmaCharge:0);
      }else if(pattern.stream){
        const endpoint=project(streamEndpoint(tower));
        drawSustainedAttack(ctx,pattern.stream,from,endpoint,battle.time,(pattern.radius??0)*TILE);
      }
    }
    for(const effect of effects){
      const age=ms-effect.ms;
      if(effect.kind==='steam-cloud')continue;
      if(effect.kind==='leak'){
        const {x,y}=project(effect);
        ellipse(ctx,x+4,y,14+age/48,18+age/48,'#fa674450');
        continue;
      }
      if(effect.kind==='elemental'){
        drawElementalImpact(ctx,effect,project,age);
        continue;
      }
      if(!effect.tower)continue;
      const origin=project(towerPoint(effect.cell));
      const size=TILE-11+effect.tower.tier*2;
      const secondary=effect.wave||effect.zone||effect.networkSource!==undefined;
      if(!effect.visualOrigins)effect.visualOrigins=towerShotOrigins(effect.tower,origin.x,origin.y,size,effect.aim??0,secondary?0:towerRecoil(effect.tower,size,0));
      if(effect.networkSource!==undefined&&!effect.networkOrigin)effect.networkOrigin=project(towerPoint(effect.networkSource));
      const from=effect.visualOrigins[(effect.muzzleIndex??0)%effect.visualOrigins.length];
      drawShot(ctx,effect,from,project,age);
    }
    for(const figure of battle?.enemies??[]){
      const {x,y}=project(figure);
      const foot=y+10;
      const enemy=ENEMIES[figure.type];
      const size=enemy.size??36;
      const barWidth=enemy.role==='boss'?42:enemy.role==='elite'?32:26;
      const stacks=frostStacksAt(figure,battle.time);
      const stackSpace=stacks>0?6:0;
      const above=foot-size-4;
      const barY=above>=view.top+4+stackSpace?above:foot+4+stackSpace;
      const barX=x-barWidth/2;
      const frozen=figure.frostUntil>battle.time;
      box(ctx,barX,barY,barWidth,4,2,'#211b1b');
      box(ctx,barX,barY,barWidth*Math.max(0,figure.hp/figure.maxHp),4,2,frozen?'#7ee6fd':enemy.color);
      if(figure.wetUntil>battle.time)box(ctx,barX-6,barY,4,4,2,'#2cadff');
      if(figure.plasmaHeatUntil>battle.time)box(ctx,barX+barWidth+2,barY,4,4,1,'#ff845d');
      if(stacks>0){
        box(ctx,barX,barY-4,barWidth,2,1,'#18303a');
        box(ctx,barX,barY-4,barWidth*stacks/10,2,1,frozen?'#dcfbff':'#77d9fa');
      }
    }
    ctx.filter='none';
  }
  return {render,projectCoin,invalidate};
}
