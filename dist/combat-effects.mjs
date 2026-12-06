import {roadPoint} from './map.mjs?v=0.14.2';
import {FIELD} from './map.mjs?v=0.14.2';
import {TOWERS} from './towers.mjs?v=0.14.2';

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
 if(effect.ascension){
  const id=effect.ascension,p=project(effect);
  if(age<0||age>760)return;
  const pulse=Math.max(0,1-age/640),angle=heading(from,p),length=Math.hypot(p.x-from.x,p.y-from.y),center={x:(from.x+p.x)/2,y:(from.y+p.y)/2};
  if(['sky','rail','cutter','steamjet'].includes(id)){
   const reaction=id==='steamjet'||id==='cutter'?'steam':id==='rail'?'conduct':'plasma';
   fusionSprite(ctx,reaction,center,length+12,id==='steamjet'?35:17,angle,pulse);
   if(id==='rail')electricArc(ctx,from,p,age);
  }else if(['genesis','mark','cloud','stormfall','emp'].includes(id)){
   if(id==='cloud'||id==='stormfall')drawStormCloud(ctx,offset(p,0,-24),85,44,pulse);
   for(const hit of effect.impact)electricArc(ctx,id==='cloud'||id==='stormfall'?offset(p,0,-45):from,project(hit),age);
   if(id==='emp')fusionSprite(ctx,'conduct',p,110+age*.08,110+age*.08,0,pulse);
  }else if(['zero','icebolt','icefield'].includes(id)){
   for(const hit of effect.impact){const pos=project(hit);sprite(ctx,FRAMES.ice,pos,38+age*.055,38+age*.055,age*.004,pulse);}
   if(id==='icebolt')drawFlight(ctx,'bow',from,p,age);
  }else if(['solar','phoenix','lava'].includes(id)){
   if(id==='phoenix')drawFlight(ctx,'flame',from,p,age);
   for(const hit of effect.impact){const pos=project(hit);sprite(ctx,FRAMES.embers,pos,52+age*.05,52+age*.05,age*.006,pulse);burst(ctx,'flame',pos,age);}
  }else if(['tsunami','hydro','mine'].includes(id)){
   fusionSprite(ctx,'water',p,75+age*.05,52+age*.04,angle,pulse);
   if(id==='hydro')drawFlight(ctx,'bow',from,p,age);
  }else if(['erosion','execute','antimatter'].includes(id)){
   if(id!=='antimatter')fusionProjectile(ctx,'plasma',from,p,age,130);
   const scale=id==='antimatter'?105:58;
   fusionSprite(ctx,'plasma',p,scale*(.55+pulse*.45),scale*(.55+pulse*.45),-age*.01,pulse);
   for(const hit of effect.impact)fusionSprite(ctx,'plasma',project(hit),30,30,age*.01,pulse);
  }else{
   if(!effect.wave)drawFlight(ctx,id==='overdrive'?'bow':'cannon',from,p,age);
   burst(ctx,'cannon',p,Math.max(0,age-(effect.wave?0:80)),angle,id==='armageddon'?45:0);
   sprite(ctx,FRAMES.smoke,p,54+age*.04,54+age*.04,angle,pulse*.65);
  }
  return;
 }
  if(effect.type==='bow-cannon'){
    drawRapidRound(ctx,effect,from,project,age);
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
  const arrival=flightTime[primary];
  const impactAge=age-arrival;
  const aim=heading(from,direct);
  const areaRadius=(effect.area?.radius??0)*FIELD.tile;
  if(age<85&&(primary==='cannon'||primary==='arrow'||primary==='bow')){
    const flash=primary==='cannon'?32:19;
    sprite(ctx,FRAMES.flash,from,flash,flash,aim,(1-age/85)*.83);
  }
  drawFlight(ctx,primary,from,direct,age);

  if(effect.reaction){
    fusionProjectile(ctx,effect.reaction,from,direct,age,arrival);
    if(effect.reaction!=='storm')drawElementalImpact(ctx,effect,project,
      age-Math.max(80,arrival));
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
  const spread=patch.radius*(.74+.26*wet);
  const phase=beltTime*9;
  const pointAt=(along,across)=>{
    const progress=patch.progress+spread*along;
    const point=project(roadPoint(progress));
    const angle=heading(project(roadPoint(progress-.07)),project(roadPoint(progress+.07)));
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

export function drawElementalZones(ctx,battle,project,roadPoint){
  for(const patch of battle.water)drawBeltWater(ctx,patch,battle.time,battle.beltTime,project,roadPoint);
  for(const storm of battle.storms){
    const growth=1-(storm.at-battle.time)/.45;
    const center=project(storm);
    const point=offset(center,0,-22);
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
 for(const z of battle.ascensionZones??[]){const point=project(roadPoint(z.progress)),r=z.radius*FIELD.tile,color={cloud:'#a78aff',tsunami:'#59cfff',icefield:'#8ce7ff',lava:'#ff723c',mine:'#61d8d1'}[z.kind]??'#fff';ctx.globalAlpha=.85;const angle=ms/700,alpha=.55+.15*Math.sin(ms/180);if(z.kind==='cloud')drawStormCloud(ctx,offset(point,0,-22),r*2.4,r*1.1,alpha);else if(z.kind==='tsunami'||z.kind==='mine')fusionSprite(ctx,'water',point,r*2,r*1.3,angle,alpha);else sprite(ctx,z.kind==='icefield'?FRAMES.ice:FRAMES.embers,point,r*2,r*1.4,0,alpha);}
 ctx.restore();
}
