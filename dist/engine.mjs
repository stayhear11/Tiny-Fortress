import {activeMission,missionById,missionStageActive,missionStatus,restoreMissionClears} from './missions.mjs?v=0.16.16';
import {CARDS,TEMPORARY,cardEffects,expireCards,promoteTargets,rate,remaining,stageOffer,useCard} from './reward-cards.mjs?v=0.16.16';
import {MAP_SIZE,beltZoneSpan,iceBeltRates,FLOW_LINES,FLOW_DURATION,flowEntries,restoreFlow,moveOnBelt,ROAD_LENGTH,ENTRY_ARRIVAL_PROGRESS,ENTRY_PROTECTION_END,EXIT_PROTECTION_START,isAttackableProgress,distance,roadPoint,towerFacing,towerPoint} from './map.mjs?v=0.16.16';
import {BOSS_WARNING_SECONDS,CAMPAIGN,CLOSE_SPAWN_INTERVAL,ENEMIES,ENEMY_SPAWN_INTERVAL,STAGE_SIZE,STAGE_WAVES} from './stages.mjs?v=0.16.16';
export {ENEMIES} from './stages.mjs?v=0.16.16';

import {MAX_TIER,GRADE_FUSION_TIER,TOWERS,ELEMENT_TYPES,fusionBlueprint,evolutionBlueprint,materialKinds,fireFrostReaction,migratedType,restoreTower,title,towerPattern} from './towers.mjs?v=0.16.16';
export {MAX_TIER,GRADE_FUSION_TIER,TOWERS,ELEMENT_TYPES,fusionBlueprint,evolutionBlueprint,towerWeights,title,towerPattern} from './towers.mjs?v=0.16.16';

export const ARROW_PRICE=100;
export const MAX_BUILD_TIER=GRADE_FUSION_TIER;
const BUILD_UPGRADE_SALE_BONUS=5;
export const BUILD_UPGRADE_PRICES=Object.freeze({2:500,3:1000,4:2000,5:4000});
export const BUILD_TOWER=Object.freeze({type:'arrow',tier:1,rarity:1});
export const STARTING_GOLD=100;
export const GATE_MAX_HP=5;
export const CLEAR_GOLD=25;
export const SHOP_ITEMS={
  flow:{name:'흐름 제어',price:200},
  shutdown:{name:'셧다운',price:500},
  rollback:{name:'롤백',price:1000},
};
const SHUTDOWN_SECONDS=7;
export const ROLLBACK_SECONDS=10;
export const restoreRollback=value=>Number.isFinite(value)?Math.max(0,Math.min(ROLLBACK_SECONDS,value)):0;
export const advanceRollback=(value,dt)=>Math.max(0,restoreRollback(value)-dt-0)<1e-9?0:Math.max(0,restoreRollback(value)-dt);
export const rollbackMotionTime=(shutdown,rollback,dt)=>beltMotionTime(shutdown,Math.min(dt,restoreRollback(rollback)));

export function buySupply(state,item) {
  const entry=Object.hasOwn(SHOP_ITEMS,item)?SHOP_ITEMS[item]:null;
  if(!entry||state.outcome||state.cardOffer||state.gold<entry.price)return null;
  return {...state,gold:state.gold-entry.price,supplies:{...state.supplies,[item]:(state.supplies[item]??0)+1}};
}

// Integral over the remaining time: restart ramp, full stop, then slowing ramp.
function shutdownDistance(remaining) {
  if(remaining<=0)return remaining;
  const restart=Math.min(remaining,2);
  const slowing=Math.max(0,remaining-5);
  return restart-restart*restart/4+slowing*slowing/4;
}

export function beltMotionTime(shutdown,dt) {
  return shutdown>0?shutdownDistance(shutdown)-shutdownDistance(shutdown-dt):dt;
}

export function advanceShutdown(shutdown,dt) {
  return Math.max(0,shutdown-dt);
}

const SAVE_SCHEMA=6;
const PREVIOUS_CAMPAIGN_LAST_WAVE=49;
const baseInvestment=tower=>ARROW_PRICE*2**(tower.tier-1);
const invested=tower=>tower.invested??baseInvestment(tower);
function standardSalePercent(tower,state) {
  const base=50+20*(tower.rarity-1);
  const bonus=cardEffects(state??{}).sale;
  const cap=tower.invested===undefined?Math.max(100,base):100;
  return Math.max(0,Math.min(cap,base+(bonus??0)))+buildUpgradeSaleBonus(state);
}
export function salePercent(tower,state) {
  const normal=standardSalePercent(tower,state);
  return remaining(state??{},45)?Math.max(normal,100):normal;
}
export const salePrice=(tower,state)=>Math.floor(invested(tower)*salePercent(tower,state)/100);
export const buildTier=state=>Number.isInteger(state?.buildTier)&&state.buildTier>=1&&state.buildTier<=MAX_BUILD_TIER?state.buildTier:1;
export const buildUpgradeSaleBonus=state=>(buildTier(state)-1)*BUILD_UPGRADE_SALE_BONUS;
export function buildUpgrade(state) {
  const tier=buildTier(state)+1;
  return tier<=MAX_BUILD_TIER?{tier,price:BUILD_UPGRADE_PRICES[tier]}:null;
}
export function buyBuildUpgrade(state) {
  const upgrade=buildUpgrade(state);
  if(!upgrade||state.outcome||state.cardOffer||state.gold<upgrade.price)return null;
  return {...state,buildTier:upgrade.tier,gold:state.gold-upgrade.price};
}
export const baseBuildPrice=state=>baseInvestment({tier:buildTier(state)});
export const buildPrice=(state,count=1)=>Math.max(0,count-remaining(state,43))*
  Math.ceil(baseBuildPrice(state)*rate(cardEffects(state).build));

export function sellTower(state,index) {
  const tower=state.board[index];
  if(!tower||state.outcome||state.cardOffer) return null;
  const board=state.board.slice();
  board[index]=null;
  const next={...state,board,gold:state.gold+salePrice(tower,state)};
  if(standardSalePercent(tower,state)<100&&invested(tower)>0)useCard(next,45);
  return next;
}

export function buildTower(state,index) {
  if(!Number.isInteger(index)||state.board[index]!==null||state.outcome||state.cardOffer)return null;
  const cost=buildPrice(state);
  if(state.gold<cost)return null;
  const tier=buildTier(state);
  const builds=state.builds??0;
  const board=state.board.slice();
  const roll=mergeRoll(state.seed^0x7f4a7c15,builds);
  const ingredient=slot=>({type:ELEMENT_TYPES[Math.floor(mergeRoll(state.seed^0x5e2d58a9,builds*(tier===5?8:4)+slot)*ELEMENT_TYPES.length)],tier:2,rarity:2});
  const uniquePair=slot=>fuseTowers([ingredient(slot),ingredient(slot+1)],0,1,{roll:.75})[1];
  let tower;
  if(tier===1)tower={...BUILD_TOWER};
  else if(tier===2)tower={type:ELEMENT_TYPES[Math.floor(mergeRoll(state.seed^0x5e2d58a9,builds)*ELEMENT_TYPES.length)],tier,rarity:rollFusionGrade(1,1,roll)};
  else if(tier===3)tower=fuseTowers([ingredient(0),ingredient(1)],0,1,{roll})[1];
  else if(tier===4)tower=fuseTowers([uniquePair(0),uniquePair(2)],0,1,{roll})[1];
  else {
    // Generate eight random tier-two ancestors through the normal fusion tree.
    // Direct tier-five construction has its own final grade odds (30% unique, 70% legend).
    const uniqueTierFour=slot=>fuseTowers([uniquePair(slot),uniquePair(slot+2)],0,1,{roll:0})[1];
    tower=fuseTowers([uniqueTierFour(0),uniqueTierFour(4)],0,1,{roll:0})[1];
    tower.rarity=roll<.30?3:4;
  }
  board[index]={...tower,...(cost!==baseBuildPrice(state)?{invested:cost}:{})};
  const next={...state,board,gold:state.gold-cost,builds:builds+Number(tier>1)};
  useCard(next,43);
  return next;
}
export const enemyDefense=(type,{armor=0,armorRate=0}={})=>Math.max(0,ENEMIES[type].defense*rate(armorRate)+armor);
export const enemyHealth=(type,effects={})=>Math.max(1,Math.round(ENEMIES[type].hp*rate(effects.hp)));
const goldPayout=(base,percent=0)=>Math.floor(base*Math.max(10,100+percent)/100);
export const enemyGold=(type,effects={},multiplier=1)=>goldPayout(ENEMIES[type].gold*multiplier,effects.killGold);
const BASE_BELT_SPEED=1.6225;
export const conveyorSpeed=effects=>BASE_BELT_SPEED*rate(effects.belt);
export const GRADES = [
  {name:'일반',color:'#fff',damage:1},
  {name:'레어',color:'#8df39c',damage:1.25},
  {name:'유니크',color:'#ffeb75',damage:1.50},
  {name:'레전드',color:'#ffad63',damage:1.75},
  {name:'신화',color:'#ff7777',damage:2.00},
];
export const MAX_GRADE=GRADES.length;
// Rows are grade gaps. Each pair is [grade change, probability percentage].
export const FUSION_ODDS=[
  [[0,50],[1,50]],
  [[0,45],[-1,15],[-2,5],[1,35]],
  [[0,40],[-1,25],[-2,15],[1,20]],
  [[0,35],[-1,35],[-2,25],[1,5]],
];
export const grade = rarity => GRADES[rarity-1];

export function fusionOutcomes(a,b,upgradeOnly=false) {
  const high=Math.max(a,b);
  const row=FUSION_ODDS[Math.min(Math.abs(a-b),FUSION_ODDS.length-1)];
  return row.map(([change,percent])=>({rarity:Math.max(1,Math.min(MAX_GRADE,high+(upgradeOnly?Math.max(0,change):change))),percent}));
}

function rollFusionGrade(a,b,roll,upgradeOnly) {
  const outcomes=fusionOutcomes(a,b,upgradeOnly);
  let remaining=roll*100;
  const result=outcomes.find(({percent})=>{remaining-=percent;return remaining<0;})??outcomes.at(-1);
  return result.rarity;
}

export function stageInfo(wave) {
  return {number:Math.floor(wave/STAGE_SIZE)+1,count:STAGE_WAVES.length,wave:wave%STAGE_SIZE+1,size:STAGE_SIZE};
}

const AREA_RADIUS_MULTIPLIER=1.2;
const TURRET_TURN_SPEED=5.5;
const STREAM_TURN_SPEED=3.5;
const STEAM_TURN_SPEED=STREAM_TURN_SPEED/2;
const STREAM_REACH_SPEED=4;
const TIER_DAMAGE=[1,1.416,1.944,2.624,3.44,5.7];
const LIGHTNING_CHAINS=[
  {limit:2,range:.942},{limit:3,range:1.25},{limit:3,range:1.43},{limit:4,range:1.60},
  {limit:4,range:1.68},{limit:4,range:1.77},{limit:4,range:1.85},{limit:5,range:1.93},
];
const growth = tower => tower.tier-1+.35*(tower.rarity-1);

const TOWER_RANGE_MULTIPLIER = {3:1.10,4:1.15,5:1.20};

