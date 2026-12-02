import {ROAD_LENGTH,distance,roadPoint,towerPoint} from './map.mjs';
import {CAMPAIGN,STAGE_SIZE,STAGE_WAVES} from './stages.mjs';

import {TOWERS,fusionBlueprint,towerWeights,migratedType} from './towers.mjs';
export {TOWERS,ELEMENT_TYPES,fusionBlueprint,towerWeights,title} from './towers.mjs';

export const MAX_TIER=5;
export const ARROW_PRICE=100;
export const STARTING_GOLD=100;
export const CLEAR_GOLD=25;
export const DEFEAT_GOLD=5;
const SAVE_SCHEMA=6;
export const salePercent=tower=>50+20*(tower.rarity-1);
export const salePrice=tower=>Math.floor(ARROW_PRICE*2**(tower.tier-1)*salePercent(tower)/100);

export function sellTower(state,index) {
  const tower=state.board[index];
  if(!tower||state.outcome) return null;
  const board=state.board.slice();
  board[index]=null;
  return {...state,board,gold:state.gold+salePrice(tower)};
}

export function buyArrow(state) {
  const index=state.board.indexOf(null);
  if(index<0||state.gold<ARROW_PRICE||state.outcome) return null;
  const board=state.board.slice();
  board[index]={type:'arrow',tier:1,rarity:1};
  return {...state,board,gold:state.gold-ARROW_PRICE};
}
export const ENEMIES = {
  foot: {name:'일반병', hp:34, speed:.59, color:'#ff9b82'},
  shield: {name:'방패병', hp:79, speed:.46, color:'#ffcb82'},
  runner: {name:'질주병', hp:24, speed:1.03, color:'#e2adff'},
};
const FIRST_STAGE = CAMPAIGN.slice(0,STAGE_SIZE);
const DRILL = FIRST_STAGE.slice(0,3);
export const MODES = {campaign:'스테이지 도전',drill:'3웨이브 훈련',daily:'오늘의 요새'};
export const GRADES = [
  {name:'일반',color:'#d6ded2',damage:1},
  {name:'레어',color:'#80caff',damage:1.14},
  {name:'유니크',color:'#d2a0ff',damage:1.28},
  {name:'레전드',color:'#ffca74',damage:1.41},
  {name:'신화',color:'#ff98b8',damage:1.55},
];
export const MAX_GRADE=GRADES.length;
// Rows are grade gaps. Each pair is [grade change, probability percentage].
export const FUSION_ODDS=[
  [[0,80],[1,20]],
  [[0,50],[-1,30],[1,20]],
  [[0,40],[-1,50],[1,10]],
  [[0,30],[-1,45],[-2,20],[1,5]],
];
export const grade = rarity => GRADES[rarity-1];
export const supportTower = (type,wave) => ({type,tier:wave.supportTier,rarity:wave.supportGrade});

export function fusionOutcomes(a,b) {
  const high=Math.max(a,b);
  const row=FUSION_ODDS[Math.min(Math.abs(a-b),FUSION_ODDS.length-1)];
  return row.map(([change,percent])=>({rarity:Math.max(1,Math.min(MAX_GRADE,high+change)),percent}));
}

export function stageInfo(mode,wave,total=STAGE_SIZE) {
  if(mode!=='campaign') return {number:1,count:1,wave:wave+1,size:total};
  return {number:Math.floor(wave/STAGE_SIZE)+1,count:STAGE_WAVES.length,wave:wave%STAGE_SIZE+1,size:STAGE_SIZE};
}

const TIER_DAMAGE=[1,1.52,2.18,3.03,4.05];
const growth = tower => tower.tier-1+.35*(tower.rarity-1);

export function towerStats(tower) {
  const {damage,cooldown,radius,reach}=TOWERS[tower.type];
  const extra=growth(tower);
  return {damage:damage*TIER_DAMAGE[tower.tier-1]*grade(tower.rarity).damage,cooldown:cooldown/(1+.06*extra),
    range:radius?radius+.21*extra:reach+.23*extra};
}

