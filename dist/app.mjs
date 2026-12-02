import {TOWERS,ENEMIES,MODES,MAX_GRADE,BONUS_CHANCE,grade,title,towerStats,dateKey,wavesFor,stageInfo,
  newGame,restoreGame,retryGame,mergeRoll,move,startBattle,step,finish} from './engine.mjs';
import {createBoard} from './board.mjs';

const byId=id=>document.getElementById(id);
const canvas=byId('field'), dialog=byId('modal');
const renderBoard=createBoard(canvas);
const path=type=>'./art/'+type+'.webp';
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
let selected=null,hover=null,history=[],battle=null,effects=[];
let lastFrame=performance.now(),combatTime=0;
const cells=[], gates=[];
for(let i=0;i<16;i++) {
  const cell=document.createElement('button');
  cell.className='cell';
  cell.addEventListener('click',()=>useCell(i));
  cell.addEventListener('pointerenter',()=>{hover=i;});
  cell.addEventListener('focus',()=>{hover=i;});
  cell.addEventListener('pointerleave',()=>{if(hover===i)hover=null;});
  cell.addEventListener('blur',()=>{if(hover===i)hover=null;});
  byId('cells').append(cell);
  cells.push(cell);
}
for(let i=0;i<4;i++){
  const gate=document.createElement('span');
  gate.textContent='−1';
  byId('gates').append(gate);
  gates.push(gate);
}

