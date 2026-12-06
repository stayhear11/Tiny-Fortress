import {towerArtMarkup,towerArtMode} from './tower-art.mjs?v=0.11.20';
import {TOWERS} from './towers.mjs?v=0.11.20';

export const TOWER_ACTION_MS=2000;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');

// The first two items belong to the weapon or emitter. The rest come from the chassis.
const partsByFamily={
  arrow:[0,1,2,3,4,5],
  bow:[0,2,1,5,3,4],
  cannon:[6,7,8,9,10,11],
  frost:[12,13,14,15,16,17],
  lightning:[18,19,20,21,22,23],
  flame:[24,29,25,26,27,28],
  plasma:[30,31,19,22,23,35],
  water:[32,12,14,15,16,17],
  steam:[33,29,26,27,28,35],
  storm:[34,20,21,22,23,31],
};

function assemblyParts(tower) {
  const profile=TOWERS[tower.type];
  const [primary,secondary]=profile.properties??[tower.type];
  const family=partsByFamily[profile.reaction??primary];
  const extra=secondary&&secondary!==primary?partsByFamily[secondary]:family;
  return [...new Set([...family.slice(0,4),...extra.slice(4),...family.slice(4)])].slice(0,tower.tier>=3?7:6);
}

function center(node) {
  const rect=node.getBoundingClientRect();
  return {x:rect.left+rect.width/2,y:rect.top+rect.height/2,size:Math.min(rect.width,rect.height)};
}

function pose(offset,x,y,scale=1,angle=0,opacity=1) {
  return {offset,opacity,transform:'translate('+x+'px,'+y+'px) rotate('+angle+'deg) scale('+scale+')'};
}