export function mergeRoll(seed, count) {
  // Derive each roll from its turn so undo and reload cannot reroll a merge.
  let roll=(seed+Math.imul(count+1,0x9e3779b9))>>>0;
  roll=Math.imul(roll^(roll>>>16),0x21f0aaad);
  roll=Math.imul(roll^(roll>>>15),0x735a2d97);
  return ((roll^(roll>>>15))>>>0)/4294967296;
}

export function dateKey(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
}
export function wavesFor(mode, key) {
  if(mode==='drill') return DRILL;
  if(mode!=='daily') return CAMPAIGN;
  let seed=Number(key.replaceAll('-',''))>>>0;
  const next = limit => {seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed / 4294967296 * limit);};
  return FIRST_STAGE.map(entry=>{
    const offset=next(4);
    const columns=entry.columns.map((_,i)=>[...entry.columns[(i+offset)%4]]);
    return {...entry,columns};
  });
}
const newSeed = (mode,key) => mode==='daily' ? Number(key.replaceAll('-','')) : Math.floor(Math.random()*4294967296);

export function newGame(mode='campaign', key=dateKey()) {
  const board=Array(16).fill(null);
  if(mode==='drill') board[11]={type:'arrow',tier:1,rarity:1};
  return {schema:SAVE_SCHEMA,mode,key,wave:0,hp:5,board,gold:STARTING_GOLD,used:false,last:[],outcome:null,
    seed:newSeed(mode,key),merges:0,intermission:false,checkpoint:null};
}

function migrateBoard(board) {
  if(!Array.isArray(board)||board.length!==16) return null;
  const towers=board.map(t=>{
    if(!t) return t;
    const tier=t.tier??t.level;
    const type=migratedType(t.type,tier);
    const tower={type,tier,rarity:t.rarity??t.level};
    if(tier>=3&&Object.hasOwn(TOWERS,type)){
      const valid=Array.isArray(t.weights)&&t.weights.length===5&&t.weights.every(n=>Number.isInteger(n)&&n>=0)&&
        t.weights.reduce((sum,n)=>sum+n,0)===2**(tier-1);
      tower.weights=valid?t.weights:towerWeights(tower);
    }
    return tower;
  });
  return towers.every(t=>t===null||(t&&Object.hasOwn(TOWERS,t.type)&&
    Number.isInteger(t.tier)&&t.tier>=1&&t.tier<=MAX_TIER&&
    Number.isInteger(t.rarity)&&t.rarity>=1&&t.rarity<=MAX_GRADE&&
    (t.type==='arrow'?t.tier===1:t.tier===2?TOWERS[t.type].names.length===4:TOWERS[t.type].names.length===3)))?towers:null;
}

export function restoreGame(saved,mode,key) {
  const board=migrateBoard(saved?.board);
  if(!saved||saved.mode!==mode||!board||!Number.isInteger(saved.wave)||
    saved.wave<0||saved.wave>=wavesFor(mode,key).length||!Number.isInteger(saved.hp)||saved.hp<0||saved.hp>5) return newGame(mode,key);
  const last=Array.isArray(saved.last)?saved.last:[];
  const checkpointBoard=migrateBoard(saved.checkpoint?.board);
  const legacyGrant=(saved.schema??0)<SAVE_SCHEMA?STARTING_GOLD:0;
  const balance=value=>(Number.isSafeInteger(value)&&value>=0?value:0)+legacyGrant;
  const gold=balance(saved.gold);
  const checkpoint=checkpointBoard?{...saved.checkpoint,board:checkpointBoard,gold:balance(saved.checkpoint.gold)}:null;
  const migrated={...newGame(mode,key),...saved,schema:SAVE_SCHEMA,board,last,checkpoint,gold};
  if(!saved.schema&&mode==='campaign'&&saved.outcome==='win'&&saved.wave===STAGE_SIZE-1) {
    return finish({...migrated,outcome:null},{lost:last,hp:saved.hp},CAMPAIGN.length);
  }
  return migrated;
}

