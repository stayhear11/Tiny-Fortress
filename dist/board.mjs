import {TOWERS,ELEMENT_TYPES,ENEMIES,inRange,towerY,grade,supportTower} from './engine.mjs';

const X=54, Y=136, W=163, H=138;
const centerX=lane=>X+W*(lane+.5);
const pointY=y=>Y+H*y;
const sprites={};
for(const type of [...ELEMENT_TYPES,...Object.keys(ENEMIES)]) {
  const image=new Image();
  image.src='./art/'+type+'.webp';
  sprites[type]=image;
}
function sprite(ctx,type,x,y,size,alpha=1) {
  const im=sprites[type];
  if(!im.complete||!im.naturalWidth) {
    ctx.fillStyle=(TOWERS[type]||ENEMIES[type]).color;
    ctx.beginPath();ctx.arc(x,y-size*.35,size*.22,0,Math.PI*2);ctx.fill();
    return;
  }
  const scale=size/Math.max(im.width,im.height);
  const w=im.width*scale,h=im.height*scale;
  ctx.globalAlpha=alpha;
  ctx.drawImage(im,x-w/2,y-h,w,h);
  ctx.globalAlpha=1;
}
function box(ctx,x,y,w,h,r,fill,stroke) {
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);
  if(fill){ctx.fillStyle=fill;ctx.fill();}
  if(stroke){ctx.strokeStyle=stroke;ctx.stroke();}
}
function ellipse(ctx,x,y,rx,ry,color) {
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
}

