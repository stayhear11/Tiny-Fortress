import {watchGameUpdates} from './client-update.mjs?v=0.16.15';
import {CARDS,TEMPORARY,cardEffects,cardLines,effectText,offerEffectRows,promoteTargets,remaining} from './reward-cards.mjs?v=0.16.15';
import {TOWERS,ENEMIES,enemyHealth,enemyDefense,enemyGold,MAX_TIER,GRADE_FUSION_TIER,FUSION_ODDS,grade,title,towerStats,canFuse,fusionBlueprint,evolutionBlueprint,fusionOutcomes,buildTier,buildUpgrade,buildUpgradeSaleBonus,buyBuildUpgrade,buildPrice,MAX_GRADE,salePrice,sellTower,buildTower,stageInfo,
  GATE_MAX_HP,newGame,restoreGame,mergeRoll,fuseTowers,startBattle,syncBattleTowers,step,finish,SHOP_ITEMS,buySupply,beltMotionTime,conveyorSpeed,advanceShutdown,activateFlow,activateShutdown,activateRollback,advanceRollback,rollbackMotionTime,advanceFlow,selectReward,launchMission,finishMissionBattle,carryMissionBattle} from './engine.mjs?v=0.16.15';
import {MISSIONS,enemySpritePath,activeMission,advanceMissionClock,missionStageActive,missionStatus} from './missions.mjs?v=0.16.15';
import {CAMPAIGN} from './stages.mjs?v=0.16.15';
import {MONSTER_ELEMENTS} from './monster-roster.mjs?v=0.16.15';
import {createBoard} from './board.mjs?v=0.16.15';
import {restoreBattle,snapshotBattle} from './battle-session.mjs?v=0.16.15';
import {createGoldEffects} from './gold-effects.mjs?v=0.16.15';
import {createTowerActionVisual,TOWER_ACTION_MS} from './tower-action-effects.mjs?v=0.16.15';
import {flowEntries,towerFacing} from './map.mjs?v=0.16.15';
import {towerArtMarkup} from './tower-art.mjs?v=0.16.15';
import {mainTowerAttributes,towerAttributeName} from './towers.mjs?v=0.16.15';

const byId=id=>document.getElementById(id);
const canvas=byId('field'), towerPanel=byId('towerDetails'), lossScene=byId('lossScene');
const boardFrame=canvas.parentElement;
const dialog=byId('modal'), navigation=byId('navigation');
const rewardOffer=byId('rewardOffer'), rewardLog=byId('rewardLog'), rewardOptions=byId('rewardOptions');
const promotionPrompt=byId('promotionPrompt');
const promotionLockedRegions=document.querySelectorAll('.hud,.scouting,.controls');
const SURPRISE_PROMOTION_CARD_ID=41;
const PROMOTION_CARD_ID=42;
const PROMOTION_REVEAL_MS=1600;
let promotionTargets=null,promotionReveal=null;
const openCards=byId('openCards'), effectTab=byId('effectTab'), historyTab=byId('historyTab');
const shopDialog=byId('shopDialog'), shopButton=byId('shopButton');
const missionDialog=byId('missionDialog'),missionButton=byId('missionButton'),missionList=byId('missionList');
const missionBossStatus=byId('missionStatus'), missionNotice=byId('missionNotice');
let missionNoticeTimeout;
const missionSections=MISSIONS.map(({id,difficulty,name,gold,art,color})=>{
  const section=document.createElement('article');
  section.className='mission-item';
  section.style.setProperty('--mission-color',color);
  section.innerHTML='<img src="'+enemySpritePath(art)+'" alt=""><div class="mission-identity"><h3>'+difficulty+'</h3>'+
    '<p>'+name+'</p><p class="mission-hp"></p></div><strong class="mission-gold">'+gold.toLocaleString('ko-KR')+'G</strong>'+
    '<button class="shop-button mission-start" type="button" data-mission="'+id+'"></button>';
  missionList.append(section);
  return {id,section,hpLabel:section.querySelector('.mission-hp'),button:section.querySelector('button')};
});
const shopSections=[...shopDialog.querySelectorAll('.shop-item[data-item]')];
const buildUpgradeBuy=byId('buildUpgradeBuy');
const flowButton=byId('flowButton'), flowStatus=byId('flowStatus'), flowTargets=byId('flowTargets'), flowCancel=byId('flowCancel');
const shutdownButton=byId('shutdownButton'), shutdownStatus=byId('shutdownStatus');
const flowCount=byId('flowCount'), shutdownCount=byId('shutdownCount');
const rollbackButton=byId('rollbackButton'), rollbackCount=byId('rollbackCount'), rollbackStatus=byId('rollbackStatus');
const flowNames={north:'북쪽',east:'동쪽',south:'남쪽'};
const pauseButton=byId('pauseGame'), pauseDialog=byId('pauseDialog'), resumeButton=byId('resumeGame');
const {render:renderBoard,projectCoin,invalidate:invalidateBoard}=createBoard(canvas);
const goldEffects=createGoldEffects(canvas,byId('gold'),byId('goldCoins'),byId('goldGains'),projectCoin);
const path=type=>'./art/'+(TOWERS[type]?.assets[0]??type)+'.webp';
const store={
  get(key) {try{return JSON.parse(localStorage.getItem('fortress.v1.'+key));}catch{return null;}},
  set(key,value) {try{localStorage.setItem('fortress.v1.'+key,JSON.stringify(value));return true;}catch{return false;}},
};
const {session,...campaign}=store.get('campaign')??{};
let state=restoreGame(campaign);
const resumed=session?.version===1&&!state.outcome?session:null;
let battle=restoreBattle(state,CAMPAIGN[state.wave],resumed?.battle);
let selected=resumed?.selected??null,effects=[];
let placingTower=resumed?.placingTower===true;
const buildPreviews=new Set(placingTower&&Array.isArray(resumed.buildPreviews)?resumed.buildPreviews.filter(index=>Number.isInteger(index)&&state.board[index]===null):[]);
const WAVE_BREAK_SECONDS=2;
const REWARD_AFTER_BOSS_PICKUP_MS=500;
let nextWaveIn=(battle&&!battle.missionOnly)||resumed?.nextWaveIn==null?null:Math.min(resumed.nextWaveIn,WAVE_BREAK_SECONDS);
const LOSS_SCENE_MS=3000;
let lossEndsAt=null;
let pendingResult=null, paused=Boolean(battle||nextWaveIn!==null);
const shotVisualIndex=new Map();
let lastFrame=performance.now(),gameTime=0,nextSaveAt=0;
let combatTime=battle?(resumed.combatTime??0):0;
let pendingBossCoin=null;
let bossRewardAt=null;
if(resumed?.bossCoin?.event?.boss&&Number.isFinite(resumed.bossCoin.age)){
  const {event,age}=resumed.bossCoin;
  pendingBossCoin={event,startedAt:-Math.max(0,age)};
  goldEffects.drop(event,pendingBossCoin.startedAt);
}else if(Number.isFinite(resumed?.bossRewardDelay)){
  bossRewardAt=Math.max(0,resumed.bossRewardDelay);
}
const cells=[], gate=byId('gate'), waveAnnouncement=byId('waveAnnouncement');
const bossWarning=byId('bossWarning'), bossStatus=byId('bossStatus'), bossHealth=byId('bossHealth');
const warningBossName=byId('warningBossName'), bossName=byId('bossName'), bossHp=byId('bossHp');
const cellsLayer=byId('cells'), dragTower=byId('dragTower'), buyTower=byId('buyTower');
const saleZone=byId('saleZone'), saleGold=byId('saleGold');
const buildActions=byId('buildActions'), buildCost=byId('buildCost'), confirmBuild=byId('confirmBuild'), cancelBuild=byId('cancelBuild');
const buildToast=byId('buildToast'), removeBuildButtons=[];
const TOWER_SOURCE_RELEASE_MS=1000;
const pendingTowerActions=new Set();
const hiddenActionCells=new Set();
const actionCells=new Set();
let gesture=null, suppressCellClick=false, buildToastTimeout;
for(let i=0;i<16;i++) {
  const tile=document.createElement('div');
  tile.className='tile';
  const cell=document.createElement('button');
  cell.className='cell';
  cell.dataset.index=i;
  cell.innerHTML='<span class="tower-badges" aria-hidden="true" hidden><span class="tile-tier"></span></span><span class="tile-name" aria-hidden="true"></span>';
  cell.addEventListener('click',()=>useCell(i));

  const removeBuild=document.createElement('button');
  removeBuild.className='cancel-tile-build';
  removeBuild.setAttribute('aria-label',(i%4+1)+'열 '+(Math.floor(i/4)+1)+'행 건설 취소');
  removeBuild.innerHTML='<span aria-hidden="true">×</span>';
  removeBuild.hidden=true;
  removeBuild.addEventListener('click',()=>{
    buildPreviews.delete(i);
    save();
    updateControls();
    cell.focus({preventScroll:true});
  });

  tile.append(cell,removeBuild);
  cellsLayer.append(tile);
  cells.push(cell);
  removeBuildButtons.push(removeBuild);
}
cellsLayer.addEventListener('click',event=>{
  if(suppressCellClick&&event.detail>0){
    event.preventDefault();
    event.stopPropagation();
    suppressCellClick=false;
  }
},true);