export function canFuse(a,b) {
  return Boolean(a&&b&&a.tier===b.tier&&a.tier<MAX_TIER);
}

export function move(board,source,target,{support,roll=0,typeRoll=0}={}) {
  const isPlaced=typeof source==='number';
  const tower=isPlaced?board[source]:support;
  if(!tower||source===target) return null;
  const occupied=board[target];
  if(occupied&&!isPlaced) return null;
  const merged=canFuse(tower,occupied);
  const next=board.slice();
  if(isPlaced) next[source]=merged?null:occupied;
  next[target]=tower;
  if(merged){
    const outcomes=fusionOutcomes(tower.rarity,occupied.rarity);
    let remaining=roll*100;
    const result=outcomes.find(({percent})=>{remaining-=percent;return remaining<0;})??outcomes.at(-1);
    const {types,weights}=fusionBlueprint(tower,occupied);
    const fused={type:types[Math.floor(typeRoll*types.length)],tier:tower.tier+1,rarity:result.rarity};
    if(weights)fused.weights=weights;
    next[target]=fused;
  }
  return {board:next,merged};
}

export function retryGame(state) {
  if(state.mode!=='campaign'||!state.checkpoint||state.outcome!=='loss') return newGame(state.mode,state.key);
  const {wave,board,merges,gold}=state.checkpoint;
  return {...state,wave,board,merges,gold,used:false,hp:5,last:[],outcome:null,intermission:true};
}
export function inRange(tower,cell,point) {
  return distance(towerPoint(cell),point)<=towerStats(tower).range;
}

export function spawnOrder(plan) {
  const batches=plan.columns.map((column,group)=>column.map((type,index)=>({type,group,at:.24+group*.17+index*.71})));
  return batches.flat().sort((a,b)=>a.at-b.at);
}

export function startBattle(state, plan) {
  const queue=spawnOrder(plan);
  return {hp:state.hp, healthScale:plan.healthScale??1, speedScale:plan.speedScale??1, time:0, queue, enemies:[], lost:[], events:[], done:false, defeated:0,
    towers:state.board.flatMap((tower,cell)=>tower?[{...tower,cell,origin:towerPoint(cell),range:towerStats(tower).range,cooldown:0,aim:null}]:[])};
}

function attackTargets(enemies,targets,profile,extra) {
  const first=targets[0];
  const aligned=profile.pierce?targets.filter(enemy=>enemy.segment===first.segment):targets;
  const hits=new Set(profile.radius?targets:aligned.slice(0,profile.pierce??1));
  if(profile.splash){
    for(const enemy of enemies) if(distance(enemy,first)<profile.splash+.15*extra) hits.add(enemy);
  }
  if(profile.chain){
    let last=first;
    for(let index=1;index<profile.chain;index++){
      const next=enemies.filter(enemy=>!hits.has(enemy)&&distance(enemy,last)<=1.45+.12*extra)
        .sort((a,b)=>distance(a,last)-distance(b,last))[0];
      if(!next) break;
      hits.add(next);
      last=next;
    }
  }
  return hits;
}

