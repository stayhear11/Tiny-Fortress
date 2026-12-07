import {drawRedesignShot,drawRedesignEffect} from './tower-redesign.mjs?v=0.16.8';
import {beltZoneSpan,roadPoint} from './map.mjs?v=0.16.8';
import {FIELD} from './map.mjs?v=0.16.8';
import {TOWERS} from './towers.mjs?v=0.16.8';

const ATLAS_CELL=144;
const FRAMES={
  arrow:0,bow:1,cannon:2,lightning:3,
  frost:4,flame:5,flash:6,smoke:7,
  arrowHit:8,bowHit:9,cannonHit:10,lightningHit:11,
  frostHit:12,flameHit:13,embers:14,ice:15,
};
const atlas=new Image();
atlas.src=new URL('./art/combat-effects.webp',import.meta.url).href;
const flightTime={arrow:78,bow:94,cannon:145,lightning:0,frost:55,flame:70};
const impactSize={arrow:26,bow:31,cannon:68,lightning:38,frost:40,flame:42};
const impactTime={arrow:135,bow:165,cannon:285,lightning:170,frost:210,flame:205};
const PLASMA_CHARGE_SECONDS=.12;
const heading=(from,to)=>Math.atan2(to.y-from.y,to.x-from.x);
const offset=(point,x,y)=>({x:point.x+x,y:point.y+y});

function sprite(ctx,frame,point,width,height,angle=0,alpha=1) {
  if(!atlas.naturalWidth||alpha<=0)return;
  const x=frame%4*ATLAS_CELL, y=Math.floor(frame/4)*ATLAS_CELL;
  ctx.save();
  ctx.translate(point.x,point.y);
  ctx.rotate(angle);
  ctx.globalAlpha*=alpha;
  ctx.drawImage(atlas,x,y,ATLAS_CELL,ATLAS_CELL,-width/2,-height/2,width,height);
  ctx.restore();
}

function burst(ctx,type,point,age,angle=0,radius=0) {
  const t=age/impactTime[type];
  if(t<0||t>=1)return;
  const size=Math.max(impactSize[type],radius*1.28)*(.66+.52*Math.sqrt(t));
  sprite(ctx,FRAMES[type+'Hit'],point,size,size,angle,(1-t)*.9);
}

function electricArc(ctx,from,to,age) {
  if(age<0||age>=110)return;
  const angle=heading(from,to);
  const span=Math.hypot(to.x-from.x,to.y-from.y);
  const middle=offset(from,(to.x-from.x)/2,(to.y-from.y)/2);
  const strength=(1-age/110)*(.79+.21*Math.cos(age*.14));
  sprite(ctx,FRAMES.lightning,middle,span+8,24,angle,strength);
}

function drawFlight(ctx,type,from,to,age) {
  const duration=flightTime[type];
  if(age<0||age>=duration)return;
  const t=age/duration;
  const dx=to.x-from.x, dy=to.y-from.y;
  const angle=heading(from,to);
  if(type==='cannon'){
    const rise=Math.sin(t*Math.PI)*19;
    const ground=offset(from,dx*t,dy*t);
    const ball=offset(ground,0,-rise);
    if(t>.12)sprite(ctx,FRAMES.smoke,offset(from,dx*(t-.12),dy*(t-.12)-rise),22,15,angle,.59);
    sprite(ctx,FRAMES.cannon,ball,18,18,0,1);
  }else{
    const spread=type==='frost'||type==='flame';
    const size=spread?28+t*28:type==='bow'?35:30;
    const point=offset(from,dx*t,dy*t);
    sprite(ctx,FRAMES[type],point,size,size,angle,spread?.83:1);
  }
}

export function drawShot(ctx,effect,from,project,age) {
  const updated=drawRedesignShot(ctx,effect,from,project,age);
  if(effect.ascension){drawTierSixShot(ctx,effect,from,project,age,updated);return;}
  if(effect.type==='bow-cannon'){
    if(updated){
      const direct=offset(project(effect),0,-7);
      if(effect.finisher)burst(ctx,'cannon',direct,age,0,(effect.area?.radius??0)*FIELD.tile);
      else burst(ctx,'bow',direct,age,heading(from,direct));
    }else drawRapidRound(ctx,effect,from,project,age);
    return;
  }
  const profile=TOWERS[effect.type];
  if(effect.stream){
    for(const hit of effect.impact){
      const point=offset(project(hit),0,-7);
      if(effect.stream==='flame')burst(ctx,'flame',point,age);
      if(effect.stream==='plasma'){
        const impactAge=age-Math.max(0,PLASMA_CHARGE_SECONDS-effect.plasmaElapsed)*1000;
        drawPlasmaImpact(ctx,point,impactAge,effect.plasmaCharge);
      }
    }
    return;
  }
  const [primary,secondary]=profile.properties??[effect.type];
  const direct=offset(project(effect),0,-7);
  const arrival=updated?0:flightTime[primary];
  const impactAge=age-arrival;
  const aim=heading(from,direct);
  const areaRadius=(effect.area?.radius??0)*FIELD.tile;
  if(!updated&&age<85&&(primary==='cannon'||primary==='arrow'||primary==='bow')){
    const flash=primary==='cannon'?32:19;
    sprite(ctx,FRAMES.flash,from,flash,flash,aim,(1-age/85)*.83);
  }
  if(!updated&&effect.reaction!=='storm')drawFlight(ctx,primary,from,direct,age);

  if(effect.reaction){
    if(!updated&&effect.reaction!=='storm')fusionProjectile(ctx,effect.reaction,from,direct,age,arrival);
    if(effect.reaction!=='storm')drawElementalImpact(ctx,effect,project,updated?age:age-Math.max(80,arrival));
    if(primary==='cannon')burst(ctx,'cannon',direct,impactAge,0,areaRadius);
    return;
  }
  if(primary==='lightning')electricArc(ctx,from,direct,age);
  if(primary==='cannon'||primary==='lightning'||primary==='arrow')burst(ctx,primary,direct,impactAge,0,primary==='cannon'?areaRadius:0);
  if(primary==='frost'||primary==='flame'){
    for(const hit of effect.impact)burst(ctx,primary,offset(project(hit),0,-7),impactAge);
  }
  if(primary==='bow')burst(ctx,'bow',direct,impactAge,aim);
  if(secondary==='cannon'&&primary!=='cannon')burst(ctx,'cannon',direct,impactAge,0,areaRadius);
  if(secondary!==primary&&(secondary==='frost'||secondary==='flame')){
    for(const hit of effect.impact)burst(ctx,secondary,offset(project(hit),0,-7),impactAge);
  }

  let previous=direct;
  effect.chain.forEach((hit,index)=>{
    const ageAtLink=impactAge-index*26;
    const next=offset(project(hit),0,-7);
    electricArc(ctx,previous,next,ageAtLink);
    burst(ctx,'lightning',next,ageAtLink);
    previous=next;
  });
}