function weaponZoneRadius(tower,elementalRadius,bowRadius) {
  const [primary]=TOWERS[tower.type].properties??[tower.type];
  if(primary==='bow')return bowRadius;
  if(primary==='cannon')return 2*bowRadius;
  return elementalRadius;
}

function waterZoneRadius(tower) {
  const {reaction,special}=TOWERS[tower.type];
  if(special==='tsunami')return 1.15;
  if(reaction!=='water'&&special!=='hydro'&&special!=='mine')return 0;
  const levels=(tower.tier??MAX_TIER)-3;
  return weaponZoneRadius(tower,.30+.30*levels,.30+.15*levels);
}

export function towerStats(tower,effects={}) {
  const {damage,cooldown,radius,reach,chain,frost,splash,reaction}=TOWERS[tower.type];
  const extra=growth(tower);
  const gradeBonus=tower.rarity===1?effects.basicDamage:tower.rarity>=3?effects.eliteDamage:0;
  const baseDamage=damage*TIER_DAMAGE[tower.tier-1]*grade(tower.rarity).damage*rate((effects.damage??0)+(gradeBonus??0));
  const baseInterval=cooldown/(1+.06*extra)*rate(effects.interval);
  const pattern=towerPattern(tower,effects);
  const targetingBase=radius&&!pattern?.radius?radius*AREA_RADIUS_MULTIPLIER:radius??reach;
  const materials=(chain||frost)&&tower.tier>=2?materialKinds(tower):[];
  const chainMaterials=chain?materials.filter(type=>type==='lightning').length:0;
  const frostPerHit=frost?0.75*materials.filter(type=>type==='frost').length:0;
  const chainStats=LIGHTNING_CHAINS[chainMaterials-1];
  const chainLimit=chainStats?chainStats.limit+(chainMaterials>1?(effects.chain??0):0):0;
  const range=Math.max(.1,targetingBase+.10*(tower.tier-1)+.025*(tower.rarity-1)+(effects.range??0))*(TOWER_RANGE_MULTIPLIER[tower.tier]??1);
  const blast=pattern?.finishingBlast??(splash?splash+.15*extra:0);
  return {damage:pattern?baseDamage*(pattern.damageCycle??pattern.cycle)/(pattern.shots*baseInterval):baseDamage,
    cooldown:pattern?.cycle??baseInterval,pattern,chainMaterials,chainLimit,frostPerHit,chainRange:chainStats?.range??0,range,
    areaRadius:pattern?.radius??(radius?range:0),
    splashRadius:pattern?.radius?0:blast*AREA_RADIUS_MULTIPLIER*rate(effects.splash),
    stormRadius:reaction==='storm'?(.64+(tower.tier-3)*.12)*AREA_RADIUS_MULTIPLIER:0,
    waterRadius:waterZoneRadius(tower)};
}

export function mergeRoll(seed, count) {
  // Derive each roll from its turn so reloading preserves the sequence.
  let roll=(seed+Math.imul(count+1,0x9e3779b9))>>>0;
  roll=Math.imul(roll^(roll>>>16),0x21f0aaad);
  roll=Math.imul(roll^(roll>>>15),0x735a2d97);
  return ((roll^(roll>>>15))>>>0)/4294967296;
}

export function newGame() {
  return {schema:SAVE_SCHEMA,mode:'campaign',wave:0,hp:GATE_MAX_HP,board:Array(16).fill(null),gold:STARTING_GOLD,outcome:null,failure:null,
    seed:Math.floor(Math.random()*4294967296),merges:0,builds:0,buildTier:1,intermission:false,checkpoint:null,maxHp:GATE_MAX_HP,cards:[],shownCards:[],cardUses:{},cardOffer:null,cardKills:0,missionClears:{},missionPlayTime:0,supplies:{},flow:null,shutdown:0,rollback:0};
}

export function migrateBoard(board) {
  if(!Array.isArray(board)||board.length!==16) return null;
  const towers=board.map(t=>{
    if(!t)return t;
    const tier=t.tier??t.level;
    const type=migratedType(t.type,tier);
    const tower={type,tier,rarity:t.rarity??t.level};
    if(Number.isSafeInteger(t.invested)&&t.invested>=0)tower.invested=t.invested;
    for(const key of ['weights','materials','legacyKinds','fusionKinds'])if(t[key]!==undefined)tower[key]=t[key];
    return restoreTower(tower)??false;
  });
  return towers.every(t=>t===null||(t&&Number.isInteger(t.rarity)&&t.rarity>=1&&t.rarity<=MAX_GRADE))?towers:null;
}

// Preserve previously earned access for legacy saves only.
function legacyBuildTier(saved) {
  return Object.hasOwn(saved,'buildTier')?buildTier(saved):saved.wave>=5*STAGE_SIZE?2:1;
}
export function restoreGame(saved) {
  const board=migrateBoard(saved?.board);
  if(!saved||saved.mode!=='campaign'||!board||!Number.isInteger(saved.wave)||
    saved.wave<0||saved.wave>=CAMPAIGN.length||!Number.isSafeInteger(saved.hp)||saved.hp<0) return newGame();
  const {last:_oldReport,openingOfferRandomized:_oldOpeningOffer,flowCharges:_freeFlow,flowRefillWave:_freeFlowWave,goldRemainder:_oldGoldRemainder,...progress}=saved;
  const checkpointBoard=migrateBoard(saved.checkpoint?.board);
  const legacyGrant=(saved.schema??0)<SAVE_SCHEMA?STARTING_GOLD:0;
  const balance=value=>(Number.isSafeInteger(value)&&value>=0?value:0)+legacyGrant;
  const gold=balance(saved.gold);
  const restoredCheckpoint=checkpointBoard?{...saved.checkpoint,board:checkpointBoard,maxHp:GATE_MAX_HP,flow:restoreFlow(saved.checkpoint.flow),rollback:restoreRollback(saved.checkpoint.rollback),gold:balance(saved.checkpoint.gold),builds:saved.checkpoint.builds??0,buildTier:legacyBuildTier(saved.checkpoint)}:null;
  if(restoredCheckpoint){delete restoredCheckpoint.goldRemainder;delete restoredCheckpoint.buildUnlockPending;}
  const migrated={...newGame(),...progress,schema:SAVE_SCHEMA,board,checkpoint:restoredCheckpoint,gold,buildTier:legacyBuildTier(saved),maxHp:GATE_MAX_HP,flow:restoreFlow(saved.flow),rollback:restoreRollback(saved.rollback),
    missionPlayTime:Number.isFinite(saved.missionPlayTime)?saved.missionPlayTime:0,
    missionClears:restoreMissionClears(saved)};
  delete migrated.buildUnlockPending;
  if(migrated.wave===0&&migrated.cardOffer){
    // A pending test offer should no longer block the first launch.
    migrated.shownCards=migrated.shownCards.filter(id=>!migrated.cardOffer.includes(id));
    migrated.cardOffer=null;
  }
  const previousVictory=saved.outcome==='win'&&(
    saved.wave===99||saved.wave===PREVIOUS_CAMPAIGN_LAST_WAVE||(!saved.schema&&saved.wave===STAGE_SIZE-1));
  if(previousVictory) {
    const continued=finish({...migrated,outcome:null},{hp:saved.hp},CAMPAIGN.length);
    // Stage 10 was previously final: preserve its paid gold and offer the new intermission reward once.
    if(saved.wave===99&&continued.intermission&&!continued.cardOffer){
      const stage=10;
      continued.cardOffer=stageOffer(continued,stage,slot=>mergeRoll(continued.seed^0x2b8b4567,stage*3+slot),MAX_GRADE);
      continued.shownCards=[...new Set([...(continued.shownCards??[]),...continued.cardOffer])];
      continued.checkpoint=checkpoint(continued);
    }
    return continued;
  }
  return migrated;
}

export function canFuse(a,b) {
  return Boolean(a&&b&&a.tier===b.tier&&a.tier>=1&&a.tier<=MAX_TIER);
}

export const fusionTier=tier=>tier>=GRADE_FUSION_TIER?tier:tier+1;

export function fuseTowers(board,source,target,{roll=0,typeRoll=0,evolve=false}={}) {
  if(!Number.isInteger(source)||!Number.isInteger(target)||source===target) return null;
  const tower=board[source], occupied=board[target];
  if(!canFuse(tower,occupied)) return null;
  const evolution=evolve?evolutionBlueprint(tower,occupied):null;
  if(evolve&&!evolution)return null;
  const upgradeOnly=tower.tier>=GRADE_FUSION_TIER&&!evolve;
  const rarity=rollFusionGrade(tower.rarity,occupied.rarity,roll,upgradeOnly||evolve);
  const {types,fusionKinds}=evolution?{types:[evolution.type],fusionKinds:evolution.fusionKinds}:fusionBlueprint(tower,occupied);
  const fused={type:types[Math.floor(typeRoll*types.length)],tier:evolve?MAX_TIER:fusionTier(tower.tier),rarity};
  if(upgradeOnly||evolve)fused.fusionKinds=fusionKinds;
  else fused.materials=[occupied,tower];
  if(tower.invested!==undefined||occupied.invested!==undefined){
    const paid=invested(tower)+invested(occupied);
    fused.invested=upgradeOnly?Math.min(baseInvestment(fused),paid):paid;
  }
  const next=board.slice();
  next[source]=null;
  next[target]=fused;
  return next;
}

export function retryGame(state) {
  if(!state.checkpoint&&state.outcome==='loss')return {...newGame(),missionClears:state.missionClears,missionPlayTime:state.missionPlayTime};
  if(!state.checkpoint||state.outcome!=='loss') return newGame();
  return {...state,...state.checkpoint,hp:state.checkpoint.hp??GATE_MAX_HP,maxHp:GATE_MAX_HP,
    supplies:state.checkpoint.supplies??{},flow:null,shutdown:0,rollback:0,
    outcome:null,failure:null,intermission:true};
}
export function inRange(tower,cell,point,effects) {
  return distance(towerPoint(cell),point)<=towerStats(tower,effects).range;
}

export function spawnOrder(plan,effects={}) {
  const progress=plan.openingWave?ENTRY_ARRIVAL_PROGRESS:0;
  const spawnRate=rate(effects.spawn);
  const closeSpawns=new Set(plan.closeSpawns);
  let at=plan.openingWave?1:.24;
  return plan.columns.flat().map((type,index)=>{
    if(index>0)at+=(closeSpawns.has(index)?CLOSE_SPAWN_INTERVAL:ENEMY_SPAWN_INTERVAL)*spawnRate;
    return {type,at,progress};
  });
}

export function activateFlow(state,battle,line) {
  if(!battle||battle.done||!state.supplies.flow||!Object.hasOwn(FLOW_LINES,line))return false;
  state.supplies={...state.supplies,flow:state.supplies.flow-1};
  battle.flow=[...flowEntries(battle.flow).filter(active=>active.line!==line),{line,remaining:FLOW_DURATION}];
  return true;
}

export function activateShutdown(state,battle) {
  if(!battle||battle.done||battle.shutdown>0||!state.supplies.shutdown)return false;
  state.supplies={...state.supplies,shutdown:state.supplies.shutdown-1};
  battle.shutdown=SHUTDOWN_SECONDS;
  return true;
}

