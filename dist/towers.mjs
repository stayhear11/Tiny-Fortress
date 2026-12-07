import {redesignNames} from './tower-redesign-data.mjs?v=0.16.16';

export const MAX_TIER=6;
export const GRADE_FUSION_TIER=5;
const MAX_FUSION_MATERIALS=8;
const ASCENSION_MATERIALS=MAX_FUSION_MATERIALS*2;

const element = (names, damageType, attribute, asset, combat) => ({
  names, damageType, attribute, assets:[asset], ...combat,
});

const BOW_PENETRATION=30, SECONDARY_PENETRATION=20, FOCUSED_PENETRATION=45;
const armorPenetrationText=value=>'방어력 '+value+'% 무시';

const elemental = {
  bow: element(['석궁탑','연노탑','공성 연노','요새 관통포'],'물리','관통','bow',
    {damage:17,cooldown:.49,reach:1.45,armorPenetration:BOW_PENETRATION,color:'#80e0ae',description:'적 한 명을 직접 타격하고 '+armorPenetrationText(BOW_PENETRATION)}),
  frost: element(['냉기탑','빙결탑','극지탑','영구동토탑'],'마법','냉기','frost',
    {damage:9,cooldown:.76,radius:1.18,frost:1,color:'#7ad7ff',description:'냉기 재료당 서리 0.75 · 냉기 저항 적용 · 최대 10스택 · 2초마다 1 감소 · 10스택은 기본 3초 유지'}),
  cannon: element(['대포탑','곡사포대','중곡사포','공성 대포'],'물리','폭발','cannon',
    {damage:22,cooldown:1.25,reach:1.47,splash:1.05,color:'#ffbd6c',description:'착탄 지점 주변에 폭발 피해'}),
  lightning: element(['전기탑','뇌전탑','폭뢰탑','천둥 첨탑'],'마법','전격','lightning',
    {damage:16,cooldown:.75,reach:1.43,chain:2,color:'#bba8ff',description:'주변 적에게 튕기는 연쇄 번개 · 이어진 물길을 방전'}),
  flame: element(['화염탑','화염기둥','용암탑','태양 화로'],'마법','화염','flame',
    {damage:11,cooldown:.72,radius:1.17,burn:11,color:'#ff9a75',description:'가까운 적을 태워 지속 피해 · 빙판을 녹이고 얕은 물을 증발'}),
};

export const ELEMENT_TYPES=Object.keys(elemental);
const secondaryEffect={
  bow: {armorPenetration:SECONDARY_PENETRATION,description:armorPenetrationText(SECONDARY_PENETRATION)},
  frost: {frost:1,description:'냉기 재료와 대상 냉기 저항에 따라 서리 축적 · 최대 10스택'},
  cannon: {splash:.83,description:'보조 폭발'},
  lightning: {chain:2,description:'보조 연쇄 번개'},
  flame: {burn:7,description:'보조 화상'},
};
const focusedEffect={bow:{armorPenetration:FOCUSED_PENETRATION},frost:{frost:1},cannon:{splash:1.25},flame:{burn:15}};

const rankKey=(primary,secondary)=>primary+'-'+secondary;
function rankedProfile(primary,secondary) {
  const main=elemental[primary], sub=elemental[secondary];
  const focused=primary===secondary;
  const effects=focused?focusedEffect[primary]:secondaryEffect[secondary];
  return {
    ...main,...effects,properties:[primary,secondary],
    names:main.names.slice(1).map(name=>focused?name:sub.attribute+' '+name),
    assets:focused?main.assets:[...main.assets,...sub.assets],
    damageType:focused||main.damageType===sub.damageType?main.damageType:'물리·마법',
    attribute:main.attribute+' 우선 · '+sub.attribute+' 보조',
    description:focused&&primary==='bow'?'적 한 명을 직접 타격하고 '+armorPenetrationText(effects.armorPenetration):
      main.description+' · '+(focused?main.attribute+' 강화':effects.description),
  };
}

