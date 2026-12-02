import {TOWERS,ENEMIES,enemyHealth,MAX_TIER,FUSION_ODDS,grade,title,towerStats,canFuse,fusionBlueprint,fusionOutcomes,towerWeights,ELEMENT_TYPES,ARROW_PRICE,BUILD_TOWER,STARTING_GOLD,CLEAR_GOLD,DEFEAT_GOLD,salePercent,salePrice,sellTower,buyArrow,stageInfo,
  newGame,restoreGame,retryGame,mergeRoll,fuseTowers,startBattle,syncBattleTowers,step,finish,stageClearReward} from './engine.mjs?v=0.4.29';
import {CAMPAIGN} from './stages.mjs?v=0.4.29';
import {createBoard} from './board.mjs?v=0.4.29';
import {towerArtMarkup} from './tower-art.mjs?v=0.4.29';

const byId=id=>document.getElementById(id);
const canvas=byId('field'), dialog=byId('modal'), navigation=byId('navigation');
const renderBoard=createBoard(canvas);
const path=type=>'./art/'+(TOWERS[type]?.assets[0]??type)+'.webp';
const store={
  get(key) {try{return JSON.parse(localStorage.getItem('fortress.v1.'+key));}catch{return null;}},
  set(key,value) {try{localStorage.setItem('fortress.v1.'+key,JSON.stringify(value));}catch{}},
};
let state=restoreGame(store.get('campaign'));
let selected=null,hover=null,undoSnapshot=null,battle=null,effects=[];
let placingTower=false;
let previewCell=null;
const WAVE_BREAK_SECONDS=3;
let nextWaveIn=null;
const shotVisualIndex=new Map();
let lastFrame=performance.now(),combatTime=0;
const cells=[], gate=byId('gate'), waveAnnouncement=byId('waveAnnouncement');
const cellsLayer=byId('cells'), dragTower=byId('dragTower'), buyTower=byId('buyTower');
let gesture=null, suppressCellClick=false;
for(let i=0;i<16;i++) {
  const cell=document.createElement('button');
  cell.className='cell';
  cell.dataset.index=i;
  cell.innerHTML='<span class="tile-tier" aria-hidden="true"></span><span class="tile-name" aria-hidden="true"></span>';
  cell.addEventListener('click',()=>useCell(i));
  cell.addEventListener('pointerenter',()=>{if(!gesture){hover=i;updateControls();}});
  cell.addEventListener('focus',()=>{hover=i;updateControls();});
  cell.addEventListener('pointerleave',()=>{if(hover===i){hover=null;updateControls();}});
  cell.addEventListener('blur',()=>{if(hover===i){hover=null;updateControls();}});
  cellsLayer.append(cell);
  cells.push(cell);
}
cellsLayer.addEventListener('click',event=>{
  if(suppressCellClick&&event.detail>0){
    event.preventDefault();
    event.stopPropagation();
    suppressCellClick=false;
  }
},true);

cellsLayer.addEventListener('pointerdown',event=>{
  if(!event.isPrimary||event.button!==0||gesture) return;
  suppressCellClick=false;
  const cell=event.target.closest('.cell');
  if(!cell||cell.disabled)return;
  const index=Number(cell.dataset.index);
  const preview=placingTower&&previewCell===index;
  if(!preview&&(placingTower||!state.board[index]))return;
  gesture={index,cell,preview,id:event.pointerId,x:event.clientX,y:event.clientY,dragging:false,target:null};
  cell.setPointerCapture(event.pointerId);
});

function dragTarget(event,{index,preview}) {
  const cell=document.elementFromPoint(event.clientX,event.clientY)?.closest('.cell');
  if(!cell||!cellsLayer.contains(cell))return null;
  const target=Number(cell.dataset.index);
  if(preview)return state.board[target]===null?target:null;
  return target!==index&&canFuse(state.board[index],state.board[target])?target:null;
}