export function activateRollback(state,battle) {
  if(!battle||battle.done||battle.rollback>0||!state.supplies.rollback)return false;
  state.supplies={...state.supplies,rollback:state.supplies.rollback-1};
  battle.rollback=ROLLBACK_SECONDS;
  return true;
}

export function advanceFlow(flow,dt) {
  const active=flowEntries(flow).map(({line,remaining})=>({line,remaining:remaining-dt}))
    .filter(({remaining})=>remaining>1e-9);
  return active.length?active:null;
}

export function startBattle(state,plan,missionBattle=null) {
  const bossType=plan.boss??null;
  const modifiers=cardEffects(state);
  const battle={hp:state.hp,beltSpeed:conveyorSpeed(modifiers),clearGold:plan.clearGold??CLEAR_GOLD,time:0,waveStartedAt:0,
    queue:spawnOrder(plan,modifiers),enemies:[],water:[],iceZones:[],flameZones:[],steamZones:[],storms:[],ascensionWaves:[],ascensionZones:[],events:[],nextEnemyId:0,done:false,towers:[],bossType,modifiers,flow:restoreFlow(state.flow),shutdown:state.shutdown??0,rollback:restoreRollback(state.rollback),rollbackBeltTime:0,beltTime:0,entryTime:0,
    cardUses:state.cardUses??{},cardKills:state.cardKills??0,
    bossPhase:bossType?'escort':null,failure:null};
  syncBattleTowers(battle,state.board);
  if(!missionBattle)return battle;
  const {time,entryTime,beltTime,rollbackBeltTime,enemies,nextEnemyId,water,iceZones,flameZones,steamZones,storms,ascensionWaves,ascensionZones}=missionBattle;
  const queue=[...missionBattle.queue,...battle.queue.map(unit=>({...unit,at:unit.at+entryTime}))]
    .sort((a,b)=>a.at-b.at);
  return {...battle,time,waveStartedAt:time,entryTime,beltTime,rollbackBeltTime,hp:missionBattle.hp,queue,enemies,
    nextEnemyId,water,iceZones,flameZones,steamZones,storms,ascensionWaves,ascensionZones,
    flow:missionBattle.flow,shutdown:missionBattle.shutdown,rollback:missionBattle.rollback};
}

const missionPlan={columns:[],openingWave:true,clearGold:0};

export function startMissionBattle(state) {
  return {...startBattle(state,missionPlan),missionOnly:true};
}

export function launchMission(state,battle,id,nextWaveIn=null) {
  const {locked,remaining}=missionStatus(state,id);
  if(!missionStageActive(battle,nextWaveIn)||locked||remaining||state.outcome||state.cardOffer||battle?.done||activeMission(battle))return null;
  const next=battle??startMissionBattle(state);
  next.queue.push({type:id,at:next.entryTime+1,progress:ENTRY_ARRIVAL_PROGRESS});
  next.queue.sort((a,b)=>a.at-b.at);
  return next;
}

export function carryMissionBattle(state,battle){
  const queue=battle.queue.filter(unit=>missionById(unit.type));
  const enemies=battle.enemies.filter(unit=>missionById(unit.type));
  if(state.outcome||!queue.length&&!enemies.length)return null;
  return {...battle,missionOnly:true,done:false,hp:state.hp,clearGold:0,queue,enemies,
    bossType:null,bossPhase:null,events:[],cardUses:state.cardUses,cardKills:state.cardKills,
    flow:state.flow,shutdown:state.shutdown,rollback:state.rollback};
}

export function finishMissionBattle(state,battle) {
  return {...state,hp:battle.hp,outcome:battle.hp===0?'loss':null,failure:null,
    cardOffer:battle.hp===0?null:state.cardOffer,
    cardUses:battle.cardUses,cardKills:battle.cardKills,flow:battle.flow,shutdown:battle.shutdown,rollback:restoreRollback(battle.rollback)};
}

export function syncBattleTowers(battle,board) {
  const active=new Map(battle.towers.map(tower=>[tower.cell,tower]));
  battle.towers=board.flatMap((tower,cell)=>{
    if(!tower)return [];
    const previous=active.get(cell);
    if(previous?.placement===tower)return [previous];
    return [{...tower,placement:tower,cell,origin:towerPoint(cell),range:towerStats(tower,battle.modifiers).range,cooldown:0,aim:null}];
  });
  battle.elementalNetworks=elementalNetworks(battle.towers);
}

function attackElements(tower) {
  const profile=TOWERS[tower.type];
  const {properties,reaction,resistance}=TOWERS[profile.baseType]??profile;
  if(reaction==='water'||reaction==='steam')return [];
  return resistance??properties??[tower.type];
}

const networkElements=new Set(['lightning','flame','frost']);

function mainNetworkElement(tower){
  const profile=TOWERS[tower.type];
  const base=TOWERS[profile.baseType]??profile;
  const main=base.reaction??base.properties?.find(element=>networkElements.has(element))??tower.type;
  return networkElements.has(main)?main:null;
}

export function elementalLinks(board) {
  const elements=board.map(tower=>tower?mainNetworkElement(tower):null);
  const links=[];
  elements.forEach((element,cell)=>{
    if(!element)return;
    if(cell%MAP_SIZE<MAP_SIZE-1&&elements[cell+1]===element){
      links.push({element,from:cell,to:cell+1});
    }
    if(elements[cell+MAP_SIZE]===element){
      links.push({element,from:cell,to:cell+MAP_SIZE});
    }
  });
  return links;
}

function elementalNetworks(towers,blockedCells) {
  const active=towers.filter(tower=>!blockedCells?.has(tower.cell));
  const board=Array(MAP_SIZE**2).fill(null);
  for(const tower of active)board[tower.cell]=tower;
  const lightning=new Map(active.map(({cell})=>[cell,[cell]]));
  const flame=new Map(),frost=new Map();
  for(const {from,to,element} of elementalLinks(board)){
    if(element!=='lightning'){
      const neighbors=element==='flame'?flame:frost;
      neighbors.set(from,(neighbors.get(from)??0)+1);
      neighbors.set(to,(neighbors.get(to)??0)+1);
    }else if(lightning.get(from)!==lightning.get(to)){
      const joined=[...lightning.get(from),...lightning.get(to)];
      for(const cell of joined)lightning.set(cell,joined);
    }
  }
  return {lightning,flame,frost};
}

function lightningNeighbors(networks,cell) {
  return (networks.lightning.get(cell)?.length??1)-1;
}

function attackTargets(enemies,targets,profile,splashRadius,chainLimit,chainRange) {
  const first=targets[0];
  const hits=new Set(profile.radius?targets:[first]);
  const chain=[];
  if(splashRadius){
    for(const enemy of enemies) if(distance(enemy,first)<=splashRadius) hits.add(enemy);
  }
  let last=first;
  for(let index=1;index<chainLimit;index++){
    let next;
    let closest=Infinity;
    for(const enemy of enemies){
      if(hits.has(enemy))continue;
      const gap=distance(enemy,last);
      if(gap<=chainRange&&gap<closest){
        closest=gap;
        next=enemy;
      }
    }
    if(!next)break;
    hits.add(next);
    chain.push(next);
    last=next;
  }
  return {hits,chain};
}

function damageAt(unit,cell,hitDamage,profile,modifiers,time) {
  const atGate=unit.progress>=ROAD_LENGTH-3;
  const nearEntry=unit.progress<=ENTRY_PROTECTION_END+3;
  let damage=hitDamage*rate(
    (profile.splash||profile.radius?modifiers.areaDamage??0:0)+
    ((atGate?modifiers.gateDamage:modifiers.beforeGate)??0)+
    ((nearEntry?modifiers.entryDamage:modifiers.afterEntry)??0),
  );
  if(modifiers.firstHit&&!unit.firstHits?.includes(cell)){
    (unit.firstHits??=[]).push(cell);
    damage*=rate(modifiers.firstHit);
  }
  if(modifiers.crossfire&&!unit.crossfireDone){
    const shots=Object.fromEntries(Object.entries(unit.crossfireHits??{}).filter(([,at])=>time-at<=1));
    shots[cell]=time;
    unit.crossfireHits=shots;
    if(Object.keys(shots).length>=3){
      damage*=rate(modifiers.crossfire);
      unit.crossfireDone=true;
    }
  }
  if(modifiers.flame&&profile.burn){
    const previous=unit.flameHits?.[cell];
    const timeSinceLast=previous?time-previous.last:Infinity;
    const start=timeSinceLast<=1.3?previous.start:time;
    (unit.flameHits??={})[cell]={start,last:time};
    if(time-start>=1)damage*=rate(modifiers.flame);
  }
  return damage*((unit.exposureUntil??0)>time?1+(unit.exposure??0):1);
}
function armorAfterDebuffs(unit,modifiers,time){
  const cut=(unit.cutUntil??0)>time?(unit.cutArmor??0):0;
  const heat=(unit.plasmaHeatUntil??0)>time?(ascBoss(unit)?.10:.20):0;
  return enemyDefense(unit.type,modifiers)*(1-(unit.armorBreak??0))*(1-cut)*(1-heat);
}
function magicResistance(enemy,elements,time=Infinity) {
  const resistances=ENEMIES[enemy.type].elementalResistancePct;
  const reduction=Math.max((enemy.empUntil??0)>time?(enemy.empReduction??0):0,(enemy.cutUntil??0)>time?(enemy.cutResistance??0):0);
  const wet=(enemy.wetUntil??0)>time;
  return elements.reduce((sum,type)=>{
    const resistance=Math.max(-30,(resistances[type]??0)-reduction);
    return sum+resistance-(wet&&type==='lightning'?(100-resistance)*.25:0);
  },0)/(100*Math.max(1,elements.length));
}

function elementalStrike(battle,enemies,zone) {
  const impact=[];
  for(const enemy of enemies){
    if(enemy.hp<=0)continue;
    const dealt=zone.damage*(1-magicResistance(enemy,zone.elements,battle.time))*((enemy.exposureUntil??0)>battle.time?1+(enemy.exposure??0):1);
    enemy.hp-=frostHit(battle,enemy,zone.frostAttack,dealt);
    enemy.hit=battle.time;
    impact.push({x:enemy.x,y:enemy.y,progress:enemy.progress});
  }
  battle.events.push({kind:'elemental',reaction:zone.reaction,x:zone.x,y:zone.y,radius:zone.radius,impact});
}

const isInSpan=(unit,span)=>unit.progress>=span.left&&unit.progress<=span.right;

function zoneFromSpan(zone,left,right) {
  return {...zone,progress:(left+right)/2,radius:(right-left)/2};
}

function subtractSpan(zone,span,left,right) {
  const portions=[];
  if(left-span.left>1e-6)portions.push(zoneFromSpan(zone,span.left,left));
  if(span.right-right>1e-6)portions.push(zoneFromSpan(zone,right,span.right));
  return portions;
}

const WATER_DEPTH=.65;
const WATER_RECHARGE=.65;
const MELTWATER_DELAY=.25;

function overlapSpan(a,b){
  if(!a||!b||a.segment!==b.segment)return null;
  const left=Math.max(a.left,b.left),right=Math.min(a.right,b.right);
  return right-left>1e-6?{left,right,segment:a.segment}:null;
}