export const RANKED_TYPES=ELEMENT_TYPES.flatMap(primary=>ELEMENT_TYPES.map(secondary=>rankKey(primary,secondary)));
export const TOWERS = {
  arrow:{names:['화살탑'],damageType:'물리',attribute:'화살',assets:['bow'],damage:10,cooldown:.40,reach:1.45,
    color:'#b2d5aa',description:'사거리 안의 적 하나에게 화살을 발사'},
  ...elemental,
  ...Object.fromEntries(RANKED_TYPES.map(key=>[key,rankedProfile(...key.split('-'))])),
};
const magicFusions={
  water:{pair:['frost','flame'],names:['수류탑','수압 쇠뇌','수압포'],color:'#44dfff',description:'벨트에 물길을 남김 · 여러 탑의 물길이 겹치면 불을 끔 · 회전부에서 소멸',damage:10,cooldown:.90,radius:1.20},
  steam:{pair:['flame','frost'],names:['증기 분사탑','증기 쇠뇌','증기포'],color:'#fff0cf',description:'조준 방향으로 계속 분사 · 표적 처치 후 천천히 방향 전환 · 주변 적에게 절반 피해',damage:15,cooldown:.93,radius:1.25,splash:.62},
  storm:{pair:['frost','lightning'],names:['뇌운탑','뇌운 쇠뇌','뇌격포'],color:'#9cb9ff',description:'잠시 뒤 착탄 지점에 범위 낙뢰 · 낙뢰가 떨어진 물길을 방전',damage:19,cooldown:1.24,reach:1.44},
  plasma:{pair:['lightning','flame'],names:['플라즈마 아크탑','아크 쇠뇌','아크포'],color:'#ed8aff',description:'연속 적중할수록 아크 피해 증가 · 5회 적중 시 2초간 방어력 20% 감소(보스 10%)',damage:13,cooldown:.66,reach:1.38},
};
const physicalTypes=['bow','cannon'];
const magicTypes=['frost','flame','lightning'];
const mixedNames={frost:['서리 쇠뇌','빙결포'],flame:['불씨 쇠뇌','소이포'],lightning:['전극 쇠뇌','방전포']};
const magicLabels={water:'수',steam:'증기',storm:'뇌운',plasma:'플라즈마'};

function hybridProfile(physical,magic,profile) {
  const label=physical?elemental[physical].attribute:'일반';
  return {...profile,attribute:label+' · '+(magicLabels[magic]??elemental[magic].attribute)};
}

for(const [magic,names] of Object.entries(mixedNames)){
  for(const [i,physical] of physicalTypes.entries()){
    const key=rankKey(physical,magic);
    const profile=TOWERS[key];
    TOWERS[key]=hybridProfile(physical,magic,{...profile,names:Array(3).fill(names[i])});
  }
}

for(const [magic,recipe] of Object.entries(magicFusions)){
  const {pair,names,color,description,damage,cooldown,radius,reach,splash}=recipe;
  for(const [i,physical] of [null,...physicalTypes].entries()){
    const main=elemental[physical];
    const key=physical?rankKey(physical,magic):rankKey(...pair);
    const profile=main?{...main,damage:main.damage*.86,
      description:main.description+' · '+description}:{damage,cooldown,radius,reach,splash,description,damageType:'마법'};
    TOWERS[key]=hybridProfile(physical,magic,{...profile,properties:main?[physical]:[pair[0]],
      resistance:pair,artType:main?rankKey(physical,pair[0]):rankKey(...pair),reaction:magic,color,
      names:Array(3).fill(names[i]),assets:main?main.assets:elemental[pair[0]].assets,
      damageType:main?'물리·마법':'마법'});
  }
}
TOWERS['bow-cannon'].names=Array(3).fill('속사기관포');
TOWERS['bow-cannon'].description='직격탄은 적 방어력 30% 무시 · 마지막 탄은 주변에 폭발 피해';
TOWERS['cannon-bow'].names=Array(3).fill('철갑 파편포');

