import {CAMPAIGN,STAGE_SIZE,STAGE_WAVES} from './stages.mjs';

export const TOWERS = {
  bow: {name:'석궁탑', asset:'bow', description:'같은 열 전방의 적을 빠르게 공격', color:'#80e0ae'},
  cannon: {name:'대포탑', asset:'cannon', description:'착탄 지점 주변의 적을 함께 공격', color:'#ffbd6c'},
  frost: {name:'냉기탑', asset:'frost', description:'주변의 적을 느리게 만들어 지원', color:'#7ad7ff'},
};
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
  {name:'레어',color:'#80caff',damage:1.72},
  {name:'유니크',color:'#d2a0ff',damage:2.56},
  {name:'레전드',color:'#ffca74',damage:3.63},
  {name:'신화',color:'#ff98b8',damage:5},
];
export const MAX_GRADE=GRADES.length;
export const BONUS_CHANCE=.08;
export const grade = level => GRADES[level-1];
export const title = t => t.type === 'bow' && t.level > 1 ? '중석궁' : TOWERS[t.type].name;

export function stageInfo(mode,wave,total=STAGE_SIZE) {
  if(mode!=='campaign') return {number:1,count:1,wave:wave+1,size:total};
  return {number:Math.floor(wave/STAGE_SIZE)+1,count:STAGE_WAVES.length,wave:wave%STAGE_SIZE+1,size:STAGE_SIZE};
}

export function towerStats(type,level) {
  const step=level-1;
  const baseDamage={bow:16,cannon:30,frost:8}[type];
  const baseCooldown={bow:.43,cannon:1.34,frost:.78}[type];
  return {damage:baseDamage*grade(level).damage,cooldown:baseCooldown/(1+.06*step)};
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
      const types=Object.keys(TOWERS).filter(type=>type!==offers[0]);
      offers[1]=types[next(types.length)];
    }
    if(next(2)) offers.reverse();
    return {columns,offers};
  });
}
const newSeed = (mode,key) => mode==='daily' ? Number(key.replaceAll('-','')) : Math.floor(Math.random()*4294967296);

export function newGame(mode='campaign', key=dateKey()) {
  const board=Array(16).fill(null);
  if(mode==='drill') board[11]={type:'bow',level:1};
  return {schema:2,mode,key,wave:0,hp:5,board,used:false,last:[],outcome:null,
    seed:newSeed(mode,key),merges:0,intermission:false,checkpoint:null};
}

function validBoard(board) {
  return Array.isArray(board)&&board.length===16&&board.every(t=>t===null||
    (t&&Object.hasOwn(TOWERS,t.type)&&Number.isInteger(t.level)&&t.level>=1&&t.level<=MAX_GRADE));
}

export function restoreGame(saved,mode,key) {
  if(!saved||saved.mode!==mode||!validBoard(saved.board)||!Number.isInteger(saved.wave)||
    saved.wave<0||saved.wave>=wavesFor(mode,key).length||!Number.isInteger(saved.hp)||saved.hp<0||saved.hp>5) return newGame(mode,key);
  const last=Array.isArray(saved.last)?saved.last:[];
  if(saved.schema===2) return {...saved,last};
  const migrated={...newGame(mode,key),...saved,schema:2,last};
  if(mode==='campaign'&&saved.outcome==='win'&&saved.wave===STAGE_SIZE-1) {
    return finish({...migrated,outcome:null},{lost:last,hp:saved.hp},CAMPAIGN.length);
  }
  return migrated;
}

export function move(board,source,target,{supportLevel=1,roll=1}={}) {
  const isPlaced=typeof source==='number';
  const tower=isPlaced?board[source]:{type:source,level:supportLevel};
  if(!tower||source===target) return null;
  const occupied=board[target];
  if(occupied&&!isPlaced) return null;
  const merged=Boolean(occupied&&tower.type===occupied.type&&tower.level===occupied.level&&tower.level<MAX_GRADE);
  const critical=merged&&tower.level+1<MAX_GRADE&&roll<BONUS_CHANCE;
  const next=board.slice();
  if(isPlaced) next[source]=merged?null:occupied;
  next[target]=merged?{type:tower.type,level:tower.level+1+Number(critical)}:tower;
  return {board:next,merged,critical};
}

export function retryGame(state) {
  if(state.mode!=='campaign'||!state.checkpoint||state.outcome!=='loss') return newGame(state.mode,state.key);
  const {wave,board,merges}=state.checkpoint;
  return {...state,wave,board,merges,used:false,hp:5,last:[],outcome:null,intermission:true};
}
export const towerY = cell => Math.floor(cell/4)+.66;
export function inRange(type,level,cell,lane,y) {
  const dx=lane-cell%4, dy=y-towerY(cell);
  if(type==='bow') return dx===0 && dy<=.02 && dy>=-(2.12+.23*(level-1));
  if(type==='cannon') return dx===0 && dy<=.26 && dy>=-(2.42+.25*(level-1));
  return Math.hypot(dx*1.15,dy)<=1.33+.21*(level-1);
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
    const {type,level,cell}=tower;
    const targets=battle.enemies.filter(e=>e.hp>0&&inRange(type,level,cell,e.lane,e.y)).sort((a,b)=>b.y-a.y);
    if(!targets.length) continue;
    const enemy=targets[0];
    const stats=towerStats(type,level);
    tower.cooldown=stats.cooldown;
    let hits=[enemy], damage=stats.damage;
    if(type==='bow') {
      if(enemy.type==='shield'&&level===1) {
        enemy.resisted+=damage*.68;
        damage*=.32;
      }
    } else if(type==='cannon') {
      hits=battle.enemies.filter(e=>e.hp>0&&Math.hypot((e.lane-enemy.lane)*1.15,e.y-enemy.y)<1.03+.15*(level-1));
    } else {
      hits=targets;
    }
    for(const target of hits) {
      target.hp-=damage;
      target.hit=battle.time;
      if(type==='frost') {
        const factor=.54-.035*(level-1);
        target.slowFactor=target.slowed>0?Math.min(factor,target.slowFactor):factor;
        target.slowed=Math.max(target.slowed,1.2+.13*(level-1));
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