cellsLayer.addEventListener('pointerdown',event=>{
  if(promotionTargets||!event.isPrimary||event.button!==0||gesture) return;
  suppressCellClick=false;
  const cell=event.target.closest('.cell');
  if(!cell||cell.disabled)return;
  const index=Number(cell.dataset.index);
  if(!state.board[index])return;
  gesture={index,cell,id:event.pointerId,x:event.clientX,y:event.clientY,dragging:false,target:null};
  cell.setPointerCapture(event.pointerId);
});

function dragTarget(event,{index}) {
  const {clientX:x,clientY:y}=event;
  if(!saleZone.hidden){
    const {left,right,top,bottom}=saleZone.getBoundingClientRect();
    if(x>=left&&x<right&&y>=top&&y<bottom)return 'sell';
  }
  const cell=document.elementFromPoint(x,y)?.closest('.cell');
  if(!cell||!cellsLayer.contains(cell))return null;
  const target=Number(cell.dataset.index);
  return target!==index&&!actionCells.has(target)&&canFuse(state.board[index],state.board[target])?target:null;
}

cellsLayer.addEventListener('pointermove',event=>{
  if(!gesture||gesture.id!==event.pointerId) return;
  if(!gesture.dragging){
    if(Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)<8) return;
    gesture.dragging=true;
    gesture.cell.classList.add('drag-source');
    dragTower.innerHTML=towerArtMarkup(state.board[gesture.index]);
    dragTower.hidden=false;
    updateControls();
  }
  dragTower.style.left=event.clientX+'px';
  dragTower.style.top=event.clientY+'px';
  const target=dragTarget(event,gesture);
  if(target===gesture.target) return;
  gesture.target=target;
  updateControls();
});

function finishGesture(event,drop) {
  if(!gesture||gesture.id!==event.pointerId) return;
  const active=gesture;
  const {index,cell,dragging}=active;
  gesture=null;
  if(!dragging) return;
  suppressCellClick=true;
  cell.classList.remove('drag-source');
  dragTower.hidden=true;
  const destination=drop&&canEditBoard()?dragTarget(event,active):null;
  if(destination==='sell')applySale(index);
  else if(destination!==null)applyFusion(index,destination);
  else updateControls();
}

cellsLayer.addEventListener('pointerup',event=>finishGesture(event,true));
cellsLayer.addEventListener('pointercancel',event=>finishGesture(event,false));
cellsLayer.addEventListener('lostpointercapture',event=>finishGesture(event,false));

// Run before other click handlers can select a tower (for example after building).
document.addEventListener('click',event=>{
  if(selected===null||gesture||!canEditBoard()||
    cellsLayer.contains(event.target)||towerPanel.contains(event.target))return;
  selected=null;
  updateControls();
  save();
},true);

const currentWave=()=>CAMPAIGN[state.wave];
const currentStage=()=>stageInfo(state.wave);
const boardFull=()=>state.board.every(Boolean);
// Keep pending orders out of the saved balance until the batch is installed.
const availableGold=()=>state.gold-buildPrice(state,buildPreviews.size);
const canEditBoard=()=>!paused&&!promotionReveal&&!state.outcome&&!state.cardOffer&&!state.buildUnlockPending&&!battle?.done&&flowTargets.hidden;
const campaignRunning=()=>missionStageActive(battle,nextWaveIn);
const stageRunning=()=>battle!==null||nextWaveIn!==null;
const towerAttributeBadge=kind=>'<span class="tower-attribute" data-attribute="'+kind+'"></span>';
const towerAttributeLabel=type=>mainTowerAttributes(type).map(kind=>' · '+towerAttributeName(kind)).join('');
const towerLabel=t=>title(t)+' · '+t.tier+'단계 · '+grade(t.rarity).name;
function setFlowSelection(open) {
  flowTargets.hidden=!open;
  flowCancel.hidden=!open;
  flowButton.setAttribute('aria-expanded',String(open));
}
function updateSupplyControls() {
  const flow=flowEntries(battle?battle.flow:state.flow);
  const shutdown=battle?battle.shutdown:state.shutdown;
  const rollback=(battle?battle.rollback:state.rollback)??0;
  const unavailable=paused||!battle||battle.done;
  flowButton.disabled=unavailable||!state.supplies.flow;
  shutdownButton.disabled=unavailable||!state.supplies.shutdown||shutdown>0;
  rollbackButton.disabled=unavailable||!state.supplies.rollback||rollback>0;
  rollbackButton.toggleAttribute('data-active',rollback>0);
  rollbackStatus.hidden=!(rollback>0);
  if(rollback>0){const label='롤백 '+Math.ceil(rollback)+'초';if(rollbackStatus.textContent!==label)rollbackStatus.textContent=label;}
  flowButton.toggleAttribute('data-active',flow.length>0);
  shutdownButton.toggleAttribute('data-active',shutdown>0);
  for(const [count,item] of [[flowCount,'flow'],[shutdownCount,'shutdown'],[rollbackCount,'rollback']]){
    const quantity=String(state.supplies[item]??0);
    if(count.textContent!==quantity)count.textContent=quantity;
  }
  flowStatus.hidden=flow.length===0;
  if(flow.length){
    const label=flow.map(({line,remaining})=>flowNames[line]+' '+Math.ceil(remaining)+'초').join(' · ');
    if(flowStatus.textContent!==label)flowStatus.textContent=label;
  }
  shutdownStatus.hidden=!(shutdown>0);
  if(shutdown>0){
    const label='셧다운 '+Math.ceil(shutdown)+'초';
    if(shutdownStatus.textContent!==label)shutdownStatus.textContent=label;
  }
  if(flowButton.disabled&&!flowTargets.hidden)setFlowSelection(false);
}
function updateShop() {
  byId('shopGold').textContent=availableGold().toLocaleString('ko-KR')+'G';
  const upgrade=buildUpgrade(state);
  const saleBonus=buildUpgradeSaleBonus(state);
  byId('buildUpgradeLevel').textContent=buildTier(state)+'단계 건설 가능'+(saleBonus?' · 판매 환급률 +'+saleBonus+'%p':'');
  byId('buildUpgradeName').textContent=upgrade?'기본 타워 업그레이드 '+['','I','II','III','IV'][upgrade.tier-1]:'기본 타워 업그레이드 완료';
  byId('buildUpgradeDescription').textContent=upgrade?
    upgrade.tier+'단계 타워 즉시 건설 · 기본 건설비 '+(100*2**(upgrade.tier-1)).toLocaleString('ko-KR')+'G · '+(upgrade.tier===5?'유니크 30% / 레전드 70%':grade(upgrade.tier-1).name+'/'+grade(upgrade.tier).name+' 각 50%')+
      ' · 판매 환급률 +'+(buildUpgradeSaleBonus({buildTier:upgrade.tier})-saleBonus)+'%p':
    '5단계 타워까지 직접 건설할 수 있습니다.';
  buildUpgradeBuy.textContent=upgrade?upgrade.price.toLocaleString('ko-KR')+'G 구매':'완료';
  buildUpgradeBuy.disabled=!upgrade||paused||Boolean(state.outcome||state.cardOffer)||availableGold()<upgrade.price;
  for(const section of shopSections){
    const item=section.dataset.item;
    const {name,price}=SHOP_ITEMS[item];
    const buy=section.querySelector('[data-buy]');
    const quantity=state.supplies[item]??0;
    section.querySelector('.shop-stock').textContent='보유 '+quantity+'개';
    buy.textContent=price+'G 구매';
    buy.setAttribute('aria-label',name+' '+price+'G 구매');
    buy.disabled=paused||Boolean(state.outcome||state.cardOffer)||availableGold()<price;
  }
}
shopButton.onclick=()=>{
  setFlowSelection(false);
  updateControls();
  shopDialog.showModal();
  updateShop();
};
shopDialog.addEventListener('click',event=>{
  const purchase=event.target.closest('[data-buy]');
  if(!purchase||purchase.disabled)return;
  const next=purchase.dataset.buy==='build-upgrade'?buyBuildUpgrade(state):buySupply(state,purchase.dataset.buy);
  if(!next)return;
  state=next;
  save();
  updateControls();
});
function showMissionNotice(message) {
  clearTimeout(missionNoticeTimeout);
  missionNotice.textContent=message;
  if(message)missionNoticeTimeout=setTimeout(()=>{missionNotice.textContent='';},1000);
}