export const ASCENSIONS=Object.freeze({'bow-bow':'ascension-sky','cannon-cannon':'ascension-armageddon','frost-frost':'ascension-zero','lightning-lightning':'ascension-genesis','cannon-plasma':'ascension-antimatter',"bow-cannon":"ascension-overdrive","cannon-bow":"ascension-armorbreak","flame-flame":"ascension-solar","frost-flame":"ascension-tsunami","flame-frost":"ascension-steamjet","frost-lightning":"ascension-cloud","lightning-flame":"ascension-erosion","bow-frost":"ascension-icebolt","bow-flame":"ascension-phoenix","bow-lightning":"ascension-rail","bow-water":"ascension-hydro","bow-steam":"ascension-cutter","bow-storm":"ascension-mark","bow-plasma":"ascension-execute","cannon-frost":"ascension-icefield","cannon-flame":"ascension-lava","cannon-lightning":"ascension-emp","cannon-water":"ascension-mine","cannon-steam":"ascension-push","cannon-storm":"ascension-stormfall"});
for(const [base,name,special,reach,cooldown,description] of [
 ['bow-bow','천공 관통포','sky',2.35,1.45,'직선상 모든 적 관통 · 방어력 100% 무시'],
 ['cannon-cannon','아마겟돈 공성포','armageddon',2.20,2.6,'착탄 후 벨트 양방향 4칸 연쇄 폭발 · 파동당 한 번만 피해'],
 ['frost-frost','절대영도 코어','zero',1.95,1.7,'절대결빙 3초(보스 1초) · 파쇄 시 주변 서리와 얼음 파편'],
 ['lightning-lightning','테슬라 제네시스','genesis',2.15,1.55,'2.5칸 내 전격 타워의 공격에 연계 방전 · 0.45초 간격'],
 ['cannon-plasma','반물질 붕괴포','antimatter',2.1,2.5,'벨트 앞뒤 1.8칸의 적을 최대 0.8칸 끌어당겨 폭발 · 보스 25%'],
["bow-cannon","데스톰 기관포","overdrive",2.25,0.6,"연속 사격 6회로 과열 · 5초간 폭주 · 이후 2초 냉각"],
["cannon-bow","타이탄 파쇄포","armorbreak",2.2,1.9,"방어력 10%씩 영구 감소 · 최대 70%, 보스 40%"],
["flame-flame","태양 심장로","solar",1.9,0.95,"4회 공격마다 사거리 전체 핵융합 폭발 · 기본 피해 2배"],
["frost-flame","해일 생성기","tsunami",2.15,2.6,"4초 이동 해일 · 적마다 한 번 타격 · 물길 생성"],
["flame-frost","초임계 증기로","steamjet",2.35,0.4,"직선 고압 증기 · 받는 피해 6%씩 증가(최대 30%, 3초)"],
["frost-lightning","천벌의 제단","cloud",2.15,3,"4초 추적 뇌운 · 0.5초마다 주변 낙뢰"],
["lightning-flame","플라즈마 특이점","erosion",2.2,0.48,"동일 적 5회 적중 시 최대 HP 6% 폭발과 2초간 방어력 20% 감소 · 보스는 각 1%와 10%, 폭발은 기본 피해 3배 상한"],
["bow-frost","빙정 저격포","icebolt",2.55,1.25,"완전 결빙된 적을 맞히면 후방 2.5칸에 얼음 파편 · 서리 유지"],
["bow-flame","불사조 쇠뇌","phoenix",2.35,1.05,"직격 처치 시 다음 적에게 화염 투사체 · 최대 3회 연쇄"],
["bow-lightning","레일건","rail",2.65,2.1,"충전 사격 · 직선 관통 및 전격 추가 피해"],
["bow-water","심해 관통포","hydro",2.35,1.2,"젖은 적 적중 시 수압 폭발 · 물길 확산"],
["bow-steam","증기 절단포","cutter",2.3,0.85,"방어력 20% 및 속성 저항 20%p 감소 3초 · 보스 절반"],
["bow-storm","천뢰 저격포","mark",2.55,1.1,"표식 3개마다 집중 낙뢰 · 주변 절반 피해"],
["bow-plasma","양전자 소멸포","execute",2.5,1.45,"출구 근접 적 우선 · HP 10% 이하 일반·정예 처치 · 보스 제외"],
["cannon-frost","빙하 붕괴포","icefield",2.25,2.7,"4초 얼음 지대 · 0.5초마다 피해와 냉기 재료에 따른 서리 축적"],
["cannon-flame","지옥불 유성포","lava",2.3,2.7,"4초 용암 지대 · 0.5초마다 피해"],
["cannon-lightning","전자기 충격포","emp",2.3,2.3,"범위 EMP · 3초 저항 30%p 감소 · 보스 15%p"],
["cannon-water","심해 기뢰포","mine",2.3,1.9,"최대 3개 기뢰 · 8초 유지 · 접근 시 폭발과 물길"],
["cannon-steam","초압력 충격포","push",2.25,2.35,"폭발 적 입구 방향 최대 1칸 후퇴 · 보스 0.25칸"],
["cannon-storm","폭풍 유성포","stormfall",2.35,2.8,"착탄 이후 진행 방향 3칸 순차 낙뢰"],
]){
 const p=TOWERS[base];
 TOWERS[ASCENSIONS[base]]={names:[name],special,baseType:base,artType:p.artType??base,properties:p.properties,damage:p.damage,cooldown,reach,color:p.color,damageType:p.damageType,attribute:p.attribute,description,resistance:p.resistance??[p.properties[0]],assets:p.assets};
}
const ascensionType=kinds=>ASCENSIONS[composition(kinds.slice(0,MAX_FUSION_MATERIALS),kinds.slice(MAX_FUSION_MATERIALS))];