cellsLayer.addEventListener('pointermove',event=>{
  if(!gesture||gesture.id!==event.pointerId) return;
  if(!gesture.dragging){
    if(Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)<8) return;
    gesture.dragging=true;
    gesture.cell.classList.add('drag-source');
    dragTower.innerHTML=towerArtMarkup(gesture.preview?BUILD_TOWER:state.board[gesture.index]);
    dragTower.classList.toggle('drag-preview',gesture.preview);
    dragTower.hidden=false;
  }
  dragTower.style.left=event.clientX+'px';
  dragTower.style.top=event.clientY+'px';
  const target=dragTarget(event,gesture);
  if(target===gesture.target&&hover===target) return;
  cells[gesture.target]?.classList.remove('drop-fuse');
  gesture.target=target;
  hover=target;
  if(!gesture.preview)cells[target]?.classList.add('drop-fuse');
  updateControls();
});

function finishGesture(event,drop) {
  if(!gesture||gesture.id!==event.pointerId) return;
  const active=gesture;
  const {index,cell,dragging,target,preview}=active;
  gesture=null;
  if(!dragging) return;
  suppressCellClick=true;
  cell.classList.remove('drag-source');
  cells[target]?.classList.remove('drop-fuse');
  dragTower.hidden=true;
  hover=null;
  const destination=drop&&canEditBoard()?dragTarget(event,active):null;
  if(destination!==null&&!preview){
    applyFusion(index,destination);
    return;
  }
  if(destination!==null&&placingTower&&previewCell===index)showBuildPreview(destination);
  else updateControls();
}

cellsLayer.addEventListener('pointerup',event=>finishGesture(event,true));
cellsLayer.addEventListener('pointercancel',event=>finishGesture(event,false));
cellsLayer.addEventListener('lostpointercapture',event=>finishGesture(event,false));

const currentWave=()=>CAMPAIGN[state.wave];
const currentStage=()=>stageInfo(state.wave);
const boardFull=()=>state.board.every(Boolean);
const canEditBoard=()=>!state.outcome&&!battle?.done;
const stageRunning=()=>battle!==null||nextWaveIn!==null;
const towerLabel=t=>title(t)+' · '+t.tier+'단계 · '+grade(t.rarity).name;
function save() {
  store.set('campaign',state);
}
function say(message) {byId('fieldStatus').textContent=message;}
function preparationMessage() {
  if(nextWaveIn!==null)return '곧 다음 웨이브가 시작됩니다.';
  if(battle)return '전투 중에도 타워를 건설하거나 합성할 수 있습니다.';
  if(state.outcome) return state.outcome==='win'?'성문을 지켰습니다.':'성문이 무너졌습니다.';
  if(state.intermission) return '스테이지 '+(currentStage().number-1)+' 클리어 · 성문 수리 완료. 배치를 조정하고 준비되면 출격하세요.';
  return state.wave===0?'타워를 건설하거나 바로 출격하세요.':'적의 예고를 보고 배치를 조정하세요.';
}
function updateHud() {
  const hp=battle?.hp??state.hp,stage=currentStage();
  const heart=byId('hearts');
  heart.setAttribute('aria-label','성문 체력 '+hp+' / 5');
  heart.innerHTML=Array.from({length:5},(_,i)=>'<span aria-hidden="true" class="'+(i>=hp?'empty':'')+'">♥</span>').join('');
  byId('modeName').textContent='스테이지 '+stage.number+' / '+stage.count;
  byId('waveLabel').textContent=stage.wave+' / '+stage.size;
  byId('progress').innerHTML=Array.from({length:stage.size},(_,i)=>'<i class="'+(i===stage.wave-1?'current':i<stage.wave-1?'past':'')+'"></i>').join('');
  updatePhase();
}
function updatePhase() {
  const phase=byId('phase');
  const label=nextWaveIn!==null?'다음 웨이브 '+Math.ceil(nextWaveIn)+'초':
    state.outcome?'종료':battle?'전투':state.intermission?'재정비':'준비';
  if(phase.textContent!==label)phase.textContent=label;
  phase.className='phase'+(nextWaveIn!==null?' intermission':
    state.outcome?' end':battle?' fight':state.intermission?' intermission':'');
}
const scout=byId('scout'), scoutDetails=byId('scoutDetails');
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
  for(const type of currentWave().columns.flat()) counts[type]=(counts[type]??0)+1;
  scout.innerHTML=Object.entries(ENEMIES).filter(([type])=>counts[type]).map(([type,enemy])=>
    '<button type="button" class="scout-unit" data-enemy="'+type+'" aria-expanded="false" aria-controls="scoutDetails"><img alt="" src="'+path(enemy.art??type)+'"><span>'+enemy.name+'</span><b>'+counts[type]+'</b></button>').join('');
}