function updateMissions() {
  const active=activeMission(battle);
  const inStage=missionStageActive(battle,nextWaveIn);
  const modifiers=battle?.modifiers??cardEffects(state);
  const activeBoss=active&&battle.enemies.find(unit=>unit.type===active);
  for(const {id,section,hpLabel,button} of missionSections){
    const maxHp=activeBoss?.type===id?activeBoss.maxHp:enemyHealth(id,modifiers);
    const hpText='HP '+maxHp.toLocaleString('ko-KR');
    if(hpLabel.textContent!==hpText)hpLabel.textContent=hpText;
    const {locked,remaining}=missionStatus(state,id);
    const seconds=Math.ceil(remaining/1000);
    const cooldown=Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    const label=active===id?'진행 중':locked?'잠김':seconds?cooldown:
      Object.hasOwn(state.missionClears,id)?'재도전':'도전';
    if(button.textContent!==label)button.textContent=label;
    button.disabled=Boolean(!inStage||locked||remaining||active||battle?.done||paused);
    section.toggleAttribute('data-locked',locked);
    section.toggleAttribute('data-active',active===id);
    button.title=locked?'이전 난이도를 먼저 클리어하세요.':seconds?'재도전까지 남은 시간':'';
    if(seconds&&active!==id&&!locked)button.setAttribute('aria-label','재도전까지 '+seconds+'초');
    else button.removeAttribute('aria-label');
  }
}
missionButton.onclick=()=>{
  if(missionButton.disabled)return;
  setFlowSelection(false);
  navigation.open=false;
  closeScoutDetails();
  updateControls();
  updateMissions();
  missionDialog.showModal();
};
missionList.addEventListener('click',event=>{
  const button=event.target.closest('[data-mission]');
  if(!button||button.disabled||paused)return;
  const next=launchMission(state,battle,button.dataset.mission,nextWaveIn);
  if(!next){updateMissions();return;}
  if(!battle){
    combatTime=0;
    effects=[];
    shotVisualIndex.clear();
  }
  battle=next;
  selected=null;
  missionDialog.close();
  save();
  update();
});
function useShutdown() {
  if(paused||!activateShutdown(state,battle))return;
  setFlowSelection(false);
  save();
  updateControls();
}
shutdownButton.onclick=useShutdown;
rollbackButton.onclick=()=>{
  if(paused||!activateRollback(state,battle))return;
  setFlowSelection(false);
  save();
  updateControls();
};
function cancelFlowSelection() {
  setFlowSelection(false);
  updateControls();
  flowButton.focus({preventScroll:true});
}
function openFlowSelection(keyboard) {
  if(gesture)finishGesture({pointerId:gesture.id},false);
  setFlowSelection(true);
  updateControls();
  if(keyboard)flowTargets.querySelector('button').focus({preventScroll:true});
}
flowButton.onclick=event=>{
  if(!flowTargets.hidden)cancelFlowSelection();
  else openFlowSelection(event.detail===0);
};
flowTargets.addEventListener('click',event=>{
  const target=event.target.closest('[data-line]');
  if(paused||flowTargets.hidden||!target||!activateFlow(state,battle,target.dataset.line))return;
  setFlowSelection(false);
  save();
  updateControls();
});
flowCancel.onclick=cancelFlowSelection;
document.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||flowTargets.hidden)return;
  event.preventDefault();
  cancelFlowSelection();
});
function save() {
  const session={version:1,battle:snapshotBattle(battle),nextWaveIn,combatTime,selected,
    placingTower,buildPreviews:[...buildPreviews],towerActions:[...pendingTowerActions].map(({action})=>action),choosingPromotion:Boolean(promotionTargets),
    bossCoin:pendingBossCoin&&{event:pendingBossCoin.event,age:gameTime-pendingBossCoin.startedAt},
    bossRewardDelay:bossRewardAt===null?null:Math.max(0,bossRewardAt-gameTime)};
  const saved=store.set('campaign',{...state,session});
  nextSaveAt=gameTime+1000;
  return saved;
}

function showPauseDialog() {
  document.body.classList.toggle('game-paused',paused);
  if(paused&&!document.hidden&&!pauseDialog.open)pauseDialog.showModal();
}

function pauseGame() {
  if(state.outcome)return;
  if(!stageRunning()){
    save();
    return;
  }
  if(!paused){
    paused=true;
    if(gesture)finishGesture({pointerId:gesture.id},false);
    navigation.open=false;
    closeScoutDetails();
    updateControls();
    save();
  }
  showPauseDialog();
}
function updateHud() {
  const hp=battle?.hp??state.hp,stage=currentStage();
  const heart=byId('hearts');
  const gateHealth=hp+' / '+GATE_MAX_HP;
  heart.setAttribute('aria-label','성문 체력 '+gateHealth);
  heart.innerHTML='<span aria-hidden="true">♥ '+gateHealth+'</span>';
  openCards.querySelector('b').textContent=state.cards.length;
  byId('modeName').textContent='스테이지 '+stage.number+' / '+stage.count;
  byId('waveLabel').textContent=stage.wave+' / '+stage.size;
  byId('progress').innerHTML=Array.from({length:stage.size},(_,i)=>'<i class="'+(i===stage.wave-1?'current':i<stage.wave-1?'past':'')+'"></i>').join('');
}
const scout=byId('scout'), scoutDetails=byId('scoutDetails');
const enemyRoles={normal:'일반',elite:'정예',boss:'보스'};
let scoutButton=null;

function closeScoutDetails() {
  if(!scoutButton)return;
  scoutButton.setAttribute('aria-expanded','false');
  scoutButton=null;
  scoutDetails.hidden=true;
}

function renderScouting() {
  closeScoutDetails();
  const counts={};
  const plan=currentWave();
  for(const type of plan.columns.flat()) counts[type]=(counts[type]??0)+1;
  if(plan.boss)counts[plan.boss]=1;
  scout.innerHTML=Object.entries(ENEMIES).filter(([type])=>counts[type]).map(([type,enemy])=>
    '<button type="button" class="scout-unit" data-role="'+enemy.role+'" data-enemy="'+type+'" aria-expanded="false" aria-controls="scoutDetails"><img alt="" src="'+path(enemy.art??type)+'"><span>'+enemy.name+'</span><b>'+counts[type]+'</b></button>').join('');
}

scout.addEventListener('click',event=>{
  const button=event.target.closest('button[data-enemy]');
  if(!button)return;
  const wasOpen=scoutButton===button;
  closeScoutDetails();
  if(wasOpen)return;
  scoutButton=button;
  const type=button.dataset.enemy;
  const {name,role,gateDamage,elementalResistancePct}=ENEMIES[type];
  const modifiers=cardEffects(state);
  const defense=enemyDefense(type,modifiers);
  byId('scoutName').textContent=name;
  byId('scoutRole').textContent=enemyRoles[role];
  byId('scoutHp').textContent=enemyHealth(type,modifiers).toLocaleString('ko-KR');
  byId('scoutDefense').textContent=Math.round(defense).toLocaleString('ko-KR');
  byId('scoutDefenseNote').hidden=!defense;
  byId('scoutGold').textContent=enemyGold(type,modifiers).toLocaleString('ko-KR')+'골드';
  byId('scoutGateDamage').textContent=gateDamage;
  const resistances=Object.entries(elementalResistancePct).map(([element,percent])=>MONSTER_ELEMENTS[element]+' '+percent+'%');
  byId('scoutResistanceRow').hidden=resistances.length===0;
  byId('scoutResistance').textContent=resistances.join(' · ');
  scoutDetails.style.setProperty('--scout-anchor',button.offsetLeft+'px');
  scoutDetails.hidden=false;
  button.setAttribute('aria-expanded','true');
});