export function evolutionBlueprint(source,target){
 if(source?.tier!==GRADE_FUSION_TIER||target?.tier!==GRADE_FUSION_TIER)return null;
 const destination=materialKinds(target),incoming=materialKinds(source);
 if(destination.length!==MAX_FUSION_MATERIALS||incoming.length!==MAX_FUSION_MATERIALS)return null;
 const fusionKinds=[...destination,...incoming];
 const type=ascensionType(fusionKinds);
 return type?{type,fusionKinds}:null;
}
// Each pattern gives the firing sequence, the recharge after it, and its targeting preference.
const burst=(label,shots,spacing,reload,priority)=>({label,shots,spacing,reload,priority});
const heavy=(label,windup,reload,priority)=>({label,shots:1,spacing:0,windup,reload,priority});
const steam={...burst('추적 증기',4,.5,2),duration:2,stream:'steam',radius:.65,damageCycle:3};
const patterns={
  'bow-bow':burst('집중 연노',3,.13,.82),

  'cannon-bow':heavy('철갑 산탄',.24,1.80,'armor'),
  'cannon-cannon':heavy('중포 포격',.40,2.10,'cluster'),
  'frost-frost':burst('서리 파동',3,.22,1.10),
  'bow-frost':burst('서리 연사',3,.16,.87),
  'cannon-frost':heavy('빙결 포격',.27,1.70,'cluster'),
  'flame-flame':{...burst('화염 분출',5,.23,.91),stream:'flame'},
  'bow-flame':burst('불씨 사격',2,.20,.78,'unburned'),
  'cannon-flame':heavy('소이 포격',.27,1.84,'cluster'),
  'lightning-lightning':burst('연쇄 방전',3,.19,1.12),
  'bow-lightning':burst('쌍전극',2,.15,.83),
  'cannon-lightning':heavy('방전 포격',.23,1.84,'cluster'),
  'frost-flame':burst('수류 파동',3,.24,1.10),
  'bow-water':burst('수압 연사',2,.19,.91),
  'cannon-water':heavy('수압 포격',.28,1.72,'cluster'),
  'flame-frost':steam,'bow-steam':steam,'cannon-steam':steam,
  'frost-lightning':heavy('뇌운 응축',.24,1.35,'cluster'),
  'bow-storm':burst('쌍낙뢰',2,.29,1.16),
  'cannon-storm':heavy('뇌격 포격',.34,1.93,'cluster'),
  'lightning-flame':{...burst('집중 아크',6,.20,.94),stream:'plasma'},
  'bow-plasma':{...burst('아크 연사',4,.14,.92),stream:'plasma'},
  'cannon-plasma':heavy('충전 아크포',.34,1.95,'armor'),
};

const rapidCannonPatterns=[.16,.14,.12].map((spacing,index)=>({
  ...burst('집중 연사',4+index,spacing,1.2),finishingBlast:.55+.05*index,
}));

export function towerPattern(tower,effects={}){
  const pattern=tower.type==='bow-cannon'?rapidCannonPatterns[tower.tier-3]:patterns[tower.type];
  if(!pattern)return null;
  const tempo=Math.max(.1,1+(effects.interval??0)/100);
  const shots=pattern.shots+(tower.type==='bow-bow'&&tower.tier===5?1:0);
  const spacing=pattern.spacing*tempo;
  const duration=(pattern.duration??((shots-1)*pattern.spacing))*tempo;
  const windup=(pattern.windup??0)*tempo;
  const reload=pattern.reload*tempo;
  return {...pattern,shots,spacing,duration,windup,reload,cycle:windup+duration+reload,
    damageCycle:pattern.damageCycle===undefined?undefined:pattern.damageCycle*tempo};
}