export function drawStatuses(ctx,figure,foot,size,time) {
  const pulse=.8+.2*Math.sin(time*13+figure.progress);
  if(figure.frostUntil>time)sprite(ctx,FRAMES.ice,offset(foot,0,-size*.3),size*.93,size*.94,0,.9);
  else if(figure.frostStackUntil>time&&figure.frostStacks>0)sprite(ctx,FRAMES.ice,foot,size*.78,size*.48,0,.14*figure.frostStacks*pulse);
  if((figure.absoluteFrozenUntil??0)>time)sprite(ctx,FRAMES.ice,offset(foot,0,-size*.3),size*1.2,size*1.2,0,.8*pulse);
  if((figure.empUntil??0)>time)sprite(ctx,FRAMES.lightning,offset(foot,0,-size*.2),size*.75,size*.75,time*2,.5*pulse);
  if((figure.exposureUntil??0)>time)sprite(ctx,FRAMES.smoke,offset(foot,0,-size*.25),size*.8,size*.8,0,.4*pulse);
  if(figure.burning>0)sprite(ctx,FRAMES.embers,offset(foot,0,-size*.43),size*.84,size*.92,0,.7*pulse);
  const marks=Math.max(0,...Object.values(figure.thunderMarks??{}));
  if(marks){
    ctx.save();
    ctx.fillStyle='#cab5ff';
    for(let i=0;i<marks;i++)ctx.fillRect(foot.x+(i-(marks-1)/2)*5-1,foot.y-size*.78,2,6);
    ctx.restore();
  }
}

const fusionAtlas=new Image();
fusionAtlas.src=new URL('./art/elemental-fusion.webp',import.meta.url).href;
const fusionColumn={water:0,steam:1,storm:2,plasma:3,conduct:2,freeze:0};

function fusionSprite(ctx,reaction,point,width,height,angle,alpha){
  if(!fusionAtlas.naturalWidth||alpha<=0)return;
  ctx.save();
  ctx.translate(point.x,point.y);
  ctx.rotate(angle);
  ctx.globalAlpha*=alpha;
  ctx.drawImage(fusionAtlas,fusionColumn[reaction]*160,160,160,160,-width/2,-height/2,width,height);
  ctx.restore();
}

function drawStormCloud(ctx,point,width,height,alpha){
  if(!fusionAtlas.naturalWidth||alpha<=0)return;
  ctx.save();
  ctx.globalAlpha*=alpha;
  ctx.beginPath();
  ctx.ellipse(point.x,point.y,width/2,height*.44,0,0,Math.PI*2);
  ctx.clip();
  // The upper part of the source tile is cloud. The tower machinery starts below it.
  ctx.drawImage(fusionAtlas,343,6,112,38,point.x-width/2,point.y-height/2,width,height);
  ctx.restore();
}

function fusionProjectile(ctx,reaction,from,to,age,duration){
  const progress=Math.min(1,age/Math.max(duration,80));
  if(reaction==='plasma'){
    if(age>=230)return;
    const length=Math.hypot(to.x-from.x,to.y-from.y);
    fusionSprite(ctx,reaction,offset(from,(to.x-from.x)/2,(to.y-from.y)/2),length+8,23,
      heading(from,to),(1-age/230)*(.83+.17*Math.cos(age*.13)));
  }else if(reaction!=='storm'&&progress<1){
    const point=offset(from,(to.x-from.x)*progress,(to.y-from.y)*progress);
    const spread=reaction==='steam'?34+progress*24:35;
    fusionSprite(ctx,reaction,point,spread,spread,heading(from,to),.94);
  }
}