function placeWater(battle,progress,radius,remaining,source) {
  const span=beltZoneSpan({progress,radius});
  if(!span)return;
  const {segment}=span;
  const near=battle.water.find(patch=>{
    const sameSource=patch.source===source||(patch.source===undefined&&patch.boilAfter===undefined);
    return sameSource&&beltZoneSpan(patch)?.segment===segment&&Math.abs(patch.progress-progress)<radius*.55;
  });
  if(near){
    near.radius=Math.max(near.radius,radius);
    near.remaining=Math.max(near.remaining,remaining);
    near.depth=WATER_DEPTH;
    near.source=source;
  }else battle.water.push({progress,radius,remaining,segment,source,depth:WATER_DEPTH});
  resolveHeat(battle);
}

function placeSteam(battle,segment,left,right,dps,frostReaction) {
  battle.steamZones.push(zoneFromSpan({segment,remaining:2.4,dps,frostReaction},left,right));
}

// Each intersection spends the available heat and water. The surviving parts can react again.
function heatWater(battle,flame,water) {
  const fireParts=[flame];
  const waterParts=[];
  for(const patch of water){
    const wetParts=[patch];
    for(const wetPart of wetParts){
      const wet=beltZoneSpan(wetPart);
      const i=(wetPart.boilAfter??0)<=battle.time?
        fireParts.findIndex(part=>overlapSpan(beltZoneSpan(part),wet)):-1;
      if(i<0){waterParts.push(wetPart);continue;}
      const fire=fireParts[i],burning=beltZoneSpan(fire);
      const {left,right,segment}=overlapSpan(burning,wet);
      const depth=wetPart.depth??WATER_DEPTH,heat=fire.heat??1;
      wetParts.push(...subtractSpan(wetPart,wet,left,right));
      const leftover=subtractSpan(fire,burning,left,right);
      if(depth-heat>1e-6)waterParts.push(zoneFromSpan({...wetPart,depth:depth-heat},left,right));
      if(heat-depth>1e-6)leftover.push(zoneFromSpan({...fire,heat:heat-depth},left,right));
      fireParts.splice(i,1,...leftover);
      placeSteam(battle,segment,left,right,fire.dps*.6*Math.min(1,heat/depth),groundFrostReaction(fire));
    }
  }
  battle.water=waterParts;
  return fireParts;
}

function meltIce(battle,fire){
  const burning=beltZoneSpan(fire);
  battle.iceZones=battle.iceZones.flatMap(ice=>{
    const frozen=beltZoneSpan(ice);
    const overlap=overlapSpan(burning,frozen);
    if(!overlap)return [ice];
    const {left,right,segment}=overlap;
    battle.water.push(zoneFromSpan({segment,remaining:Math.max(1,ice.remaining),depth:WATER_DEPTH,
      boilAfter:battle.time+MELTWATER_DELAY},left,right));
    return subtractSpan(ice,frozen,left,right);
  });
}

function resolveHeat(battle,flash){
  if(!battle.water.length&&!battle.iceZones.length)return;
  const flames=flash?[flash]:battle.flameZones;
  const surviving=[];
  for(const flame of flames){
    const parts=battle.water.length?heatWater(battle,flame,battle.water):[flame];
    for(const part of parts)meltIce(battle,part);
    surviving.push(...parts);
  }
  if(!flash)battle.flameZones=surviving;
}

function updateSteamWetness(battle,attackable){
  const spans=battle.steamZones.map(beltZoneSpan).filter(Boolean);
  for(const unit of attackable){
    if(unit.hp<=0)continue;
    let inside=false,edge=false;
    for(const span of spans){
      if(!isInSpan(unit,span))continue;
      inside=true;
      if(Math.min(unit.progress-span.left,span.right-unit.progress)<=(span.right-span.left)*.25)edge=true;
    }
    if(edge||(!inside&&unit.inSteam))unit.wetUntil=battle.time+1.2;
    unit.inSteam=inside;
  }
}

function advanceBeltZones(zones,beltSpeed,movement,reverseMotion,rollbackMotion,rates) {
  return zones.filter(zone=>{
    const span=beltZoneSpan(zone);
    if(!span)return false;
    zone.segment=span.segment;
    zone.progress=moveOnBelt(zone.progress,beltSpeed,movement,reverseMotion,rollbackMotion,rates);
    return Boolean(beltZoneSpan(zone));
  });
}

function groundFrostReaction(zone){
  return zone.frostReaction??{heat:zone.meltRate??1};
}

function damageInBeltZones(battle,zones,elements,attackable,dt) {
  if(dt<=0||!zones.length)return;
  const spans=zones.map(zone=>({span:beltZoneSpan(zone),zone})).filter(({span})=>span);
  for(const enemy of attackable){
    if(enemy.hp<=0)continue;
    let damage=0,attack;
    for(const {span,zone} of spans){
      if(!isInSpan(enemy,span))continue;
      const duration=Math.min(dt,zone.remaining);
      const dealt=(zone.dps??0)*duration;
      if(dealt<=damage)continue;
      damage=dealt;
      const reaction=groundFrostReaction(zone);
      attack=reaction.blast?reaction:{heat:(reaction.heat??0)*duration};
    }
    const dealt=damage*(1-magicResistance(enemy,elements,battle.time));
    if(dealt<=0)continue;
    enemy.hp-=frostHit(battle,enemy,attack,dealt);
    enemy.hit=battle.time;
  }
}

function advanceElementalZones(battle,dt,movement,reverseMotion,attackable,rollbackMotion,rates){
  const drift=zones=>advanceBeltZones(zones,battle.beltSpeed,movement,reverseMotion,rollbackMotion,rates);
  const stillActive=zone=>(zone.remaining-=dt)>0;
  battle.water=drift(battle.water).filter(stillActive);
  battle.iceZones=drift(battle.iceZones).filter(stillActive);
  battle.flameZones=drift(battle.flameZones);
  battle.steamZones=drift(battle.steamZones);
  damageInBeltZones(battle,battle.steamZones,['frost','flame'],attackable,dt);
  battle.steamZones=battle.steamZones.filter(stillActive);
  resolveHeat(battle);
  updateSteamWetness(battle,attackable);
  damageInBeltZones(battle,battle.flameZones,['flame'],attackable,dt);
  battle.flameZones=battle.flameZones.filter(zone=>(zone.remaining-=dt)>0);
  battle.storms=battle.storms.filter(storm=>{
    if(storm.at>battle.time)return true;
    const targets=attackable.filter(enemy=>enemy.hp>0&&distance(enemy,storm)<=storm.radius);
    elementalStrike(battle,targets,storm);
    conductWater(battle,[storm],attackable,storm.damage,storm.frostAttack);
    return false;
  });
}

const MAX_FROST_STACKS=10;
const SHATTER_BONUS=[.10,.15,.25,.40,.60,.85];

function clearFrost(unit){
  unit.frostStacks=0;
  unit.frostStackUntil=0;
  unit.frostUntil=0;
}

// The deadline belongs to the next single stack loss, in battle time.
export function frostStacksAt(unit,time){
  const stacks=unit.frostStacks??0;
  if(!stacks||time<unit.frostStackUntil)return stacks;
  const lost=1+Math.floor((time-unit.frostStackUntil)/2);
  return Math.max(0,stacks-lost);
}

function advanceFrost(unit,time){
  if(!unit.frostStacks||time<unit.frostStackUntil)return;
  const remaining=frostStacksAt(unit,time);
  if(!remaining){clearFrost(unit);return;}
  unit.frostStackUntil+=2*(unit.frostStacks-remaining);
  unit.frostStacks=remaining;
  unit.frostUntil=0;
}

function addFrost(unit,amount,time,modifiers){
  const effective=amount*Math.max(0,1-magicResistance(unit,['frost'],time));
  if(effective<=0||unit.frostStacks===MAX_FROST_STACKS)return;
  const next=Math.min(MAX_FROST_STACKS,Math.round(((unit.frostStacks??0)+effective)*1e6)/1e6);
  unit.frostStacks=next;
  unit.frostUntil=next===MAX_FROST_STACKS?time+3*rate(modifiers.chill):0;
  unit.frostStackUntil=unit.frostUntil||time+2;
}

function meltFrost(unit,amount,time){
  if(!unit.frostStacks||amount<=0)return;
  unit.frostStacks=Math.max(0,Math.round((unit.frostStacks-amount)*1e6)/1e6);
  if(!unit.frostStacks){clearFrost(unit);return;}
  if(unit.frostUntil>time)unit.frostStackUntil=time+2;
  unit.frostUntil=0;
}

// Recipes retain all ingredients, while the finished attack has one active magic type.
function frostAttack(tower){
  const source=tower.tier?tower:tower.placement;
  if(!source||source.tier<2)return {};
  const profile=TOWERS[TOWERS[source.type].baseType??source.type];
  const kinds=materialKinds(source);
  const count=kind=>kinds.filter(value=>value===kind).length;
  const reaction=fireFrostReaction(profile);
  if(reaction==='shatter')return {blast:true};
  if(reaction==='thaw')return {heat:Math.max(1,count('flame'))};
  if(profile.frost)return {cold:.75*count('frost')};
  return {blast:profile.reaction!=='water'&&kinds.includes('cannon')};
}

function frostHit(battle,unit,attack,damage){
  if(damage<=0||!unit.frostStacks)return damage;
  if(attack?.heat)meltFrost(unit,attack.heat,battle.time);
  else if(attack?.blast&&unit.frostStacks>=5){
    const bonus=SHATTER_BONUS[Math.floor(unit.frostStacks)-5];
    clearFrost(unit);
    if(unit.absoluteFrozenUntil>battle.time){
      unit.absoluteFrozenUntil=0;
      for(const near of battle.enemies){
        if(near===unit||near.hp<=0||!isAttackableProgress(near.progress)||distance(near,unit)>.9)continue;
        near.hp-=damage*.35*(1-magicResistance(near,['frost'],battle.time));
        if(near.hp>0)addFrost(near,2,battle.time,battle.modifiers);
        near.hit=battle.time;
      }
    }
    battle.events.push({kind:'elemental',reaction:'shatter',x:unit.x,y:unit.y,impact:[{x:unit.x,y:unit.y}]});
    return damage*(1+bonus);
  }
  return damage;
}

function waterGroups(water){
  const patches=water.map(patch=>({patch,span:beltZoneSpan(patch)}))
    .filter(({span})=>span).sort((a,b)=>a.span.left-b.span.left);
  const groups=[];
  for(const {patch,span} of patches){
    const last=groups.at(-1);
    if(last&&span.segment===last.segment&&span.left<=last.right+1e-6){
      last.right=Math.max(last.right,span.right);
      last.patches.push(patch);
    }else groups.push({...span,patches:[patch]});
  }
  return groups;
}

function strikesWater(point,span){
  if(Number.isFinite(point.progress))return isInSpan(point,span);
  // A saved storm from an older version stores its position, without path progress.
  if(point.segment!==span.segment)return false;
  const start=roadPoint(span.left),end=roadPoint(span.right);
  const length=span.right-span.left;
  const along=((point.x-start.x)*(end.x-start.x)+(point.y-start.y)*(end.y-start.y))/length;
  return along>=-1e-6&&along<=length+1e-6;
}