export function attackSummary(pattern){
  if(!pattern)return '';
  const seconds=value=>Number(value.toFixed(2))+'초';
  const phases=[];
  if(pattern.windup)phases.push('충전 '+seconds(pattern.windup));
  if(pattern.stream)phases.push(seconds(pattern.duration)+' 지속 · 최대 '+pattern.shots+'회');
  else if(pattern.shots>1)phases.push(pattern.shots+'연발'+(pattern.finishingBlast?' · '+seconds(pattern.spacing)+' 간격':''));
  if(pattern.stream==='steam')phases.push(seconds(pattern.spacing)+' 타격 간격');
  if(pattern.radius)phases.push('피해 반경 '+pattern.radius+'칸');
  phases.push('재장전 '+seconds(pattern.reload));
  const priority={armor:'높은 방어력 우선',cluster:'밀집한 적 우선',unburned:'화상이 없는 적 우선'}[pattern.priority];
  if(priority)phases.push(priority);
  return pattern.label+' · '+phases.join(' · ');
}

export const title = ({type,tier}) => {
  if(tier>=3&&redesignNames[type])return redesignNames[type];
  const names=TOWERS[type].names;
  return names.length===1?names[0]:names[tier+names.length-6];
};

export function mainTowerAttributes(type){
  if(type==='arrow')return [];
  const tower=TOWERS[type];
  const profile=TOWERS[tower.baseType]??tower;
  const elements=profile.properties??[type];
  const physical=elements.find(kind=>physicalTypes.includes(kind));
  const magic=profile.reaction??elements.find(kind=>magicTypes.includes(kind));
  return [physical,magic].filter(Boolean);
}

export function towerAttributeName(kind){
  return magicLabels[kind]??elemental[kind].attribute;
}

export function fireFrostReaction(profile){
  if(profile.reaction!=='steam'&&!profile.burn)return null;
  const physical=profile.properties?.some(kind=>kind==='cannon'||kind==='bow');
  return physical?'shatter':'thaw';
}

// Children are stored in board order: destination first, dragged tower second.
export function materialKinds(tower) {
  if(tower.tier===2)return [tower.type];
  if(tower.fusionKinds)return tower.fusionKinds;
  if(tower.materials?.length===2)return tower.materials.flatMap(materialKinds);
  return tower.legacyKinds??legacyMaterialKinds(tower);
}

function legacyMaterialKinds(tower) {
  const size=2**(tower.tier-2);
  const [primary,secondary=primary]=tower.type.split('-');
  const a=tower.weights?.[ELEMENT_TYPES.indexOf(primary)];
  const b=tower.weights?.[ELEMENT_TYPES.indexOf(secondary)];
  const count=primary===secondary?size:a>0&&b>0?
    Math.max(1,Math.min(size-1,Math.round(size*a/(a+b)))):Math.ceil(size/2);
  return [...Array(count).fill(primary),...Array(size-count).fill(secondary)];
}

const counts=kinds=>Object.fromEntries(ELEMENT_TYPES.map(type=>[type,kinds.filter(kind=>kind===type).length]));
export function towerWeights(tower) {
  const tally=counts(tower.tier<2?[]:materialKinds(tower));
  return ELEMENT_TYPES.map(type=>tally[type]);
}

function rankMaterials(target,source) {
  const destination=counts(target), order=[...target,...source];
  const total=counts(order);
  return ELEMENT_TYPES.filter(type=>total[type]>0)
    .sort((a,b)=>total[b]-total[a]||destination[b]-destination[a]||order.indexOf(a)-order.indexOf(b))
    .map(type=>({type,count:total[type]}));
}

function composition(target,source) {
  const ranked=rankMaterials(target,source).map(({type})=>type);
  const [physical,otherPhysical=physical]=ranked.filter(type=>physicalTypes.includes(type));
  const [magic,otherMagic]=ranked.filter(type=>magicTypes.includes(type));
  if(!magic)return rankKey(physical,otherPhysical);
  if(!otherMagic)return rankKey(physical??magic,magic);
  const reaction=Object.keys(magicFusions).find(id=>{
    const [first,second]=magicFusions[id].pair;
    if(id==='water'||id==='steam')return first===magic&&second===otherMagic;
    return [first,second].includes(magic)&&[first,second].includes(otherMagic);
  });
  return physical?rankKey(physical,reaction):rankKey(...magicFusions[reaction].pair);
}

export function fusionBlueprint(source,target) {
  if(source.tier===1)return {types:ELEMENT_TYPES};
  const destination=materialKinds(target), incoming=materialKinds(source);
  if(source.tier<GRADE_FUSION_TIER)return {types:[composition(destination,incoming)]};
  const ascended=source.tier===MAX_TIER;
  const limit=ascended?ASCENSION_MATERIALS:MAX_FUSION_MATERIALS;
  const fusionKinds=rankMaterials(destination,incoming)
    .flatMap(({type,count})=>Array(count).fill(type)).slice(0,limit);
  return {types:[ascended?ascensionType(fusionKinds):composition(fusionKinds,[])],fusionKinds};
}

