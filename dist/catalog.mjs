import {TOWERS,ELEMENT_TYPES,title} from './towers.mjs';
import {MAX_TIER,GRADES,towerStats} from './engine.mjs';

const byId=id=>document.getElementById(id);
const detail=byId('detail');
let opened=null, selectedTier=1;

function artMarkup(type){
  const [main,sub]=TOWERS[type].assets;
  return '<div class="art" aria-hidden="true">'+(sub?'<img class="support" alt="" src="./art/'+sub+'.webp">':'')+
    '<img alt="" src="./art/'+main+'.webp"></div>';
}

function card(type,tier){
  const name=title({type,tier});
  return '<button class="tower-card" type="button" data-tower="'+type+'" aria-label="'+name+' 외형과 스펙">'+
    artMarkup(type)+'<strong>'+name+'</strong></button>';
}

function matrix(tier){
  const headers=ELEMENT_TYPES.map(type=>'<th scope="col">'+TOWERS[type].attribute+'</th>').join('');
  const rows=ELEMENT_TYPES.map(primary=>
    '<tr><th scope="row">'+TOWERS[primary].attribute+'</th>'+
      ELEMENT_TYPES.map(secondary=>'<td>'+card(primary+'-'+secondary,tier)+'</td>').join('')+'</tr>').join('');
  return '<table class="matrix" aria-label="'+tier+'단계 포탑 속성 조합"><thead><tr>'+
    '<th class="axis" scope="col">주속성<br>보조</th>'+headers+'</tr></thead><tbody>'+rows+'</tbody></table>';
}

function showTier(tier){
  selectedTier=tier;
  for(const button of byId('tiers').querySelectorAll('button')){
    button.setAttribute('aria-pressed',String(Number(button.dataset.tier)===tier));
  }
  byId('heading').textContent=tier+'단계 포탑';
  byId('count').textContent=(tier===1?1:tier===2?ELEMENT_TYPES.length:ELEMENT_TYPES.length**2)+'종';
  if(tier===1){
    byId('rule').textContent='화살탑 두 기를 합치면 2단계 포탑 5종 중 하나가 나옵니다.';
    byId('entries').innerHTML='<div class="cards">'+card('arrow',tier)+'</div>';
  }else if(tier===2){
    byId('rule').textContent='화살탑 두 기를 합성하면 아래 포탑이 각각 20% 확률로 나옵니다.';
    byId('entries').innerHTML='<div class="cards">'+ELEMENT_TYPES.map(type=>card(type,tier)).join('')+'</div>';
  }else{
    byId('rule').textContent='행은 재료에서 가장 높은 주속성, 열은 두 번째로 높은 보조 속성입니다. 비중이 같으면 놓는 대상 포탑의 속성을 우선합니다.';
    byId('entries').innerHTML=matrix(tier);
  }
}

function updateStats(){
  if(!opened)return;
  const {damage,cooldown,range}=towerStats({...opened,rarity:Number(byId('rarity').value)});
  byId('towerStats').innerHTML=[
    ['피해량',Number(damage.toFixed(1))],['공격 간격',cooldown.toFixed(2)+'초'],['사거리',range.toFixed(2)+'칸'],
  ].map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('');
}

byId('tiers').innerHTML=Array.from({length:MAX_TIER},(_,i)=>'<button type="button" data-tier="'+(i+1)+'">'+(i+1)+'단계</button>').join('');
byId('rarity').innerHTML=GRADES.map(({name},index)=>'<option value="'+(index+1)+'">'+name+'</option>').join('');
byId('rarity').addEventListener('change',updateStats);
byId('tiers').addEventListener('click',event=>{
  const button=event.target.closest('button[data-tier]');
  if(button)showTier(Number(button.dataset.tier));
});
byId('entries').addEventListener('click',event=>{
  const button=event.target.closest('button[data-tower]');
  if(!button)return;
  opened={type:button.dataset.tower,tier:selectedTier};
  const profile=TOWERS[opened.type];
  byId('design').innerHTML=artMarkup(opened.type);
  byId('towerName').textContent=title(opened);
  byId('towerAttribute').textContent=selectedTier+'단계 · '+profile.damageType+' · '+profile.attribute;
  byId('towerDescription').textContent=profile.description;
  updateStats();
  detail.showModal();
});
showTier(1);
