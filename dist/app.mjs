import {TOWERS,ENEMIES,MODES,MAX_TIER,FUSION_ODDS,grade,title,towerStats,supportTower,canFuse,fusionBlueprint,fusionOutcomes,towerWeights,ELEMENT_TYPES,ARROW_PRICE,STARTING_GOLD,CLEAR_GOLD,DEFEAT_GOLD,salePercent,salePrice,sellTower,buyArrow,dateKey,wavesFor,stageInfo,
  newGame,restoreGame,retryGame,mergeRoll,move,startBattle,step,finish} from './engine.mjs?v=0.4.16';
import {createBoard} from './board.mjs?v=0.4.16';
import {towerArtMarkup} from './tower-art.mjs?v=0.4.16';

const byId=id=>document.getElementById(id);
const canvas=byId('field'), dialog=byId('modal'), navigation=byId('navigation');
const renderBoard=createBoard(canvas);
const path=type=>'./art/'+(TOWERS[type]?.assets[0]??type)+'.webp';
const store={
  get(key) {try{return JSON.parse(localStorage.getItem('fortress.v1.'+key));}catch{return null;}},
  set(key,value) {try{localStorage.setItem('fortress.v1.'+key,JSON.stringify(value));}catch{}},
};
const storageKey=(mode,date)=>mode==='daily'?'daily.'+date:mode;
function restore(mode,key) {
  return restoreGame(store.get(storageKey(mode,key)),mode,key);
}
const savedMode=store.get('active');
let state=restore(Object.hasOwn(MODES,savedMode)?savedMode:'campaign',dateKey());
let selected=null,hover=null,undoSnapshot=null,battle=null,effects=[];
const shotVisualIndex=new Map();
let lastFrame=performance.now(),combatTime=0;
const cells=[], gate=byId('gate');
const cellsLayer=byId('cells'), dragTower=byId('dragTower');
let gesture=null, suppressCellClick=false;
for(let i=0;i<16;i++) {
  const cell=document.createElement('button');
  cell.className='cell';
  cell.dataset.index=i;
  cell.innerHTML='<span class="tile-tier" aria-hidden="true"></span><span class="tile-name" aria-hidden="true"></span>';
  cell.addEventListener('click',()=>useCell(i));
  cell.addEventListener('pointerenter',()=>{if(!gesture){hover=i;if(!battle)updateControls();}});
  cell.addEventListener('focus',()=>{hover=i;if(!battle)updateControls();});
  cell.addEventListener('pointerleave',()=>{if(hover===i){hover=null;if(!battle)updateControls();}});
  cell.addEventListener('blur',()=>{if(hover===i){hover=null;if(!battle)updateControls();}});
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
  if(!cell||cell.disabled||battle||state.outcome) return;
  const index=Number(cell.dataset.index);
  if(!state.board[index]) return;
  gesture={index,cell,id:event.pointerId,x:event.clientX,y:event.clientY,dragging:false,target:null};
  cell.setPointerCapture(event.pointerId);
});

function fusionTarget(event,source) {
  const cell=document.elementFromPoint(event.clientX,event.clientY)?.closest('.cell');
  if(!cell||!cellsLayer.contains(cell))return null;
  const target=Number(cell.dataset.index);
  return target!==source&&canFuse(state.board[source],state.board[target])?target:null;
}

cellsLayer.addEventListener('pointermove',event=>{
  if(!gesture||gesture.id!==event.pointerId) return;
  if(!gesture.dragging){
    if(Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)<8) return;
    gesture.dragging=true;
    gesture.cell.classList.add('drag-source');
    dragTower.innerHTML=towerArtMarkup(state.board[gesture.index]);
    dragTower.hidden=false;
  }
  dragTower.style.left=event.clientX+'px';
  dragTower.style.top=event.clientY+'px';
  const target=fusionTarget(event,gesture.index);
  if(target===gesture.target&&hover===target) return;
  cells[gesture.target]?.classList.remove('drop-fuse');
  gesture.target=target;
  hover=target;
  cells[target]?.classList.add('drop-fuse');
  updateControls();
});

function finishGesture(event,drop) {
  if(!gesture||gesture.id!==event.pointerId) return;
  const {index,cell,dragging,target}=gesture;
  gesture=null;
  if(!dragging) return;
  suppressCellClick=true;
  cell.classList.remove('drag-source');
  cells[target]?.classList.remove('drop-fuse');
  dragTower.hidden=true;
  hover=null;
  const destination=drop&&!battle&&!state.outcome?fusionTarget(event,index):null;
  if(destination!==null) applyMove(index,destination);
  else updateControls();
}

