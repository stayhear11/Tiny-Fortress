import {redesignFrames,redesignEffects,redesignAttacks} from './tower-redesign-data.mjs?v=0.16.14';

const size=160;
const images=new Map();
function imageFor(path){
  if(!images.has(path)&&typeof Image!=='undefined'){
    const image=new Image();
    image.src=new URL(path,import.meta.url).href;
    images.set(path,image);
  }
  return images.get(path);
}

export function redesignedTower(tower){
  return redesignFrames[tower.tier+':'+tower.type];
}

export function readyRedesign(tower){
  const art=redesignedTower(tower);
  return art&&imageFor(art.path)?.naturalWidth?art:null;
}

export function redesignedMarkup(art){
  const position=(index,total)=>total===1?0:index/(total-1)*100;
  const style=[
    '--redesign:url('+art.path+')',
    '--redesign-grid:'+art.columns*100+'% '+art.rows*100+'%',
    '--redesign-x:'+position(art.column,art.columns)+'%',
    '--redesign-base:'+position(art.row,art.rows)+'%',
    '--redesign-head:'+position(art.layerRow,art.rows)+'%',
  ].join(';');
  return '<span class="tower-art tower-art--redesign" aria-hidden="true" style="'+style+'"></span>';
}

export function towerMotion(tower,time,windup,shotAge,finisher=false){
  const firing=Math.max(0,1-shotAge/170);
  const left=tower?.volley?.start-time;
  const winding=left>0&&windup>0?Math.max(0,1-left/windup):0;
  const heat=tower?.heatUntil>time?1:0;
  return {firing,winding,heat,finisher};
}

export function drawRedesignedTower(ctx,art,x,y,width,angle,recoil,motion){
  const image=imageFor(art.path);
  const half=width/2;
  const drawLayer=(row,dx,dy)=>ctx.drawImage(image,art.column*size,row*size,size,size,dx,dy,width,width);
  drawLayer(art.row,x-half,y-half);
  if(!motion&&art.mode==='fixed'){
    drawLayer(art.layerRow,x-half,y-half);
    return;
  }
  const {firing=0,winding=0,heat=0,finisher=false}=motion??{};
  let lift=0;
  ctx.save();
  ctx.translate(x,y);
  if(art.mode==='aimed'){
    ctx.rotate(angle);
    lift=recoil;
  }else{
    switch(art.motion){
      case 'hammer':lift=width*(firing*.044-winding*.068);break;
      case 'bell':ctx.rotate(winding*-.12+firing*.11);break;
      case 'wheel':lift=-width*firing*.030;break;
      case 'valve':ctx.rotate(winding*.10-firing*.06);break;
      case 'cloud':lift=-width*(winding*.045+firing*.025);break;
      case 'ring':ctx.rotate(firing*.17);break;
      default:ctx.scale(1+firing*.038,1+firing*.038);
    }
  }
  drawLayer(art.layerRow,-half,-half+lift);
  if(finisher&&firing){
    drawRedesignEffect(ctx,'part:disc',{x:0,y:(art.muzzle[1]-.5)*width+lift},width*.34,firing*.5,firing*.86);
  }
  if(firing||heat){
    ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=firing*.14+heat*.07;
    drawLayer(art.layerRow,-half,-half+lift);
  }
  ctx.restore();
}

export function drawRedesignEffect(ctx,key,point,width,angle=0,alpha=1){
  const sprite=redesignEffects[key];
  if(!sprite||alpha<=0)return false;
  const [path,x,y,w,h]=sprite;
  const image=imageFor(path);
  if(!image?.naturalWidth)return false;
  ctx.save();
  ctx.translate(point.x,point.y);
  if(angle)ctx.rotate(angle);
  ctx.globalAlpha*=alpha;
  ctx.drawImage(image,x,y,w,h,-width/2,-width/2,width,width);
  ctx.restore();
  return true;
}

const directional=new Set(['disc','spear','firebird','water-harpoon','steam-jet','bolt','plasma-arc','piercing-slash','pressurized-steam','ice-shatter','phoenix-slash']);
const triggerOnly=new Set(['solar','mark','erosion','execute','overdrive']);

export function drawRedesignShot(ctx,event,from,project,age){
  const art=redesignAttacks[event.type];
  if(!art||age<0)return false;
  const point=project(event);
  const dx=point.x-from.x,dy=point.y-from.y;
  const angle=Math.atan2(dx,-dy);
  if(event.ascension){
    if(triggerOnly.has(event.ascension)&&!event.trigger||event.ascension==='mine'&&!event.zone)return false;
    if(age>245)return Boolean(art.evolutionEffect);
    const at=event.ascension==='overdrive'?from:point;
    const radius=(event.ascension==='antimatter'||event.ascension==='emp')?65:42;
    return drawRedesignEffect(ctx,art.evolutionEffect,at,radius+age*.07,
      directional.has(art.evolutionEffect)?angle:0,1-age/245);
  }
  // Pending storm markers use the actual stored impact point instead.
  if(event.reaction==='storm')return false;
  const key=event.finisher?art.finisherEffect:art.effect;
  if(age>185)return Boolean(key||art.impactEffect);
  if(!key)return drawRedesignEffect(ctx,art.impactEffect,point,26+age*.12,0,1-age/185);
  const rotation=directional.has(key)?angle:0;
  const fade=1-age/185;
  const position={x:point.x-dx*.055,y:point.y-dy*.055-6};
  if(age<82&&!event.stream){
    const tail={x:from.x+dx*.76,y:from.y+dy*.76-6};
    drawRedesignEffect(ctx,key,tail,19,rotation,.42*(1-age/82));
  }
  return drawRedesignEffect(ctx,key,position,event.finisher?42:25+age*.055,rotation,fade);
}
