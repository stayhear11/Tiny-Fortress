import {TOWERS,ELEMENT_TYPES,catalogTypes,title,fireFrostReaction,attackSummary} from './towers.mjs?v=0.16.16';
import {MAX_TIER,GRADES,towerStats} from './engine.mjs?v=0.16.16';
import {drawTowerIdle} from './combat-effects.mjs?v=0.16.16';
import {towerArtMarkup,towerIdleAppearance} from './tower-art.mjs?v=0.16.16';

const byId=id=>document.getElementById(id);
const detail=byId('detail');
let opened=null, selectedTier=1;

function card(type,tier){
  const name=title({type,tier});
  return '<button class="tower-card" type="button" data-tower="'+type+'" aria-label="'+name+' 외형과 스펙">'+
    towerArtMarkup({type,tier})+'<strong>'+name+'</strong></button>';
}

function showTier(tier){
  selectedTier=tier;
  for(const button of byId('tiers').querySelectorAll('button')){
    button.setAttribute('aria-pressed',String(Number(button.dataset.tier)===tier));
  }
  byId('heading').textContent=tier+'단계 포탑';
  byId('count').textContent=catalogTypes(tier).length+'종';
  if(tier===1){
    byId('rule').textContent='화살탑 두 기를 합치면 2단계 포탑 5종 중 하나가 나옵니다.';
    byId('entries').innerHTML='<div class="cards">'+card('arrow',tier)+'</div>';
  }else if(tier===2){
    byId('rule').textContent='화살탑 두 기를 합성하면 아래 포탑이 각각 20% 확률로 나옵니다.';
    byId('entries').innerHTML='<div class="cards">'+ELEMENT_TYPES.map(type=>card(type,tier)).join('')+'</div>';
  }else{
    byId('rule').textContent=tier===6?'6단계 전용 타워 25종 · 모바일 검수 전 시험 버전입니다.':'계보의 2단계 재료가 공격 유형과 마법을 결정합니다. 동률이면 합성 결과가 놓이는 칸의 계보가 우선입니다.';
    byId('entries').innerHTML='<div class="cards">'+catalogTypes(tier).map(type=>card(type,tier)).join('')+'</div>';
  }
}

function updateStats(){
  if(!opened)return;
  const {damage,cooldown,range,pattern,chainMaterials,chainLimit,chainRange,frostPerHit}=towerStats({...opened,rarity:Number(byId('rarity').value)});
  const description=TOWERS[opened.type].description;
  byId('towerDescription').textContent=pattern?description+' · '+attackSummary(pattern):description;
  const stats=[
    ['타격당 피해',Number(damage.toFixed(1))],[pattern?'공격 주기':'공격 간격',cooldown.toFixed(2)+'초'],['사거리',range.toFixed(2)+'칸'],
  ];
  if(chainLimit)stats.push(['연쇄 · 전격 '+chainMaterials+'기 기준',chainLimit+'마리 · '+chainRange.toFixed(2)+'칸']);
  if(frostPerHit)stats.push(['타격당 서리 · 기본 계보 기준',frostPerHit+'스택 (저항 0%)']);
  const profile=TOWERS[TOWERS[opened.type].baseType??opened.type];
  const reaction=fireFrostReaction(profile);
  const shatter='서리 5~10 전부 소모 · 파쇄 +10/15/25/40/60/85%';
  if(reaction==='thaw')stats.push(['서리 해빙 · 화염 재료 1개당','1스택']);
  else if(reaction==='shatter')stats.push(['서리 반응',shatter]);
  else if(profile.reaction==='water')stats.push(['서리 반응','스택 유지']);
  else if(!profile.frost&&opened.tier>=2)stats.push(['계보에 폭발 재료가 있으면',shatter]);
  byId('towerStats').innerHTML=stats.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('');
}

byId('tiers').innerHTML=Array.from({length:MAX_TIER},(_,i)=>'<button type="button" data-tier="'+(i+1)+'">'+(i+1)+'단계</button>').join('');
byId('rarity').innerHTML=GRADES.map(({name},index)=>'<option value="'+(index+1)+'">'+name+'</option>').join('');
byId('rarity').addEventListener('change',updateStats);
byId('tiers').addEventListener('click',event=>{
  const button=event.target.closest('button[data-tier]');
  if(button)showTier(Number(button.dataset.tier));
});
function showIdlePreview(tower){
  const appearance=towerIdleAppearance(tower);
  if(!appearance)return;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=240;
  canvas.className='tower-idle-preview';
  canvas.setAttribute('aria-hidden','true');
  byId('design').firstElementChild.append(canvas);
  const ctx=canvas.getContext('2d');
  if(!ctx)return;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const paint=time=>{
    if(!detail.open||!canvas.isConnected)return;
    ctx.clearRect(0,0,240,240);
    drawTowerIdle(ctx,appearance,120,120,240,motion.matches?1:time/1000);
    requestAnimationFrame(paint);
  };
  requestAnimationFrame(paint);
}

byId('entries').addEventListener('click',event=>{
  const button=event.target.closest('button[data-tower]');
  if(!button)return;
  opened={type:button.dataset.tower,tier:selectedTier};
  const profile=TOWERS[opened.type];
  byId('design').innerHTML=towerArtMarkup(opened);
  byId('towerName').textContent=title(opened);
  byId('towerAttribute').textContent=selectedTier+'단계 · '+profile.damageType+' · '+profile.attribute;
  byId('towerDescription').textContent=profile.description;
  updateStats();
  detail.showModal();
  showIdlePreview(opened);
});
showTier(1);