document.addEventListener('pointerdown',event=>{
  if(scoutButton&&!scout.contains(event.target)&&!scoutDetails.contains(event.target))closeScoutDetails();
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&scoutButton)closeScoutDetails();
});
function fusionPreview(a,b) {
  const {types}=fusionBlueprint(a,b);
  const tier=Math.min(a.tier+1,GRADE_FUSION_TIER);
  const result=types.length===1?title({type:types[0],tier}):'무작위 포탑 · 5종 각 20%';
  const totals=new Map();
  for(const {rarity,percent} of fusionOutcomes(a.rarity,b.rarity,a.tier===GRADE_FUSION_TIER)) totals.set(rarity,(totals.get(rarity)??0)+percent);
  const grades=[...totals].sort(([a],[b])=>a-b).map(([rarity,percent])=>grade(rarity).name+' '+percent+'%');
  const evolution=evolutionBlueprint(a,b);
  return result+' · '+tier+'단계 · '+grades.join(' / ')+(evolution?' / 6단계 '+title({type:evolution.type,tier:6})+' 진화 가능':'');
}
function towerDetailsMarkup(tower) {
  const stats=towerStats(tower,cardEffects(state));
  const {pattern,chainLimit,chainRange,areaRadius,splashRadius,stormRadius,waterRadius}=stats;
  const hasArea=Boolean(areaRadius||splashRadius||stormRadius);
  const radiusText=(label,value)=>label+' '+Number(value.toFixed(2))+'칸';
  const summary=[
    pattern?.shots>1?(pattern.stream?'최대 '+pattern.shots+'타격':pattern.shots+'연발'):'',
    hasArea?'범위 내 적':chainLimit?'최대 '+chainLimit+'마리':'최대 1마리',
    hasArea&&chainLimit?'연쇄 최대 '+chainLimit+'마리':'',
    areaRadius?radiusText('피해 반경',areaRadius):'',
    splashRadius?radiusText(pattern?.finishingBlast?'마지막 탄 반경':'폭발 반경',splashRadius):'',
    stormRadius?radiusText('낙뢰 반경',stormRadius):'',
    waterRadius?radiusText('물길 반경',waterRadius):'',
    chainLimit?radiusText('연쇄 거리',chainRange):'',
  ].filter(Boolean);
  return '<strong>'+towerLabel(tower)+'</strong>'+
    '<dl><div><dt>타격당 피해</dt><dd>'+Number(stats.damage.toFixed(1))+'</dd></div>'+
    '<div><dt>'+(stats.pattern?'공격 주기':'공격 간격')+'</dt><dd>'+stats.cooldown.toFixed(2)+'초</dd></div>'+
    '<div><dt>사거리</dt><dd>'+stats.range.toFixed(2)+'칸</dd></div></dl>'+
    '<p class="tower-attack-stats">'+(tower.tier===6?TOWERS[tower.type].description:summary.join(' · '))+'</p>';
}

function positionTowerDetails(panel,anchor) {
  const bounds=panel.offsetParent.getBoundingClientRect();
  const tile=anchor.getBoundingClientRect();
  const gap=6;
  const width=panel.offsetWidth,height=panel.offsetHeight;
  const x=tile.left-bounds.left+(tile.width-width)/2;
  const above=tile.top-bounds.top-height-gap;
  const below=tile.bottom-bounds.top+gap;
  panel.style.left=Math.max(gap,Math.min(x,bounds.width-width-gap))+'px';
  panel.style.top=Math.max(gap,Math.min(above>=gap?above:below,bounds.height-height-gap))+'px';
}

function updateTowerDetails(tower) {
  towerPanel.hidden=!tower;
  if(!tower)return;
  byId('towerStats').innerHTML=towerDetailsMarkup(tower);
}
document.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||towerPanel.hidden||document.querySelector('dialog[open]'))return;
  selected=null;
  updateControls();
  save();
});

function updateControls() {
  updateSupplyControls();
  const editingLocked=!canEditBoard();
  const full=boardFull();
  const currentBuildTier=buildTier(state);
  cellsLayer.classList.toggle('placing-tower',placingTower);
  const dragging=Boolean(gesture?.dragging);
  const source=dragging?gesture.index:null;
  saleZone.hidden=!dragging||editingLocked;
  saleZone.toggleAttribute('data-sale-hover',!saleZone.hidden&&gesture.target==='sell');
  if(!saleZone.hidden){
    saleGold.textContent=salePrice(state.board[source],state).toLocaleString('ko-KR')+' G';
  }
  const placed=state.board[selected];
  cells.forEach((button,i)=>{
    const tower=state.board[i];
    const pending=buildPreviews.has(i);
    const eligible=Boolean(promotionTargets?.has(i));
    button.disabled=promotionTargets?!eligible:editingLocked||actionCells.has(i);
    button.toggleAttribute('data-tower-action',actionCells.has(i));
    button.toggleAttribute('data-promotion-target',eligible);
    button.toggleAttribute('data-occupied',Boolean(tower));
    button.toggleAttribute('data-build-preview',pending);
    removeBuildButtons[i].hidden=!pending;
    const fusible=dragging&&!editingLocked&&i!==source&&!actionCells.has(i)&&canFuse(state.board[source],tower);
    button.toggleAttribute('data-fusion-blocked',dragging&&!editingLocked&&Boolean(tower)&&i!==source&&!fusible);
    button.toggleAttribute('data-fusion-target',fusible);
    button.classList.toggle('drop-fuse',fusible&&dragging&&i===gesture.target);
    if(fusible)button.title=fusionPreview(state.board[source],tower);
    else button.removeAttribute('title');
    const [badges,nameTag]=button.children;
    badges.hidden=nameTag.hidden=!tower||hiddenActionCells.has(i);
    if(tower){
      const tierText=String(tower.tier);
      const name=title(tower);
      const color=grade(tower.rarity).color;
      if(badges.dataset.type!==tower.type){
        badges.innerHTML='<span class="tile-tier"></span>'+mainTowerAttributes(tower.type).map(towerAttributeBadge).join('');
        badges.dataset.type=tower.type;
      }
      if(badges.firstElementChild.textContent!==tierText)badges.firstElementChild.textContent=tierText;
      if(nameTag.textContent!==name)nameTag.textContent=name;
      if(nameTag.style.getPropertyValue('--grade')!==color)nameTag.style.setProperty('--grade',color);
    }
    button.setAttribute('aria-label',(i%4+1)+'열 '+(Math.floor(i/4)+1)+'행 '+(tower?towerLabel(tower)+towerAttributeLabel(tower.type):pending?(currentBuildTier>1?currentBuildTier+'단계 타워 건설 예정':'화살탑 건설 예정'):'빈칸')+(eligible?' · 레어 승급 가능':fusible?' · 합성 가능':actionCells.has(i)?' · 작업 중':''));
    button.setAttribute('aria-pressed',String(selected===i||pending));
  });
  updateTowerDetails(!editingLocked&&!dragging&&!placingTower?placed:null);
  byId('gold').textContent=(availableGold()-(pendingBossCoin?.event.amount??0)).toLocaleString('ko-KR');
  buyTower.textContent='타워 건설';
  buyTower.disabled=placingTower||editingLocked||full;
  if(placingTower){
    const price=buildPrice(state,Math.max(1,buildPreviews.size));
    const quote='건설비용: '+price.toLocaleString('ko-KR')+'G';
    if(buildCost.textContent!==quote)buildCost.textContent=quote;
  }
  buildActions.hidden=!placingTower||dragging;
  confirmBuild.disabled=editingLocked||buildPreviews.size===0;
  cancelBuild.disabled=paused||!flowTargets.hidden;
  shopButton.disabled=paused||Boolean(promotionReveal)||placingTower||Boolean(pendingBossCoin||state.outcome||state.cardOffer);
  if(shopDialog.open)updateShop();
  missionButton.disabled=shopButton.disabled||!missionStageActive(battle,nextWaveIn)||Boolean(battle?.done);
  pauseButton.disabled=paused||!stageRunning()||Boolean(state.outcome);
  openCards.disabled=lossEndsAt!==null||Boolean(promotionReveal);
  byId('launch').disabled=lossEndsAt!==null||Boolean(promotionReveal)||paused||placingTower||campaignRunning()||Boolean(state.cardOffer);
  byId('launch').textContent=state.outcome?'결과 보기':battle&&!battle.missionOnly?'전투 중':nextWaveIn!==null?'다음 웨이브':state.intermission?'스테이지 '+currentStage().number+' 시작':'출격';
}
function syncBossPresentation() {
  const warning=battle?.bossPhase==='warning';
  if(warning&&bossWarning.hidden){
    warningBossName.textContent=ENEMIES[battle.bossType].name+' 등장 임박';
  }
  bossWarning.hidden=!warning;
  canvas.parentElement.classList.toggle('boss-quake',warning);
  const boss=battle?.bossPhase==='active'?battle.enemies.find(unit=>unit.type===battle.bossType):null;
  bossStatus.hidden=!boss;
  if(boss)updateBossBar(boss,bossHealth,bossName,bossHp);
  const missionType=activeMission(battle);
  const mission=missionType&&battle.enemies.find(unit=>unit.type===missionType);
  missionBossStatus.hidden=!mission;
  missionBossStatus.classList.toggle('shares-board',Boolean(boss||warning));
  if(mission)updateBossBar(mission,byId('missionBossHealth'),byId('missionBossName'),byId('missionBossHp'));
}

