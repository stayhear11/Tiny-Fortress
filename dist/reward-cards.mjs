const metrics={
  damage:['타워 공격력','%'], interval:['타워 공격 간격','%'], range:['타워 사거리','칸'],
  firstHit:['새 적에게 첫 적중 피해','%'], crossfire:['1초 안에 타워 3기가 적중하면 추가 피해 · 적마다 1회','%'],
  splash:['대포 폭발 반경','%'], flame:['같은 적을 1초 이상 연속 공격한 화염 피해','%'],
  chill:['결빙 지속시간','%'], chain:['전기 연쇄 타격 대상','마리'],
  piercing:['관통 공격의 방어력 무시율','%p'],
  gateDamage:['출구 3칸 이내의 적에게 피해','%'], beforeGate:['출구 3칸 바깥의 적에게 피해','%'],
  entryDamage:['첫 코너 이후 3칸의 적에게 피해','%'], afterEntry:['첫 코너 이후 3칸을 지난 적에게 피해','%'],
  build:['건설 비용','%'], sale:['판매 환급률','%p'], bounty:['적 10마리 처치마다 골드','G'],
  killGold:['적 처치 골드','%'], stageGold:['스테이지 클리어 골드','%'],
  armor:['적 방어력',''], armorRate:['적 방어력','%'], hp:['적 최대 HP','%'],
  spawn:['적 출현 간격','%'], belt:['컨베이어 벨트 속도','%'], speed:['컨베이어 벨트 이송 속도','%'],
  areaDamage:['범위 공격 피해','%'], eliteDamage:['3등급 이상 타워 공격력','%'],
  basicDamage:['1등급 타워 공격력','%'],
};
const definitions=[
  ['강력한 한방',{damage:10}],
  ['쉴 틈 없는 포화',{interval:-8}],
  ['한 칸 너머',{range:.1}],
  ['첫발의 위력',{firstHit:25}],
  ['겹불',{crossfire:50}],
  ['폭발 반경',{splash:15}],
  ['화룡점정',{flame:30}],
  ['겨울은 길다',{chill:25}],
  ['벼락 끝자락',{chain:1}],
  ['약점을 꿰뚫다',{piercing:8}],
  ['끝까지 버틴다',{gateDamage:25}],
  ['값싼 기초 공사',{build:-12}],
  ['중고도 제값',{sale:15}],
  ['티끌 모아 태산',{bounty:8}],
  ['현상금 인상',{killGold:20}],
  ['승전 수당',{stageGold:20}],
  ['얇아진 갑옷',{armor:-6}],
  ['굶주린 군단',{hp:-8}],
  ['전열 정비 지연',{spawn:12}],
  ['벨트 감속',{belt:-10}],
  ['전력질주',{killGold:35,speed:12}],
  ['한꺼번에 덤벼라',{areaDamage:35,spawn:-20}],
  ['속 빈 철갑',{hp:-5,armorRate:10}],
  ['덩치만 큰 녀석들',{armor:-12,hp:10}],
  ['느려도 질기다',{speed:-18,hp:12}],
  ['빨리 오고 빨리 쓰러져라',{hp:-18,spawn:-15,speed:8}],
  ['막대한 한 방',{damage:35,interval:15}],
  ['속사 개조',{interval:-25,damage:-12}],
  ['멀리 내다보기',{range:.3,interval:10}],
  ['바짝 붙어 쏴라',{damage:30,range:-.2}],
  ['입구에 건다',{entryDamage:45,afterEntry:-12}],
  ['최후 방어선',{gateDamage:55,beforeGate:-15}],
  ['싼값에 깔고 간다',{build:-25,sale:-20}],
  ['비싸게 사서 제값에 판다',{sale:30,build:10}],
  ['골드 선불 계약',{killGold:40,stageGold:-25}],
  ['끝나고 받는 월급',{stageGold:50,killGold:-18}],
  ['화려한 휴가',{belt:-20,build:10}],
  ['정예 편성',{eliteDamage:25,basicDamage:-15}],
  ['황금 금고',null,'즉시 300G 획득'],
  ['긴급탈출',null,'성문 체력 +3'],
  ['뜻밖의 진급',null,'승급 가능한 무작위 타워 1기의 등급 +1'],
  ['원하는 곳에 증원',null,'선택한 일반 등급 타워 1기를 레어로 승급'],
  ['비상 소집',null,'다음 타워 건설 2회 무료'],
  ['공사비 돌려받기',null,'설치 타워 1기당 15G 획득 · 최대 150G'],
  ['폐업 정리',null,'다음 100% 미만 환급 판매 1회에 실제 투자 골드 전액 환급'],
  ['구호 물자',null,'100G 획득 · 성문 체력 +1'],
  ['막판 보험',null,'다음 스테이지에서 통과 피해를 최대 2만큼 막음'],
  ['첫 물량 처분',null,'다음 스테이지에서 첫 15마리의 처치 골드 2배'],
  ['선제 정비',null,'다음 스테이지에서 처음 출현하는 12마리의 최대 HP −25%'],
  ['코너에 매복',null,'다음 스테이지에서 첫 8마리가 첫 코너를 통과하면 1초 정지'],
  ['대수선',null,'현재 최저 등급 타워 중 무작위 2기의 등급 +1'],
  ['출발 자금',null,''],
];

export const CARDS=Object.fromEntries(definitions.map(([name,effects,description],index)=>{
  const id=index+1;
  return [id,{id,name,type:id<=20?'A':id<=38?'B':'C',effects,description,
    art:'./art/cards/'+String(id).padStart(2,'0')+'.webp'}];
}));