export function drawElementalImpact(ctx,effect,project,age){
  if(age<0||age>=360)return;
  const {reaction}=effect;
  const strength=1-age/360;
  if(reaction==='conduct'){
    const points=[...effect.impact].sort((a,b)=>a.progress-b.progress).map(project);
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      const mid=offset(a,(b.x-a.x)/2,(b.y-a.y)/2-7);
      fusionSprite(ctx,reaction,mid,Math.hypot(b.x-a.x,b.y-a.y)+9,25,heading(a,b),strength);
    }
  }
  if(reaction==='storm'){
    const center=project(effect);
    const radius=(effect.radius??0)*FIELD.tile;
    const point=offset(center,0,-22);
    if(!drawRedesignEffect(ctx,'storm-strike',point,Math.max(64,radius*1.5),0,strength))
      fusionSprite(ctx,reaction,point,Math.max(65,radius*1.50),Math.max(50,radius*1.15),Math.PI/2,strength);
  }
  for(const hit of effect.impact){
    const point=offset(project(hit),0,-5);
    if(reaction==='shatter')burst(ctx,'frost',point,age,Math.PI/4);
    else if(reaction==='freeze')sprite(ctx,FRAMES.ice,point,33,26,0,strength);
    else if(reaction==='steam')drawSteamCloud(ctx,point,32,age);
    else fusionSprite(ctx,reaction,point,39,33,-Math.PI/4,strength*.72);
  }
}

function drawBeltWater(ctx,patch,time,beltTime,project,roadPoint){
  const wet=Math.min(1,patch.remaining/.9);
  const span=beltZoneSpan(patch);
  if(!span)return;
  const middle=(span.left+span.right)/2;
  const spread=(span.right-span.left)/2*(.74+.26*wet);
  const angle=heading(project(roadPoint(span.left)),project(roadPoint(span.right)));
  const phase=beltTime*9;
  const pointAt=(along,across)=>{
    const progress=Math.max(span.left,Math.min(span.right,middle+spread*along));
    const point=project(roadPoint(progress));
    return offset(point,-Math.sin(angle)*across,Math.cos(angle)*across);
  };

  // Taper the wet steel at both ends while keeping the slats visible underneath.
  const banks=[1,-1].flatMap(side=>Array.from({length:13},(_,index)=>{
    const along=side*(index/6-1);
    const taper=Math.pow(Math.max(0,1-along*along),.57);
    const width=(6+5*wet+2*Math.sin(along*10+side+phase*.28))*taper;
    return pointAt(along,side*width+Math.sin(along*5+phase*.43)*1.5*taper);
  }));
  ctx.save();
  ctx.lineCap='round';
  ctx.beginPath();
  const first=banks[0],last=banks.at(-1);
  ctx.moveTo((first.x+last.x)/2,(first.y+last.y)/2);
  for(let index=0;index<banks.length;index++){
    const point=banks[index],next=banks[(index+1)%banks.length];
    ctx.quadraticCurveTo(point.x,point.y,(point.x+next.x)/2,(point.y+next.y)/2);
  }
  ctx.closePath();

  const edgeA=pointAt(0,-13),edgeB=pointAt(0,13);
  const surface=ctx.createLinearGradient(edgeA.x,edgeA.y,edgeB.x,edgeB.y);
  surface.addColorStop(0,'#99e0e547');
  surface.addColorStop(.24,'#16343ea8');
  surface.addColorStop(.58,'#102c3599');
  surface.addColorStop(.82,'#487e7f70');
  surface.addColorStop(1,'#beece147');
  ctx.globalAlpha=wet;
  ctx.fillStyle=surface;
  ctx.fill();
  ctx.strokeStyle='#b0e8dc38';
  ctx.lineWidth=.8;
  ctx.stroke();
  ctx.save();
  ctx.clip();

  // Narrow reflections drift along the belt and break up at the water's edge.
  for(let index=0;index<6;index++){
    const along=((beltTime*.76+index*.382)%1)*1.86-1;
    const across=Math.sin(index*2.4+phase*.33)*(6.5*wet);
    const length=.12+(index%3)*.1;
    const from=pointAt(along,across);
    const mid=pointAt(along+length*.52,across+1.3*Math.cos(phase+index));
    const end=pointAt(along+length,across+.7);
    const light=ctx.createLinearGradient(from.x,from.y,end.x,end.y);
    light.addColorStop(0,'#cbefff00');
    light.addColorStop(.46,index%3===0?'#e9fffbd6':'#9bdfedaa');
    light.addColorStop(1,'#a9ddea00');
    ctx.strokeStyle=light;
    ctx.lineWidth=index%3===0?1.5:.85;
    ctx.beginPath();
    ctx.moveTo(from.x,from.y);
    ctx.quadraticCurveTo(mid.x,mid.y,end.x,end.y);
    ctx.stroke();
  }
  ctx.restore();

  // A few beads pull away from the sides as the wet patch contracts.
  for(let index=0;index<5;index++){
    const drain=(1-wet-index*.09)/.58;
    if(drain<=0||drain>=1)continue;
    const side=index%2===0?1:-1;
    const along=(index-2)*.29;
    const lip=pointAt(along,side*(7+5*drain));
    const edge=pointAt(along+.10*drain,side*(10+9*drain));
    const drop=offset(edge,Math.sin(time*5+index)*1.3,12*drain*drain);
    const sheen=ctx.createLinearGradient(lip.x,lip.y,drop.x,drop.y);
    sheen.addColorStop(0,'#71bcce30');
    sheen.addColorStop(1,'#c3efe8bc');
    ctx.globalAlpha=(1-drain)*Math.min(1,drain*6)*.88;
    ctx.beginPath();
    ctx.moveTo(lip.x,lip.y);
    ctx.quadraticCurveTo(edge.x,edge.y,drop.x,drop.y);
    ctx.lineWidth=1.1;
    ctx.strokeStyle=sheen;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(drop.x,drop.y,1.25,1.2+drain*2.2,0,0,Math.PI*2);
    ctx.fillStyle='#b8e9e9';
    ctx.fill();
  }
  ctx.restore();
}