export function createBoard(canvas) {
  const ctx=canvas.getContext('2d');
  const scenery=document.createElement('canvas');
  scenery.width=canvas.width;
  scenery.height=canvas.height;
  const s=scenery.getContext('2d');
  const gradient=s.createLinearGradient(0,0,0,832);
  gradient.addColorStop(0,'#1b2a25');gradient.addColorStop(.53,'#283931');gradient.addColorStop(1,'#141e22');
  s.fillStyle=gradient;s.fillRect(0,0,760,832);
  let seed=64179;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  for(let lane=0;lane<4;lane++){
    const px=X+lane*W;
    box(s,px+7,42,W-14,104,9,'#303933','#506052');
    s.fillStyle='#3b493b';s.fillRect(px+17,48,W-34,74);
    s.fillStyle='#14201e';s.fillRect(px+16,52,W-32,50);
    s.strokeStyle='#657160';s.lineWidth=2;
    s.beginPath();s.moveTo(px+60,101);s.lineTo(px+81,113);s.lineTo(px+103,101);s.stroke();
    s.fillStyle='#c2c9a9';s.font='bold 23px system-ui';s.textAlign='center';
    s.fillText(String(lane+1),centerX(lane),84);
  }
  for(let cell=0;cell<16;cell++){
    const lane=cell%4,row=Math.floor(cell/4),x=X+lane*W,y=Y+row*H;
    const shade=(row+lane)%2;
    box(s,x+2,y+2,W-4,H-4,8,shade?'#34453a':'#3b4c3e','#637260');
    box(s,x+8,y+8,W-16,H-16,5,shade?'#3b4b3e':'#425344','#323f36');
    for(let n=0;n<24;n++){
      const px=x+11+random()*(W-22),py=y+12+random()*(H-24);
      s.fillStyle=n%4===0?'#96a37522':'#04161120';
      s.fillRect(px,py,2+random()*13,1+random()*2);
    }
    s.strokeStyle='#bcc78b25';s.lineWidth=2;
    s.beginPath();s.moveTo(x+W/2-8,y+H-20);s.lineTo(x+W/2,y+H-15);s.lineTo(x+W/2+8,y+H-20);s.stroke();
  }
  for(let side of [8,714]){
    box(s,side,95,38,637,8,'#37413d','#657267');
    for(let y=105;y<725;y+=34){
      box(s,side+3,y,31,29,3,y%3?'#48504a':'#51564b','#273531');
      s.fillStyle='#89918355';s.fillRect(side+6,y+4,20,2);
    }
  }
  box(s,26,694,708,89,10,'#2b3536','#727568');
  box(s,26,687,708,25,7,'#576059','#7d8172');
  for(let i=0;i<17;i++){
    const px=29+i*42;
    box(s,px,677,33,27,3,i%2?'#62695e':'#74786a','#363f39');
  }
  for(let lane=0;lane<4;lane++){
    const cx=centerX(lane);
    box(s,cx-43,720,86,55,[29,29,4,4],'#131c1e','#8a8065');
    box(s,cx-34,727,68,48,[25,25,2,2],'#302d24','#504638');
    for(let i=-2;i<=2;i++){s.fillStyle='#aa87564f';s.fillRect(cx+i*12-2,741-(2-Math.abs(i))*5,4,34+(2-Math.abs(i))*5);}
    s.fillStyle='#b7a77c';s.font='bold 16px system-ui';s.textAlign='center';s.fillText(String(lane+1),cx,803);
  }

  function range(ctx,tower,cell,ms) {
    const color=TOWERS[tower.type].color;
    ctx.save();
    ctx.beginPath();ctx.rect(X,40,W*4,648);ctx.clip();
    for(let lane=0;lane<4;lane++){
      let start=null;
      for(let p=-.7;p<=4.01;p+=.025){
        if(inRange(tower,cell,lane,p)){if(start===null)start=p;continue;}
        if(start===null)continue;
        box(ctx,X+lane*W+10,pointY(start),W-20,Math.max(1,(p-start)*H),12,color+'46',color+'a0');
        start=null;
      }
      if(start!==null) box(ctx,X+lane*W+10,pointY(start),W-20,(4-start)*H,12,color+'46',color+'a0');
    }
    ctx.restore();
    const phase=.58+.18*Math.sin(ms/200);
    box(ctx,X+(cell%4)*W+4,Y+Math.floor(cell/4)*H+4,W-8,H-8,8,null,'rgba(255,221,146,'+phase+')');
  }
  return (state, battle, selected, hover, effects, ms, wave) => {
    ctx.drawImage(scenery,0,0);
    const inspect=typeof selected==='number'?selected:hover;
    const tower=typeof selected==='number'?state.board[selected]:selected&&Number.isInteger(hover)?supportTower(selected,wave):null;
    if(tower&&Number.isInteger(inspect))range(ctx,tower,inspect,ms);
    if(!battle){
      for(let cell=0;cell<16;cell++){
        const held=state.board[cell];
        if(held||!selected&&selected!==0)continue;
        const x=centerX(cell%4),y=Y+(Math.floor(cell/4)+.5)*H;
        ctx.strokeStyle='#d3e4a862';ctx.lineWidth=2;ctx.beginPath();
        ctx.moveTo(x-10,y);ctx.lineTo(x+10,y);ctx.moveTo(x,y-10);ctx.lineTo(x,y+10);ctx.stroke();
      }
    }
    const towers=state.board.flatMap((t,cell)=>t?[{...t,cell,y:towerY(cell),isTower:true}]:[]);
    const figures=towers.concat(battle?.enemies ?? []).sort((a,b)=>a.y-b.y);
    for(const fig of figures){
      if(fig.isTower){
        const cx=centerX(fig.cell%4),base=pointY(fig.y)+20;
        const shot=effects.findLast(e=>e.kind==='shot'&&e.cell===fig.cell);
        const recoil=shot?Math.max(0,1-(ms-shot.ms)/150)*9:0;
        ellipse(ctx,cx,base+4,45,13,'#14221caa');
        const badge=grade(fig.rarity);
        const {assets,color}=TOWERS[fig.type];
        if(fig.tier>1||fig.rarity>1)ellipse(ctx,cx,base,44,12,color+'89');
        const size=88+fig.tier*5;
        assets.slice(1).forEach((asset,index)=>sprite(ctx,asset,cx+(index===0?28:-28),base-14+recoil,size*.68,.9));
        sprite(ctx,assets[0],cx,base+recoil,size);
        box(ctx,cx-46,base-18,30,24,5,'#15201e',color);
        box(ctx,cx+13,base-18,59,24,5,'#15201e',badge.color);
        ctx.font='bold 16px system-ui';ctx.textAlign='center';
        ctx.fillStyle=color;ctx.fillText(String(fig.tier),cx-31,base-1);
        ctx.fillStyle=badge.color;ctx.fillText(badge.name,cx+42,base-1);
      }else{
        const cx=centerX(fig.lane)+Math.sin((fig.y+fig.at)*4)*11;
        const y=pointY(fig.y)+17+Math.sin(ms/42+fig.at)*3;
        const size=fig.type==='shield'?74:64;
        ellipse(ctx,cx,y+2,23,8,fig.burning?'#fb8048a0':fig.slowed?'#83def2a0':'#151a17aa');
        const hit=battle.time-fig.hit<.1;
        sprite(ctx,fig.type,cx,y,size,hit?.65:1);
        box(ctx,cx-22,y-size-7,44,6,3,'#211b1b');
        box(ctx,cx-22,y-size-7,44*Math.max(0,fig.hp/fig.maxHp),6,3,fig.slowed?'#7ee6fd':'#ff8e75');
      }
    }
    for(const effect of effects){
      const q=(ms-effect.ms)/(effect.kind==='leak'?770:400);
      if(q<0||q>=1)continue;
      const x=centerX(effect.lane),y=pointY(effect.y);
      ctx.globalAlpha=1-q;ctx.lineWidth=3;
      if(effect.kind==='leak'){
        box(ctx,X+W*effect.lane+5,Y+3*H,W-10,H+85,9,'#ff4f3b49','#ff947a');
      }else if(TOWERS[effect.type].reach){
        const fromX=centerX(effect.cell%4),fromY=pointY(towerY(effect.cell))-34;
        const t=Math.min(1,q*3);
        ctx.strokeStyle=TOWERS[effect.type].color;
        ctx.beginPath();ctx.moveTo(fromX+(x-fromX)*Math.max(0,t-.27),fromY+(y-fromY)*Math.max(0,t-.27));
        const tipX=fromX+(x-fromX)*t,tipY=fromY+(y-fromY)*t;
        ctx.lineTo(tipX,tipY);ctx.stroke();
        if(effect.type==='arrow'){
          const angle=Math.atan2(y-fromY,x-fromX);
          ctx.fillStyle=TOWERS.arrow.color;
          ctx.beginPath();ctx.moveTo(tipX,tipY);
          ctx.lineTo(tipX-13*Math.cos(angle-.35),tipY-13*Math.sin(angle-.35));
          ctx.lineTo(tipX-13*Math.cos(angle+.35),tipY-13*Math.sin(angle+.35));
          ctx.closePath();ctx.fill();
        }
        if(TOWERS[effect.type].splash&&q>.23){
          const color=TOWERS[effect.type].color;
          ellipse(ctx,x,y,15+q*75,9+q*49,color+'5c');ellipse(ctx,x,y,12+q*31,9+q*18,color+'aa');
        }
      }else{
        ctx.beginPath();ctx.ellipse(x,y,16+q*60,9+q*47,0,0,Math.PI*2);ctx.strokeStyle=TOWERS[effect.type].color;ctx.stroke();
      }
      if(effect.kind==='shot'&&TOWERS[effect.type].chain&&q>.18){
        ctx.strokeStyle=TOWERS[effect.type].color;
        ctx.beginPath();
        for(const target of effect.impact.slice(1)){
          const targetX=centerX(target.lane),targetY=pointY(target.y);
          ctx.moveTo(x,y);
          ctx.lineTo((x+targetX)/2+10,(y+targetY)/2-12);
          ctx.lineTo(targetX,targetY);
        }
        ctx.stroke();
      }
      ctx.globalAlpha=1;
    }
  };
}