function updateBossBar(unit,health,name,hpLabel) {
  const hp=Math.max(0,Math.ceil(unit.hp));
  if(health.max!==unit.maxHp)health.max=unit.maxHp;
  if(health.value!==hp)health.value=hp;
  const unitName=ENEMIES[unit.type].name;
  if(name.textContent!==unitName)name.textContent=unitName;
  const label=hp.toLocaleString('ko-KR')+' / '+unit.maxHp.toLocaleString('ko-KR');
  if(hpLabel.textContent!==label)hpLabel.textContent=label;
}
function update() {updateHud();renderScouting();updateControls();syncBossPresentation();}
function showBuildToast(message) {
  clearTimeout(buildToastTimeout);
  buildToast.textContent=message;
  if(message)buildToastTimeout=setTimeout(()=>{buildToast.textContent='';},2200);
}

function clearBuildMode() {
  placingTower=false;
  buildPreviews.clear();
  showBuildToast('');
}

function useCell(index) {
  if(promotionTargets){
    if(promotionTargets.has(index))claimReward(PROMOTION_CARD_ID,index);
    return;
  }
  if(!canEditBoard()||actionCells.has(index))return;
  const tower=state.board[index];
  if(placingTower){
    if(tower||buildPreviews.has(index))return;
    if(state.gold<buildPrice(state,buildPreviews.size+1)){
      showBuildToast('골드가 부족합니다.');
      return;
    }
    buildPreviews.add(index);
    save();
    showBuildToast('');
    updateControls();
    return;
  }
  selected=tower&&selected!==index?index:null;
  updateControls();
}

function commitBoard(next) {
  if(battle){
    next.board.forEach((tower,cell)=>{
      if(tower!==state.board[cell])shotVisualIndex.delete(cell);
    });
    syncBattleTowers(battle,next.board);
    battle.cardUses=next.cardUses;
  }
  state=next;
}

function playFusionEffect(index,gradeChange,resultGrade) {
  const layer=cellsLayer.getBoundingClientRect();
  const center=cell=>{
    const rect=cells[cell].getBoundingClientRect();
    return {x:rect.left-layer.left+rect.width/2,y:rect.top-layer.top+rect.height/2};
  };
  const to=center(index);
  const effect=document.createElement('div');
  effect.className='fusion-effect';
  effect.dataset.result=gradeChange>0?'up':gradeChange<0?'down':'same';
  effect.setAttribute('aria-hidden','true');
  Object.entries({
    '--to-x':to.x+'px','--to-y':to.y+'px',
    '--grade-color':resultGrade.color,
  }).forEach(([key,value])=>effect.style.setProperty(key,value));
  effect.innerHTML='<span class="fusion-impact"></span><span class="fusion-grade">'+
    (gradeChange>0?'↑ ':gradeChange<0?'↓ ':'')+resultGrade.name+'</span>';
  cellsLayer.append(effect);
  setTimeout(()=>effect.remove(),980);
}

function clearTowerActions() {
  for(const {visual} of pendingTowerActions)visual?.remove();
  pendingTowerActions.clear();
  hiddenActionCells.clear();
  actionCells.clear();
}

function startTowerActions(actions) {
  const started=[];
  for(const action of actions){
    const {source,target,kind,elapsed,releasedTower}=action;
    const tower=releasedTower??state.board[source];
    if(!Number.isInteger(source)||!cells[source]||!tower||!TOWERS[tower.type]||
      (!releasedTower&&actionCells.has(source))||(releasedTower&&(kind==='build'||elapsed<TOWER_SOURCE_RELEASE_MS))||
      !Number.isFinite(elapsed)||elapsed<0||elapsed>=TOWER_ACTION_MS)continue;
    if(kind==='fusion'){
      if(!Number.isInteger(target)||target===source||actionCells.has(target)||
        (!canFuse(tower,state.board[target])||action.evolve&&!evolutionBlueprint(tower,state.board[target])))continue;
      actionCells.add(target);
    }else if(kind!=='sale'&&kind!=='build')continue;
    action.aim??=battle?.towers.find(tower=>tower.cell===source)?.aim??towerFacing(source);
    if(!releasedTower){
      actionCells.add(source);
      hiddenActionCells.add(source);
    }
    const record={action,visual:null};
    pendingTowerActions.add(record);
    started.push(record);
  }
  if(!started.length)return;
  for(const tower of battle?.towers??[]){
    if(actionCells.has(tower.cell))delete tower.volley;
  }
  if(actionCells.has(selected))selected=null;
  updateControls();
  for(const record of started){
    const {action}=record;
    record.visual=createTowerActionVisual(action,action.releasedTower??state.board[action.source],cells,saleZone.parentElement);
    record.visual.render(record.action.elapsed);
  }
  save();
}

const evolutionDialog=byId('evolutionDialog');
let evolutionChoice=null;
function applyFusion(source,target) {
 const incoming=state.board[source],destination=state.board[target],choice=evolutionBlueprint(incoming,destination);
 if(!choice){startTowerActions([{kind:'fusion',source,target,elapsed:0}]);return;}
 evolutionChoice={source,target,incoming,destination};
 byId('evolutionPreview').innerHTML=towerArtMarkup({type:choice.type,tier:6})+'<strong>'+title({type:choice.type,tier:6})+'</strong><p>'+TOWERS[choice.type].description+'</p>';
 evolutionDialog.showModal();
 updateControls();
}
evolutionDialog.addEventListener('close',()=>{evolutionChoice=null;updateControls();});
evolutionDialog.addEventListener('click',event=>{
 const choice=event.target.closest('[data-fusion-choice]');
 if(!choice||!evolutionChoice)return;
 const {source,target,incoming,destination}=evolutionChoice;
 evolutionChoice=null;evolutionDialog.close();
 if(paused||!canEditBoard()||state.board[source]!==incoming||state.board[target]!==destination||actionCells.has(source)||actionCells.has(target))return;
 startTowerActions([{kind:'fusion',source,target,elapsed:0,evolve:choice.dataset.fusionChoice==='evolve'}]);
});

function applySale(source) {
  startTowerActions([{kind:'sale',source,elapsed:0}]);
}

function advanceTowerActions(dt) {
  let changed=false;
  for(const record of pendingTowerActions){
    const {action,visual}=record;
    const {kind,source,target}=action;
    action.elapsed+=dt*1000;
    if(kind!=='build'&&!action.releasedTower&&action.elapsed>=TOWER_SOURCE_RELEASE_MS){
      // The old tower still belongs to this action, even if its tile is used again.
      const board=state.board.slice();
      action.releasedTower=board[source];
      board[source]=null;
      commitBoard({...state,board});
      hiddenActionCells.delete(source);
      actionCells.delete(source);
      changed=true;
    }
    if(action.elapsed<TOWER_ACTION_MS){
      visual.render(action.elapsed);
      continue;
    }
    if(kind==='fusion'||kind==='sale'){
      const currentTower=state.board[source];
      const actionBoard=state.board.slice();
      actionBoard[source]=action.releasedTower;
      if(kind==='fusion'){
        const previousBest=Math.max(action.releasedTower.rarity,actionBoard[target].rarity);
        const board=fuseTowers(actionBoard,source,target,{
          roll:mergeRoll(state.seed,state.merges),typeRoll:mergeRoll(state.seed^0x3c6ef372,state.merges),evolve:action.evolve===true,
        });
        board[source]=currentTower;
        commitBoard({...state,board,merges:state.merges+1});
        const rarity=board[target].rarity;
        playFusionEffect(target,rarity-previousBest,grade(rarity));
        if(!placingTower&&!gesture&&selected===null)selected=target;
        actionCells.delete(target);
      }else{
        const sold=sellTower({...state,board:actionBoard},source);
        sold.board[source]=currentTower;
        commitBoard(sold);
      }
    }else{
      hiddenActionCells.delete(source);
      actionCells.delete(source);
    }
    visual.remove();
    pendingTowerActions.delete(record);
    changed=true;
  }
  if(changed){
    save();
    updateControls();
  }
}

