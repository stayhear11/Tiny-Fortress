import {ROAD_LENGTH,distance,roadPoint,towerFacing,towerPoint} from './map.mjs?v=0.4.29';
import {CAMPAIGN,STAGE_SIZE,STAGE_WAVES} from './stages.mjs?v=0.4.29';

import {TOWERS,fusionBlueprint,towerWeights,migratedType} from './towers.mjs?v=0.4.29';
export {TOWERS,ELEMENT_TYPES,fusionBlueprint,towerWeights,title} from './towers.mjs?v=0.4.29';

export const MAX_TIER=5;
export const ARROW_PRICE=100;
export const BUILD_TOWER=Object.freeze({type:'arrow',tier:1,rarity:1});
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

export function buyArrow(state,index) {
  if(!Number.isInteger(index)||state.board[index]!==null||state.gold<ARROW_PRICE||state.outcome) return null;
  const board=state.board.slice();
  board[index]={...BUILD_TOWER};
  return {...state,board,gold:state.gold-ARROW_PRICE};
}
const SHIELD_DEFENSE=Object.freeze({physical:.30,arrow:.48});
export const ENEMIES = {
  foot: {name:'일반병', hp:34, color:'#ff9b82'},
  shield: {name:'방패병', hp:79, color:'#ffcb82', defense:SHIELD_DEFENSE, size:41},
  runner: {name:'질주병', hp:24, color:'#e2adff'},
  heavy: {name:'중갑병', hp:108, art:'shield', defense:SHIELD_DEFENSE, size:47, color:'#f2cb72'},
  charger: {name:'돌격병', hp:48, art:'runner', size:43, color:'#f4a0ef'},
  captain: {name:'지휘관', hp:86, art:'foot', size:48, color:'#ef9767'},
};
export const enemyHealth=(type,healthScale=1)=>Math.round(ENEMIES[type].hp*healthScale);
const BASE_BELT_SPEED=1.6225; // Tile widths per second at the original foot-soldier pace.
export const GRADES = [
  {name:'일반',color:'#fff',damage:1},
  {name:'레어',color:'#8df39c',damage:1.14},
  {name:'유니크',color:'#ffeb75',damage:1.28},
  {name:'레전드',color:'#ffad63',damage:1.41},
  {name:'신화',color:'#ff7777',damage:1.55},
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

export function fusionOutcomes(a,b) {
  const high=Math.max(a,b);
  const row=FUSION_ODDS[Math.min(Math.abs(a-b),FUSION_ODDS.length-1)];
  return row.map(([change,percent])=>({rarity:Math.max(1,Math.min(MAX_GRADE,high+change)),percent}));
}

export function stageInfo(wave) {
  return {number:Math.floor(wave/STAGE_SIZE)+1,count:STAGE_WAVES.length,wave:wave%STAGE_SIZE+1,size:STAGE_SIZE};
}

const TIER_DAMAGE=[1,1.52,2.18,3.03,4.05];
const growth = tower => tower.tier-1+.35*(tower.rarity-1);

export function towerStats(tower) {
  const {damage,cooldown,radius,reach,properties}=TOWERS[tower.type];
  const primary=properties?.[0]??tower.type;
  const rangeGrowth=primary==='flame' ? .21 : radius ? .12 : .14;
  const extra=growth(tower);
  return {damage:damage*TIER_DAMAGE[tower.tier-1]*grade(tower.rarity).damage,cooldown:cooldown/(1+.06*extra),
    range:(radius??reach)+rangeGrowth*extra};
}

export function mergeRoll(seed, count) {
  // Derive each roll from its turn so undo and reload cannot reroll a merge.
  let roll=(seed+Math.imul(count+1,0x9e3779b9))>>>0;
  roll=Math.imul(roll^(roll>>>16),0x21f0aaad);
  roll=Math.imul(roll^(roll>>>15),0x735a2d97);
  return ((roll^(roll>>>15))>>>0)/4294967296;
}

export function newGame() {
  return {schema:SAVE_SCHEMA,mode:'campaign',wave:0,hp:5,board:Array(16).fill(null),gold:STARTING_GOLD,outcome:null,
    seed:Math.floor(Math.random()*4294967296),merges:0,intermission:false,checkpoint:null};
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

export function restoreGame(saved) {
  const board=migrateBoard(saved?.board);
  if(!saved||saved.mode!=='campaign'||!board||!Number.isInteger(saved.wave)||
    saved.wave<0||saved.wave>=CAMPAIGN.length||!Number.isInteger(saved.hp)||saved.hp<0||saved.hp>5) return newGame();
  const {last: _oldReport,...progress}=saved;
  const checkpointBoard=migrateBoard(saved.checkpoint?.board);
  const legacyGrant=(saved.schema??0)<SAVE_SCHEMA?STARTING_GOLD:0;
  const balance=value=>(Number.isSafeInteger(value)&&value>=0?value:0)+legacyGrant;
  const gold=balance(saved.gold);
  const checkpoint=checkpointBoard?{...saved.checkpoint,board:checkpointBoard,gold:balance(saved.checkpoint.gold)}:null;
  const migrated={...newGame(),...progress,schema:SAVE_SCHEMA,board,checkpoint,gold};
  if(!saved.schema&&saved.outcome==='win'&&saved.wave===STAGE_SIZE-1) {
    return finish({...migrated,outcome:null},{hp:saved.hp},CAMPAIGN.length);
  }
  return migrated;
}

export function canFuse(a,b) {
  return Boolean(a&&b&&a.tier===b.tier&&a.tier<MAX_TIER);
}

export function fuseTowers(board,source,target,{roll=0,typeRoll=0}={}) {
  if(!Number.isInteger(source)||!Number.isInteger(target)||source===target) return null;
  const tower=board[source], occupied=board[target];
  if(!canFuse(tower,occupied)) return null;
  const outcomes=fusionOutcomes(tower.rarity,occupied.rarity);
  let remaining=roll*100;
  const result=outcomes.find(({percent})=>{remaining-=percent;return remaining<0;})??outcomes.at(-1);
  const {types,weights}=fusionBlueprint(tower,occupied);
  const fused={type:types[Math.floor(typeRoll*types.length)],tier:tower.tier+1,rarity:result.rarity};
  if(weights)fused.weights=weights;
  const next=board.slice();
  next[source]=null;
  next[target]=fused;
  return next;
}

export function retryGame(state) {
  if(!state.checkpoint||state.outcome!=='loss') return newGame();
  const {wave,board,merges,gold}=state.checkpoint;
  return {...state,wave,board,merges,gold,hp:5,outcome:null,intermission:true};
}
export function inRange(tower,cell,point) {
  return distance(towerPoint(cell),point)<=towerStats(tower).range;
}

export function spawnOrder(plan) {
  const interval=plan.spawnInterval??.71;
  const batches=plan.columns.map((column,group)=>column.map((type,index)=>({type,group,at:.24+group*.17+index*interval})));
  return batches.flat().sort((a,b)=>a.at-b.at);
}

export function startBattle(state, plan) {
  const queue=spawnOrder(plan);
  const battle={hp:state.hp,healthScale:plan.healthScale??1,beltSpeed:BASE_BELT_SPEED*(plan.speedScale??1),
    clearGold:plan.clearGold??CLEAR_GOLD,time:0,queue,enemies:[],events:[],done:false,towers:[]};
  syncBattleTowers(battle,state.board);
  return battle;
}

export function syncBattleTowers(battle,board) {
  const active=new Map(battle.towers.map(tower=>[tower.cell,tower]));
  battle.towers=board.flatMap((tower,cell)=>{
    if(!tower)return [];
    const previous=active.get(cell);
    if(previous?.placement===tower)return [previous];
    return [{...tower,placement:tower,cell,origin:towerPoint(cell),range:towerStats(tower).range,cooldown:0,aim:null}];
  });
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
  if(battle.done) return 0;
  battle.time+=dt;
  battle.events=[];
  while(battle.queue.length && battle.queue[0].at<=battle.time){
    const unit=battle.queue.shift();
    const hp=enemyHealth(unit.type,battle.healthScale);
    battle.enemies.push({...unit,...roadPoint(0),progress:0,hp,maxHp:hp,slowed:0,burning:0,burnDps:0,hit:-1});
  }
  for(const unit of battle.enemies) {
    if(unit.burning>0){
      unit.hp-=unit.burnDps*Math.min(dt,unit.burning);
      unit.burning=Math.max(0,unit.burning-dt);
      if(unit.hp<=0)continue;
    }
    unit.slowed=Math.max(0,unit.slowed-dt);
    unit.progress+=dt*battle.beltSpeed*(unit.slowed>0?unit.slowFactor:1);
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
    tower.aim??=towerFacing(cell);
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
      const defense=ENEMIES[target.type].defense;
      const blocked=defense&&!pierce?damage*physical*(type==='arrow'?defense.arrow:defense.physical):0;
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
    }
    battle.events.push({kind:'shot',type,cell,aim:tower.aim,x:enemy.x,y:enemy.y,impact});
  }
  let defeated=0;
  battle.enemies=battle.enemies.filter(unit=>{
    if(unit.hp<=0){
      defeated++;
      return false;
    }
    if(unit.progress<ROAD_LENGTH) return true;
    if(battle.hp>0) {
      battle.hp--;
      battle.events.push({kind:'leak',x:unit.x,y:unit.y});
    }
    return false;
  });
  battle.done= battle.hp===0 || (!battle.queue.length && !battle.enemies.length);
  return defeated*DEFEAT_GOLD;
}
export function stageClearReward(wave) {
  return (wave+1)%STAGE_SIZE===0 ? 100*(wave+1)/STAGE_SIZE : 0;
}

export function finish(state,battle,total) {
  const hp=battle.hp;
  const outcome=hp===0?'loss':state.wave+1===total?'win':null;
  const wave=state.wave+Number(!outcome);
  const intermission=!outcome&&wave%STAGE_SIZE===0;
  const gold=state.gold+(battle.done&&hp>0?(battle.clearGold??CLEAR_GOLD)+stageClearReward(state.wave):0);
  const checkpoint=intermission?{wave,board:state.board,merges:state.merges,gold}:state.checkpoint;
  return {...state,hp:intermission?5:hp,outcome,wave,intermission,checkpoint,gold};
}
