import {TOWERS,ENEMIES,inRange,towerStats,BUILD_TOWER} from './engine.mjs?v=0.4.32';
import {drawTower,towerRecoil,towerShotOrigin} from './tower-art.mjs?v=0.4.32';
import {FIELD,MAP_SIZE,ROAD,ROAD_LENGTH,distance,roadPoint,towerFacing,towerPoint} from './map.mjs?v=0.4.32';

const {width:WIDTH,height:HEIGHT,tile:TILE,originX:ORIGIN_X,originY:ORIGIN_Y}=FIELD;
const project=({x,y})=>({x:ORIGIN_X+x*TILE,y:ORIGIN_Y+y*TILE});
const SLAT_SPACING=14, BELT_CYCLE=SLAT_SPACING*4;
const TREAD_WIDTH=28, TURN_RADIUS=20;
const beltPoints=ROAD.map(project);
const turnExtent=28;
const playableLeft=beltPoints[1].x-turnExtent;
const playableRight=beltPoints[3].x+turnExtent;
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
for(const name of new Set(Object.entries(ENEMIES).map(([type,enemy])=>enemy.art??type))){
  art[name]=new Image();
  art[name].src='./art/'+name+'.webp';
}

function sprite(ctx,type,x,y,size,alpha=1){
  const image=art[type];
  if(!image?.naturalWidth) return;
  const scale=size/Math.max(image.width,image.height);
  const w=image.width*scale,h=image.height*scale;
  ctx.globalAlpha=alpha;
  ctx.drawImage(image,x-w/2,y-h,w,h);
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

function createBeltSlats(){
  const slats=document.createElement('canvas');
  const scale=3, width=SLAT_SPACING*scale, height=TREAD_WIDTH*scale;
  slats.width=width*2;
  slats.height=height;
  const ctx=slats.getContext('2d');
  ctx.scale(scale,scale);
  for(const marked of [false,true]){
    ctx.save();
    ctx.translate(marked?SLAT_SPACING:0,0);
    const steel=metal(ctx,0,TREAD_WIDTH,[[0,'#90a19a'],[.08,'#536560'],[.24,'#455651'],
      [.76,'#3a4946'],[.92,'#63736b'],[1,'#293333']]);
    box(ctx,0,0,SLAT_SPACING-1.5,TREAD_WIDTH,2,steel);
    ctx.fillStyle='#c6d1bc44';
    ctx.fillRect(1,3,1,TREAD_WIDTH-6);
    ctx.fillStyle='#1c2826';
    ctx.fillRect(4,4,6,1);
    ctx.fillRect(4,TREAD_WIDTH-5,6,1);
    if(marked){
      ctx.lineJoin='round';
      ctx.lineWidth=2.5;
      trace(ctx,[{x:4,y:9},{x:9,y:14},{x:4,y:19}]);
      ctx.strokeStyle='#d4af70';
      ctx.stroke();
    }
    ctx.restore();
  }
  return slats;
}

function drawBelt(ctx,slats,travel){
  const slatPixels=slats.width/2;
  for(const {start,offset,length,angle,lead,tail} of beltSegments){
    ctx.save();
    ctx.translate(start.x,start.y);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.rect(lead,-TREAD_WIDTH/2,length-lead-tail,TREAD_WIDTH);
    ctx.clip();
    const phase=((travel-offset-lead)%BELT_CYCLE+BELT_CYCLE)%BELT_CYCLE;
    const first=lead+phase-BELT_CYCLE;
    for(let x=first,index=0;x<length-tail;x+=SLAT_SPACING,index++){
      const sourceX=index%4===0?slatPixels:0;
      ctx.drawImage(slats,sourceX,0,slatPixels,slats.height,x,-TREAD_WIDTH/2,SLAT_SPACING,TREAD_WIDTH);
    }
    ctx.restore();
  }

  for(const {x,y} of beltPoints.slice(1,-1)){
    ctx.save();
    ctx.translate(x,y);
    // Six identical ribs repeat after one belt cycle.
    ctx.rotate(travel/BELT_CYCLE*Math.PI/3);
    ellipse(ctx,0,0,16.5,16.5,'#485a54');
    for(let i=0;i<6;i++){
      box(ctx,6,-2.5,9,5,1,'#25312e');
      ctx.fillStyle='#85948a';
      ctx.fillRect(7,-2,7,1);
      ctx.rotate(Math.PI/3);
    }
    ellipse(ctx,0,0,5,5,'#252924');
    ellipse(ctx,0,0,3,3,'#c4a473');
    ctx.restore();
  }
}

export function createBoard(canvas){
  const ctx=canvas.getContext('2d');
  const scenery=document.createElement('canvas');
  const slats=createBeltSlats();
  const frame=canvas.parentElement.style;
  const exit=project(ROAD.at(-1));
  const sceneryContext=scenery.getContext('2d');
  const portrait=window.matchMedia('(max-width:680px) and (orientation:portrait)');
  portrait.addEventListener('change',()=>{resolutionDirty=true;});
  frame.setProperty('--field-ratio',WIDTH+' / '+HEIGHT);
  let resolutionDirty=true, previousDpr=0;
  let beltTravel=0, beltStart=0, beltSpeed=0, beltBattle=null;
  new ResizeObserver(()=>{resolutionDirty=true;}).observe(canvas);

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
    const scaleX=pixelWidth/width,scaleY=pixelHeight/height;
    for(const context of [ctx,sceneryContext]){
      context.setTransform(scaleX,0,0,scaleY,-left*scaleX,-top*scaleY);
    }
    ctx.imageSmoothingQuality='high';
    terrain(sceneryContext,{left,top,width,height});
    frame.setProperty('--grid-left',100*(ORIGIN_X-left)/width+'%');
    frame.setProperty('--grid-top',100*(ORIGIN_Y-top)/height+'%');
    frame.setProperty('--grid-width',100*TILE*MAP_SIZE/width+'%');
    frame.setProperty('--grid-height',100*TILE*MAP_SIZE/height+'%');
    frame.setProperty('--exit-left',100*18/width+'%');
    frame.setProperty('--exit-top',100*(exit.y-top)/height+'%');
  }

  function highlight(tower,cell){
    const radius=towerStats(tower).range*TILE;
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
    ctx.beginPath();
    let drawing=false;
    for(let d=0;d<=ROAD_LENGTH+.02;d+=.035){
      const point=roadPoint(d);
      if(inRange(tower,cell,point)){
        const p=project(point);
        if(drawing)ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);
        drawing=true;
      }else drawing=false;
    }
    ctx.stroke();
    box(ctx,center.x-TILE/2+2,center.y-TILE/2+2,TILE-4,TILE-4,6,null,'#ffe6a1');
  }

  return (state,battle,selected,effects,ms,previewCell,movingPreview,elapsed)=>{
    updateResolution();
    ctx.save();
    ctx.resetTransform();
    ctx.drawImage(scenery,0,0);
    ctx.restore();
    ctx.lineCap='round';
    if(battle){
      if(battle!==beltBattle){
        beltBattle=battle;
        beltStart=beltTravel;
        beltSpeed=battle.beltSpeed*TILE;
      }
      beltTravel=(beltStart+battle.time*beltSpeed)%BELT_CYCLE;
    }else{
      beltTravel=(beltTravel+elapsed*beltSpeed)%BELT_CYCLE;
    }
    drawBelt(ctx,slats,beltTravel);
    const tower=state.board[selected];
    if(tower)highlight(tower,selected);
    if(previewCell!==null){
      highlight(BUILD_TOWER,previewCell);
      if(!movingPreview){
        const {x,y}=project(towerPoint(previewCell));
        ctx.save();
        ctx.globalAlpha=.5;
        drawTower(ctx,BUILD_TOWER,x,y,TILE-11+BUILD_TOWER.tier*2,towerFacing(previewCell));
        ctx.restore();
      }
    }

    const active=new Map(battle?.towers.map(tower=>[tower.cell,tower])??[]);
    state.board.forEach((figure,cell)=>{
      if(!figure)return;
      const {x,y}=project(towerPoint(cell));
      const shot=effects.findLast(effect=>effect.kind==='shot'&&effect.cell===cell);
      const aim=active.get(cell)?.aim??towerFacing(cell);
      const size=TILE-11+figure.tier*2;
      const recoil=towerRecoil(figure,size,shot?ms-shot.ms:Infinity);
      drawTower(ctx,figure,x,y,size,aim,recoil);
    });

    for(const figure of battle?.enemies??[]){
      const {x,y}=project(figure);
      const foot=y+10;
      const enemy=ENEMIES[figure.type];
      const size=enemy.size??36;
      ellipse(ctx,x,foot,12,4,figure.burning?'#fb8048a0':figure.slowed?'#83def2a0':'#151a17aa');
      sprite(ctx,enemy.art??figure.type,x,foot,size,battle.time-figure.hit<.1?.65:1);
      box(ctx,x-13,foot-size-4,26,4,2,'#211b1b');
      box(ctx,x-13,foot-size-4,26*Math.max(0,figure.hp/figure.maxHp),4,2,figure.slowed?'#7ee6fd':enemy.art?enemy.color:'#ff8e75');
    }

    for(const effect of effects){
      const q=(ms-effect.ms)/(effect.kind==='leak'?770:400);
      if(q<0||q>=1)continue;
      const {x,y}=project(effect);
      if(effect.kind==='leak'){
        ellipse(ctx,x+4,y,14+q*16,18+q*16,'#fa674450');
        continue;
      }
      const profile=TOWERS[effect.type];
      const origin=project(towerPoint(effect.cell));
      const fired=active.get(effect.cell)??state.board[effect.cell];
      const size=TILE-11+(fired?.tier??1)*2;
      // Keep the launch origin attached to the shot angle and initial recoil, not the current head angle.
      const from=fired?towerShotOrigin(fired,origin.x,origin.y,size,effect.aim,towerRecoil(fired,size,0),effect.muzzleIndex??0):origin;
      const t=Math.min(1,q*3);
      const tip={x:from.x+(x-from.x)*t,y:from.y+(y-from.y)*t};
      ctx.globalAlpha=1-q;
      ctx.strokeStyle=profile.color;
      ctx.lineWidth=2.5;
      if(profile.reach){
        trace(ctx,[{x:from.x+(x-from.x)*Math.max(0,t-.27),y:from.y+(y-from.y)*Math.max(0,t-.27)},tip]);
        ctx.stroke();
        if(effect.type==='arrow'){
          const angle=Math.atan2(y-from.y,x-from.x);
          trace(ctx,[tip,{x:tip.x-9*Math.cos(angle-.35),y:tip.y-9*Math.sin(angle-.35)},
            {x:tip.x-9*Math.cos(angle+.35),y:tip.y-9*Math.sin(angle+.35)}]);
          ctx.closePath();ctx.fillStyle=profile.color;ctx.fill();
        }
      }
      if(profile.splash||profile.radius)ellipse(ctx,x,y,9+q*40,6+q*24,profile.color+'6e');
      if(profile.chain&&q>.18){
        let origin={x,y};
        for(const hit of effect.impact.slice(1)){
          const target=project(hit);
          trace(ctx,[origin,{x:(origin.x+target.x)/2+5,y:(origin.y+target.y)/2-9},target]);
          ctx.stroke();
          origin=target;
        }
      }
      ctx.globalAlpha=1;
    }
  };
}