buyTower.onclick=()=>{
  if(buyTower.disabled)return;
  if(gesture)finishGesture({pointerId:gesture.id},false);
  placingTower=true;
  selected=null;
  updateControls();
  cells.find((_,index)=>!state.board[index])?.focus({preventScroll:true});
};
confirmBuild.onclick=()=>{
  if(!placingTower||confirmBuild.disabled)return;
  const orders=[...buildPreviews];
  let next=state;
  for(const index of orders){
    next=buildTower(next,index);
    if(!next)return;
  }
  commitBoard(next);
  clearBuildMode();
  startTowerActions(orders.map(source=>({kind:'build',source,elapsed:0})));
};
cancelBuild.onclick=()=>{
  clearBuildMode();
  save();
  updateControls();
  buyTower.focus({preventScroll:true});
};
byId('launch').onclick=()=>{
  if(paused||promotionReveal||lossEndsAt!==null)return;
  if(state.outcome){
    showResult(pendingResult);
    pendingResult=null;
    return;
  }
  if(placingTower||campaignRunning()||state.cardOffer)return;
  if(gesture)finishGesture({pointerId:gesture.id},false);
  selected=null;
  startWave();
};
function startWave(carry=0) {
  nextWaveIn=null;
  const missionBattle=battle?.missionOnly?battle:null;
  battle=startBattle(state,currentWave(),missionBattle);
  if(!missionBattle){
    effects=[];
    shotVisualIndex.clear();
  }
  combatTime=carry;
  waveAnnouncement.textContent='WAVE '+currentStage().wave;
  waveAnnouncement.hidden=false;
  save();
  updateHud();updateControls();
}
function startLossScene() {
  lossEndsAt=performance.now()+LOSS_SCENE_MS;
  navigation.open=false;
  navigation.inert=true;
  lossScene.style.setProperty('--loss-duration',LOSS_SCENE_MS+'ms');
  lossScene.hidden=false;
  boardFrame.classList.add('defeat-playing');
}

function stopLossScene() {
  lossEndsAt=null;
  navigation.inert=false;
  boardFrame.classList.remove('defeat-playing');
  lossScene.hidden=true;
}

function finishBattle() {
  const previousGold=state.gold;
  const missionOnly=battle.missionOnly;
  state=missionOnly?finishMissionBattle(state,battle):finish(state,battle,CAMPAIGN.length);
  battle=missionOnly?null:carryMissionBattle(state,battle);
  waveAnnouncement.hidden=true;
  if(state.outcome)nextWaveIn=null;
  else if(!missionOnly&&!state.intermission)nextWaveIn=WAVE_BREAK_SECONDS;
  if(state.outcome||state.cardOffer){
    if(state.outcome&&rewardOffer.open)rewardOffer.close();
    if(evolutionDialog.open)evolutionDialog.close();
    if(shopDialog.open)shopDialog.close();
    if(missionDialog.open)missionDialog.close();
    if(gesture)finishGesture({pointerId:gesture.id},false);
    clearBuildMode();
    selected=null;
  }
  if(state.outcome==='loss')startLossScene();
  save();
  update();
  if(state.outcome)pendingResult=state.gold-previousGold;
  if(state.cardOffer)showReadyRewardOffer();
}
function tick(frameTime) {
  const dt=paused||rewardLog.open||document.hidden?0:Math.max(0,Math.min(1,(frameTime-lastFrame)/1000));
  lastFrame=frameTime;
  gameTime+=dt*1000;
  if(dt>0&&missionStageActive(battle,nextWaveIn)){
    const ready=advanceMissionClock(state,dt*1000);
    if(ready.length)showMissionNotice((ready.length===1?ready[0].difficulty:'미션 '+ready.length+'개')+' 재도전 가능');
  }
  const now=gameTime;
  let beltDistance=0, rollbackDistance=0;
  const betweenWaves=battle?.missionOnly&&nextWaveIn!==null;
  if(battle&&dt>0){
    const previousBeltTime=battle.beltTime, previousRollbackTime=battle.rollbackBeltTime??0;
    const battleTime=betweenWaves?Math.min(dt,nextWaveIn):dt;
    combatTime+=battleTime;
    if(battle.time-(battle.waveStartedAt??0)>=1.5)waveAnnouncement.hidden=true;
    let earnedGold=0,missionCleared=false;
    while(combatTime>=1/60&&!battle.done){
      combatTime-=1/60;
      earnedGold+=step(battle,1/60,actionCells);
      for(const event of battle.events){
        if(event.kind==='gold'){
          goldEffects.drop(event,now);
          if(event.mission){
            state.missionClears={...state.missionClears,[event.mission]:state.missionPlayTime};
            missionCleared=true;
          }
          if(event.boss&&state.wave<CAMPAIGN.length-1)pendingBossCoin={event,startedAt:now};
          continue;
        }
        const muzzleIndex=event.kind==='shot'?(shotVisualIndex.get(event.cell)??0):0;
        if(event.kind==='shot'&&!event.wave&&!event.zone&&event.networkSource===undefined)shotVisualIndex.set(event.cell,muzzleIndex+1);
        effects.push({...event,ms:now,muzzleIndex});
        if(event.kind==='leak'){
          gate.textContent=event.damage?'−'+event.damage:'방어';
          gate.classList.remove('flash');
          void gate.offsetWidth;
          gate.classList.add('flash');
          updateHud();
        }
      }
    }
    if(battle.done){
      // Tower actions can outlast combat. Keep the conveyor moving while they finish.
      battle.beltTime+=beltMotionTime(battle.shutdown,combatTime);
      battle.rollbackBeltTime+=rollbackMotionTime(battle.shutdown,battle.rollback,combatTime);
      battle.rollback=advanceRollback(battle.rollback,combatTime);
      battle.shutdown=advanceShutdown(battle.shutdown,combatTime);
      battle.flow=advanceFlow(battle.flow,combatTime);
      combatTime=0;
    }
    beltDistance=(battle.beltTime-previousBeltTime)*battle.beltSpeed;
    rollbackDistance=(battle.rollbackBeltTime-previousRollbackTime)*battle.beltSpeed;
    state.cardUses=battle.cardUses;
    state.cardKills=battle.cardKills;
    if(earnedGold)state={...state,gold:state.gold+earnedGold};
    if(missionCleared)save();
    if(battle.done&&!pendingTowerActions.size)finishBattle();
    else {
      syncBossPresentation();
      if(earnedGold)updateControls();
    }
    if(betweenWaves&&nextWaveIn!==null){
      nextWaveIn-=dt;
      if(nextWaveIn<=0)startWave(combatTime+dt-battleTime);
    }
  }else if(nextWaveIn!==null&&dt>0){
    const breakTime=Math.min(dt,nextWaveIn);
    const speed=conveyorSpeed(cardEffects(state));
    beltDistance=beltMotionTime(state.shutdown,breakTime)*speed;
    rollbackDistance=rollbackMotionTime(state.shutdown,state.rollback,breakTime)*speed;
    state.rollback=advanceRollback(state.rollback,breakTime);
    state.shutdown=advanceShutdown(state.shutdown,breakTime);
    state.flow=advanceFlow(state.flow,breakTime);
    nextWaveIn-=dt;
    if(nextWaveIn<=0)startWave(dt-breakTime);
  }
  if(dt>0){
    advanceTowerActions(dt);
    updateSupplyControls();
    if(missionDialog.open)updateMissions();
  }
  effects=effects.filter(e=>now-e.ms<(e.kind==='death'?1200:e.kind==='steam-cloud'?1050:780));
  renderBoard(state,battle,gesture?.dragging?gesture.index:selected,effects,now,buildPreviews,beltDistance,hiddenActionCells,promotionTargets,rollbackDistance);
  const goldAnimating=goldEffects.animate(now,event=>{
    if(event!==pendingBossCoin?.event)return;
    pendingBossCoin=null;
    bossRewardAt=now+REWARD_AFTER_BOSS_PICKUP_MS;
    updateControls();
    save();
  });
  if(state.cardOffer&&dt>0)showReadyRewardOffer();
  const lossComplete=lossEndsAt!==null&&frameTime>=lossEndsAt;
  if(lossComplete){
    stopLossScene();
    updateControls();
  }
  if(!paused&&pendingResult!==null&&(lossComplete||lossEndsAt===null&&!goldAnimating)){
    showResult(pendingResult);
    pendingResult=null;
  }
  if(dt>0&&(stageRunning()||pendingTowerActions.size)&&now>=nextSaveAt)save();
  if(!applyGameUpdate())requestAnimationFrame(tick);
}
function openModal(html) {
  navigation.open=false;
  byId('modalBody').innerHTML=html;
  if(!dialog.open)dialog.showModal();
}
function showReadyRewardOffer() {
  if(promotionTargets||rewardOffer.open||pendingBossCoin||bossRewardAt!==null&&gameTime<bossRewardAt)return;
  bossRewardAt=null;
  showRewardOffer();
}

