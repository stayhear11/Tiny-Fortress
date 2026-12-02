import {CAMPAIGN,STAGE_SIZE,STAGE_WAVES} from './stages.mjs';

export const TOWERS = {
  bow: {mask:1, names:['석궁탑','중석궁','연노탑','공성 연노','요새 관통포'],
    assets:['bow'], damage:16, cooldown:.43, reach:2.12, color:'#80e0ae', description:'같은 열의 적 하나를 빠르게 공격'},
  cannon: {mask:2, names:['대포탑','중포대','곡사포대','중곡사포','공성 대포'],
    assets:['cannon'], damage:30, cooldown:1.34, reach:2.42, splash:1.03, color:'#ffbd6c', description:'착탄 지점 주변을 함께 공격'},
  frost: {mask:4, names:['냉기탑','서리탑','빙결탑','극지탑','영구동토탑'],
    assets:['frost'], damage:8, cooldown:.78, radius:1.33, slow:.54, color:'#7ad7ff', description:'주변의 적 모두를 감속'},
  bolt: {mask:3, names:['관통포','관통 쇠뇌','중관통 쇠뇌','공성 쇠뇌','철갑 관통포'],
    assets:['bow','cannon'], damage:22, cooldown:.86, reach:2.45, pierce:2, color:'#e9b872', description:'방패를 관통하며 같은 열의 적 최대 2명을 공격'},
  icebow: {mask:5, names:['빙궁','서리 석궁','빙결 연노','극지 연노','빙하 연노'],
    assets:['bow','frost'], damage:13, cooldown:.39, reach:1.98, slow:.66, color:'#84f0df', description:'적 하나를 빠르게 공격하고 감속'},
  mortar: {mask:6, names:['빙포','서리 박격포','빙결 박격포','극지 박격포','빙하 폭격포'],
    assets:['cannon','frost'], damage:21, cooldown:1.24, reach:2.26, splash:1.11, slow:.68, color:'#a6cfff', description:'착탄 지점 주변의 적에게 피해와 감속'},
  storm: {mask:7, names:['폭풍탑','돌풍탑','서리 폭풍탑','극지 폭풍탑','빙하 폭풍탑'],
    assets:['frost','bow','cannon'], damage:12, cooldown:.78, radius:1.53, slow:.63, color:'#d2b2ff', description:'여러 열의 가까운 적을 함께 공격하고 감속'},
};
export const BASE_TYPES=['bow','cannon','frost'];
export const MAX_TIER=5;
const TYPE_BY_MASK=Object.keys(TOWERS).sort((a,b)=>TOWERS[a].mask-TOWERS[b].mask);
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
export const title = tower => TOWERS[tower.type].names[tower.tier-1];
export const supportTower = (type,wave) => ({type,tier:wave.supportTier,rarity:wave.supportGrade});

export function fusionType(a,b) {
  return TYPE_BY_MASK[(TOWERS[a].mask|TOWERS[b].mask)-1];
}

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
  const {damage,cooldown}=TOWERS[tower.type];
  return {damage:damage*TIER_DAMAGE[tower.tier-1]*grade(tower.rarity).damage,cooldown:cooldown/(1+.06*growth(tower))};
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
  return FIRST_STAGE.map((entry,index)=>{
    const offset=next(4);
    const columns=entry.columns.map((_,i)=>[...entry.columns[(i+offset)%4]]);
    const offers=[...entry.offers];
    if(index>2) {
      const types=BASE_TYPES.filter(type=>type!==offers[0]);
      offers[1]=types[next(types.length)];
    }
    if(next(2)) offers.reverse();
    return {...entry,columns,offers};
  });
}
const newSeed = (mode,key) => mode==='daily' ? Number(key.replaceAll('-','')) : Math.floor(Math.random()*4294967296);

export function newGame(mode='campaign', key=dateKey()) {
  const board=Array(16).fill(null);
  if(mode==='drill') board[11]={type:'bow',tier:1,rarity:1};
  return {schema:3,mode,key,wave:0,hp:5,board,used:false,last:[],outcome:null,
    seed:newSeed(mode,key),merges:0,intermission:false,checkpoint:null};
}

function migrateBoard(board) {
  if(!Array.isArray(board)||board.length!==16) return null;
  const towers=board.map(t=>t&&{type:t.type,tier:t.tier??t.level,rarity:t.rarity??t.level});
  return towers.every(t=>t===null||(t&&Object.hasOwn(TOWERS,t.type)&&
    Number.isInteger(t.tier)&&t.tier>=1&&t.tier<=MAX_TIER&&
    Number.isInteger(t.rarity)&&t.rarity>=1&&t.rarity<=MAX_GRADE))?towers:null;
}