let activeWaves=wavesFor(state.mode,state.key);
const plan=()=>activeWaves;
const currentWave=()=>plan()[state.wave];
const currentStage=()=>stageInfo(state.mode,state.wave,plan().length);
const boardFull=()=>state.board.every(Boolean);
const chance=BONUS_CHANCE*100+'%';
const towerLabel=t=>title(t)+' · '+grade(t.level).name;
function save() {
  store.set('active',state.mode);
  store.set(storageKey(state.mode,state.key),state);
}
function say(message) {byId('fieldStatus').textContent=message;}
function preparationMessage() {
  if(state.outcome) return state.outcome==='win'?'성문을 지켰습니다.':'성문이 무너졌습니다.';
  if(state.intermission) return '스테이지 '+(currentStage().number-1)+' 클리어 · 성문 수리 완료. 배치를 조정하고 준비되면 출격하세요.';
  if(state.mode==='drill') return [
    '1열을 막을 포탑을 빈칸에 배치하세요.',
    '같은 등급 석궁탑 두 개를 겹쳐 중석궁을 만들어 보세요.',
    '1열의 방패병과 4열의 일반병을 함께 막으세요.',
  ][state.wave];
  return state.wave===0?'포탑을 고르고 빈칸을 누르세요.':'적의 예고를 보고 배치를 조정하세요.';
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
  byId('scout').innerHTML=currentWave().columns.map((queue,i)=>{
    const groups=[];
    for(const type of queue){
      const previous=groups.at(-1);
      if(previous?.type===type)previous.count++;
      else groups.push({type,count:1});
    }
    const units=groups.map(({type,count})=>'<span class="unit" title="'+ENEMIES[type].name+' '+count+'마리"><img alt="'+ENEMIES[type].name+'" src="'+path(type)+'"><b>'+count+'</b></span>').join('');
    return '<div class="lane'+(groups.length?'':' quiet')+'"><strong>'+(i+1)+'열</strong><div class="lineup">'+(units||'—')+'</div></div>';
  }).join('');
}
function describeTower(tower) {
  if(tower.type==='bow'&&tower.level>1) return '같은 열 전방 공격 · 방패 관통';
  return TOWERS[tower.type].description;
}
function updateControls() {
  const locked=Boolean(battle||state.outcome);
  const full=boardFull();
  byId('reinforcementCount').textContent=state.used?'배치 완료':full?'빈칸 없음':'둘 중 하나';
  const offers=byId('offers');
  const {offers:options,supportLevel}=currentWave();
  const offerGrade=grade(supportLevel);
  const offerKey=[...options,supportLevel].join(',');
  if(offers.dataset.types!==offerKey) {
    offers.dataset.types=offerKey;
    offers.innerHTML=options.map(type=>'<button class="offer" data-type="'+type+'"><img src="'+path(type)+'" alt=""><span>'+
      title({type,level:supportLevel})+'<small class="grade" style="--grade:'+offerGrade.color+'">'+offerGrade.name+'</small></span></button>').join('');
  }
  for(const button of offers.querySelectorAll('button')){
    button.disabled=locked||state.used||full;
    button.setAttribute('aria-pressed',String(selected===button.dataset.type));
  }
  cells.forEach((button,i)=>{
    const tower=state.board[i];
    button.disabled=locked;
    button.setAttribute('aria-label',(i%4+1)+'열 '+(Math.floor(i/4)+1)+'행 '+(tower?towerLabel(tower):'빈칸'));
    button.setAttribute('aria-pressed',String(selected===i));
  });
  const current=typeof selected==='number'?state.board[selected]:selected?{type:selected,level:supportLevel}:null;
  const stats=current?towerStats(current.type,current.level):null;
  byId('selectionInfo').textContent=locked?(battle?'배치 확정 · 자동 전투 진행 중':'전투 종료'):
    current?towerLabel(current)+' · 피해 '+Number(stats.damage.toFixed(1))+' · '+stats.cooldown.toFixed(2)+'초마다 공격 · '+describeTower(current):
    state.used?'포탑을 누르면 사거리를 볼 수 있습니다.':full?'포탑을 합쳐 빈칸을 만들거나 지원 없이 출격하세요.':'포탑 하나를 골라 이번 웨이브에 배치하세요.';
  byId('undo').disabled=locked||history.length===0;
  byId('launch').disabled=Boolean(battle)||(!state.outcome&&!state.used&&!full);
  byId('launch').textContent=state.outcome?'결과 보기':battle?'전투 중':!state.used&&full?'지원 없이 출격':state.intermission?'스테이지 '+currentStage().number+' 시작':'출격';
  byId('menu').disabled=Boolean(battle);
}
function reportList(entries) {
  const groups=new Map();
  for(const e of entries) {
    const label=(e.lane+1)+'열 · '+ENEMIES[e.type].name+' · '+e.cause;
    groups.set(label,(groups.get(label)??0)+1);
  }
  return '<ul>'+[...groups].map(([label,count])=>'<li>'+label+' <b>−'+count+'</b></li>').join('')+'</ul>';
}
function updateReport() {
  const report=byId('report');
  const entries=battle?.lost??state.last;
  report.hidden=entries.length===0;
  report.innerHTML=entries.length?'<strong>'+(battle?'이번 웨이브':'직전 전투')+' 성문 피해</strong>'+reportList(entries):'';
}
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
  const {supportLevel}=currentWave();
  const result=move(state.board,selected,index,{supportLevel,roll:mergeRoll(state.seed,state.merges)});
  if(!result){
    say('지원 포탑은 빈칸에 놓으세요.');
    return;
  }
  history.push({board:state.board,used:state.used,merges:state.merges});
  const reinforcement=typeof selected==='string';
  state={...state,board:result.board,used:state.used||reinforcement,merges:state.merges+Number(result.merged)};
  selected=index;
  const label=towerLabel(state.board[index]);
  say(result.critical?'대성공! '+label+' · 두 등급 상승':
    result.merged?label+' · 합성 완료':tower?'두 포탑의 위치를 바꿨습니다.':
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
byId('undo').onclick=()=>{
  const snapshot=history.pop();
  if(!snapshot||battle)return;
  state={...state,...snapshot};
  selected=null;
  say('마지막 수를 되돌렸습니다.');
  updateControls();
};
byId('launch').onclick=()=>{
  if(state.outcome){showResult();return;}
  if(battle||(!state.used&&!boardFull()))return;
  selected=null;
  battle=startBattle(state,currentWave());
  effects=[];
  combatTime=0;
  say('적이 성문으로 진군합니다.');
  updateHud();updateControls();updateReport();
};
function finishBattle() {
  const count=battle.lost.length;
  state=finish(state,battle,plan().length);
  battle=null;
  history=[];
  save();
  update();
  const summary=count?'성문 피해 −'+count:'완벽 방어';
  say(state.outcome||state.intermission?preparationMessage():summary+' · '+preparationMessage());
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
        effects.push({...event,ms:now});
        if(event.kind==='leak'){
          const flag=gates[event.lane];
          flag.classList.remove('flash');
          void flag.offsetWidth;
          flag.classList.add('flash');
          say((event.lane+1)+'열 돌파 · 성문 체력 −1');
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
  renderBoard(state,battle,selected,hover,effects,now,currentWave().supportLevel);
  requestAnimationFrame(tick);
}
function openModal(html) {
  byId('modalBody').innerHTML=html;
  if(!dialog.open)dialog.showModal();
}
byId('help').onclick=()=>openModal('<h2>요새 방어 규칙</h2><ul>'+
  '<li>포탑 등급은 일반 → 레어 → 유니크 → 레전드 → 신화 순입니다. 등급이 높을수록 공격력과 사거리가 늘고 공격 간격이 짧아집니다.</li>'+
  '<li>같은 종류·같은 등급을 겹치면 한 등급 오릅니다. 두 등급 상승이 가능한 경우 '+chance+' 확률로 대성공합니다. 되돌려도 다음 합성 결과는 유지됩니다.</li>'+
  '<li>지원 포탑은 빈칸에 놓으세요. 전장에 있는 포탑끼리는 합성하거나 위치를 바꿀 수 있습니다. 빈칸이 없으면 지원 없이 출격할 수 있습니다.</li>'+
  '<li>레어 이상의 석궁은 방패를 관통합니다. 대포는 주변도 공격하고, 냉기는 적을 늦춥니다.</li>'+
  '<li>스테이지 도전은 10웨이브씩 5개입니다. 클리어하면 저장되고 성문이 수리됩니다. 포탑을 재배치한 뒤 원하는 때 다음 스테이지를 시작하세요.</li></ul>');
byId('menu').onclick=showModes;
function showModes() {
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
  history=[];
  selected=null;
  hover=null;
  effects=[];
  gates.forEach(g=>g.classList.remove('flash'));
  save();
  update();say(preparationMessage());
}
function showResult() {
  const stage=currentStage();
  const position=state.mode==='campaign'?'스테이지 '+stage.number+' / '+stage.count+' · ':'';
  const board=state.board.map(t=>'<div>'+ (t?'<img src="'+path(t.type)+'" alt="'+towerLabel(t)+'"><span class="grade" style="--grade:'+
    grade(t.level).color+'">'+grade(t.level).name+'</span>':'')+'</div>').join('');
  const retry=state.outcome==='loss'&&state.checkpoint?'스테이지 '+stage.number+' 다시 도전':'처음부터 다시 도전';
  openModal('<h2>'+(state.outcome==='win'?'요새 방어 성공':'성문 함락')+'</h2><p>'+position+stage.wave+' / '+stage.size+
    '웨이브 · 남은 성문 체력 '+state.hp+' / 5</p><div class="result-grid" aria-label="최종 4×4 배치">'+board+'</div>'+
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
});
document.addEventListener('visibilitychange',()=>{lastFrame=performance.now();});
save();
update();
say(preparationMessage());
requestAnimationFrame(tick);
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(error=>console.warn('오프라인 캐시 등록 실패',error));