function showRewardOffer() {
  const stage=currentStage().number-1;
  navigation.open=false;
  rewardOptions.classList.add('reward-revealing');
  byId('rewardOfferTitle').textContent=stage+'스테이지 클리어';
  const prompt=byId('rewardOfferPrompt');
  prompt.textContent='보상 카드를 공개하는 중…';
  rewardOptions.innerHTML=state.cardOffer.map(id=>{
    const card=CARDS[id];
    const rows=offerEffectRows(card,stage);
    return '<button type="button" class="reward-option" data-card="'+id+'" data-type="'+card.type+'" disabled>'+
      '<strong class="reward-option-title">'+card.name+'</strong>'+
      '<span class="reward-option-art"><img src="'+card.art+'" alt="" width="256" height="256"></span>'+
      '<span class="reward-option-effects">'+rows.map(([label,value,note])=>
        '<span class="reward-effect"><span>'+label+'</span><b>'+value+'</b>'+
        (note?'<span class="reward-effect-note">'+note+'</span>':'')+'</span>',
      ).join('')+'</span><span class="reward-card-back" aria-hidden="true"><span></span></span></button>';
  }).join('');
  if(!rewardOffer.open)rewardOffer.showModal();
  const lastCard=rewardOptions.lastElementChild;
  const lastFlip=lastCard?.lastElementChild.getAnimations().find(animation=>animation.animationName==='reward-card-back');
  const reveal=lastFlip?.finished??new Promise(resolve=>setTimeout(resolve,2000));
  reveal.then(()=>{
    if(!rewardOffer.open||!state.cardOffer||rewardOptions.lastElementChild!==lastCard)return;
    rewardOptions.classList.remove('reward-revealing');
    for(const button of rewardOptions.children)button.disabled=false;
    prompt.textContent='세 장 중 한 장을 선택하세요.';
  }).catch(()=>{});
}

function setPromotionTargets(targets) {
  promotionTargets=targets;
  const active=Boolean(targets);
  document.body.classList.toggle('choosing-promotion',active);
  promotionPrompt.hidden=!active;
  for(const region of promotionLockedRegions)region.inert=active;
}

function beginPromotion() {
  if(!state.cardOffer?.includes(PROMOTION_CARD_ID))return false;
  const targets=promoteTargets(state.board,PROMOTION_CARD_ID,MAX_GRADE);
  if(!targets.length)return false;
  selected=null;
  navigation.open=false;
  closeScoutDetails();
  rewardOffer.close();
  setPromotionTargets(new Set(targets));
  updateControls();
  save();
  cells[targets[0]].focus({preventScroll:true});
  return true;
}

function finishRewardPresentation() {
  byId('launch').focus({preventScroll:true});
}

function stopPromotionReveal() {
  if(!promotionReveal)return;
  clearTimeout(promotionReveal.timer);
  promotionReveal.effect.remove();
  promotionReveal=null;
}

function playPromotionReveal(index,previousRarity,rarity) {
  const previous=grade(previousRarity),current=grade(rarity);
  const effect=document.createElement('div');
  effect.className='promotion-reveal';
  effect.style.setProperty('--promotion-color',current.color);
  effect.style.setProperty('--promotion-duration',PROMOTION_REVEAL_MS+'ms');
  const label=document.createElement('span');
  label.className='promotion-result';
  label.setAttribute('role','status');
  effect.append(label);
  cells[index].parentElement.append(effect);
  label.textContent=title(state.board[index])+' · '+previous.name+' → '+current.name;
  const timer=setTimeout(()=>{
    stopPromotionReveal();
    updateControls();
    finishRewardPresentation();
  },PROMOTION_REVEAL_MS);
  promotionReveal={effect,timer};
}

function claimReward(id,target) {
  if(rewardOptions.classList.contains('reward-revealing'))return;
  const next=selectReward(state,id,target);
  if(!next)return;
  const previousBoard=state.board;
  const promoted=id===SURPRISE_PROMOTION_CARD_ID?
    next.board.findIndex((tower,index)=>tower&&tower.rarity>previousBoard[index]?.rarity):-1;
  state=next;
  selected=null;
  setPromotionTargets(null);
  save();
  rewardOffer.close();
  if(promoted>=0)playPromotionReveal(promoted,previousBoard[promoted].rarity,state.board[promoted].rarity);
  update();
  if(promoted<0)finishRewardPresentation();
}
rewardOffer.addEventListener('cancel',event=>event.preventDefault());
rewardOptions.addEventListener('click',event=>{
  const choice=event.target.closest('[data-card]');
  if(!choice||choice.disabled)return;
  const id=Number(choice.dataset.card);
  if(id===PROMOTION_CARD_ID)beginPromotion();
  else claimReward(id);
});

function showEffects() {
  const effects=cardEffects(state);
  const allKeys=new Set(state.cards.flatMap(({id})=>Object.keys(CARDS[id].effects??{})));
  const persistent=[...allKeys].map(key=>{
    const sources=state.cards.filter(({id})=>Object.hasOwn(CARDS[id].effects??{},key));
    return '<details><summary>'+effectText(key,effects[key]??0)+'</summary><ul>'+
      sources.map(({id})=>'<li>'+CARDS[id].name+' · '+effectText(key,CARDS[id].effects[key])+'</li>').join('')+
      '</ul></details>';
  }).join('');
  const temporary=state.cards.filter(({id})=>remaining(state,id)).map(({id,stage})=>{
    const {label,unit,stage:oneStage}=TEMPORARY[id];
    return '<li><strong>'+CARDS[id].name+'</strong><span>'+label+' · '+remaining(state,id)+unit+' 남음'+
      (oneStage?' · '+(stage+1)+'스테이지 한정':'')+'</span></li>';
  }).join('');
  return '<section><h3>지속 효과</h3>'+(persistent||'<p>적용 중인 지속 효과가 없습니다.</p>')+'</section>'+
    '<section><h3>일시 효과</h3>'+(temporary?'<ul class="reward-list">'+temporary+'</ul>':
      '<p>남은 일시 효과가 없습니다.</p>')+'</section>';
}

function showHistory() {
  if(!state.cards.length)return '<p>아직 선택한 카드가 없습니다.</p>';
  return '<ol class="reward-history">'+state.cards.map(({id,stage,result})=>{
    const card=CARDS[id];
    const active=remaining(state,id);
    const status=card.effects?'적용 중':TEMPORARY[id]?
      (active?'사용 가능':Object.hasOwn(state.cardUses,id)?'사용 완료':'만료'):'지급 완료';
    const when=stage===0?'1스테이지 시작 전':stage+'스테이지 클리어 후';
    return '<li><img src="'+card.art+'" alt="" width="54" height="54"><div><small>'+when+
      ' · '+status+'</small><strong>'+card.name+'</strong><span>'+
      (result??cardLines(card,stage).join(' · '))+'</span></div></li>';
  }).join('')+'</ol>';
}
function setRewardTab(history) {
  effectTab.setAttribute('aria-pressed',String(!history));
  historyTab.setAttribute('aria-pressed',String(history));
  byId('rewardLogBody').innerHTML=history?showHistory():showEffects();
  byId('rewardLogBody').scrollTop=0;
}
function showRewardLog() {
  navigation.open=false;
  closeScoutDetails();
  setRewardTab(false);
  if(!rewardLog.open)rewardLog.showModal();
}
openCards.onclick=showRewardLog;
effectTab.onclick=()=>setRewardTab(false);
historyTab.onclick=()=>setRewardTab(true);

const oddsTable=FUSION_ODDS.map((row,gap)=>'<tr><th scope="row">'+(gap===3?'3등급 이상':gap===0?'같은 등급':gap+'등급 차이')+
  '</th>'+[0,-1,-2,1].map(change=>'<td>'+(row.find(([delta])=>delta===change)?.[1]??0)+'%</td>').join('')+'</tr>').join('');