function conductWater(battle,points,attackable,damage,attack){
  if(!points.length||!battle.water.length)return;
  for(const group of waterGroups(battle.water)){
    const source=points.find(point=>strikesWater(point,group));
    if(!source||group.patches.some(patch=>(patch.shockReady??0)>battle.time))continue;
    const targets=attackable.filter(unit=>unit.hp>0&&isInSpan(unit,group));
    if(!targets.length)continue;
    for(const patch of group.patches)patch.shockReady=battle.time+WATER_RECHARGE;
    elementalStrike(battle,targets,{...source,frostAttack:attack,reaction:'conduct',damage:damage*.45,elements:['lightning']});
  }
}

function freezeWater(battle,target,tower,attackable,directHits,cold){
  if(!battle.water.length)return;
  const range=beltZoneSpan({progress:target.progress,radius:weaponZoneRadius(tower,.5,.36)});
  if(!range)return;
  const frozen=[];
  battle.water=battle.water.flatMap(patch=>{
    const wet=beltZoneSpan(patch);
    const overlap=overlapSpan(wet,range);
    if(!overlap)return [patch];
    frozen.push(overlap);
    const {left,right,segment}=overlap;
    battle.iceZones.push(zoneFromSpan({segment,remaining:1.5},left,right));
    return subtractSpan(patch,wet,left,right);
  });
  if(!frozen.length)return;
  const targets=attackable.filter(unit=>unit.hp>0&&frozen.some(span=>isInSpan(unit,span)));
  for(const unit of targets)if(!directHits.has(unit))addFrost(unit,cold*.5,battle.time,battle.modifiers);
  battle.events.push({kind:'elemental',reaction:'freeze',x:target.x,y:target.y,impact:targets.map(({x,y,progress})=>({x,y,progress}))});
}

function towerGroundFrostReaction(tower){
  const profile=TOWERS[TOWERS[tower.type].baseType??tower.type];
  if(profile.frost||profile.reaction==='water')return {};
  if(profile.properties?.some(kind=>kind==='cannon'||kind==='bow'))return {blast:true};
  const source=tower.tier?tower:tower.placement;
  return {heat:source?Math.max(1,materialKinds(source).filter(kind=>kind==='flame').length):1};
}

function heatOnImpact(battle,target,tower,damage){
  const radius=weaponZoneRadius(tower,.5,.36);
  const span=beltZoneSpan({progress:target.progress,radius});
  if(span)resolveHeat(battle,{progress:target.progress,radius,segment:span.segment,dps:damage*.25,frostReaction:towerGroundFrostReaction(tower)});
}

function placeNetworkIce(battle,tower,target,networks) {
  const neighbors=networks.frost.get(tower.cell);
  if(!neighbors)return;
  const extra=neighbors-1;
  const radius=weaponZoneRadius(tower,.5+.2*extra,.36+.10*extra);
  const span=beltZoneSpan({progress:target.progress,radius});
  if(!span)return;
  battle.iceZones.push({progress:target.progress,radius,remaining:1.5+.5*(neighbors-1),segment:span.segment});
}

function placeNetworkFlame(battle,tower,target,damage,networks) {
  const neighbors=networks.flame.get(tower.cell);
  if(!neighbors)return;
  const radius=weaponZoneRadius(tower,.5,.36);
  const span=beltZoneSpan({progress:target.progress,radius});
  if(!span)return;
  const remaining=1.5+.5*(neighbors-1);
  const dps=damage*.35*(1+.30*neighbors);
  battle.flameZones.push({progress:target.progress,radius,remaining,dps,frostReaction:towerGroundFrostReaction(tower),segment:span.segment});
}

function dischargeExtraLightning(battle,target,live,damage,neighbors,attack) {
  if(!neighbors)return;
  const {chain}=attackTargets(live.filter(unit=>unit.hp>0),[target],{},0,1+neighbors,.942+.20*neighbors);
  if(chain.length){
    elementalStrike(battle,chain,{...target,frostAttack:attack,reaction:'conduct',damage:damage*.35,elements:['lightning']});
    conductWater(battle,chain,live,damage,attack);
  }
}

const isWet=(battle,unit)=>battle.water.some(zone=>{
  const span=beltZoneSpan(zone);
  return span&&isInSpan(unit,span);
});

function chooseTowerTarget(targets,attackable,tower,pattern,modifiers){
  const locked=targets.find(unit=>unit.id===tower.volley?.target);
  if(locked)return locked;
  if(pattern?.priority==='armor'){
    return targets.reduce((best,unit)=>!best||enemyDefense(unit.type,modifiers)>
      enemyDefense(best.type,modifiers)?unit:best,null);
  }
  if(pattern?.priority==='unburned')return targets.find(unit=>!unit.burning)??targets[0];
  if(pattern?.priority==='cluster'){
    const nearby=center=>attackable.filter(unit=>unit.hp>0&&distance(unit,center)<=.85).length;
    return targets.reduce((best,unit)=>!best||nearby(unit)>nearby(best)?unit:best,null);
  }
  return targets[0];
}

function aimTower(tower,enemy,dt,turnSpeed){
  if(!enemy)return false;
  const direction=Math.atan2(enemy.y-tower.origin.y,enemy.x-tower.origin.x)+Math.PI/2;
  tower.aim??=towerFacing(tower.cell);
  const difference=Math.atan2(Math.sin(direction-tower.aim),Math.cos(direction-tower.aim));
  const turn=turnSpeed*dt;
  tower.aim+=Math.max(-turn,Math.min(turn,difference));
  return Math.abs(difference)<=turn+.08;
}

// The enemy guides the nozzle. The attack itself follows this direction even without a guide.
export function streamEndpoint(tower){
  const reach=tower.volley?.streamReach??tower.range;
  const angle=tower.aim??towerFacing(tower.cell);
  return {x:tower.origin.x+Math.sin(angle)*reach,y:tower.origin.y-Math.cos(angle)*reach};
}

function guideStream(tower,guide,dt){
  const volley=tower.volley;
  const desired=guide?distance(tower.origin,guide):volley.streamReach??tower.range;
  const current=volley.streamReach??desired;
  const change=STREAM_REACH_SPEED*dt;
  volley.streamReach=current+Math.max(-change,Math.min(change,desired-current));
}

function streamTargets(tower,live,endpoint,pattern){
  if(pattern.radius)return live.filter(unit=>distance(endpoint,unit)<=pattern.radius)
    .sort((a,b)=>distance(endpoint,a)-distance(endpoint,b));
  const dx=endpoint.x-tower.origin.x,dy=endpoint.y-tower.origin.y;
  const length=Math.hypot(dx,dy);
  if(!length)return [];
  const halfWidth=pattern.stream==='flame'?.36:.22;
  return live.filter(unit=>{
    const x=unit.x-tower.origin.x,y=unit.y-tower.origin.y;
    const forward=(x*dx+y*dy)/length;
    return forward>=0&&forward<=length+halfWidth&&Math.abs(x*dy-y*dx)/length<=halfWidth;
  }).sort((a,b)=>distance(endpoint,a)-distance(endpoint,b));
}

function advanceVolley(tower,enemy,aiming,time,dt,pattern,rotating){
  if(tower.volley&&time+1e-9>=tower.volley.end&&tower.volley.shots===0)tower.volley=null;
  if(!tower.volley){
    if(!aiming||tower.cooldown>1e-9)return false;
    const start=time+pattern.windup;
    tower.volley={start,end:start+pattern.duration,shots:pattern.shots,next:start,target:enemy.id};
    if(pattern.finishingBlast)tower.volley.rapid=true;
    if(pattern.stream==='steam')tower.volley.steamCadence=1;
    tower.cooldown=pattern.cycle;
  }
  const volley=tower.volley;
  volley.target=enemy?.id??null;
  if(volley.shots===0||time+1e-9<volley.next)return false;
  if(rotating&&!pattern.stream&&enemy&&!aiming){
    // Reserve the shot until the head finishes slewing to a replacement target.
    volley.next+=dt;
    volley.end+=dt;
    tower.cooldown+=dt;
    return false;
  }
  const elapsed=pattern.spacing?Math.max(1,Math.floor((time-volley.next+1e-9)/pattern.spacing)+1):1;
  volley.shots=Math.max(0,volley.shots-elapsed);
  volley.next+=pattern.spacing*elapsed;
  return Boolean(pattern.stream)||Boolean(enemy&&aiming);
}


function ascensionHit(battle,tower,profile,enemy,amount,physical=0,ignoreArmor=false){
 if(enemy.hp<=0||!isAttackableProgress(enemy.progress))return false;
 const damage=damageAt(enemy,tower.cell,amount,profile,battle.modifiers,battle.time);
 const defense=ignoreArmor?0:armorAfterDebuffs(enemy,battle.modifiers,battle.time);
 const resist=physical===1?0:magicResistance(enemy,profile.resistance??['lightning'],battle.time);
 const physicalDamage=damage*physical*100/(100+defense);
 const dealt=physicalDamage+damage*(1-physical)*(1-resist);
 enemy.hp-=frostHit(battle,enemy,frostAttack(tower),dealt);enemy.hit=battle.time;return true;
}
function ascensionEffect(battle,tower,profile,target,hits,extra={}){
 battle.events.push({kind:'shot',type:tower.type,cell:tower.cell,tower:tower.placement??{type:tower.type,tier:6,rarity:tower.rarity},aim:tower.aim??0,x:target.x,y:target.y,impact:hits.map(({x,y})=>({x,y})),chain:[],ascension:profile.special,...extra});
}
function advanceAscensionWaves(battle,attackable){
 const pending=[],groups=new Map();
 for(const wave of battle.ascensionWaves??[]){
  if(!groups.has(wave.group))groups.set(wave.group,new Set());
  for(const id of wave.hitIds)groups.get(wave.group).add(id);
 }
 for(const wave of battle.ascensionWaves??[]){
  if(wave.at>battle.time){pending.push(wave);continue;}
  const hits=[],seen=groups.get(wave.group);
  for(const unit of attackable){
   if(unit.hp<=0||(!wave.repeat&&seen.has(unit.id))||Math.abs(unit.progress-wave.progress)>.65)continue;
   seen.add(unit.id);
   if(ascensionHit(battle,wave.tower,TOWERS[wave.tower.type],unit,wave.damage,wave.physical??1))hits.push(unit);
  }
  const point=roadPoint(wave.progress),profile=TOWERS[wave.tower.type];
  if(profile.special==='stormfall')conductWater(battle,[{...point,progress:wave.progress}],attackable,wave.damage,frostAttack(wave.tower));
  ascensionEffect(battle,wave.tower,profile,point,hits,{wave:true});
 }
 for(const wave of pending)wave.hitIds=[...groups.get(wave.group)];
 battle.ascensionWaves=pending;
}
function genesisSupport(battle,source,target,attackable,blockedCells){
 const profile=TOWERS[source.type];
 if(!(profile.properties?.includes('lightning')||profile.resistance?.includes('lightning')||source.type==='lightning')||profile.special==='genesis')return;
 for(const hub of battle.towers){
  if(hub.type!=='ascension-genesis'||blockedCells?.has(hub.cell)||distance(hub.origin,source.origin)>2.5||(hub.networkReady??0)>battle.time)continue;
  const p=TOWERS[hub.type],hits=attackable.filter(u=>u.hp>0&&distance(u,target)<=1.25).sort((x,y)=>distance(x,target)-distance(y,target)).slice(0,3);
  if(!hits.length)continue;
  hub.networkReady=battle.time+.45;
  for(const u of hits)ascensionHit(battle,hub,p,u,towerStats(hub,battle.modifiers).damage*.4);
  ascensionEffect(battle,hub,p,target,hits,{networkSource:source.cell});
 }
}

