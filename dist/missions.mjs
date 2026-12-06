export const MISSION_COOLDOWN_MS=5*60*1000;
export const MISSIONS=[
  ['매우 쉬움','뼈칼 고블린 족장',100,140,0,63,'#b8c578'],
  ['쉬움','가시숲 파수목',300,480,6,68,'#9dd37d'],
  ['보통','빙하의 미노타우로스',500,1250,12,70,'#9bdbea'],
  ['어려움','룬심장 골렘',1000,3200,22,72,'#eac58b'],
  ['매우 어려움','잿불 비룡',2000,7200,27,76,'#ff9d73'],
  ['헬','심연의 흑기사',3000,14500,40,76,'#ee785f'],
  ['악몽','별을 삼키는 용',5000,28000,50,80,'#d6aafb'],
  ['절망','프로스트 드래곤',8000,60000,100,100,'#8cdef8',{frost:65},'missions/8.svg'],
].map(([difficulty,name,gold,hp,defense,size,color,elementalResistancePct={},art],index)=>({
  id:'mission-'+(index+1),difficulty,name,gold,hp,defense,size,color,
  art:art??'missions/'+(index+1),role:'boss',gateDamage:3,elementalResistancePct,
}));

export const enemySpritePath=art=>'./art/'+art+(art.endsWith('.svg')?'':'.webp');

const byId=new Map(MISSIONS.map(mission=>[mission.id,mission]));
export const missionById=id=>byId.get(id);
export const activeMission=battle=>battle?.done?undefined:
  battle?.enemies.find(unit=>missionById(unit.type))?.type??
  battle?.queue.find(unit=>missionById(unit.type))?.type;

export const missionStageActive=(battle,nextWaveIn)=>Boolean(battle&&!battle.missionOnly||nextWaveIn!=null);

export function restoreMissionClears(saved,now=Date.now()) {
  const clears=saved.missionClears??{};
  if(Number.isFinite(saved.missionPlayTime))return clears;
  // Old saves used wall-clock timestamps. Carry their remaining cooldown into play time once.
  return Object.fromEntries(Object.entries(clears).map(([id,clearedAt])=>[
    id,Math.max(-MISSION_COOLDOWN_MS,Math.min(0,clearedAt-now)),
  ]));
}

export function missionStatus(state,id) {
  const index=MISSIONS.findIndex(mission=>mission.id===id);
  if(index<0)return {locked:true,remaining:0};
  const clears=state.missionClears??{};
  const previous=MISSIONS[index-1];
  const locked=Boolean(previous&&!Object.hasOwn(clears,previous.id));
  const remaining=Object.hasOwn(clears,id)?Math.max(0,clears[id]+MISSION_COOLDOWN_MS-state.missionPlayTime):0;
  return {locked,remaining};
}


export function advanceMissionClock(state,elapsedMs) {
  const previous=state.missionPlayTime;
  state.missionPlayTime+=elapsedMs;
  return MISSIONS.filter(({id})=>{
    const expiresAt=state.missionClears[id]+MISSION_COOLDOWN_MS;
    return previous<expiresAt&&state.missionPlayTime>=expiresAt;
  });
}