function drawBeltReaction(ctx,zone,time,project,element) {
  const span=beltZoneSpan(zone);
  if(!span)return;
  const from=project(roadPoint(span.left)),to=project(roadPoint(span.right));
  const length=Math.hypot(to.x-from.x,to.y-from.y);
  const fade=Math.min(1,zone.remaining/.55);
  ctx.save();
  ctx.translate(from.x,from.y);
  ctx.rotate(heading(from,to));
  ctx.beginPath();
  ctx.rect(0,-17,length,34);
  ctx.clip();
  const glow=ctx.createLinearGradient(0,-15,0,15);
  glow.addColorStop(0,'transparent');
  const colors={steam:'#c9f1ffbd',flame:'#f76823c4',frost:'#75c9f5cd'};
  glow.addColorStop(.5,colors[element]);
  glow.addColorStop(1,'transparent');
  ctx.globalAlpha=fade;
  ctx.fillStyle=glow;
  ctx.fillRect(0,-15,length,30);
  const count=Math.max(1,Math.ceil(length/20));
  for(let i=0;i<count;i++){
    const point={x:(i+.5)*length/count,y:Math.sin(time*7+i)*4};
    if(element==='steam')steamPuff(ctx,point,20,.45,time*.35+i);
    else if(element==='frost')sprite(ctx,FRAMES.ice,point,24,19,i*.7,.60);
    else sprite(ctx,FRAMES.embers,point,19+4*Math.cos(time*8+i),23,0,.68);
  }
  ctx.restore();
}

export function drawElementalZones(ctx,battle,project,roadPoint){
  for(const patch of battle.water)drawBeltWater(ctx,patch,battle.time,battle.beltTime,project,roadPoint);
  for(const zone of battle.iceZones)drawBeltReaction(ctx,zone,battle.time,project,'frost');
  for(const zone of battle.flameZones)drawBeltReaction(ctx,zone,battle.time,project,'flame');
  for(const zone of battle.steamZones)drawBeltReaction(ctx,zone,battle.time,project,'steam');
  for(const storm of battle.storms){
    const growth=1-(storm.at-battle.time)/.45;
    const center=project(storm);
    const point=offset(center,0,-22);
    if(!drawRedesignEffect(ctx,'cloud',point,42+growth*20,0,.38+growth*.62))
      drawStormCloud(ctx,point,42+growth*20,18+growth*8,.38+growth*.62);
  }
}

export function drawSustainedAttack(ctx,stream,from,target,time,radius=0){
  const to=offset(target,0,-7);
  const angle=heading(from,to);
  if(stream==='steam'){
    drawSteamJet(ctx,from,target,to,angle,time,radius);
    return;
  }
  for(let i=0;i<4;i++){
    const fraction=((time*3+i/4)%1);
    const point=offset(from,(to.x-from.x)*fraction,(to.y-from.y)*fraction);
    const size=20+25*fraction;
    sprite(ctx,FRAMES.flame,point,size,size,angle,.83-fraction*.25);
  }
}

function steamPuff(ctx,point,size,alpha,angle){
  if(alpha<=0||!fusionAtlas.naturalWidth)return;
  ctx.save();
  ctx.translate(point.x,point.y);
  ctx.rotate(angle);
  ctx.globalAlpha*=alpha;
  // Sample the rounded part of the atlas sprite and clip the trailing edge.
  ctx.beginPath();
  ctx.arc(0,0,size*.49,0,Math.PI*2);
  ctx.clip();
  ctx.drawImage(fusionAtlas,162,196,83,88,-size/2,-size/2,size,size);
  ctx.restore();
}

export function drawSteamCloud(ctx,center,radius,age){
  const progress=age/1050;
  if(progress<0||progress>=1)return;
  const spread=.55+.40*Math.sqrt(progress);
  const strength=(1-progress)**1.4;
  steamPuff(ctx,offset(center,0,-radius*.10),radius*1.34*spread,.55*strength,.47+progress*.3);
  steamPuff(ctx,offset(center,-radius*.44*spread,radius*.15),radius*1.02*spread,.41*strength,-.72-progress*.3);
  steamPuff(ctx,offset(center,radius*.45*spread,radius*.13),radius*1.04*spread,.46*strength,1.8+progress*.5);
  steamPuff(ctx,offset(center,radius*.12,-radius*.44*spread),radius*.87*spread,.36*strength,2.5);
}