const ascBoss=u=>ENEMIES[u.type].role==='boss';
const ascSnapshot=t=>({cell:t.cell,type:t.type,rarity:t.rarity,aim:t.aim??0,placement:t.placement});
const ascNearby=(live,center,radius)=>live.filter(u=>u.hp>0&&distance(u,center)<=radius&&isAttackableProgress(u.progress));
function ascWater(battle,tower,progress,remaining=3){
  placeWater(battle,progress,waterZoneRadius(tower),remaining,tower.cell);
}
function ascLine(tower,target,live,length,width=.3){
 const dx=target.x-tower.origin.x,dy=target.y-tower.origin.y,l=Math.hypot(dx,dy)||1;
 return live.filter(u=>{const x=u.x-tower.origin.x,y=u.y-tower.origin.y,along=(x*dx+y*dy)/l;return along>=0&&along<=length&&Math.abs(x*dy-y*dx)/l<=width;});
}
function ascMove(u,delta,time){if(ascBoss(u)){if((u.ascMoveReady??0)>time)return;u.ascMoveReady=time+1.5;}u.progress=Math.max(ENTRY_PROTECTION_END+1e-6,Math.min(EXIT_PROTECTION_START-1e-6,u.progress+delta));Object.assign(u,roadPoint(u.progress));}
function ascZone(battle,tower,target,kind,damage,duration,interval,radius,extra={}){
 const zone={kind,tower:ascSnapshot(tower),progress:target.progress,targetId:target.id,damage,until:battle.time+duration,next:battle.time+interval,interval,radius,hitIds:[],...extra};
 if(kind!=='cloud'){
  const span=beltZoneSpan(zone);
  if(!span)return;
  zone.segment=span.segment;
 }
 battle.ascensionZones.push(zone);
}
function advanceAscensionZones(battle,attackable,dt){
 const keep=[];
 for(const z of battle.ascensionZones??[]){
  if(z.until<=battle.time)continue;
  const p=TOWERS[z.tower.type];if(!p)continue;
  if(z.kind==='cloud'){
   const u=attackable.find(u=>u.id===z.targetId&&u.hp>0)??attackable.filter(u=>u.hp>0).sort((a,b)=>Math.abs(a.progress-z.progress)-Math.abs(b.progress-z.progress))[0];
   if(u){z.targetId=u.id;z.progress=u.progress;}
  }
  let span;
  if(z.kind!=='cloud'){
   span=beltZoneSpan(z);
   if(!span)continue;
   z.segment=span.segment;
   if(z.kind==='tsunami'){
    z.progress+=dt*2.8;
    span=beltZoneSpan(z);
    if(!span)continue;
   }
  }
  if(!isAttackableProgress(z.progress))continue;
  const point=roadPoint(z.progress),near=attackable.filter(u=>u.hp>0&&
    (span?isInSpan(u,span):Math.abs(u.progress-z.progress)<=z.radius));
  if(z.kind==='mine'){
   if(near.length){for(const u of near)ascensionHit(battle,z.tower,p,u,z.damage,.5);ascWater(battle,z.tower,z.progress);ascensionEffect(battle,z.tower,p,point,near,{zone:z.kind});continue;}
  }else if(z.next<=battle.time){
   z.next+=z.interval;
   const hits=z.kind==='tsunami'?near.filter(u=>!z.hitIds.includes(u.id)):near;
   for(const u of hits){ascensionHit(battle,z.tower,p,u,z.damage,z.kind==='icefield'||z.kind==='lava'?.5:0);if(z.kind==='icefield'&&u.hp>0)addFrost(u,frostAttack(z.tower).cold/8,battle.time,battle.modifiers);if(z.kind==='tsunami')z.hitIds.push(u.id);}
   if(z.kind==='lava')resolveHeat(battle,{...z,dps:z.damage,heat:1,frostReaction:towerGroundFrostReaction(z.tower)});
   if(z.kind==='cloud')conductWater(battle,[{...point,progress:z.progress}],attackable,z.damage,frostAttack(z.tower));
   if(z.kind==='tsunami')ascWater(battle,z.tower,z.progress,2);
   ascensionEffect(battle,z.tower,p,point,hits,{zone:z.kind});
  }keep.push(z);
 }battle.ascensionZones=keep;
}
function fireExtraAscension(battle,tower,p,target,candidates,live,damage,visual){
 const time=battle.time,s=p.special,boss=ascBoss(target),hit=(u,n=1,physical=0,pierce=false)=>ascensionHit(battle,tower,p,u,damage*n,physical,pierce);
 const area=(r,n=1,physical=.5)=>{const hits=ascNearby(live,target,r);for(const u of hits)hit(u,n,physical);return hits;};
 if(s==='overdrive'){hit(target,.42,1);tower.heat=(tower.heat??0)+1;if(tower.heat>=6&&!tower.heatUntil)tower.heatUntil=time+5;tower.cooldown=tower.heatUntil>time?.16:Math.max(.24,.60-tower.heat*.055);if(tower.heatUntil>time)for(const u of ascNearby(live,target,.45))if(u!==target)hit(u,.15,1);return [target];}
 if(s==='armorbreak'){target.armorBreak=Math.min(boss?.4:.7,(target.armorBreak??0)+.1);hit(target,1,1);return [target];}
 if(s==='solar'){tower.solarCharge=(tower.solarCharge??0)+1;if(tower.solarCharge>=4){tower.solarCharge=0;for(const u of candidates)hit(u,2);return candidates;}hit(target);return [target];}
 if(s==='tsunami'){hit(target,.65);ascZone(battle,tower,target,s,damage*.65,4,.20,.70);return [target];}
 if(s==='steamjet'){const hits=ascLine(tower,target,live,tower.range,.5);for(const u of hits){u.exposure=Math.min(.30,((u.exposureUntil??0)>time?u.exposure:0)+.06);u.exposureUntil=time+3;hit(u,.55);}return hits;}
 if(s==='cloud'){hit(target,.55);ascZone(battle,tower,target,s,damage*.45,4,.5,.85);return [target];}
 if(s==='erosion'){hit(target,.7);const entry=target.ascPlasma?.[tower.cell],charge=entry&&time-entry.at<2?entry.charge+1:1;(target.ascPlasma??={})[tower.cell]={at:time,charge:charge>=5?0:charge};if(charge>=5&&target.hp>0){target.plasmaHeatUntil=time+2;hit(target,Math.min(3,(target.maxHp??target.hp)*(boss?.01:.06)/Math.max(1,damage)));}return [target];}
 if(s==='icebolt'){
  const frozen=target.frostStacks===MAX_FROST_STACKS;
  hit(target,1,.5);
  const cold=frostAttack(tower).cold;
  if(target.hp>0)addFrost(target,cold,time,battle.modifiers);
  if(!frozen)return [target];
  const shards=ascLine(tower,target,live,distance(tower.origin,target)+2.5,.35)
    .filter(u=>u!==target&&distance(tower.origin,u)>distance(tower.origin,target));
  for(const u of shards){hit(u,.65,.5);if(u.hp>0)addFrost(u,cold*.5,time,battle.modifiers);}
  return [target,...shards];
 }
 if(s==='phoenix'){const hits=[target];hit(target,1,.5);for(let n=0;n<3&&hits.at(-1).hp<=0;n++){const prev=hits.at(-1),next=live.filter(u=>u.hp>0&&!hits.includes(u)&&distance(u,prev)<=1.8).sort((x,y)=>distance(x,prev)-distance(y,prev))[0];if(!next)break;hit(next,.8);hits.push(next);}return hits;}
 if(s==='rail'){const hits=ascLine(tower,target,live,tower.range+.65,.28);for(const u of hits){hit(u,1.1,.75,true);if(u.hp>0)hit(u,.30);}return hits;}
 if(s==='hydro'){const wet=isWet(battle,target);hit(target,1,.5);ascWater(battle,tower,target.progress);if(wet){const hits=ascNearby(live,target,1);for(const u of hits)hit(u,.65);return [target,...hits.filter(u=>u!==target)];}return [target];}
 if(s==='cutter'){target.cutUntil=time+3;target.cutArmor=boss?.1:.2;target.cutResistance=boss?10:20;hit(target,1,.5);return [target];}
 if(s==='mark'){hit(target,1,.5);const marks=(target.thunderMarks??={});marks[tower.cell]=(marks[tower.cell]??0)+1;if(marks[tower.cell]>=3){marks[tower.cell]=0;const hits=ascNearby(live,target,.9);for(const u of hits)hit(u,u===target?1.6:.8);return [target,...hits.filter(u=>u!==target)];}return [target];}
 if(s==='execute'){
  hit(target,1,.5);
  visual.trigger=!boss&&target.hp>0&&target.hp<=target.maxHp*.10;
  if(visual.trigger){target.hp=0;target.hit=time;}
  return [target];
 }
 if(s==='icefield'||s==='lava'){const hits=area(.8,.7);if(s==='icefield')for(const u of hits)if(u.hp>0)addFrost(u,frostAttack(tower).cold,time,battle.modifiers);ascZone(battle,tower,target,s,damage*.23,4,.5,.85);return hits;}
 if(s==='emp'){const hits=ascNearby(live,target,1.15);for(const u of hits){u.empUntil=time+3;u.empReduction=ascBoss(u)?15:30;hit(u,1,.5);}return hits;}
 if(s==='mine'){const existing=battle.ascensionZones.filter(z=>z.kind===s&&z.tower.cell===tower.cell);if(existing.length>=3)battle.ascensionZones=battle.ascensionZones.filter(z=>z!==existing[0]);ascZone(battle,tower,target,s,damage*1.3,8,.15,.75,{progress:Math.min(EXIT_PROTECTION_START-1e-6,target.progress+.45)});return [];}
 if(s==='push'){const hits=ascNearby(live,target,1);for(const u of hits){hit(u,1,.5);if(u.hp>0)ascMove(u,ascBoss(u)?-.25:-1,time);}return hits;}
 if(s==='stormfall'){const hits=area(.65,1),group=tower.cell+':'+time;for(let n=1;n<=3;n++){const progress=target.progress+n;if(isAttackableProgress(progress))battle.ascensionWaves.push({at:time+n*.25,progress,damage:damage*.6,group,hitIds:[],repeat:true,physical:0,tower:ascSnapshot(tower)});}return hits;}
 throw Error('Unknown ascension '+s);
}
function fireAscension(battle,tower,profile,attackable,dt,blockedCells,networks){
 const {damage:baseDamage,cooldown}=towerStats(tower,battle.modifiers);
 const neighbors=lightningNeighbors(networks,tower.cell);
 const damage=baseDamage*(1+.20*neighbors);
 const live=attackable.filter(u=>u.hp>0&&isAttackableProgress(u.progress));
 const candidates=live.filter(u=>distance(u,tower.origin)<=tower.range).sort((a,b)=>b.progress-a.progress);
 const target=profile.special==='armorbreak'?candidates.reduce((best,u)=>!best||armorAfterDebuffs(u,battle.modifiers,battle.time)>armorAfterDebuffs(best,battle.modifiers,battle.time)?u:best,null):candidates[0];
 if(!target)return;
 if(['bow','cannon'].includes(profile.properties?.[0])&&!aimTower(tower,target,dt,TURRET_TURN_SPEED))return;
 if(tower.cooldown>0)return;
 if((tower.heatUntil??0)>0&&tower.heatUntil<=battle.time){tower.heatUntil=0;tower.heat=0;tower.cooldown=2;return;}
 tower.cooldown=cooldown;
 placeNetworkFlame(battle,tower,target,baseDamage,networks);
 placeNetworkIce(battle,tower,target,networks);
 if(profile.special!=='cloud'&&attackElements(tower).includes('lightning'))conductWater(battle,[target],live,damage,frostAttack(tower));
 resolveHeat(battle);
 const before={x:target.x,y:target.y},positions=new Map(live.map(u=>[u.id,{x:u.x,y:u.y}])),visual={};
 let hits=[];
 if(profile.special==='sky'){
  const dx=target.x-tower.origin.x,dy=target.y-tower.origin.y,l=Math.hypot(dx,dy)||1;
  hits=live.filter(u=>{const x=u.x-tower.origin.x,y=u.y-tower.origin.y,along=(x*dx+y*dy)/l;return along>=0&&along<=tower.range+.05&&Math.abs(x*dy-y*dx)/l<=.30;});
  visual.endpoint={x:tower.origin.x+dx/l*(tower.range+.05),y:tower.origin.y+dy/l*(tower.range+.05)};
  for(const u of hits)ascensionHit(battle,tower,profile,u,damage,1,true);
 }else if(profile.special==='armageddon'){
  const origin=target.progress;
  hits=live.filter(u=>Math.abs(u.progress-origin)<=.65);
  for(const u of hits)ascensionHit(battle,tower,profile,u,damage,1);
  const group=tower.cell+':'+battle.time,hitIds=hits.map(u=>u.id);
  for(let n=1;n<=4;n++)for(const direction of [-1,1]){
   const progress=origin+direction*n;
   if(isAttackableProgress(progress))battle.ascensionWaves.push({at:battle.time+n*.16,progress,damage:damage*.48,group,hitIds,tower:{cell:tower.cell,type:tower.type,rarity:tower.rarity,aim:tower.aim,placement:tower.placement}});
  }
 }else if(profile.special==='zero'){
  hits=candidates;
  for(const u of hits){
   ascensionHit(battle,tower,profile,u,damage);
   if(u.hp<=0)continue;addFrost(u,frostAttack(tower).cold,battle.time,battle.modifiers);
   if((u.absoluteReady??0)<=battle.time){u.absoluteFrozenUntil=battle.time+(ENEMIES[u.type].role==='boss'?1:3);u.absoluteReady=battle.time+6;}
  }
 }else if(profile.special==='genesis'){
  hits=[...attackTargets(live,candidates,profile,0,5+neighbors,1.4+.20*neighbors).hits];
  for(const u of hits)ascensionHit(battle,tower,profile,u,damage);
 }else if(profile.special==='antimatter'){
  const center=target.progress,point={x:target.x,y:target.y};
  hits=live.filter(u=>Math.abs(u.progress-center)<=1.8);
  for(const u of hits){
   const delta=center-u.progress,limit=ENEMIES[u.type].role==='boss'?.2:.8;
   if(delta!==0)ascMove(u,Math.sign(delta)*Math.min(Math.abs(delta),limit),battle.time);
   ascensionHit(battle,tower,profile,u,damage*(1+Math.min(.5,(hits.length-1)*.07)),.5);
  }
  dischargeExtraLightning(battle,target,live,damage,neighbors,frostAttack(tower));
  ascensionEffect(battle,tower,profile,point,hits,{moves:hits.map(u=>({from:positions.get(u.id),to:{x:u.x,y:u.y}}))});return;
 }else{
  const priorCharge=tower.solarCharge??0,priorMarks=target.thunderMarks?.[tower.cell]??0,priorPlasma=target.ascPlasma?.[tower.cell]?.charge??0,priorFrost=target.frostUntil>battle.time,wet=isWet(battle,target);
  hits=fireExtraAscension(battle,tower,profile,target,candidates,live,damage,visual);
  if(profile.special==='solar')visual.trigger=priorCharge>=3;
  if(profile.special==='mark')visual.trigger=priorMarks>=2;
  if(profile.special==='erosion')visual.trigger=priorPlasma>=4&&(target.ascPlasma?.[tower.cell]?.charge??1)===0;
  if(profile.special==='icebolt')visual.trigger=priorFrost;
  if(profile.special==='hydro')visual.trigger=wet;
  if(profile.special==='overdrive')visual.trigger=tower.heatUntil>battle.time;
  if(profile.special==='push')visual.moves=hits.map(u=>({from:positions.get(u.id),to:{x:u.x,y:u.y}}));
  if(profile.special==='rail'){const dx=before.x-tower.origin.x,dy=before.y-tower.origin.y,l=Math.hypot(dx,dy)||1;visual.endpoint={x:tower.origin.x+dx/l*(tower.range+.65),y:tower.origin.y+dy/l*(tower.range+.65)};}
 }
 if(profile.special!=='genesis')dischargeExtraLightning(battle,target,live,damage,neighbors,frostAttack(tower));
 ascensionEffect(battle,tower,profile,before,hits,visual);genesisSupport(battle,tower,target,attackable,blockedCells);
}
export function step(battle,dt,blockedCells) {
  if(battle.done) return 0;
  battle.time+=dt;
  const movement=beltMotionTime(battle.shutdown,dt);
  const rates=iceBeltRates(battle.iceZones);
  const rollbackMotion=rollbackMotionTime(battle.shutdown,battle.rollback,dt);
  const reverseMotion=battle.flow?flowEntries(battle.flow).map(({line,remaining})=>({
    line,remaining:Math.max(0,beltMotionTime(battle.shutdown,Math.min(dt,remaining))-rollbackMotion),
  })):null;
  battle.beltTime+=movement;
  battle.rollbackBeltTime=(battle.rollbackBeltTime??0)+rollbackMotion;
  battle.entryTime+=(movement-rollbackMotion)*(battle.beltSpeed/BASE_BELT_SPEED);
  battle.shutdown=advanceShutdown(battle.shutdown,dt);
  battle.rollback=advanceRollback(battle.rollback,dt);
  battle.events=[];
  const modifiers=battle.modifiers??{};
  while(battle.queue.length && battle.queue[0].at<=battle.entryTime){
    const unit=battle.queue.shift();
    if(unit.type===battle.bossType)battle.bossPhase='active';
    const weakened=Boolean(useCard(battle,49));
    const hp=Math.max(1,Math.round(enemyHealth(unit.type,modifiers)*(weakened?.75:1)));
    const progress=unit.progress??0;
    battle.enemies.push({...unit,...roadPoint(progress),progress,hp,maxHp:hp,weakened,slowed:0,burning:0,burnDps:0,hit:-1});
  }
  for(const unit of battle.enemies) {
    unit.id??=battle.nextEnemyId++;
    unit.slowed=0;
    const before=unit.progress;
    const held=(unit.held??0)>0||(unit.absoluteFrozenUntil??0)>battle.time;
    unit.held=Math.max(0,(unit.held??0)-dt);
    if(!held){
      const speed=battle.beltSpeed*rate(modifiers.speed);
      unit.progress=moveOnBelt(unit.progress,speed,movement,reverseMotion,rollbackMotion,rates);
    }
    if(before<=ENTRY_PROTECTION_END&&unit.progress>ENTRY_PROTECTION_END&&useCard(battle,50))unit.held=1;
    Object.assign(unit,roadPoint(unit.progress));
    advanceFrost(unit,battle.time);
    if(!isAttackableProgress(before)||!isAttackableProgress(unit.progress)){
      unit.burning=0;
      unit.burnDps=0;
      clearFrost(unit);
      unit.absoluteFrozenUntil=0;
      unit.wetUntil=0;
      unit.inSteam=false;
    }else if(unit.burning>0){
      unit.hp-=unit.burnDps*Math.min(dt,unit.burning);
      unit.burning=Math.max(0,unit.burning-dt);
    }
  }
  battle.flow=advanceFlow(battle.flow,dt);
  const attackable=battle.enemies.filter(unit=>isAttackableProgress(unit.progress));
  advanceElementalZones(battle,dt,movement,reverseMotion,attackable,rollbackMotion,rates);
  advanceAscensionWaves(battle,attackable);
  advanceAscensionZones(battle,attackable,dt);
  const networks=blockedCells?.size?elementalNetworks(battle.towers,blockedCells):battle.elementalNetworks;
  for(const tower of battle.towers) {
    if(blockedCells?.has(tower.cell))continue;
    tower.cooldown-=dt;
    const {type,cell}=tower;
    const towerProfile=TOWERS[type];
    if(towerProfile.special){fireAscension(battle,tower,towerProfile,attackable,dt,blockedCells,networks);continue;}
    const [primary,secondary=primary]=towerProfile.properties??[type];
    const rotating=['arrow','bow','cannon'].includes(primary);
    const {damage:baseDamage,cooldown,pattern,chainLimit,chainRange,frostPerHit,splashRadius:blastRadius,stormRadius,waterRadius}=towerStats(tower,modifiers);
    const targets=attackable.filter(e=>e.hp>0&&distance(tower.origin,e)<=tower.range).sort((a,b)=>b.progress-a.progress);
    const guide=chooseTowerTarget(targets,attackable,tower,pattern,modifiers);
    const turnSpeed=pattern?.stream==='steam'?STEAM_TURN_SPEED:
      pattern?.stream?STREAM_TURN_SPEED:rotating?TURRET_TURN_SPEED:15;
    const aiming=aimTower(tower,guide,dt,turnSpeed);
    const fire=pattern?advanceVolley(tower,guide,aiming,battle.time,dt,pattern,rotating):aiming&&tower.cooldown<=0;
    if(pattern?.stream&&tower.volley)guideStream(tower,guide,dt);
    if(!fire)continue;
    const endpoint=pattern?.stream?streamEndpoint(tower):null;
    if(pattern?.stream==='steam')battle.events.push({kind:'steam-cloud',...endpoint,radius:pattern.radius});
    const directed=endpoint?streamTargets(tower,attackable.filter(unit=>unit.hp>0),endpoint,pattern):null;
    const enemy=directed?directed[0]:guide;
    if(!enemy)continue;
    if(!pattern)tower.cooldown=cooldown;
    const rapid=Boolean(pattern?.finishingBlast);
    const finisher=rapid&&tower.volley.shots===0;
    const profile=rapid?{...TOWERS[type],splash:finisher?pattern.finishingBlast:0}:towerProfile;
    const {armorPenetration,frost,burn,damageType,reaction}=profile;
    const attack=frostAttack(tower);
    const ignoredDefense=armorPenetration?Math.min(100,armorPenetration+(modifiers.piercing??0))/100:0;
    const physical=damageType==='물리'?1:damageType==='물리·마법'?.5:0;
    const extra=growth(tower);
    const splashRadius=rapid&&!finisher?0:blastRadius;
    const area=pattern?.radius?null:splashRadius?
      {radius:splashRadius,x:enemy.x,y:enemy.y,color:'#ffbd6c'}:profile.radius?
      {radius:tower.range,x:tower.origin.x,y:tower.origin.y,color:profile.color}:null;
    const magicElement=TOWERS[primary].damageType==='마법'?primary:secondary;
    const elements=profile.resistance??[magicElement];
    if(reaction==='water'){
      placeWater(battle,enemy.progress,waterRadius,1.75+(tower.tier-3)*.30,cell);
    }
    placeNetworkFlame(battle,tower,enemy,baseDamage,networks);
    placeNetworkIce(battle,tower,enemy,networks);
    const neighbors=lightningNeighbors(networks,cell);
    const attackDamage=baseDamage*(1+.20*neighbors);
    if(reaction==='storm'){
      const progress=enemy.progress+(.24*battle.beltSpeed);
      const point=roadPoint(progress);
      battle.storms.push({reaction,frostAttack:attack,...point,progress,elements,at:battle.time+.45,
        damage:attackDamage*(physical?.60:1),radius:stormRadius});
    }
    if(reaction==='steam'||(!reaction&&elements.includes('flame')&&!networks.flame.has(cell)))heatOnImpact(battle,enemy,tower,attackDamage);
    resolveHeat(battle);
    const live=attackable.filter(unit=>unit.hp>0&&isAttackableProgress(unit.progress));
    const ordered=directed??[enemy,...targets.filter(unit=>unit!==enemy&&unit.hp>0)];
    const enhancedChain=Boolean(neighbors&&chainLimit&&!pattern?.radius);
    const jumpCount=chainLimit+(enhancedChain?neighbors:0);
    const jumpRange=chainRange+(enhancedChain ? .20*neighbors : 0);
    const {hits,chain}=pattern?.radius?{hits:directed.filter(unit=>unit.hp>0),chain:[]}:
      attackTargets(live,ordered,profile,splashRadius,jumpCount,jumpRange);
    if(!enhancedChain)dischargeExtraLightning(battle,enemy,live,attackDamage,neighbors,attack);
    const directColdHits=frost?new Set(hits):null;
    const impact=[];
    for(const target of hits) {
      const {elementalResistancePct}=ENEMIES[target.type];
      const bypass=rapid&&target!==enemy?0:ignoredDefense;
      const defense=armorAfterDebuffs(target,modifiers,battle.time)*(1-bypass);
      const focusedDamage=target!==enemy&&(pattern?.radius||finisher)?attackDamage*.5:attackDamage;
      const hitDamage=reaction==='storm'?focusedDamage*(physical?1:0):focusedDamage;
      let damage=damageAt(target,cell,hitDamage,profile,modifiers,battle.time);
      if(reaction==='plasma'&&target===enemy){
        const previous=target.plasma?.[cell];
        const charge=previous?.since>=battle.time-(pattern?.spacing||cooldown)*1.65?Math.min(4,previous.charge+1):0;
        (target.plasma??={})[cell]={since:battle.time,charge};
        damage*=1+.12*charge;
        if(charge===4)target.plasmaHeatUntil=battle.time+2;
      }
      const blocked=damage*physical*defense/(100+defense);
      const resisted=reaction==='storm'?0:damage*(1-physical)*magicResistance(target,elements,battle.time);
      target.hp-=frostHit(battle,target,attack,damage-blocked-resisted);
      target.hit=battle.time;
      impact.push({x:target.x,y:target.y});
      if(frost&&target.hp>0){
        addFrost(target,frostPerHit,battle.time,modifiers);
        freezeWater(battle,target,tower,attackable,directColdHits,frostPerHit);
      }
      if(burn) {
        const fireMultiplier=1-(elementalResistancePct.flame??0)/100;
        const dps=burn*damage/profile.damage*fireMultiplier;
        target.burnDps=target.burning>0?Math.max(dps,target.burnDps):dps;
        target.burning=Math.max(target.burning,1.55+.13*extra);
      }
    }
    const position=({x,y})=>({x,y});
    if(reaction!=='storm'&&elements.includes('lightning'))conductWater(battle,[...hits,...chain],attackable,attackDamage,attack);
    const shot={kind:'shot',type,cell,tower:tower.placement,aim:tower.aim,x:enemy.x,y:enemy.y,
      impact,chain:chain.map(position),reaction,stream:pattern?.stream,finisher,area};
    if(pattern?.stream==='plasma'){
      shot.plasmaTarget=enemy.id;
      shot.plasmaCharge=enemy.plasma?.[cell]?.charge??0;
      shot.plasmaElapsed=battle.time-tower.volley.start;
    }
    battle.events.push(shot);
    genesisSupport(battle,tower,enemy,attackable,blockedCells);
  }
  let earnedGold=0;
  battle.enemies=battle.enemies.filter(unit=>{
    const enemy=ENEMIES[unit.type];
    if(unit.hp<=0){
      if(/^monsters\/\d+-\d+$/.test(enemy.art??''))battle.events.push({kind:'death',type:unit.type,x:unit.x,y:unit.y});
      const mission=missionById(unit.type);
      let amount=mission?.gold??enemyGold(unit.type,modifiers,useCard(battle,48)?2:1);
      if(!mission&&modifiers.bounty&&++battle.cardKills%10===0)amount+=modifiers.bounty;
      earnedGold+=amount;
      if(amount)battle.events.push({kind:'gold',x:unit.x,y:unit.y,amount,
        ...(mission?{mission:mission.id}:unit.type===battle.bossType?{boss:true}:{})});
      if(mission)battle.events.push({kind:'death',type:unit.type,x:unit.x,y:unit.y});
      return false;
    }
    if(unit.progress<ROAD_LENGTH)return true;
    if(battle.hp>0){
      const reduction=missionById(unit.type)?0:useCard(battle,47,enemy.gateDamage);
      const damage=Math.min(battle.hp,enemy.gateDamage-reduction);
      battle.hp-=damage;
      battle.events.push({kind:'leak',x:unit.x,y:unit.y,damage});
    }
    if(unit.type===battle.bossType)battle.failure='boss-escaped';
    return false;
  });

  const campaignEmpty=battle.queue.every(unit=>missionById(unit.type))&&battle.enemies.every(unit=>missionById(unit.type));
  if(battle.bossPhase==='escort'&&battle.hp>0&&campaignEmpty){
    battle.bossPhase='warning';
    battle.queue.push({type:battle.bossType,at:battle.entryTime+BOSS_WARNING_SECONDS});
    battle.queue.sort((a,b)=>a.at-b.at);
  }
  const empty=!battle.queue.length&&!battle.enemies.length;
  const streaming=empty&&battle.towers.some(tower=>tower.volley?.end>battle.time&&tower.volley.streamReach!==undefined);
  battle.done=battle.hp===0||Boolean(battle.failure)||((battle.missionOnly?empty:campaignEmpty)&&!streaming&&battle.bossPhase!=='warning');
  return earnedGold;
}
export function stageClearReward(wave) {
  return (wave+1)%STAGE_SIZE===0 ? 100*(wave+1)/STAGE_SIZE : 0;
}