export const TEMPORARY={
  43:{count:2,label:'무료 건설',unit:'회'},
  45:{count:1,label:'전액 환급 판매',unit:'회'},
  47:{count:2,label:'통과 피해 방어',unit:'',stage:true},
  48:{count:15,label:'처치 골드 2배',unit:'마리',stage:true},
  49:{count:12,label:'최대 HP −25%',unit:'마리',stage:true},
  50:{count:8,label:'첫 코너 통과 후 1초 정지',unit:'마리',stage:true},
};

const shortEffects={
  damage:['공격력'], interval:['공격 간격'], range:['사거리'],
  firstHit:['첫 타격 피해','새 적에게 처음 맞힐 때'],
  crossfire:['추가 피해','1초 내 포탑 3기 적중 · 적마다 1회'],
  splash:['대포 폭발 범위'], flame:['화염 피해','같은 적을 1초 이상 연속 공격'],
  chill:['결빙 시간','10스택 완전 결빙 유지 시간'], chain:['연쇄 대상','전격 재료 2기 이상'],
  piercing:['방어력 무시율','관통 공격'],
  gateDamage:['출구 근처 피해','출구 3칸 이내'], beforeGate:['출구 밖 피해','출구에서 3칸 초과'],
  entryDamage:['입구 근처 피해','첫 코너 이후 3칸 이내'], afterEntry:['이후 피해','첫 코너 이후 3칸 초과'],
  bounty:['보너스 골드','적 10마리 처치마다'], stageGold:['클리어 골드'],
  areaDamage:['범위 피해'], eliteDamage:['공격력','3등급 이상 포탑'],
  basicDamage:['공격력','1등급 포탑'],
  belt:['벨트 속도'], speed:['벨트 이송 속도'],
};
const instantRows={
  39:[['즉시 골드','300G']],
  40:[['성문 체력','+3']],
  41:[['포탑 등급','+1','승급 가능 포탑 중 무작위 1기']],
  42:[['레어 승급','1기','일반 포탑 1기를 직접 선택']],
  43:[['무료 건설','2회','다음 포탑 건설부터 적용']],
  44:[['포탑당 골드','15G','설치된 포탑 기준 · 최대 150G']],
  45:[['투자금 환급','100%','다음 100% 미만 환급 판매 1회']],
  46:[['즉시 골드','100G'],['성문 체력','+1']],
  47:[['피해 방어','최대 2','다음 스테이지의 통과 피해']],
  48:[['처치 골드','2배','다음 스테이지 첫 15마리']],
  49:[['적 최대 HP','−25%','다음 스테이지 첫 출현 12마리']],
  50:[['이동 정지','1초','다음 스테이지 첫 8마리 · 첫 코너 통과 시']],
  51:[['포탑 등급','+1','최저 등급 중 무작위 2기']],
};

function effectValue(key,value) {
  return (value<0?'−':'+')+Math.abs(Number(value.toFixed(2)))+metrics[key][1];
}
export function effectText(key,value) {
  return metrics[key][0]+' '+effectValue(key,value);
}
export function offerEffectRows(card,stage) {
  if(card.id===52)return [['즉시 골드',(Math.max(1,stage)*100).toLocaleString('ko-KR')+'G']];
  if(!card.effects)return instantRows[card.id];
  return Object.entries(card.effects).map(([key,value])=>{
    const [label,note]=shortEffects[key]??metrics[key].slice(0,1);
    return [label,effectValue(key,value),note];
  });
}
export function cardLines(card,stage) {
  if(card.id===52)return [stage===undefined?'방금 클리어한 스테이지 번호 × 100G 즉시 획득':
    '즉시 '+offerEffectRows(card,stage)[0][1]+' 획득'];
  return card.effects?Object.entries(card.effects).map(([key,value])=>effectText(key,value)):[card.description];
}
export function cardEffects(state) {
  const effects={};
  for(const {id} of state.cards??[]){
    for(const [key,value] of Object.entries(CARDS[id]?.effects??{}))effects[key]=(effects[key]??0)+value;
  }
  return effects;
}
export const rate=(percent=0)=>Math.max(.1,1+percent/100);
export const remaining=(state,id)=>state.cardUses?.[id]??0;
export function useCard(state,id,amount=1) {
  const used=Math.min(remaining(state,id),amount);
  if(used)state.cardUses={...state.cardUses,[id]:remaining(state,id)-used};
  return used;
}
export function expireCards(state,all=false) {
  const uses={...state.cardUses};
  for(const {id} of state.cards)if(uses[id]>0&&(all||TEMPORARY[id]?.stage))delete uses[id];
  return uses;
}
export function promoteTargets(board,id,maxGrade) {
  const candidates=board.flatMap((tower,index)=>tower?[{tower,index}]:[]);
  const min=Math.min(...candidates.map(({tower})=>tower.rarity));
  return candidates.filter(({tower})=>tower.rarity<maxGrade&&
    (id!==42||tower.rarity===1)&&(id!==51||tower.rarity===min)).map(({index})=>index);
}
export function stageOffer(state,stage,roll,maxGrade) {
  const shown=new Set([...(state.shownCards??[]),...(state.cards??[]).map(({id})=>id)]);
  const eligible=Object.values(CARDS).filter(({id})=>{
    if((id===39||id===51)&&stage<7)return false;
    if(id===44&&!state.board.some(Boolean))return false;
    if(id===41||id===42||id===51)return promoteTargets(state.board,id,maxGrade).length>=(id===51?2:1);
    return true;
  });
  return ['A','B','C'].map((type,index)=>{
    const pool=eligible.filter(card=>card.type===type);
    const fresh=pool.filter(card=>!shown.has(card.id));
    const available=fresh.length?fresh:pool;
    return available[Math.floor(roll(index)*available.length)].id;
  });
}