export function drawPlasmaDischarge(ctx,from,target,time,elapsed,charge){
  const build=Math.min(1,elapsed/PLASMA_CHARGE_SECONDS);
  const core=ctx.createRadialGradient(from.x,from.y,0,from.x,from.y,15+build*5);
  core.addColorStop(0,'#fff9ff');
  core.addColorStop(.25,'#fbd4ff');
  core.addColorStop(.58,'#cb45efb0');
  core.addColorStop(1,'#a52cdb00');
  ctx.save();
  ctx.globalAlpha*=.55+build*.45;
  ctx.fillStyle=core;
  ctx.fillRect(from.x-20,from.y-20,40,40);
  if(build<1){
    ctx.restore();
    return;
  }

  const to=offset(target,0,-7);
  const dx=to.x-from.x,dy=to.y-from.y,length=Math.hypot(dx,dy);
  if(length<1){
    ctx.restore();
    return;
  }
  const nx=-dy/length,ny=dx/length;
  const bend=Math.min(24,length*.24)*(1+.22*Math.sin(time*21));
  const points=Array.from({length:9},(_,i)=>{
    const part=i/8;
    const ripple=Math.sin(Math.PI*part)*(bend+Math.sin(time*46+i*2.3)*5);
    return offset(from,dx*part+nx*ripple,dy*part+ny*ripple);
  });
  ctx.lineCap='round';
  ctx.lineJoin='round';
  ctx.beginPath();
  ctx.moveTo(from.x,from.y);
  for(const point of points.slice(1))ctx.lineTo(point.x,point.y);
  const width=3+charge*.65;
  for(const [extra,color] of [[12,'#8613c84b'],[5,'#cf3af0b8'],[1,'#ed87ff'],[-1.6,'#fff0ff']]){
    ctx.lineWidth=width+extra;
    ctx.strokeStyle=color;
    ctx.stroke();
  }
  ctx.strokeStyle='#ee99ffcb';
  ctx.lineWidth=1.4+charge*.17;
  ctx.beginPath();
  for(const i of [2,4,6]){
    const point=points[i],spark=Math.sin(time*31+i*2.6)*(11+charge*2);
    ctx.moveTo(point.x,point.y);
    ctx.lineTo(point.x+dx*.05+nx*spark*.45,point.y+dy*.05+ny*spark*.45);
    ctx.lineTo(point.x+dx*.09+nx*spark,point.y+dy*.09+ny*spark);
  }
  ctx.stroke();
  ctx.restore();
}

function drawPlasmaImpact(ctx,point,age,charge){
  const strength=1-age/145;
  if(strength<=0||age<0)return;
  const spread=10+charge*2.3+age*.05;
  ctx.save();
  ctx.globalAlpha*=strength;
  ctx.fillStyle='#e468ff65';
  ctx.beginPath();
  ctx.arc(point.x,point.y,spread*.74,0,Math.PI*2);
  ctx.fill();
  ctx.lineWidth=1.5+charge*.18;
  ctx.strokeStyle='#ffcaff';
  ctx.beginPath();
  for(let i=0;i<5;i++){
    const angle=i*Math.PI*.4+point.x*.09;
    const dx=Math.cos(angle)*spread,dy=Math.sin(angle)*spread;
    ctx.moveTo(point.x+dx*.24,point.y+dy*.24);
    ctx.lineTo(point.x+dx*.57+dy*.15,point.y+dy*.57-dx*.15);
    ctx.lineTo(point.x+dx,point.y+dy);
  }
  ctx.stroke();
  ctx.fillStyle='#fff5ff';
  ctx.beginPath();
  ctx.arc(point.x,point.y,2+charge*.55,0,Math.PI*2);
  ctx.fill();
  ctx.restore();
}

function drawSteamJet(ctx,from,target,to,angle,time,radius){
  for(let i=0;i<5;i++){
    const fraction=(time*1.9+i/5)%1;
    const drift=Math.sin(time*5+i*2.4)*fraction*radius*.21;
    const point=offset(from,(to.x-from.x)*fraction-Math.sin(angle)*drift,
      (to.y-from.y)*fraction+Math.cos(angle)*drift);
    steamPuff(ctx,point,13+radius*.65*fraction,.58-fraction*.18,angle+i*1.2);
  }
  // A soft billow stays on the current endpoint between individual pulses.
  steamPuff(ctx,target,radius*1.16,.52,.4+Math.sin(time*2)*.2);
}

const rapidAtlas=new Image();
rapidAtlas.src=new URL('./art/towers/rapid-cannon-fx.webp',import.meta.url).href;

function rapidSprite(ctx,frame,point,width,height,angle,alpha){
  if(!rapidAtlas.naturalWidth||alpha<=0)return;
  ctx.save();
  ctx.translate(point.x,point.y);
  ctx.rotate(angle);
  ctx.globalAlpha*=alpha;
  ctx.drawImage(rapidAtlas,frame*160,0,160,160,-width/2,-height/2,width,height);
  ctx.restore();
}

function drawRapidRound(ctx,effect,from,project,age){
  const target=offset(project(effect),0,-7);
  const angle=heading(from,target);
  const flight=46+Math.hypot(target.x-from.x,target.y-from.y)*.24;
  if(age<65)rapidSprite(ctx,1,from,27,22,angle,1-age/65);
  if(age<flight){
    const progress=age/flight;
    const at=offset(from,(target.x-from.x)*progress,(target.y-from.y)*progress);
    rapidSprite(ctx,0,at,effect.finisher?39:33,effect.finisher?15:10,angle,1);
    return;
  }
  const impactAge=age-flight;
  if(effect.finisher&&impactAge<245){
    const progress=impactAge/245;
    const radius=(effect.area?.radius??0)*FIELD.tile;
    const size=Math.max(36+effect.tower.tier*4,radius*1.45)*(.63+.62*Math.sqrt(progress));
    rapidSprite(ctx,2,target,size,size,0,1-progress);
  }else if(!effect.finisher&&impactAge<95){
    rapidSprite(ctx,1,target,17,17,angle,1-impactAge/95);
  }
}

function idleOrbit(point,angle,rx,ry=rx){
  return offset(point,Math.cos(angle)*rx,Math.sin(angle)*ry);
}

function idleFrost(ctx,point,size,time){
  for(let shard=0;shard<3;shard++){
    const angle=time*2.5+shard*Math.PI*2/3;
    const orbit=idleOrbit(point,angle,size*.23,size*.18);
    const glint=.65+.30*Math.cos(angle);
    sprite(ctx,FRAMES.ice,orbit,size*.21,size*.19,angle,glint);
  }
}

