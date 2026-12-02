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
const wave = (offers, ...columns) => ({offers, columns:columns.map(c=>Array.from(c, letter=>({a:'foot',b:'shield',c:'runner'})[letter]))});
export const CAMPAIGN = [
  wave(['bow','cannon'],'aa','','',''),
  wave(['bow','cannon'],'b','','',''),
  wave(['cannon','bow'],'b','','','aaa'),
  wave(['frost','bow'],'','c','','aa'),
  wave(['cannon','frost'],'','acc','aa',''),
  wave(['bow','cannon'],'bb','','c','aa'),
  wave(['frost','bow'],'','b','ccc','ab'),
  wave(['bow','cannon'],'ba','aa','c','aaaa'),
  wave(['cannon','frost'],'aa','bb','ac','bbc'),
  wave(['bow','cannon'],'bab','ccc','abaa','aabba'),
];
const DRILL = [
  ...CAMPAIGN.slice(0,2),
  wave(['cannon','bow'],'b','','','aaa'),
];
export const MODES = {campaign:'10웨이브 도전',drill:'3웨이브 훈련',daily:'오늘의 요새'};
export const title = t => t.type === 'bow' && t.level > 1 ? '중석궁' : TOWERS[t.type].name;
export function dateKey(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
}
export function wavesFor(mode, key) {
  if(mode==='drill') return DRILL;
  if(mode!=='daily') return CAMPAIGN;
  let seed=Number(key.replaceAll('-',''))>>>0;
  const next = limit => {seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed / 4294967296 * limit);};
  return CAMPAIGN.map((entry,index)=>{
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
export function newGame(mode='campaign', key=dateKey()) {
  const board=Array(16).fill(null);
  if(mode==='drill') board[11]={type:'bow',level:1};
  return {mode,key,wave:0,hp:5,board,used:false,last:[],outcome:null};
}
export function move(board,source,target) {
  const tower=typeof source==='number'?board[source]:{type:source,level:1};
  if(!tower || source===target) return null;
  const occupied=board[target];
  if(occupied && (tower.type!==occupied.type||tower.level!==occupied.level||tower.level>=4)) return null;
  // A reinforcement takes an empty tile first. Once deployed, it can be merged.
  if(occupied && typeof source!=='number') return null;
  const result=board.slice();
  if(typeof source==='number') result[source]=null;
  result[target]=occupied?{type:tower.type,level:tower.level+1}:tower;
  return result;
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
  return {hp:state.hp, time:0, queue, enemies:[], lost:[], events:[], done:false, defeated:0,
    towers:state.board.flatMap((tower,cell)=>tower?[{...tower,cell,cooldown:0}]:[])};
}
export function step(battle,dt) {
  if(battle.done) return;
  battle.time+=dt;
  battle.events=[];
  while(battle.queue.length && battle.queue[0].at<=battle.time){
    const unit=battle.queue.shift();
    const {hp}=ENEMIES[unit.type];
    battle.enemies.push({...unit,y:-.72,hp,maxHp:hp,slowed:0,hit:-1,resisted:0});
  }
  for(const unit of battle.enemies) {
    unit.slowed=Math.max(0,unit.slowed-dt);
    unit.y+=dt*ENEMIES[unit.type].speed*(unit.slowed>0?.54:1);
  }
  for(const tower of battle.towers) {
    tower.cooldown-=dt;
    if(tower.cooldown>0) continue;
    const {type,level,cell}=tower;
    const targets=battle.enemies.filter(e=>e.hp>0&&inRange(type,level,cell,e.lane,e.y)).sort((a,b)=>b.y-a.y);
    if(!targets.length) continue;
    const enemy=targets[0];
    const scale=1.72**(level-1);
    let hits=[enemy], damage=16*scale;
    if(type==='bow') {
      tower.cooldown=.43;
      if(enemy.type==='shield'&&level===1) {
        enemy.resisted+=damage*.68;
        damage*=.32;
      }
    } else if(type==='cannon') {
      tower.cooldown=1.34;
      damage=30*scale;
      hits=battle.enemies.filter(e=>e.hp>0&&Math.hypot((e.lane-enemy.lane)*1.15,e.y-enemy.y)<1.03+.15*(level-1));
    } else {
      tower.cooldown=.78;
      damage=8*scale;
      hits=targets;
    }
    for(const target of hits) {
      target.hp-=damage;
      target.hit=battle.time;
      if(type==='frost') target.slowed=1.2;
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
  return {...state, last, hp, outcome, wave:state.wave+Number(!outcome), used:false};
}
