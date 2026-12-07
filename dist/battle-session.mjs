import {beltZoneSpan,restoreFlow} from './map.mjs?v=0.16.16';
import {enemyHealth,startBattle,startMissionBattle,towerPattern,restoreRollback} from './engine.mjs?v=0.16.16';
import {ENEMIES,ENEMY_SPAWN_INTERVAL,STAGE_SIZE,stageRoster} from './stages.mjs?v=0.16.16';

const legacySlots={foot:0,runner:1,shield:2,heavy:3,charger:1,captain:3};
const previousRosters=[
  ['cog','scarab','rivet','furnace','siege-ox'],
  ['sporeling','mantis','acorn','gem-spider','sundew'],
  ['dust','dune-lizard','jackal','sarcophagus','sphinx'],
  ['saber','wraith','muskox','ice-troll','wyvern'],
  ['slag','imp','magma-crab','obelisk','archdemon'],
];
for(const roster of previousRosters)roster.forEach((type,slot)=>{legacySlots[type]=slot;});

export function snapshotBattle(battle) {
  if(!battle)return null;
  const {hp,time,waveStartedAt,done,failure,missionOnly,queue,enemies,water,iceZones,flameZones,steamZones,storms,ascensionWaves,ascensionZones,towers,bossPhase,cardUses,cardKills,flow,beltTime,entryTime,shutdown,rollback,rollbackBeltTime,nextEnemyId}=battle;
  return {frostRules:2,hp,time,waveStartedAt,done,failure,missionOnly,queue,enemies,water,iceZones,flameZones,steamZones,storms,ascensionWaves,ascensionZones,bossPhase,cardUses,cardKills,flow,beltTime,entryTime,shutdown,rollback,rollbackBeltTime,nextEnemyId,towers:towers.map(({cell,aim,cooldown,volley,networkReady,heat,heatUntil,solarCharge})=>({cell,aim,cooldown,volley:volley??null,...Object.fromEntries(Object.entries({networkReady,heat,heatUntil,solarCharge}).filter(([,value])=>Number.isFinite(value)))}))};
}

export function restoreBattle(state,plan,snapshot) {
  if(!snapshot||state.outcome||!Number.isSafeInteger(snapshot.hp)||snapshot.hp<(snapshot.done?0:1)||
    !Number.isFinite(snapshot.time)||snapshot.time<0||!Array.isArray(snapshot.queue)||
    !Array.isArray(snapshot.enemies)||!Array.isArray(snapshot.towers))return null;
  if([...snapshot.queue,...snapshot.enemies].some(unit=>!unit||
    !Object.hasOwn(ENEMIES,unit.type)&&!Object.hasOwn(legacySlots,unit.type)))return null;

  const battle=snapshot.missionOnly===true?startMissionBattle(state):startBattle(state,plan);
  const {hp,time,towers,flow}=snapshot;
  const beltTime=snapshot.beltTime??time, entryTime=snapshot.entryTime??time;
  const shutdown=Math.min(7,Math.max(0,snapshot.shutdown??0));
  const activeFlow=restoreFlow(flow);
  let {queue,enemies,bossPhase}=snapshot;
  const preBossSave=!Object.hasOwn(snapshot,'bossPhase');
  if(preBossSave||[...queue,...enemies].some(({type})=>Object.hasOwn(legacySlots,type))){
    const roster=stageRoster(state.wave);
    const eliteUnlocked=state.wave%STAGE_SIZE>=4;
    const translate=type=>{
      if(Object.hasOwn(ENEMIES,type))return type;
      const slot=legacySlots[type];
      return roster[slot===3&&!eliteUnlocked?2:slot];
    };
    const nextSpawn=Math.max(time,queue[0]?.at??time);
    queue=queue.map((unit,index)=>({...unit,type:translate(unit.type),
      at:preBossSave?nextSpawn+index*ENEMY_SPAWN_INTERVAL:unit.at}));
    enemies=enemies.map(unit=>({...unit,type:translate(unit.type)}));
  }
  if(preBossSave)bossPhase=battle.bossPhase;
  // Keep the damage already dealt as a fraction of the current maximum HP.
  enemies=enemies.map(unit=>{
    if(unit.frozenUntil!==undefined){
      const {frozenUntil,held,...remaining}=unit;
      unit={...remaining,frostUntil:frozenUntil};
    }
    if(snapshot.frostRules!==2&&(unit.frostUntil||unit.frostStackUntil||unit.frostStacks)){
      const frozen=unit.frostUntil>time;
      const stacks=frozen?10:unit.frostStackUntil>time?(unit.frostStacks??0):0;
      unit={...unit,frostStacks:stacks,frostUntil:frozen?unit.frostUntil:0,
        frostStackUntil:frozen?unit.frostUntil:stacks?unit.frostStackUntil:0};
    }
    const maxHp=Math.max(1,Math.round(enemyHealth(unit.type,battle.modifiers)*(unit.weakened?.75:1)));
    if(unit.maxHp===maxHp)return unit;
    return {...unit,maxHp,hp:maxHp*unit.hp/unit.maxHp};
  });
  const positions=new Map(towers.filter(Boolean).map(tower=>[tower.cell,tower]));
  for(const tower of battle.towers){
    const previous=positions.get(tower.cell);
    if(!previous)continue;
    tower.aim=Number.isFinite(previous.aim)?previous.aim:null;
    if(Number.isFinite(previous.cooldown))tower.cooldown=previous.cooldown;
    for(const key of ['networkReady','heat','heatUntil','solarCharge'])if(Number.isFinite(previous[key]))tower[key]=previous[key];
    if(!previous.volley||tower.type==='bow-cannon'&&!previous.volley.rapid)continue;
    tower.volley={...previous.volley};
    const pattern=towerPattern(tower,battle.modifiers);
    if(pattern?.stream==='steam'&&!tower.volley.steamCadence){
      const volley=tower.volley;
      const elapsed=Math.max(0,time-volley.start);
      const spent=Math.min(pattern.shots,Math.floor(elapsed/pattern.spacing)+1);
      volley.steamCadence=1;
      volley.shots=pattern.shots-spent;
      volley.next=volley.start+spent*pattern.spacing;
      tower.cooldown=Math.max(0,pattern.cycle-elapsed);
    }
  }
  return {...battle,hp,time,waveStartedAt:snapshot.waveStartedAt??0,done:snapshot.done===true,failure:snapshot.failure??null,queue,enemies,water:(snapshot.water??[]).filter(beltZoneSpan),iceZones:(snapshot.iceZones??[]).filter(beltZoneSpan),flameZones:(snapshot.flameZones??[]).filter(beltZoneSpan),steamZones:(snapshot.steamZones??[]).filter(beltZoneSpan),storms:snapshot.storms??[],ascensionWaves:snapshot.ascensionWaves??[],ascensionZones:(snapshot.ascensionZones??[]).filter(zone=>zone.kind==='cloud'||beltZoneSpan(zone)),bossPhase,flow:activeFlow,beltTime,entryTime,shutdown,rollback:restoreRollback(snapshot.rollback),rollbackBeltTime:Number.isFinite(snapshot.rollbackBeltTime)?Math.max(0,snapshot.rollbackBeltTime):0,
    nextEnemyId:snapshot.nextEnemyId??Math.max(0,...enemies.map(unit=>(unit.id??-1)+1)),
    cardUses:snapshot.cardUses??battle.cardUses,cardKills:snapshot.cardKills??battle.cardKills};
}