byId('help').onclick=()=>openModal('<h2>포탑 합성</h2><ul class="fusion-rules">'+
  '<li>같은 단계의 포탑으로 드래그하면 합성합니다. 1~4단계는 한 단계 올라갑니다.</li>'+
  '<li>화살탑 두 기를 합치면 2단계 포탑 5종 중 하나가 나옵니다. 각각 20%입니다.</li>'+
  '<li>3~'+MAX_TIER+'단계는 계보의 2단계 재료로 속성을 정합니다. 동률이면 대상 칸의 계보를 우선합니다.</li>'+
  '<li>5단계 등급 합성은 5단계 유지, 모든 조합은 6단계 진화를 선택할 수 있습니다. 6단계끼리는 합성할 수 없습니다. 재료는 적은 속성부터 덜어 8개를 남기고, 등급은 유지되거나 상승합니다. 신화도 같은 단계의 타워와 합성할 수 있으며 5단계 신화는 등급이 유지됩니다.</li>'+
  '</ul><details class="fusion-details"><summary>합성 등급 확률</summary>'+
  '<p>높은 재료 등급을 기준으로 판정합니다. 5단계는 아래 표의 하락 확률도 등급 유지에 합산합니다.</p>'+
  '<table class="fusion-odds"><thead><tr><th scope="col">등급 차이</th><th scope="col">유지</th>'+
  '<th scope="col">−1</th><th scope="col">−2</th><th scope="col">+1</th></tr></thead><tbody>'+oddsTable+
  '</tbody></table></details>');
byId('home').onclick=()=>resetView(newGame());
navigation.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>{navigation.open=false;}));
document.addEventListener('pointerdown',event=>{
  if(navigation.open&&!navigation.contains(event.target))navigation.open=false;
});
navigation.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||!navigation.open)return;
  navigation.open=false;
  navigation.querySelector('summary').focus();
});
function resetView(next) {
  if(gesture)finishGesture({pointerId:gesture.id},false);
  clearTowerActions();
  stopLossScene();
  stopPromotionReveal();
  setPromotionTargets(null);
  battle=null;
  combatTime=0;
  nextWaveIn=null;
  waveAnnouncement.hidden=true;
  navigation.open=false;
  if(evolutionDialog.open)evolutionDialog.close();
  if(dialog.open)dialog.close();
  if(rewardLog.open)rewardLog.close();
  if(rewardOffer.open)rewardOffer.close();
  if(shopDialog.open)shopDialog.close();
  if(missionDialog.open)missionDialog.close();
  showMissionNotice('');
  setFlowSelection(false);
  state=next;
  paused=false;
  if(pauseDialog.open)pauseDialog.close();
  selected=null;
  clearBuildMode();
  effects=[];
  shotVisualIndex.clear();
  gate.classList.remove('flash');
  pendingBossCoin=null;
  bossRewardAt=null;
  save();
  goldEffects.clear();
  for(const effect of cellsLayer.querySelectorAll('.fusion-effect'))effect.remove();
  pendingResult=null;
  update();
  if(state.cardOffer)showRewardOffer();
}
function showResult(reward) {
  const stage=currentStage();
  const board=state.board.map((tower,index)=>{
    if(!tower)return '<div aria-hidden="true"></div>';
    const rarity=grade(tower.rarity);
    return '<button type="button" class="result-tower" data-result-tower="'+index+'" style="--grade:'+rarity.color+
      '" aria-expanded="false" aria-controls="resultTowerDetails" aria-label="'+towerLabel(tower)+towerAttributeLabel(tower.type)+'">'+
      towerArtMarkup(tower)+'<span class="tower-badges" aria-hidden="true"><span class="result-tier">'+tower.tier+'</span>'+
      mainTowerAttributes(tower.type).map(towerAttributeBadge).join('')+'</span></button>';
  }).join('');
  const failure={'escort-escaped':'선행 몬스터 놓침 · 보스 미등장','boss-escaped':'보스가 출구를 통과했어요.'}[state.failure];
  const won=state.outcome==='win';
  const heading=won?'요새 방어 성공':'패배';
  openModal('<div class="result-panel"><h2>'+heading+'</h2><dl class="result-stats">'+
    '<div><dt>스테이지</dt><dd>'+stage.number+'<small>/'+stage.count+'</small></dd></div>'+
    '<div><dt>웨이브</dt><dd>'+stage.wave+'<small>/'+stage.size+'</small></dd></div>'+
    '<div><dt>성문</dt><dd><span class="result-heart" aria-hidden="true">♥</span>'+state.hp+'<small> / '+GATE_MAX_HP+'</small></dd></div>'+
    '<div><dt>골드</dt><dd><span class="result-coin" aria-hidden="true"></span>'+state.gold.toLocaleString('ko-KR')+'</dd></div></dl>'+
    (failure?'<p class="result-note">'+failure+'</p>':'')+
    (reward?'<p class="result-note">클리어 보상 <strong>+'+reward.toLocaleString('ko-KR')+'G</strong></p>':'')+
    '<div class="result-grid" aria-label="최종 4×4 배치">'+board+'</div>'+
    '<section id="resultTowerDetails" class="tower-details" aria-label="선택한 포탑" hidden></section>'+
    '<div class="result-actions">'+(won?'<button type="button" class="reward-hud" data-action="cards" aria-label="선택한 카드 '+state.cards.length+'장"><span aria-hidden="true"></span>카드 '+state.cards.length+'</button>':'')+
    '<button type="button" class="launch" data-action="restart">'+(won?'처음부터 재도전':'처음부터 시작하기')+
    '</button></div></div>');
}
function closeResultTowerDetails(){
  const panel=byId('resultTowerDetails');
  if(!panel||panel.hidden)return false;
  panel.hidden=true;
  byId('modalBody').querySelector('[data-result-tower][aria-expanded="true"]')?.setAttribute('aria-expanded','false');
  return true;
}

byId('modalBody').addEventListener('click',event=>{
  const panel=byId('resultTowerDetails');
  const tile=event.target.closest('[data-result-tower]');
  if(panel&&tile){
    const wasExpanded=tile.getAttribute('aria-expanded')==='true';
    closeResultTowerDetails();
    if(!wasExpanded){
      const tower=state.board[Number(tile.dataset.resultTower)];
      panel.innerHTML=towerDetailsMarkup(tower);
      panel.style.setProperty('--grade',grade(tower.rarity).color);
      panel.hidden=false;
      tile.setAttribute('aria-expanded','true');
      positionTowerDetails(panel,tile);
    }
    return;
  }
  if(panel&&!panel.contains(event.target))closeResultTowerDetails();
  if(event.target.closest('[data-action="cards"]'))showRewardLog();
  if(event.target.closest('[data-action="restart"]'))resetView(newGame());
});
dialog.addEventListener('cancel',event=>{
  if(closeResultTowerDetails())event.preventDefault();
});
window.addEventListener('resize',()=>{
  const tile=byId('modalBody').querySelector('[data-result-tower][aria-expanded="true"]');
  if(tile)positionTowerDetails(byId('resultTowerDetails'),tile);
});
pauseButton.onclick=pauseGame;
pauseDialog.addEventListener('cancel',event=>event.preventDefault());
resumeButton.onclick=()=>{
  paused=false;
  invalidateBoard();
  lastFrame=performance.now();
  updateControls();
  pauseDialog.close();
  document.body.classList.remove('game-paused');
  pauseButton.focus({preventScroll:true});
};
function restoreVisibleBoard(){
  invalidateBoard();
  lastFrame=performance.now();
  showPauseDialog();
}

document.addEventListener('visibilitychange',()=>{
  if(document.hidden)pauseGame();
  else restoreVisibleBoard();
});
window.addEventListener('pagehide',pauseGame);
window.addEventListener('pageshow',restoreVisibleBoard);


if(battle&&!battle.missionOnly&&battle.time-(battle.waveStartedAt??0)<1.5){
  waveAnnouncement.textContent='WAVE '+currentStage().wave;
  waveAnnouncement.hidden=false;
}
if(Array.isArray(resumed?.towerActions))startTowerActions(resumed.towerActions.filter(Boolean));
else if(resumed?.towerAction)startTowerActions([resumed.towerAction]);
const resumedPromotion=resumed?.choosingPromotion&&beginPromotion();
save();
update();
if(document.hidden)pauseGame();
else showPauseDialog();
if(state.cardOffer&&!resumedPromotion)showReadyRewardOffer();
requestAnimationFrame(tick);
const applyGameUpdate=watchGameUpdates(()=>(
  (!stageRunning()||paused&&pauseDialog.open)&&!placingTower&&!gesture&&!pendingTowerActions.size&&!pendingResult&&!promotionReveal&&
  !state.cardOffer&&!navigation.open&&scoutDetails.hidden&&flowTargets.hidden&&
  !document.querySelector('dialog[open]:not(#pauseDialog)')
),save);