export function stagePayout(state) {
  return goldPayout(stageClearReward(state.wave),cardEffects(state).stageGold);
}

function checkpoint(state) {
  const {wave,board,merges,builds,buildTier,gold,hp,cardUses,cardKills,cards,shownCards,cardOffer,supplies,flow,shutdown,rollback}=state;
  return {wave,board,merges,builds,buildTier,gold,hp,maxHp:GATE_MAX_HP,cardUses,cardKills,cards,shownCards,cardOffer,supplies,flow,shutdown,rollback};
}

export function finish(state,battle,total) {
  const hp=battle.hp;
  const outcome=hp===0||battle.failure?'loss':state.wave+1===total?'win':null;
  const wave=state.wave+Number(!outcome);
  const intermission=!outcome&&wave%STAGE_SIZE===0;
  const gold=state.gold+(battle.done&&hp>0&&!battle.failure?(battle.clearGold??CLEAR_GOLD)+stagePayout(state):0);
  const cardUses=battle.cardUses??state.cardUses??{};
  const next={...state,hp:intermission?Math.max(GATE_MAX_HP,hp):hp,outcome,failure:battle.failure??null,wave,intermission,gold,
    cardUses,cardKills:battle.cardKills??state.cardKills};
  next.flow=intermission||outcome?null:battle.flow;
  next.shutdown=intermission||outcome?0:battle.shutdown??0;
  next.rollback=intermission||outcome?0:restoreRollback(battle.rollback);
  if(intermission||outcome==='win')next.cardUses=expireCards(next,outcome==='win');
  if(intermission){
    if(battle.done){
      const stage=wave/STAGE_SIZE;
      next.cardOffer=stageOffer(next,stage,slot=>mergeRoll(state.seed^0x2b8b4567,stage*3+slot),MAX_GRADE);
      next.shownCards=[...new Set([...(state.shownCards??[]),...next.cardOffer])];
    }
    next.checkpoint=checkpoint(next);
  }
  return next;
}