scout.addEventListener('click',event=>{
  const button=event.target.closest('button[data-enemy]');
  if(!button)return;
  const wasOpen=scoutButton===button;
  closeScoutDetails();
  if(wasOpen)return;
  scoutButton=button;
  const type=button.dataset.enemy;
  const {name,defense}=ENEMIES[type];
  byId('scoutName').textContent=name;
  byId('scoutHp').textContent=enemyHealth(type,currentWave().healthScale).toLocaleString('ko-KR');
  byId('scoutDefense').textContent=defense
    ?'물리 '+Math.round(defense.physical*100)+'% · 화살탑 '+Math.round(defense.arrow*100)+'% 감소'
    :'피해 감소 0%';
  byId('scoutDefenseNote').hidden=!defense;
  byId('scoutGold').textContent=DEFEAT_GOLD+'골드';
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
function describeTower(tower) {
  const {damageType,attribute,description}=TOWERS[tower.type];
  return damageType+' / '+attribute+' · '+description;
}
function fusionPreview(a,b) {
  const {types}=fusionBlueprint(a,b);
  const result=types.length===1?title({type:types[0],tier:a.tier+1}):'무작위 포탑 · 5종 각 20%';
  const totals=new Map();
  for(const {rarity,percent} of fusionOutcomes(a.rarity,b.rarity)) totals.set(rarity,(totals.get(rarity)??0)+percent);
  const grades=[...totals].sort(([a],[b])=>a-b).map(([rarity,percent])=>grade(rarity).name+' '+percent+'%');
  return result+' · '+(a.tier+1)+'단계 · '+grades.join(' / ');
}
function towerDetails(tower,locked) {
  const panel=byId('towerDetails');
  panel.hidden=!tower;
  if(!tower) return;
  const stats=towerStats(tower);
  const weights=towerWeights(tower);
  const total=weights.reduce((sum,value)=>sum+value,0);
  const traits=ELEMENT_TYPES.flatMap((type,index)=>weights[index]?
    [TOWERS[type].attribute+' '+Math.round(weights[index]*100/total)+'%']:[]);
  const range=stats.range.toFixed(2)+'칸';
  byId('towerStats').innerHTML='<strong>'+towerLabel(tower)+'</strong>'+
    '<dl><div><dt>피해</dt><dd>'+Number(stats.damage.toFixed(1))+'</dd></div>'+
    '<div><dt>공격 간격</dt><dd>'+stats.cooldown.toFixed(2)+'초</dd></div>'+
    '<div><dt>사거리</dt><dd>'+range+'</dd></div></dl><p>'+describeTower(tower)+'</p>'+
    (traits.length?'<p>재료 속성 · '+traits.join(' / ')+'</p>':'');
  const sell=byId('sellTower');
  sell.textContent='판매 · '+salePrice(tower)+' 골드 ('+salePercent(tower)+'%)';
  sell.disabled=locked;
}

function updateControls() {
  const editingLocked=!canEditBoard();
  const preparationLocked=stageRunning()||Boolean(state.outcome);
  const full=boardFull();
  cellsLayer.classList.toggle('placing-tower',placingTower);
  const candidate=gesture?.preview&&gesture.dragging?gesture.target:previewCell;
  cells.forEach((button,i)=>{
    const tower=state.board[i];
    button.disabled=editingLocked;
    button.toggleAttribute('data-occupied',Boolean(tower));
    button.toggleAttribute('data-build-preview',i===candidate);
    const [tierTag,nameTag]=button.children;
    tierTag.hidden=nameTag.hidden=!tower;
    if(tower){
      const tierText=String(tower.tier);
      const name=title(tower);
      const color=grade(tower.rarity).color;
      if(tierTag.textContent!==tierText)tierTag.textContent=tierText;
      if(nameTag.textContent!==name)nameTag.textContent=name;
      if(nameTag.style.getPropertyValue('--grade')!==color)nameTag.style.setProperty('--grade',color);
    }
    button.setAttribute('aria-label',(i%4+1)+'열 '+(Math.floor(i/4)+1)+'행 '+(tower?towerLabel(tower):i===candidate?'타워 건설 미리보기':'빈칸'));
    button.setAttribute('aria-pressed',String(selected===i||candidate===i));
  });
  const placed=typeof selected==='number'?state.board[selected]:null;
  const source=gesture?.dragging?gesture.index:selected;
  const dragged=gesture?.dragging?state.board[source]:placed;
  const target=dragged&&Number.isInteger(hover)&&hover!==source?state.board[hover]:null;
  const fusion=canFuse(dragged,target)?fusionPreview(dragged,target):null;
  const selectionInfo=byId('selectionInfo');
  selectionInfo.hidden=!fusion;
  selectionInfo.textContent=fusion??'';
  towerDetails(placed,editingLocked);
  byId('gold').textContent=state.gold.toLocaleString('ko-KR');
  buyTower.disabled=editingLocked||full||state.gold<ARROW_PRICE;
  buyTower.setAttribute('aria-pressed',String(placingTower));
  byId('undo').disabled=preparationLocked||!undoSnapshot;
  byId('launch').disabled=stageRunning();
  byId('launch').textContent=state.outcome?'결과 보기':battle?'전투 중':nextWaveIn!==null?'다음 웨이브':state.intermission?'스테이지 '+currentStage().number+' 시작':'출격';
}
function update() {updateHud();renderScouting();updateControls();}
function showBuildPreview(index) {
  previewCell=index;
  say('끌어서 위치를 바꾸거나 같은 칸을 한 번 더 눌러 건설하세요.');
  updateControls();
}

function useCell(index) {
  if(!canEditBoard())return;
  const tower=state.board[index];
  if(placingTower){
    if(tower){
      say('타워를 건설할 빈칸을 선택하세요.');
      return;
    }
    if(previewCell!==index){
      showBuildPreview(index);
      return;
    }
    const next=buyArrow(state,index);
    if(!next)return;
    commitBoard(next);
    placingTower=false;
    previewCell=null;
    selected=index;
    say('타워 건설 · −'+ARROW_PRICE+' 골드');
    updateControls();
    return;
  }
  if(selected!==index&&canFuse(state.board[selected],tower)){
    applyFusion(selected,index);
    return;
  }
  selected=tower&&selected!==index?index:null;
  if(!tower)say('타워 건설 버튼으로 빈칸에 포탑을 놓으세요.');
  updateControls();
}

function remember() {
  const {board,merges,gold}=state;
  undoSnapshot={board,merges,gold};
}

function commitBoard(next) {
  if(battle){
    const changed=new Set();
    next.board.forEach((tower,cell)=>{
      if(tower!==state.board[cell]){
        changed.add(cell);
        shotVisualIndex.delete(cell);
      }
    });
    effects=effects.filter(effect=>effect.kind!=='shot'||!changed.has(effect.cell));
    syncBattleTowers(battle,next.board);
  }else if(nextWaveIn===null)remember();
  state=next;
  if(nextWaveIn!==null)save();
}

function applyFusion(source,index) {
  const board=fuseTowers(state.board,source,index,{
    roll:mergeRoll(state.seed,state.merges),typeRoll:mergeRoll(state.seed^0x3c6ef372,state.merges),
  });
  if(!board)return;
  commitBoard({...state,board,merges:state.merges+1});
  selected=index;
  say(towerLabel(board[index])+' · 합성 완료');
  updateControls();
}
byId('sellTower').onclick=()=>{
  if(!canEditBoard()||typeof selected!=='number')return;
  const next=sellTower(state,selected);
  if(!next) return;
  const notice=title(state.board[selected])+' 판매 · +'+(next.gold-state.gold)+' 골드';
  if(gesture)finishGesture({pointerId:gesture.id},false);
  commitBoard(next);
  selected=null;
  say(notice);
  updateControls();
};
buyTower.onclick=()=>{
  if(buyTower.disabled)return;
  if(gesture)finishGesture({pointerId:gesture.id},false);
  placingTower=!placingTower;
  previewCell=null;
  selected=null;
  say(placingTower?'타워를 건설할 빈칸을 선택하세요.':preparationMessage());
  updateControls();
};
byId('undo').onclick=()=>{
  if(!undoSnapshot||stageRunning()||state.outcome)return;
  if(gesture)finishGesture({pointerId:gesture.id},false);
  state={...state,...undoSnapshot};
  undoSnapshot=null;
  selected=null;
  placingTower=false;
  previewCell=null;
  say('마지막 수를 되돌렸습니다.');
  updateControls();
};
byId('launch').onclick=()=>{
  if(state.outcome){showResult();return;}
  if(stageRunning())return;
  if(gesture)finishGesture({pointerId:gesture.id},false);
  undoSnapshot=null;
  selected=null;
  placingTower=false;
  previewCell=null;
  startWave();
};
function startWave() {
  nextWaveIn=null;
  battle=startBattle(state,currentWave());
  effects=[];
  shotVisualIndex.clear();
  combatTime=0;
  waveAnnouncement.textContent='WAVE '+currentStage().wave;
  waveAnnouncement.hidden=false;
  say(preparationMessage());
  updateHud();updateControls();
}
function finishBattle() {
  const previousGold=state.gold;
  const stageGold=battle.hp>0?stageClearReward(state.wave):0;
  state=finish(state,battle,CAMPAIGN.length);
  const clearGold=state.gold-previousGold-stageGold;
  battle=null;
  waveAnnouncement.hidden=true;
  if(!state.outcome&&!state.intermission)nextWaveIn=WAVE_BREAK_SECONDS;
  save();
  update();
  const reward=stageGold?'스테이지 클리어 · +'+stageGold+' 골드 (웨이브 보상 +'+clearGold+')':
    clearGold?'웨이브 클리어 · +'+clearGold+' 골드':'';
  say(reward
    ? reward+(state.intermission?' · 성문 수리 완료':'')
    : preparationMessage());
  if(state.outcome){
    if(gesture)finishGesture({pointerId:gesture.id},false);
    placingTower=false;
    previewCell=null;
    updateControls();
    showResult(reward);
  }
}
function tick(now) {
  const dt=Math.min(1,(now-lastFrame)/1000);
  lastFrame=now;
  if(battle&&!document.hidden){
    combatTime+=dt;
    if(battle.time>=1.5)waveAnnouncement.hidden=true;
    let earnedGold=0;
    while(combatTime>=1/60&&!battle.done){
      combatTime-=1/60;
      earnedGold+=step(battle,1/60);
      for(const event of battle.events){
        const muzzleIndex=event.kind==='shot'?(shotVisualIndex.get(event.cell)??0):0;
        if(event.kind==='shot')shotVisualIndex.set(event.cell,muzzleIndex+1);
        effects.push({...event,ms:now,muzzleIndex});
        if(event.kind==='leak'){
          gate.classList.remove('flash');
          void gate.offsetWidth;
          gate.classList.add('flash');
          updateHud();
        }
      }
    }
    if(earnedGold)state={...state,gold:state.gold+earnedGold};
    if(battle.done)finishBattle();
    else if(earnedGold)updateControls();
  }else if(nextWaveIn!==null&&!document.hidden){
    nextWaveIn-=dt;
    if(nextWaveIn<=0)startWave();
    else updatePhase();
  }
  effects=effects.filter(e=>now-e.ms<780);
  const movingPreview=Boolean(gesture?.preview&&gesture.dragging);
  const previewTarget=movingPreview?gesture.target:previewCell;
  renderBoard(state,battle,gesture?.dragging?gesture.index:selected,effects,now,previewTarget,movingPreview,!document.hidden&&nextWaveIn!==null?dt:0);
  requestAnimationFrame(tick);
}
function openModal(html) {
  navigation.open=false;
  byId('modalBody').innerHTML=html;
  if(!dialog.open)dialog.showModal();
}
const oddsTable=FUSION_ODDS.map((row,gap)=>'<tr><th scope="row">'+(gap===3?'3단계 이상':gap===0?'같은 등급':gap+'단계 차이')+
  '</th>'+[0,-1,-2,1].map(change=>'<td>'+(row.find(([delta])=>delta===change)?.[1]??0)+'%</td>').join('')+'</tr>').join('');
const towerName=(type,tier)=>title({type,tier});
const elementalRows=ELEMENT_TYPES.map(type=>'<li>'+towerName(type,2)+' · '+TOWERS[type].damageType+' / '+TOWERS[type].attribute+'</li>').join('');
byId('help').onclick=()=>openModal('<h2>포탑 합성</h2>'+
  '<p>출격하면 왼쪽 입구에서 나온 적이 컨베이어를 타고 왼쪽 출구까지 이동합니다. 모든 적은 같은 기본 속도로 이동하며, 냉기에 맞은 적은 잠시 느려집니다. 포탑을 선택하면 사거리에 든 구간이 밝아집니다.</p>'+
  '<p>포탑을 같은 단계의 포탑 위로 드래그하거나 순서대로 누르면 합성합니다. 건설한 포탑은 위치가 고정됩니다. 합성한 포탑은 대상 칸에 남습니다.</p>'+
  '<p>출격하면 해당 스테이지의 웨이브가 3초 간격으로 이어집니다. 전투와 다음 웨이브 대기 중에도 타워를 건설·합성·판매할 수 있습니다. 되돌리기는 출격 전 가장 최근 행동에만 쓸 수 있습니다.</p>'+
  '<p>화살탑 두 개를 합치면 2단계 포탑 5종 중 하나가 각각 20% 확률로 나옵니다.</p><ul>'+elementalRows+
  '</ul><p>3~'+MAX_TIER+'단계는 재료 속성의 누적 비중으로 결정됩니다. 가장 많은 두 속성이 공격 방식에 반영되며, 동률이면 놓는 대상 포탑의 속성을 우선합니다. 한 속성만 있으면 두 순위에 모두 적용됩니다.</p>'+
  '<p>등급은 두 재료 중 높은 쪽을 기준으로 별도 판정합니다. 되돌려도 같은 순번의 판정은 유지됩니다.</p>'+
  '<table class="fusion-odds"><thead><tr><th>등급 차이</th><th>유지</th><th>−1</th><th>−2</th><th>+1</th></tr></thead><tbody>'+oddsTable+
  '</tbody></table><p>포탑을 누르면 상세 스펙과 판매가를 확인할 수 있습니다. 타워 건설을 누른 뒤 빈칸을 선택하면 미리 볼 수 있습니다. 미리보기는 끌어서 옮길 수 있으며, 같은 칸을 한 번 더 누르면 건설됩니다.</p><p>시작 골드 '+STARTING_GOLD+' · 웨이브 클리어 기본 '+CLEAR_GOLD+' · 처치 즉시 '+DEFEAT_GOLD+' 골드를 받습니다.</p>');
byId('home').onclick=()=>resetView(newGame());
navigation.querySelector('a').addEventListener('click',()=>{navigation.open=false;});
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
  battle=null;
  combatTime=0;
  nextWaveIn=null;
  waveAnnouncement.hidden=true;
  navigation.open=false;
  if(dialog.open)dialog.close();
  state=next;
  undoSnapshot=null;
  selected=null;
  hover=null;
  placingTower=false;
  previewCell=null;
  effects=[];
  shotVisualIndex.clear();
  gate.classList.remove('flash');
  save();
  update();say(preparationMessage());
}
function showResult(reward) {
  const stage=currentStage();
  const position='스테이지 '+stage.number+' / '+stage.count+' · ';
  const board=state.board.map(t=>'<div>'+ (t?towerArtMarkup(t)+'<span class="grade" style="--grade:'+
    grade(t.rarity).color+'">'+t.tier+'단계 · '+grade(t.rarity).name+'</span>':'')+'</div>').join('');
  const retry=state.outcome==='loss'&&state.checkpoint?'스테이지 '+stage.number+' 다시 도전':'처음부터 다시 도전';
  openModal('<h2>'+(state.outcome==='win'?'요새 방어 성공':'성문 함락')+'</h2><p>'+position+stage.wave+' / '+stage.size+
    '웨이브 · 남은 성문 체력 '+state.hp+' / 5 · '+state.gold+' 골드</p>'+(reward?'<p>'+reward+'</p>':'')+'<div class="result-grid" aria-label="최종 4×4 배치">'+board+'</div>'+
    '<div class="modal-options"><button data-action="retry">'+retry+
    '</button></div>');
}
byId('modalBody').addEventListener('click',event=>{
  if(event.target.closest('[data-action="retry"]'))resetView(retryGame(state));
});
document.addEventListener('visibilitychange',()=>{lastFrame=performance.now();});
byId('arrowCost').textContent=ARROW_PRICE+' 골드';
save();
update();
say(preparationMessage());
requestAnimationFrame(tick);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(error=>console.warn('오프라인 캐시 등록 실패',error));