export function createTowerActionVisual(action,tower,cells,saleZone) {
  const fusion=action.kind==='fusion';
  const construction=action.kind==='build';
  const aimed=towerArtMode(tower)==='aimed';
  const family=TOWERS[tower.type].reaction??TOWERS[tower.type].properties?.[0]??tower.type;
  const origin=cells[action.source];
  const destination=fusion?cells[action.target]:construction?origin:saleZone;
  const layer=document.createElement('div');
  layer.className='tower-action-visual';
  layer.dataset.family=family;
  layer.setAttribute('aria-hidden','true');
  document.body.append(layer);

  let animations=[];
  function build() {
    for(const animation of animations)animation.cancel();
    animations=[];
    layer.replaceChildren();
    const from=center(origin),to=center(destination);
    const dx=to.x-from.x,dy=to.y-from.y;
    const distance=Math.hypot(dx,dy)||1;
    const normalX=-dy/distance,normalY=dx/distance;
    const size=from.size*(65+2*tower.tier)/76;

    function element(className,point,width=size) {
      const node=document.createElement('div');
      node.className='tower-action-piece '+className;
      node.style.left=point.x+'px';
      node.style.top=point.y+'px';
      node.style.width=width+'px';
      layer.append(node);
      return node;
    }
    function animate(node,frames) {
      // Explicitly hold the last pose so the browser cannot interpolate back to the original style.
      const last=frames.at(-1);
      if(last.offset!==undefined&&last.offset<1)frames=[...frames,{...last,offset:1}];
      const animation=node.animate(frames,{duration:TOWER_ACTION_MS,fill:'both'});
      animation.pause();
      animations.push(animation);
    }

    const chassis=element('tower-action-chassis '+(aimed?'is-aimed':'is-fixed'),from);
    const head=element('tower-action-head '+(aimed?'is-aimed':'is-fixed'),from);
    chassis.innerHTML=head.innerHTML=towerArtMarkup(tower);
    head.style.setProperty('--head-angle',(action.aim??0)+'rad');
    if(!aimed&&!construction){
      const original=element('tower-action-assembled',from);
      original.innerHTML=towerArtMarkup(tower);
      animate(original,[{opacity:1},{opacity:1,offset:.10},{opacity:0,offset:.18},{opacity:0}]);
    }
    if(construction){
      animate(chassis,[pose(0,0,7,.94,0,0),pose(.40,0,7,.94,0,0),
        {...pose(.42,0,7,.94,0,.14),easing:'ease-out'},pose(.59,0,0)]);
      animate(head,[pose(0,0,-size*.32,.93,0,0),pose(.67,0,-size*.32,.93,0,0),
        {...pose(.72,0,-size*.28,.95,0,.85),easing:'cubic-bezier(.55,.04,.74,.79)'},
        pose(.89,0,2,1),pose(.944,0,0,1)]);
    }else if(fusion){
      animate(chassis,[
        pose(0,0,0),pose(.18,-normalX*9,-normalY*9,1),
        {...pose(.29,-normalX*15,-normalY*15,.97),easing:'cubic-bezier(.28,.05,.25,1)'},
        pose(.78,dx-normalX*3,dy-normalY*3,.88),pose(.86,dx,dy,.88,0,.48),pose(.95,dx,dy,.88,0,0),
      ]);
      animate(head,[
        pose(0,0,0),pose(.22,normalX*16,normalY*16,1,aimed?10:0),
        {...pose(.30,normalX*18,normalY*18,1,aimed?13:0),easing:'cubic-bezier(.28,.05,.25,1)'},
        pose(.70,dx+normalX*5,dy+normalY*5,.9,aimed?-7:0),
        pose(.78,dx,dy,.9),pose(.91,dx,dy,.9,0,0),
      ]);
    }else{
      animate(chassis,[pose(0,0,0),pose(.21,-12,7,1),
        pose(.31,-19,11,.98,0,.65),pose(.43,-22,13,.96,0,0)]);
      animate(head,[pose(0,0,0),pose(.19,12,-11,1,aimed?12:0),
        pose(.33,22,-17,.96,aimed?21:0,.6),pose(.43,25,-19,.94,0,0)]);
    }

    const sockets=[[-.23,-.18],[.24,-.18],[-.28,.13],[.27,.14],[0,.29],[0,-.28],[-.12,.21]];
    for(const [index,slot] of assemblyParts(tower).entries()){
      const [socketX,socketY]=sockets[index].map(value=>value*size);
      const part=element('tower-action-hardware',from,size*(index<2?.38:.31));
      part.style.backgroundPosition=(slot%6)*20+'% '+Math.floor(slot/6)*20+'%';
      const side=index%2===0?-1:1;
      const fan=side*(14+index*2.6);
      const spreadX=normalX*fan+socketX,spreadY=normalY*fan+socketY;
      if(construction){
        const headPart=index<2;
        const angle=(index*2.399)+(headPart?-.9:.5);
        const spread=size*(.74+index%3*.10);
        const aX=Math.cos(angle)*spread,aY=Math.sin(angle)*spread;
        const start=headPart?.37+index*.055:(index-2)*.039;
        const lock=headPart?.78+index*.055:.37+(index-2)*.057;
        animate(part,[
          pose(0,aX,aY,.7,side*48,0),pose(start,aX,aY,.7,side*48,0),
          {...pose(start+.08,aX*.93,aY*.93,1,side*30),easing:'cubic-bezier(.30,.05,.52,.96)'},
          pose(lock,socketX,socketY,1),
          pose(lock+.105,socketX,socketY,.82,0,0),
        ]);
        const flash=element('tower-action-lock',{x:to.x+socketX,y:to.y+socketY},size*.29);
        animate(flash,[pose(0,0,0,.15,0,0),pose(lock-.018,0,0,.15,0,0),
          pose(lock,0,0,.77,6,.86),pose(lock+.11,0,0,1.4,22,0)]);
      }else if(fusion){
        const start=.19+index*.032,lock=.64+index*.037;
        animate(part,[
          pose(0,socketX,socketY,.66,0,0),pose(start,socketX,socketY,.66,0,0),
          {...pose(start+.10,spreadX,spreadY,1,side*32),easing:'cubic-bezier(.35,.12,.24,1)'},
          pose(lock-.06,dx+socketX+normalX*side*8,dy+socketY+normalY*side*8,.96,side*15),
          pose(lock,dx+socketX,dy+socketY,1.08),pose(lock+.05,dx+socketX,dy+socketY,1),
          pose(.965,dx+socketX,dy+socketY,1),pose(1,dx+socketX,dy+socketY,1,0,0),
        ]);
        const flash=element('tower-action-lock',{x:to.x+socketX,y:to.y+socketY},size*.36);
        animate(flash,[pose(0,0,0,.2,0,0),pose(lock-.025,0,0,.2,0,0),
          pose(lock,0,0,.85,15,.95),pose(lock+.105,0,0,1.6,24,0)]);
      }else{
        const start=.21+index*.023,end=.80+index*.031;
        const launchX=socketX+(index<2?11:-9),launchY=socketY+(index<2?-9:6);
        const settle=(index%3-1)*9;
        animate(part,[
          pose(0,launchX,launchY,.7,0,0),pose(start,launchX,launchY,.7,0,0),
          {...pose(start+.13,spreadX+launchX,spreadY+launchY,1,side*42),easing:'cubic-bezier(.33,.02,.54,.73)'},
          pose(end-.10,dx+normalX*settle,dy-14,.67,side*130),
          pose(end,dx+settle,dy+3,.27,side*175,0),
        ]);
      }
    }

    if(!fusion&&!construction){
      const flash=element('tower-action-lock is-sale',to,size*.68);
      animate(flash,[pose(0,0,0,.3,0,0),pose(.87,0,0,.3,0,0),
        pose(.94,0,0,1,8,.8),pose(1,0,0,1.4,12,0)]);
    }
  }

  let time=action.elapsed;
  function render(elapsed) {
    time=elapsed;
    for(const animation of animations)animation.currentTime=time;
  }
  function layout() {
    if(reducedMotion.matches)return;
    build();
    render(time);
  }
  layout();
  window.addEventListener('resize',layout);
  return {
    render,
    remove(){
      window.removeEventListener('resize',layout);
      for(const animation of animations)animation.cancel();
      layer.remove();
    },
  };
}
