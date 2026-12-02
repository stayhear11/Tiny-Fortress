import {TOWERS,ENEMIES,inRange,towerStats} from './engine.mjs?v=0.4.21';
import {drawTower,towerRecoil,towerShotOrigin} from './tower-art.mjs?v=0.4.21';
import {FIELD,MAP_SIZE,ROAD,ROAD_LENGTH,distance,roadAngle,roadPoint,towerFacing,towerPoint} from './map.mjs?v=0.4.21';

const {width:WIDTH,height:HEIGHT,tile:TILE,originX:ORIGIN_X,originY:ORIGIN_Y}=FIELD;
const project=({x,y})=>({x:ORIGIN_X+x*TILE,y:ORIGIN_Y+y*TILE});
const SLAT_SPACING=.25;
const BELT_CYCLE=SLAT_SPACING*4;
let routeDistance=0;
const beltSegments=ROAD.slice(1).map((end,i)=>{
  const start=ROAD[i];
  const length=distance(start,end);
  const segment={start,offset:routeDistance,length,dx:(end.x-start.x)/length,dy:(end.y-start.y)/length};
  routeDistance+=length;
  return segment;
});
const art={};
for(const name of Object.keys(ENEMIES)){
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

function terrain(surface){
  const ctx=surface.getContext('2d');
  ctx.setTransform(surface.width/WIDTH,0,0,surface.height/HEIGHT,0,0);
  const gradient=ctx.createLinearGradient(0,0,0,HEIGHT);
  gradient.addColorStop(0,'#263a33');
  gradient.addColorStop(1,'#15251f');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,WIDTH,HEIGHT);

  let seed=64179;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<480;i++){
    ctx.fillStyle=i%3?'#9fa98520':'#0e171b38';
    ctx.fillRect(6+rand()*(WIDTH-12),6+rand()*(HEIGHT-12),2+rand()*8,1+rand()*3);
  }
  const points=ROAD.map(project);
  ctx.lineJoin='round';
  ctx.lineCap='round';
  for(const [width,color] of [[49,'#10191a'],[44,'#75755e'],[39,'#302f26'],[34,'#171f20'],[29,'#293434']]){
    trace(ctx,points);
    ctx.strokeStyle=color;
    ctx.lineWidth=width;
    ctx.stroke();
  }
  for(const point of points.slice(1,-1)){
    ellipse(ctx,point.x,point.y,14,14,'#394644');
    ellipse(ctx,point.x,point.y,8,8,'#25302f');
    ellipse(ctx,point.x,point.y,3,3,'#ad9970');
  }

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

  for(const [index,color] of [[0,'#b8e5ac'],[points.length-1,'#ffb39c']]){
    const {x,y}=points[index];
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(roadAngle(Math.min(index,points.length-2)));
    box(ctx,-10,-20,20,40,4,'#252d23',color);
    for(const offset of [-10,0,10]){
      ctx.strokeStyle=color;
      trace(ctx,[{x:-6,y:offset},{x:6,y:offset}]);ctx.stroke();
    }
    ctx.restore();
  }
}

function drawBelt(ctx,travel){
  // Draw each slat across its straight run. The corner plates cover the changes of direction.
  const phase=travel%BELT_CYCLE;
  for(const [group,stroke,width] of [[0,'#bc9c61',3],[1,'#536765',2],[2,'#536765',2],[3,'#536765',2]]){
    ctx.beginPath();
    for(const [i,{start,offset,length,dx,dy}] of beltSegments.entries()){
      const lead=i===0?.22:.18;
      const tail=i===beltSegments.length-1?.22:.18;
      const first=((phase+group*SLAT_SPACING-offset)%BELT_CYCLE+BELT_CYCLE)%BELT_CYCLE;
      for(let at=first;at<length-tail;at+=BELT_CYCLE){
        if(at<lead)continue;
        const {x,y}=project({x:start.x+dx*at,y:start.y+dy*at});
        ctx.moveTo(x+dy*13,y-dx*13);
        ctx.lineTo(x-dy*13,y+dx*13);
      }
    }
    ctx.strokeStyle=stroke;
    ctx.lineWidth=width;
    ctx.stroke();
  }
}

export function createBoard(canvas){
  const ctx=canvas.getContext('2d');
  const scenery=document.createElement('canvas');
  const frame=canvas.parentElement.style;
  const exit=project(ROAD.at(-1));
  frame.setProperty('--field-ratio',WIDTH+' / '+HEIGHT);
  frame.setProperty('--grid-left',100*ORIGIN_X/WIDTH+'%');
  frame.setProperty('--grid-top',100*ORIGIN_Y/HEIGHT+'%');
  frame.setProperty('--grid-width',100*TILE*MAP_SIZE/WIDTH+'%');
  frame.setProperty('--grid-height',100*TILE*MAP_SIZE/HEIGHT+'%');
  frame.setProperty('--exit-left',100*exit.x/WIDTH+'%');
  frame.setProperty('--exit-top',100*exit.y/HEIGHT+'%');
  let resolutionDirty=true, previousDpr=0;
  let beltTravel=0, beltStart=0, beltBattle=null;
  new ResizeObserver(()=>{resolutionDirty=true;}).observe(canvas);

  function updateResolution(){
    const dpr=Math.min(3,window.devicePixelRatio||1);
    if(!resolutionDirty&&previousDpr===dpr)return;
    resolutionDirty=false;
    previousDpr=dpr;
    const width=Math.max(1,Math.round(canvas.clientWidth*dpr));
    const height=Math.max(1,Math.round(canvas.clientHeight*dpr));
    canvas.width=scenery.width=width;
    canvas.height=scenery.height=height;
    ctx.setTransform(width/WIDTH,0,0,height/HEIGHT,0,0);
    ctx.imageSmoothingQuality='high';
    terrain(scenery);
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

  return (state,battle,selected,effects,ms)=>{
    updateResolution();
    ctx.drawImage(scenery,0,0,WIDTH,HEIGHT);
    ctx.lineCap='round';
    if(battle){
      if(battle!==beltBattle){
        beltBattle=battle;
        beltStart=beltTravel;
      }
      beltTravel=(beltStart+battle.time*battle.beltSpeed)%BELT_CYCLE;
    }
    drawBelt(ctx,beltTravel);
    const tower=state.board[selected];
    if(tower)highlight(tower,selected);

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
      const size=figure.type==='shield'?41:36;
      ellipse(ctx,x,foot,12,4,figure.burning?'#fb8048a0':figure.slowed?'#83def2a0':'#151a17aa');
      sprite(ctx,figure.type,x,foot,size,battle.time-figure.hit<.1?.65:1);
      box(ctx,x-13,foot-size-4,26,4,2,'#211b1b');
      box(ctx,x-13,foot-size-4,26*Math.max(0,figure.hp/figure.maxHp),4,2,figure.slowed?'#7ee6fd':'#ff8e75');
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