cellsLayer.addEventListener('pointerup',event=>finishGesture(event,true));
cellsLayer.addEventListener('pointercancel',event=>finishGesture(event,false));
cellsLayer.addEventListener('lostpointercapture',event=>finishGesture(event,false));

let activeWaves=wavesFor(state.mode,state.key);
const plan=()=>activeWaves;
const currentWave=()=>plan()[state.wave];
const currentStage=()=>stageInfo(state.mode,state.wave,plan().length);
const boardFull=()=>state.board.every(Boolean);
const towerLabel=t=>title(t)+' · '+t.tier+'단계 · '+grade(t.rarity).name;
function save() {
  store.set('active',state.mode);
  store.set(storageKey(state.mode,state.key),state);
}
function say(message) {byId('fieldStatus').textContent=message;}
function preparationMessage() {
  if(state.outcome) return state.outcome==='win'?'성문을 지켰습니다.':'성문이 무너졌습니다.';
  if(state.intermission) return '스테이지 '+(currentStage().number-1)+' 클리어 · 성문 수리 완료. 배치를 조정하고 준비되면 출격하세요.';
  if(state.mode==='drill') return [
    '입구 쪽 외곽 도로를 막을 포탑을 배치하세요.',
    '화살탑 두 개를 합쳐 2단계 포탑을 만들어 보세요.',
    '사거리를 확인하고 방패병을 출구 전에 막으세요.',
  ][state.wave];
  return state.wave===0?'지원 포탑을 배치하거나 바로 출격하세요.':'적의 예고를 보고 배치를 조정하세요.';
}
function updateHud() {
  const hp=battle?.hp??state.hp,stage=currentStage();
  const heart=byId('hearts');
  heart.setAttribute('aria-label','성문 체력 '+hp+' / 5');
  heart.innerHTML=Array.from({length:5},(_,i)=>'<span aria-hidden="true" class="'+(i>=hp?'empty':'')+'">♥</span>').join('');
  byId('modeName').textContent=state.mode==='campaign'?'스테이지 '+stage.number+' / '+stage.count:MODES[state.mode];
  byId('waveLabel').textContent=stage.wave+' / '+stage.size;
  byId('progress').innerHTML=Array.from({length:stage.size},(_,i)=>'<i class="'+(i===stage.wave-1?'current':i<stage.wave-1?'past':'')+'"></i>').join('');
  const phase=byId('phase');
  phase.textContent=state.outcome?'종료':battle?'전투':state.intermission?'재정비':'준비';
  phase.className='phase'+(state.outcome?' end':battle?' fight':state.intermission?' intermission':'');
}
function renderScouting() {
  const counts={};
  for(const type of currentWave().columns.flat()) counts[type]=(counts[type]??0)+1;
  byId('scout').innerHTML=Object.entries(ENEMIES).filter(([type])=>counts[type]).map(([type,enemy])=>
    '<div class="scout-unit"><img alt="" src="'+path(type)+'"><span>'+enemy.name+'</span><b>'+counts[type]+'</b></div>').join('');
}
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
  const locked=Boolean(battle||state.outcome);
  const full=boardFull();
  const offers=byId('offers');
  const wave=currentWave();
  const {offers:options,supportGrade,supportTier}=wave;
  offers.hidden=state.used;
  const offerGrade=grade(supportGrade);
  const offerKey=[...options,supportTier,supportGrade].join(',');
  if(offers.dataset.types!==offerKey) {
    offers.dataset.types=offerKey;
    offers.innerHTML=options.map(type=>{
      const tower=supportTower(type,wave);
      return '<button class="offer" data-type="'+type+'" aria-label="지원 '+towerLabel(tower)+'">'+towerArtMarkup(tower)+
        '<span class="offer-name" style="--grade:'+offerGrade.color+'"><small>지원</small>'+title(tower)+'</span></button>';
    }).join('');
  }
  for(const button of offers.querySelectorAll('button')){
    button.disabled=locked||state.used||full;
    button.setAttribute('aria-pressed',String(selected===button.dataset.type));
  }
  cells.forEach((button,i)=>{
    const tower=state.board[i];
    button.disabled=locked;
    button.toggleAttribute('data-occupied',Boolean(tower));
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
    button.setAttribute('aria-label',(i%4+1)+'열 '+(Math.floor(i/4)+1)+'행 '+(tower?towerLabel(tower):'빈칸'));
    button.setAttribute('aria-pressed',String(selected===i));
  });
  const placed=typeof selected==='number'?state.board[selected]:null;
  const source=gesture?.dragging?gesture.index:selected;
  const dragged=gesture?.dragging?state.board[source]:placed;
  const target=dragged&&Number.isInteger(hover)&&hover!==source?state.board[hover]:null;
  const fusion=canFuse(dragged,target)?fusionPreview(dragged,target):null;
  const selectionInfo=byId('selectionInfo');
  selectionInfo.hidden=!fusion;
  selectionInfo.textContent=fusion??'';
  towerDetails(placed,locked);
  byId('gold').textContent=state.gold.toLocaleString('ko-KR');
  byId('buyTower').disabled=locked||full||state.gold<ARROW_PRICE;
  byId('undo').disabled=locked||!undoSnapshot;
  byId('launch').disabled=Boolean(battle);
  byId('launch').textContent=state.outcome?'결과 보기':battle?'전투 중':state.intermission?'스테이지 '+currentStage().number+' 시작':'출격';
  byId('menu').disabled=Boolean(battle);
  byId('home').disabled=Boolean(battle);
}
function reportList(entries) {
  const groups=new Map();
  for(const e of entries) {
    const label=ENEMIES[e.type].name+' · '+e.cause;
    groups.set(label,(groups.get(label)??0)+1);
  }
  return '<ul>'+[...groups].map(([label,count])=>'<li>'+label+' <b>−'+count+'</b></li>').join('')+'</ul>';
}
function updateReport() {
  const entries=battle?.lost??state.last;
  const report=byId('report');
  report.hidden=entries.length===0;
  report.textContent='성문 피해 −'+entries.length;
  report.setAttribute('aria-label',report.textContent+' · 피해 기록 열기');
}
byId('report').onclick=()=>{
  const entries=battle?.lost??state.last;
  openModal('<h2>출구 돌파 기록</h2>'+reportList(entries));
};
function update() {updateHud();renderScouting();updateControls();updateReport();}
function useCell(index) {
  if(battle||state.outcome)return;
  const tower=state.board[index];
  if(selected===null||selected===index) {
    selected=selected===index?null:tower?index:null;
    if(!tower&&selected===null)say('먼저 지원 포탑을 고르세요.');
    updateControls();
    return;
  }
  applyMove(selected,index);
}