function idleWater(ctx,point,size,time){
  const phase=time*2.2;
  ctx.save();
  ctx.lineWidth=Math.max(1.5,size*.032);
  ctx.strokeStyle='#8bfaff';
  for(let ring=0;ring<2;ring++){
    const age=(time*1.3+ring*.5)%1;
    ctx.globalAlpha=.76*(1-age);
    ctx.beginPath();
    ctx.ellipse(point.x,point.y,size*(.10+age*.28),size*(.07+age*.19),0,phase,phase+Math.PI*1.42);
    ctx.stroke();
  }
  ctx.restore();
  for(let i=0;i<2;i++){
    const angle=-time*3+i*Math.PI;
    const drop=idleOrbit(point,angle,size*.22,size*.16);
    fusionSprite(ctx,'water',drop,size*.25,size*.21,angle+Math.PI/2,.83);
  }
}

function idleElectricity(ctx,point,size,time){
  const angle=time*3.8;
  const from=idleOrbit(point,angle,size*.24,size*.20);
  const to=idleOrbit(point,angle+2.25,size*.24,size*.20);
  const pulse=.64+.30*Math.sin(time*13)**2;
  const span=Math.hypot(to.x-from.x,to.y-from.y);
  const mid=offset(from,(to.x-from.x)/2,(to.y-from.y)/2);
  sprite(ctx,FRAMES.lightning,mid,span,size*.20,heading(from,to),pulse);
  sprite(ctx,FRAMES.lightningHit,from,size*.20,size*.20,time*2,.72);
  sprite(ctx,FRAMES.lightningHit,to,size*.17,size*.17,-time,.66);
}

function idleStorm(ctx,point,size,time){
  const cloud=offset(point,Math.sin(time*2.6)*size*.11,-size*(.25+.065*Math.sin(time*2)));
  drawStormCloud(ctx,cloud,size*.58,size*.30,.90);
  const flash=(time*.94)%1;
  if(flash<.30){
    const strike=offset(cloud,size*.05,size*.21);
    fusionSprite(ctx,'storm',strike,size*.36,size*.26,Math.PI/2,.96*(1-flash/.30));
  }
}

function idlePlasma(ctx,point,size,time){
  const angle=time*4;
  const origin=idleOrbit(point,angle,size*.24,size*.21);
  const end=idleOrbit(point,angle+Math.PI,size*.24,size*.21);
  const intensity=.65+.28*Math.sin(time*11)**2;
  fusionSprite(ctx,'plasma',point,size*.68,size*.33,heading(origin,end),intensity);
  for(const [index,orb] of [origin,end].entries()){
    ctx.save();
    ctx.fillStyle='#ffc1f6';
    ctx.globalAlpha*=intensity;
    ctx.beginPath();
    ctx.arc(orb.x,orb.y,size*(index===0?.044:.035),0,Math.PI*2);
    ctx.fill();
    ctx.restore();
  }
}

const idleElements={water:idleWater,frost:idleFrost,storm:idleStorm,lightning:idleElectricity,plasma:idlePlasma};

export function drawTowerIdle(ctx,appearance,x,y,size,time){
  const {kind,vents,strength}=appearance;
  for(const [index,[u,v]] of vents.entries()){
    const point={x:x+u*size,y:y+v*size};
    const phase=time+index*.38;
    if(kind==='steam'){
      for(let puff=0;puff<2;puff++){
        const rise=(phase*.62+puff*.5)%1;
        const drift=Math.sin(phase*2.5+puff*2)*rise*size*.10;
        steamPuff(ctx,offset(point,drift,-size*rise*.26),size*(.15+.28*rise),
          .58*Math.sin(rise*Math.PI)**.72,phase*.52+puff);
      }
    }else if(kind==='flame'){
      const flicker=.76+.16*Math.sin(phase*15)+.08*Math.sin(phase*24+1.7);
      const width=size*.37*strength;
      sprite(ctx,FRAMES.flame,offset(point,0,-width*.18),width*(.86+flicker*.23),width,
        -Math.PI/2+.15*Math.sin(phase*7),.51+flicker*.35);
      const rise=(phase*1.22)%1;
      sprite(ctx,FRAMES.embers,offset(point,Math.sin(phase*8)*width*.15,-rise*width*1.35),
        width*.48,width*.48,phase*.35,.65*(1-rise));
    }else{
      idleElements[kind]?.(ctx,point,size,phase);
    }
  }
}

export function drawAscensionFields(ctx,battle,project,hidden,ms){
 if(!battle)return;ctx.save();
 const active=battle.towers.filter(t=>!hidden?.has(t.cell));
 for(const hub of active.filter(t=>t.type==='ascension-genesis'))for(const target of active){
  if(target===hub||Math.hypot(hub.origin.x-target.origin.x,hub.origin.y-target.origin.y)>2.5)continue;
  const p=TOWERS[target.type];if(!(p.properties?.includes('lightning')||p.resistance?.includes('lightning')||target.type==='lightning'))continue;
  const from=project(hub.origin),to=project(target.origin);ctx.strokeStyle='#b8a6ff88';ctx.lineWidth=1.6;ctx.setLineDash([4,5]);ctx.lineDashOffset=-ms/90;ctx.beginPath();ctx.moveTo(from.x,from.y);ctx.lineTo(to.x,to.y);ctx.stroke();
 }
 ctx.setLineDash([]);
 for(const zone of battle.ascensionZones??[]){
  const point=project(roadPoint(zone.progress)),r=zone.radius*FIELD.tile;
  const angle=ms/700,alpha=.55+.15*Math.sin(ms/180);
  if(zone.kind==='cloud'){
   drawStormCloud(ctx,offset(point,0,-22),r*2.4,r*1.1,alpha*.85);
   continue;
  }
  const span=beltZoneSpan(zone);
  if(!span)continue;
  const from=project(roadPoint(span.left)),to=project(roadPoint(span.right));
  const direction=heading(from,to);
  const side={x:-14*Math.sin(direction),y:14*Math.cos(direction)};
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(from.x+side.x,from.y+side.y);
  ctx.lineTo(to.x+side.x,to.y+side.y);
  ctx.lineTo(to.x-side.x,to.y-side.y);
  ctx.lineTo(from.x-side.x,from.y-side.y);
  ctx.closePath();
  ctx.clip();
  if(zone.kind==='tsunami'||zone.kind==='mine')fusionSprite(ctx,'water',point,r*2,r*1.3,angle,alpha*.85);
  else sprite(ctx,zone.kind==='icefield'?FRAMES.ice:FRAMES.embers,point,r*2,r*1.4,0,alpha*.85);
  ctx.restore();
 }
 ctx.restore();
}