export function restoreTower(tower) {
  if(!tower||!Number.isInteger(tower.tier)||tower.tier<1||tower.tier>MAX_TIER||
    !Object.hasOwn(TOWERS,tower.type))return null;
  if(tower.tier===MAX_TIER){
    const kinds=tower.fusionKinds;
    if(!Array.isArray(kinds)||kinds.length!==ASCENSION_MATERIALS||!kinds.every(k=>ELEMENT_TYPES.includes(k)))return null;
    const type=ascensionType(kinds);
    if(!type)return null;
    const {weights,materials,legacyKinds,...saved}=tower;
    return {...saved,type,fusionKinds:kinds};
  }
  const {fusionKinds,...original}=tower;
  tower=original;
  if(tower.tier===GRADE_FUSION_TIER&&Array.isArray(fusionKinds)&&fusionKinds.length===MAX_FUSION_MATERIALS&&
    fusionKinds.every(kind=>ELEMENT_TYPES.includes(kind))){
    const {weights,materials,legacyKinds,...saved}=tower;
    return {...saved,type:composition(fusionKinds,[]),fusionKinds};
  }
  if(tower.tier===1)return tower.type==='arrow'?tower:null;
  if(tower.tier===2){
    if(!ELEMENT_TYPES.includes(tower.type))return null;
    const materials=validatedMaterials(tower);
    const {weights,legacyKinds,materials:invalidMaterials,...saved}=tower;
    return materials?{...saved,materials}:saved;
  }
  const materials=validatedMaterials(tower);
  if(materials)return {...tower,materials,type:fusionBlueprint(materials[1],materials[0]).types[0]};
  const size=2**(tower.tier-2);
  const legacyKinds=Array.isArray(tower.legacyKinds)&&tower.legacyKinds.length===size&&
    tower.legacyKinds.every(kind=>ELEMENT_TYPES.includes(kind))?tower.legacyKinds:legacyMaterialKinds(tower);
  if(legacyKinds.some(kind=>!ELEMENT_TYPES.includes(kind)))return null;
  const middle=size/2;
  const type=composition(legacyKinds.slice(0,middle),legacyKinds.slice(middle));
  const {weights,materials:oldMaterials,...saved}=tower;
  return {...saved,type,legacyKinds};
}

function validatedMaterials(tower) {
  if(!Array.isArray(tower.materials)||tower.materials.length!==2||
    !tower.materials.every(material=>material?.tier===tower.tier-1))return null;
  const materials=tower.materials.map(restoreTower);
  return materials.every(Boolean)?materials:null;
}

export function catalogTypes(tier){
  if(tier===6)return Object.values(ASCENSIONS);
  if(tier===1)return ['arrow'];
  if(tier===2)return ELEMENT_TYPES;
  if(tier===3)return [...new Set(ELEMENT_TYPES.flatMap(a=>ELEMENT_TYPES.map(b=>composition([a],[b]))))];
  return [...new Set([
    ...physicalTypes.flatMap(a=>physicalTypes.map(b=>rankKey(a,b))),
    ...magicTypes.flatMap(magic=>[magic,...physicalTypes].map(physical=>rankKey(physical,magic))),
    ...Object.entries(magicFusions).flatMap(([magic,{pair}])=>[rankKey(...pair),...physicalTypes.map(p=>rankKey(p,magic))]),
  ])];
}

// Map pre-0.5 towers to their original elements before new fusions are evaluated.
const LEGACY_PAIRS={
  icebow:['bow','frost'],bolt:['cannon','bow'],sparkbow:['bow','lightning'],firebow:['bow','flame'],
  mortar:['cannon','frost'],storm:['frost','lightning'],steam:['frost','flame'],
  shockcannon:['cannon','lightning'],firecannon:['cannon','flame'],plasma:['lightning','flame'],
};
export function migratedType(type,tier) {
  if(tier===1) return 'arrow';
  const pair=LEGACY_PAIRS[type];
  if(tier===2) return pair?.[0]??type;
  if(pair) return rankKey(...pair);
  return ELEMENT_TYPES.includes(type)?rankKey(type,type):type;
}