function remember() {
  const {board,used,merges,gold}=state;
  undoSnapshot={board,used,merges,gold};
}

function applyMove(source,index) {
  const tower=state.board[index];
  const support=typeof source==='string'?supportTower(source,currentWave()):null;
  const result=move(state.board,source,index,{
    support,roll:mergeRoll(state.seed,state.merges),typeRoll:mergeRoll(state.seed^0x3c6ef372,state.merges),
  });
  if(!result){
    say('지원 포탑은 빈칸에 놓으세요.');
    return;
  }
  remember();
  const reinforcement=typeof source==='string';
  state={...state,board:result.board,used:state.used||reinforcement,merges:state.merges+Number(result.merged)};
  selected=index;
  const label=towerLabel(state.board[index]);
  say(result.merged?label+' · 합성 완료':tower?'두 포탑의 위치를 바꿨습니다.':
    reinforcement?label+' 배치 완료.':label+' 이동 완료.');
  updateControls();
}
byId('offers').addEventListener('click',event=>{
  const button=event.target.closest('button[data-type]');
  if(!button||button.disabled)return;
  selected=selected===button.dataset.type?null:button.dataset.type;
  say(selected?'빈칸을 눌러 포탑을 놓으세요.':preparationMessage());
  updateControls();
});
byId('sellTower').onclick=()=>{
  if(battle||typeof selected!=='number') return;
  const next=sellTower(state,selected);
  if(!next) return;
  const notice=title(state.board[selected])+' 판매 · +'+(next.gold-state.gold)+' 골드';
  remember();
  state=next;
  selected=null;
  say(notice);
  updateControls();
};
byId('buyTower').onclick=()=>{
  if(battle) return;
  const next=buyArrow(state);
  if(!next) return;
  remember();
  selected=state.board.indexOf(null);
  state=next;
  say('타워 건설 · −'+ARROW_PRICE+' 골드');
  updateControls();
};
byId('undo').onclick=()=>{
  if(!undoSnapshot||battle||state.outcome)return;
  state={...state,...undoSnapshot};
  undoSnapshot=null;
  selected=null;
  say('마지막 수를 되돌렸습니다.');
  updateControls();
};
byId('launch').onclick=()=>{
  if(state.outcome){showResult();return;}
  if(battle)return;
  if(gesture)finishGesture({pointerId:gesture.id},false);
  undoSnapshot=null;
  selected=null;
  battle=startBattle(state,currentWave());
  effects=[];
  shotVisualIndex.clear();
  combatTime=0;
  say('적이 성문으로 진군합니다.');
  updateHud();updateControls();updateReport();
};
function finishBattle() {
  const count=battle.lost.length;
  const previousGold=state.gold;
  state=finish(state,battle,plan().length);
  const reward=state.gold-previousGold;
  battle=null;
  save();
  update();
  const summary=count?'방어 종료':'완벽 방어';
  const result=state.outcome||state.intermission?preparationMessage():summary;
  say(result+(reward?' · +'+reward+' 골드':''));
  if(state.outcome)showResult();
}
function tick(now) {
  const dt=Math.min(1,(now-lastFrame)/1000);
  lastFrame=now;
  if(battle&&!document.hidden){
    if(!battle.done)combatTime+=dt;
    while(combatTime>=1/60&&!battle.done){
      combatTime-=1/60;
      step(battle,1/60);
      for(const event of battle.events){
        const muzzleIndex=event.kind==='shot'?(shotVisualIndex.get(event.cell)??0):0;
        if(event.kind==='shot')shotVisualIndex.set(event.cell,muzzleIndex+1);
        effects.push({...event,ms:now,muzzleIndex});
        if(event.kind==='leak'){
          gate.classList.remove('flash');
          void gate.offsetWidth;
          gate.classList.add('flash');
          updateHud();updateReport();
        }
      }
    }
    if(battle.done){
      if(!battle.endedAt)battle.endedAt=now;
      if(now-battle.endedAt>(battle.lost.length?700:420))finishBattle();
    }
  }
  effects=effects.filter(e=>now-e.ms<780);
  renderBoard(state,battle,gesture?.dragging?gesture.index:selected,hover,effects,now,currentWave());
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
  '<p>적은 왼쪽 입구에서 위로 올라가 설치 구역의 네 면을 돌아 왼쪽 출구로 나갑니다. 포탑을 선택하면 닿는 길이 밝아집니다.</p>'+
  '<p>포탑을 같은 단계의 포탑 위로 드래그하거나 순서대로 누르면 합성합니다. 드래그 중 초록색으로 표시된 타일에만 놓을 수 있습니다.</p>'+
  '<p>준비 중 가장 최근 행동만 한 번 되돌릴 수 있습니다. 출격하면 준비 중 행동이 확정됩니다.</p>'+
  '<p>화살탑 두 개를 합치면 2단계 포탑 5종 중 하나가 각각 20% 확률로 나옵니다.</p><ul>'+elementalRows+
  '</ul><p>3~'+MAX_TIER+'단계는 재료 속성의 누적 비중으로 결정됩니다. 가장 많은 두 속성이 공격 방식에 반영되며, 동률이면 놓는 대상 포탑의 속성을 우선합니다. 한 속성만 있으면 두 순위에 모두 적용됩니다.</p>'+
  '<p>등급은 두 재료 중 높은 쪽을 기준으로 별도 판정합니다. 되돌려도 같은 순번의 판정은 유지됩니다.</p>'+
  '<table class="fusion-odds"><thead><tr><th>등급 차이</th><th>유지</th><th>−1</th><th>−2</th><th>+1</th></tr></thead><tbody>'+oddsTable+
  '</tbody></table><p>포탑을 누르면 상세 스펙과 판매가를 확인할 수 있습니다. 타워 건설로 빈칸에 기본 포탑을 놓을 수 있습니다.</p><p>시작 골드 '+STARTING_GOLD+' · 웨이브 클리어 '+CLEAR_GOLD+' · 처치당 '+DEFEAT_GOLD+' 골드를 받습니다.</p>');