export function restoreGame(saved,mode,key) {
  const board=migrateBoard(saved?.board);
  if(!saved||saved.mode!==mode||!board||!Number.isInteger(saved.wave)||
    saved.wave<0||saved.wave>=wavesFor(mode,key).length||!Number.isInteger(saved.hp)||saved.hp<0||saved.hp>5) return newGame(mode,key);
  const last=Array.isArray(saved.last)?saved.last:[];
  const checkpointBoard=migrateBoard(saved.checkpoint?.board);
  const checkpoint=checkpointBoard?{...saved.checkpoint,board:checkpointBoard}:null;
  const migrated={...newGame(mode,key),...saved,schema:3,board,last,checkpoint};
  if(!saved.schema&&mode==='campaign'&&saved.outcome==='win'&&saved.wave===STAGE_SIZE-1) {
    return finish({...migrated,outcome:null},{lost:last,hp:saved.hp},CAMPAIGN.length);
  }
  return migrated;
}

export function canFuse(a,b) {
  return Boolean(a&&b&&a.tier===b.tier&&a.tier<MAX_TIER);
}

export function move(board,source,target,{support,roll=0}={}) {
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
    next[target]={type:fusionType(tower.type,occupied.type),tier:tower.tier+1,rarity:result.rarity};
  }
  return {board:next,merged};
}

export function retryGame(state) {
  if(state.mode!=='campaign'||!state.checkpoint||state.outcome!=='loss') return newGame(state.mode,state.key);
  const {wave,board,merges}=state.checkpoint;
  return {...state,wave,board,merges,used:false,hp:5,last:[],outcome:null,intermission:true};
}
export const towerY = cell => Math.floor(cell/4)+.66;
export function inRange(tower,cell,lane,y) {
  const dx=lane-cell%4, dy=y-towerY(cell);
  const {radius,reach,splash}=TOWERS[tower.type];
  const extra=growth(tower);
  if(radius) return Math.hypot(dx*1.15,dy)<=radius+.21*extra;
  return dx===0&&dy<=(splash?.26:.02)&&dy>=-(reach+.23*extra);
}
export function startBattle(state, plan) {
  const queue=plan.columns.flatMap((entries,lane)=>entries.map((type,index)=>({
    type,lane,at:.24+lane*.12+index*.71,
  }))).sort((a,b)=>a.at-b.at);
  return {hp:state.hp, healthScale:plan.healthScale??1, speedScale:plan.speedScale??1, time:0, queue, enemies:[], lost:[], events:[], done:false, defeated:0,
    towers:state.board.flatMap((tower,cell)=>tower?[{...tower,cell,cooldown:0}]:[])};
}
export function step(battle,dt) {
  if(battle.done) return;
  battle.time+=dt;
  battle.events=[];
  while(battle.queue.length && battle.queue[0].at<=battle.time){
    const unit=battle.queue.shift();
    const hp=Math.round(ENEMIES[unit.type].hp*battle.healthScale);
    battle.enemies.push({...unit,y:-.72,hp,maxHp:hp,slowed:0,hit:-1,resisted:0});
  }
  for(const unit of battle.enemies) {
    unit.slowed=Math.max(0,unit.slowed-dt);
    unit.y+=dt*ENEMIES[unit.type].speed*battle.speedScale*(unit.slowed>0?unit.slowFactor:1);
  }
  for(const tower of battle.towers) {
    tower.cooldown-=dt;
    if(tower.cooldown>0) continue;
    const {type,tier,cell}=tower;
    const targets=battle.enemies.filter(e=>e.hp>0&&inRange(tower,cell,e.lane,e.y)).sort((a,b)=>b.y-a.y);
    if(!targets.length) continue;
    const enemy=targets[0];
    const {damage,cooldown}=towerStats(tower);
    const {radius,pierce,splash,slow}=TOWERS[type];
    const extra=growth(tower);
    tower.cooldown=cooldown;
    const hits=radius?targets:pierce?targets.slice(0,pierce):splash?
      battle.enemies.filter(e=>e.hp>0&&Math.hypot((e.lane-enemy.lane)*1.15,e.y-enemy.y)<splash+.15*extra):[enemy];
    for(const target of hits) {
      const shielded=target.type==='shield'&&((type==='bow'&&tier===1)||type==='icebow');
      if(shielded) target.resisted+=damage*.68;
      target.hp-=damage*(shielded?.32:1);
      target.hit=battle.time;
      if(slow) {
        const factor=Math.max(.28,slow-.035*extra);
        target.slowFactor=target.slowed>0?Math.min(factor,target.slowFactor):factor;
        target.slowed=Math.max(target.slowed,1.2+.13*extra);
      }
      if(target.hp<=0) battle.defeated++;
    }
    battle.events.push({kind:'shot',type,cell,lane:enemy.lane,y:enemy.y});
  }
  battle.enemies=battle.enemies.filter(unit=>{
    if(unit.hp<=0) return false;
    if(unit.y<4.1) return true;
    if(battle.hp>0) {
      battle.hp--;
      const cause=unit.resisted>=unit.hp?'방패가 석궁 피해를 줄임':
        unit.hp<unit.maxHp?'남은 체력을 마무리하지 못함':'공격이 닿지 않음';
      battle.lost.push({lane:unit.lane,type:unit.type,cause,hp:Math.ceil(unit.hp)});
      battle.events.push({kind:'leak',lane:unit.lane,y:4.1});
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
  const checkpoint=intermission?{wave,board:state.board,merges:state.merges}:state.checkpoint;
  return {...state,last,hp:intermission?5:hp,outcome,wave,used:false,intermission,checkpoint};
}