export function selectReward(state,id,target) {
  if(state.outcome||state.wave<STAGE_SIZE||!state.cardOffer?.includes(id)) return null;
  const stage=stageInfo(state.wave).number-1;
  const {board}=state;
  const next={...state,cardOffer:null,cards:[...state.cards,{id,stage}]};
  const record=next.cards.at(-1);
  if(CARDS[id].effects){
    next.checkpoint=checkpoint(next);
    return next;
  }
  if(TEMPORARY[id]){
    next.cardUses={...next.cardUses,[id]:TEMPORARY[id].count};
  }else if([41,42,51].includes(id)){
    const pool=promoteTargets(board,id,MAX_GRADE);
    if(id===42&&!pool.includes(target)||pool.length<(id===51?2:1))return null;
    const picks=[];
    const amount=id===51?2:1;
    for(let i=0;i<amount;i++){
      const roll=mergeRoll(state.seed^0x706a433c,stage*2+i);
      picks.push(pool.splice(id===42?pool.indexOf(target):Math.floor(roll*pool.length),1)[0]);
    }
    next.board=board.map((tower,index)=>picks.includes(index)?{...tower,rarity:tower.rarity+1}:tower);
    record.result=picks.map(index=>title(next.board[index])+' ('+(index%4+1)+'열 '+(Math.floor(index/4)+1)+'행)').join(', ')+' 등급 상승';
  }else{
    const gold={39:300,44:Math.min(150,board.filter(Boolean).length*15),46:100,52:stage*100}[id]??0;
    const lives=id===40?3:id===46?1:0;
    next.gold+=gold;
    next.hp+=lives;
    record.result=[gold?'+'+gold.toLocaleString('ko-KR')+'G':'',lives?'성문 체력 +'+lives:''].filter(Boolean).join(' · ');
  }
  next.checkpoint=checkpoint(next);
  return next;
}