byId('menu').onclick=showModes;
byId('home').onclick=showHome;
function showHome(){
  if(battle)return;
  save();
  openModal('<h2>처음으로</h2><p>현재 진행을 유지하고 모드를 선택하거나, 현재 모드를 처음부터 시작할 수 있습니다.</p><div class="modal-options"><button data-action="modes">모드 선택<small>현재 진행 유지</small></button><button data-action="restart-confirm">처음부터 다시 시작<small>현재 모드의 진행 초기화</small></button><button data-action="continue">계속 플레이</button></div>');
}
function showRestartConfirm(){
  if(battle)return;
  openModal('<h2>처음부터 다시 시작할까요?</h2><p>현재 모드의 포탑, 골드, 웨이브 진행이 초기화됩니다. 다른 모드의 저장 데이터는 유지됩니다.</p><div class="modal-options"><button data-action="restart">초기화하고 다시 시작</button><button data-action="home">취소</button></div>');
}
navigation.querySelector('a').addEventListener('click',()=>{navigation.open=false;});
document.addEventListener('pointerdown',event=>{
  if(navigation.open&&!navigation.contains(event.target))navigation.open=false;
});
navigation.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||!navigation.open)return;
  navigation.open=false;
  navigation.querySelector('summary').focus();
});
function showModes() {
  if(battle)return;
  save();
  const today=dateKey();
  const descriptions={campaign:'10웨이브씩 5개 스테이지를 방어',drill:'배치와 합성을 고정된 3웨이브로 연습',daily:today+' · 모두에게 같은 적과 지원 후보'};
  const options=Object.entries(MODES).map(([mode,name])=>{
    const saved=restore(mode,today);
    const stage=stageInfo(mode,saved.wave);
    const position=mode==='campaign'?'스테이지 '+stage.number+' · '+stage.wave+'웨이브':stage.wave+'웨이브';
    const label=saved.outcome?' · 결과':saved.wave>0?' · '+position+' 이어하기':'';
    return '<button data-mode="'+mode+'">'+name+label+'<small>'+descriptions[mode]+'</small></button>';
  }).join('');
  openModal('<h2>모드 선택</h2><div class="modal-options">'+options+'</div>');
}
function resetView(next) {
  state=next;
  activeWaves=wavesFor(state.mode,state.key);
  undoSnapshot=null;
  selected=null;
  hover=null;
  effects=[];
  shotVisualIndex.clear();
  gate.classList.remove('flash');
  save();
  update();say(preparationMessage());
}
function showResult() {
  const stage=currentStage();
  const position=state.mode==='campaign'?'스테이지 '+stage.number+' / '+stage.count+' · ':'';
  const board=state.board.map(t=>'<div>'+ (t?towerArtMarkup(t)+'<span class="grade" style="--grade:'+
    grade(t.rarity).color+'">'+t.tier+'단계 · '+grade(t.rarity).name+'</span>':'')+'</div>').join('');
  const retry=state.outcome==='loss'&&state.checkpoint?'스테이지 '+stage.number+' 다시 도전':'처음부터 다시 도전';
  openModal('<h2>'+(state.outcome==='win'?'요새 방어 성공':'성문 함락')+'</h2><p>'+position+stage.wave+' / '+stage.size+
    '웨이브 · 남은 성문 체력 '+state.hp+' / 5 · '+state.gold+' 골드</p><div class="result-grid" aria-label="최종 4×4 배치">'+board+'</div>'+
    (state.last.length?reportList(state.last):'')+'<div class="modal-options"><button data-action="retry">'+retry+
    '</button><button data-action="modes">모드 선택</button></div>');
}
byId('modalBody').addEventListener('click',event=>{
  const button=event.target.closest('button');
  if(!button)return;
  if(button.dataset.mode) {
    const mode=button.dataset.mode,key=dateKey();
    if(mode!==state.mode||(mode==='daily'&&key!==state.key))resetView(restore(mode,key));
    if(state.outcome)showResult();else dialog.close();
  }else if(button.dataset.action==='retry'){
    resetView(retryGame(state));dialog.close();
  }else if(button.dataset.action==='modes')showModes();
  else if(button.dataset.action==='home')showHome();
  else if(button.dataset.action==='restart-confirm')showRestartConfirm();
  else if(button.dataset.action==='restart'){
    if(battle)return;
    resetView(newGame(state.mode,state.key));dialog.close();
  }else if(button.dataset.action==='continue')dialog.close();
});
document.addEventListener('visibilitychange',()=>{lastFrame=performance.now();});
byId('arrowCost').textContent=ARROW_PRICE+' 골드';
save();
update();
say(preparationMessage());
requestAnimationFrame(tick);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(error=>console.warn('오프라인 캐시 등록 실패',error));