export function step(battle,dt) {
  if(battle.done) return;
  battle.time+=dt;
  battle.events=[];
  while(battle.queue.length && battle.queue[0].at<=battle.time){
    const unit=battle.queue.shift();
    const hp=Math.round(ENEMIES[unit.type].hp*battle.healthScale);
    battle.enemies.push({...unit,...roadPoint(0),progress:0,hp,maxHp:hp,slowed:0,burning:0,burnDps:0,hit:-1,resisted:0});
  }
  for(const unit of battle.enemies) {
    if(unit.burning>0){
      unit.hp-=unit.burnDps*Math.min(dt,unit.burning);
      unit.burning=Math.max(0,unit.burning-dt);
      if(unit.hp<=0){battle.defeated++;continue;}
    }
    unit.slowed=Math.max(0,unit.slowed-dt);
    unit.progress+=dt*ENEMIES[unit.type].speed*2.75*battle.speedScale*(unit.slowed>0?unit.slowFactor:1);
    Object.assign(unit,roadPoint(unit.progress));
  }
  for(const tower of battle.towers) {
    tower.cooldown-=dt;
    const {type,cell}=tower;
    const targets=battle.enemies.filter(e=>e.hp>0&&e.progress<ROAD_LENGTH&&distance(tower.origin,e)<=tower.range).sort((a,b)=>b.progress-a.progress);
    if(!targets.length) continue;
    const enemy=targets[0];
    const direction=Math.atan2(enemy.y-tower.origin.y,enemy.x-tower.origin.x)+Math.PI/2;
    // Turning takes the shortest arc, and a shot fires only once the mount faces its target.
    tower.aim??=cell%4>=2?Math.PI/2:Math.floor(cell/4)>=2?Math.PI:0;
    const difference=Math.atan2(Math.sin(direction-tower.aim),Math.cos(direction-tower.aim));
    const turn=15*dt;
    tower.aim+=Math.max(-turn,Math.min(turn,difference));
    if(tower.cooldown>0||Math.abs(difference)>turn+.08)continue;
    const {damage,cooldown}=towerStats(tower);
    const profile=TOWERS[type];
    const {pierce,slow,burn,damageType}=profile;
    const extra=growth(tower);
    tower.cooldown=cooldown;
    const hits=attackTargets(battle.enemies.filter(e=>e.hp>0&&e.progress<ROAD_LENGTH),targets,profile,extra);
    const impact=[];
    for(const target of hits) {
      const physical=damageType==='물리'?1:damageType==='물리·마법'?.5:0;
      const blocked=target.type==='shield'&&!pierce?damage*physical*(type==='arrow'?.48:.30):0;
      target.resisted+=blocked;
      target.hp-=damage-blocked;
      target.hit=battle.time;
      impact.push({x:target.x,y:target.y});
      if(slow) {
        const factor=Math.max(.28,slow-.035*extra);
        target.slowFactor=target.slowed>0?Math.min(factor,target.slowFactor):factor;
        target.slowed=Math.max(target.slowed,1.2+.13*extra);
      }
      if(burn) {
        const dps=burn*damage/profile.damage;
        target.burnDps=target.burning>0?Math.max(dps,target.burnDps):dps;
        target.burning=Math.max(target.burning,1.55+.13*extra);
      }
      if(target.hp<=0) battle.defeated++;
    }
    battle.events.push({kind:'shot',type,cell,aim:tower.aim,x:enemy.x,y:enemy.y,impact});
  }
  battle.enemies=battle.enemies.filter(unit=>{
    if(unit.hp<=0) return false;
    if(unit.progress<ROAD_LENGTH) return true;
    if(battle.hp>0) {
      battle.hp--;
      const cause=unit.resisted>=unit.hp?'방패가 물리 피해를 줄임':
        unit.hp<unit.maxHp?'남은 체력을 마무리하지 못함':'공격이 닿지 않음';
      battle.lost.push({type:unit.type,cause,hp:Math.ceil(unit.hp)});
      battle.events.push({kind:'leak',x:unit.x,y:unit.y});
    }
    return false;
  });
  battle.done= battle.hp===0 || (!battle.queue.length && !battle.enemies.length);
}
export function finish(state,battle,total) {
  const last=battle.lost;
  const hp=battle.hp;
  const outcome=hp===0?'loss':state.wave+1===total?'win':null;
  const wave=state.wave+Number(!outcome);
  const intermission=!outcome&&state.mode==='campaign'&&wave%STAGE_SIZE===0;
  const reward=hp>0&&Number.isInteger(battle.defeated)?CLEAR_GOLD+battle.defeated*DEFEAT_GOLD:0;
  const gold=state.gold+reward;
  const checkpoint=intermission?{wave,board:state.board,merges:state.merges,gold}:state.checkpoint;
  return {...state,last,hp:intermission?5:hp,outcome,wave,used:false,intermission,checkpoint,gold};
}