const SIX_IDS=['sky','overdrive','armorbreak','armageddon','zero','solar','genesis','tsunami','steamjet','cloud','erosion','icebolt','phoenix','rail','hydro','cutter','mark','execute','icefield','lava','emp','mine','push','stormfall','antimatter'];
const sixMix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
const sixSat=v=>Math.max(0,Math.min(1,v));
function sixTexture(ctx,reaction,p,w,h,angle,alpha){
 if(alpha<=0)return;
 if(['fire','ice','smoke','flash'].includes(reaction))sprite(ctx,{fire:FRAMES.embers,ice:FRAMES.ice,smoke:FRAMES.smoke,flash:FRAMES.flash}[reaction],p,w,h,angle,alpha);
 else fusionSprite(ctx,reaction,p,w,h,angle,alpha);
}
function sixBeam(ctx,reaction,a,b,width,alpha){sixTexture(ctx,reaction,sixMix(a,b,.5),Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)+8),width,heading(a,b),alpha);}
function sixSpray(ctx,reaction,p,age,count,spread,size,seed,inward=false){
 if(age<0||age>=550)return;
 const t=sixSat(age/550);
 for(let i=0;i<count;i++){
  const angle=i*2.39996+seed*.73,rr=spread*(.35+(i%4)*.2)*(inward?1-t:t),pos=offset(p,Math.cos(angle)*rr,Math.sin(angle)*rr*.72);
  sixTexture(ctx,reaction,pos,size*(1-.4*t),size*(1-.4*t),angle+t,(1-t)*.85);
 }
}
function sixBolt(ctx,kind,a,b,age,duration=160,scale=1){
 const t=sixSat(age/duration);if(age<0||t>=1)return;
 const angle=heading(a,b);
 for(let i=3;i>=1;i--)sixTexture(ctx,kind,sixMix(a,b,Math.max(0,t-i*.09)),(20+i*4)*scale,13*scale,angle,(1-i*.2)*.6);
 sixTexture(ctx,kind,sixMix(a,b,t),35*scale,20*scale,angle,1);
}
function sixImpact(ctx,kind,p,age,size=64){if(age<0||age>600)return;const t=age/600;const s=size*(.45+.85*Math.sqrt(t));sixTexture(ctx,kind,p,s,s,t*.7,1-t);}
export function drawTierSixShot(ctx,e,from,project,age,redesigned=false){
 if(age<0||age>=780||!SIX_IDS.includes(e.ascension))return;
 const id=e.ascension,p=project(e),hits=(e.impact??[]).map(project),alpha=1-sixSat(age/650),seed=(e.cell??0)+1;
 const origins=e.visualOrigins?.length?e.visualOrigins:[from],secondary=e.wave||e.zone||e.networkSource!==undefined,end=e.endpoint?project(e.endpoint):p;
 const flash=(kind='flash',size=26)=>{if(!secondary&&age<110)sixTexture(ctx,kind,from,size,size,heading(from,p),1-age/110);};
 const impacts=(kind,delay=0,size=55)=>{for(const q of hits)sixImpact(ctx,kind,q,age-delay,size);};
 const bolt=(kind,d=160,scale=1)=>sixBolt(ctx,kind,from,p,age,d,scale);
 const spray=(kind,delay,n,r,s,inward=false)=>sixSpray(ctx,kind,p,age-delay,n,r,s,seed,inward);
 ctx.save();
 switch(id){
 case 'sky':for(const o of origins)sixBeam(ctx,'plasma',o,end,10+10*alpha,Math.max(0,1-age/280));flash('flash',34);impacts('flash',0,38);break;
 case 'overdrive':flash('flash',e.trigger?38:21);if(!redesigned)drawFlight(ctx,'bow',from,p,age);burst(ctx,'bow',p,age-(redesigned?0:94));if(e.trigger)sixSpray(ctx,'fire',from,age,4,24,15,seed);break;
 case 'armorbreak':if(!redesigned){flash('flash',32);drawFlight(ctx,'cannon',from,p,age);}spray('flash',redesigned?0:145,7,46,15);sixImpact(ctx,'smoke',p,age-(redesigned?0:145),65);break;
 case 'armageddon':if(!e.wave&&!redesigned){flash('flash',43);drawFlight(ctx,'cannon',from,p,age);} {const d=e.wave||redesigned?0:145;burst(ctx,'cannon',p,age-d,0,75);spray('fire',d,9,60,21);sixImpact(ctx,'smoke',p,age-d,95);}break;
 case 'zero':sixImpact(ctx,'ice',from,age,92);for(const q of hits){sixBeam(ctx,'water',from,q,13,alpha*.55);sixImpact(ctx,'ice',q,age,67);sixSpray(ctx,'ice',q,age,5,40,16,seed);}break;
 case 'solar':if(e.trigger){sixImpact(ctx,'fire',from,age,154);for(const q of hits){sixImpact(ctx,'fire',q,age,82);sixSpray(ctx,'fire',q,age,5,45,18,seed);}}else{bolt('fire',145);impacts('fire',145,55);}break;
 case 'genesis':{if(e.networkOrigin)sixBeam(ctx,'conduct',e.networkOrigin,from,15,alpha);let last=from;for(const q of hits){sixBeam(ctx,'conduct',last,q,17,alpha);sixImpact(ctx,'conduct',q,age,42);last=q;}break;}
 case 'tsunami':if(!e.zone)bolt('water',140,1.3);sixTexture(ctx,'water',p,98,65,heading(from,p),alpha);spray('water',0,5,48,22);break;
 case 'steamjet':for(const o of origins){sixBeam(ctx,'steam',o,p,34,alpha);sixSpray(ctx,'smoke',p,age,3,33,22,seed);}impacts('smoke',0,42);break;
 case 'cloud':if(!e.zone)bolt('storm',180);drawStormCloud(ctx,offset(p,0,-29),95,48,alpha);for(const q of hits)sixBeam(ctx,'conduct',offset(p,0,-40),q,20,alpha);break;
 case 'erosion':sixBeam(ctx,'plasma',from,p,16,alpha);sixTexture(ctx,'plasma',p,e.trigger?96:38,e.trigger?96:38,age*.012,alpha);if(e.trigger)spray('plasma',0,8,65,20);break;
 case 'icebolt':flash('ice',25);bolt('ice',120);sixImpact(ctx,'ice',p,age-120,e.trigger?78:42);if(age>=120&&e.trigger){for(const q of hits)sixBeam(ctx,'water',p,q,15,alpha);spray('ice',120,9,55,19);}break;
 case 'phoenix':{const chain=[from,...hits];if(chain.length<2)chain.push(p);for(let i=1;i<chain.length;i++){const t=age-(i-1)*135;sixBolt(ctx,'fire',chain[i-1],chain[i],t,135,1.35);sixImpact(ctx,'fire',chain[i],t-135,65);}break;}
 case 'rail':flash('conduct',40);for(const o of origins)sixBeam(ctx,'conduct',o,end,15,Math.max(0,1-age/330));sixBeam(ctx,'plasma',from,end,8,Math.max(0,1-age/180));impacts('conduct',0,47);break;
 case 'hydro':bolt('water',150);sixImpact(ctx,'water',p,age-150,e.trigger?95:49);if(e.trigger){spray('water',150,8,65,24);impacts('water',150,52);}break;
 case 'cutter':flash('smoke',28);sixBeam(ctx,'steam',from,p,12,Math.max(0,1-age/220));spray('flash',0,4,33,12);break;
 case 'mark':bolt('conduct',130);if(e.trigger){drawStormCloud(ctx,offset(p,0,-32),90,38,alpha);for(const q of hits)sixBeam(ctx,'conduct',offset(p,0,-56),q,24,alpha);impacts('conduct',0,70);}else sixImpact(ctx,'conduct',p,age-130,32);break;
 case 'execute':flash('plasma',32);bolt('plasma',110);sixImpact(ctx,'plasma',p,age-110,e.trigger?100:45);if(e.trigger)spray('plasma',110,8,48,20,true);break;
 case 'icefield':if(!e.zone&&!redesigned){flash('ice',35);drawFlight(ctx,'cannon',from,p,age);}sixImpact(ctx,'ice',p,age-(e.zone||redesigned?0:145),e.zone?55:93);impacts('ice',0,36);break;
 case 'lava':if(!e.zone&&!redesigned){flash('fire',35);drawFlight(ctx,'cannon',from,p,age);}sixImpact(ctx,'fire',p,age-(e.zone||redesigned?0:145),100);spray('fire',e.zone||redesigned?0:145,6,45,20);break;
 case 'emp':flash('conduct',35);bolt('conduct',145);sixImpact(ctx,'conduct',p,age-145,125);spray('conduct',145,8,65,24);impacts('conduct',145,45);break;
 case 'mine':if(!e.zone){flash('water',24);bolt('water',220);}else{sixImpact(ctx,'water',p,age,100);burst(ctx,'cannon',p,age);spray('water',0,8,57,21);}break;
 case 'push':flash('smoke',38);sixBeam(ctx,'steam',from,p,45,alpha);sixImpact(ctx,'smoke',p,age,110);for(const move of e.moves??[])if(move.from&&move.to)sixBeam(ctx,'steam',project(move.from),project(move.to),26,alpha);break;
 case 'stormfall':if(!e.wave){flash('conduct',34);bolt('storm',180);}drawStormCloud(ctx,offset(p,0,-36),100,48,alpha);sixBeam(ctx,'conduct',offset(p,0,-61),p,27,alpha);sixImpact(ctx,'conduct',p,age,83);break;
 case 'antimatter':flash('plasma',32);bolt('plasma',120);for(const move of e.moves??[])if(move.from&&move.to)sixBeam(ctx,'plasma',project(move.from),project(move.to),15,alpha);if(age>=120){spray('plasma',120,11,73,27,true);const scale=110*(1-.4*sixSat((age-120)/600));sixTexture(ctx,'plasma',p,scale,scale,-age*.018,alpha);}break;
 }
 ctx.restore();
}
