const element = (names, damageType, attribute, asset, combat) => ({
  names, damageType, attribute, assets:[asset], ...combat,
});

const elemental = {
  bow: element(['석궁탑','연노탑','공성 연노','요새 관통포'],'물리','관통','bow',
    {damage:17,cooldown:.49,reach:1.80,pierce:2,color:'#80e0ae',description:'경로의 같은 직선 구간에서 적 둘을 관통하고 방패를 무시'}),
  frost: element(['냉기탑','빙결탑','극지탑','영구동토탑'],'마법','냉기','frost',
    {damage:9,cooldown:.76,radius:1.22,slow:.52,color:'#7ad7ff',description:'주변의 적을 공격하고 강하게 감속'}),
  cannon: element(['대포탑','곡사포대','중곡사포','공성 대포'],'물리','폭발','cannon',
    {damage:31,cooldown:1.25,reach:1.90,splash:1.05,color:'#ffbd6c',description:'착탄 지점 주변에 폭발 피해'}),
  lightning: element(['전기탑','뇌전탑','폭뢰탑','천둥 첨탑'],'마법','전격','lightning',
    {damage:20,cooldown:.75,reach:1.72,chain:3,color:'#bba8ff',description:'최대 3명에게 튕기는 연쇄 번개'}),
  flame: element(['화염탑','화염기둥','용암탑','태양 화로'],'마법','화염','flame',
    {damage:11,cooldown:.72,radius:1.25,burn:11,color:'#ff9a75',description:'가까운 적을 태워 지속 피해'}),
};

export const ELEMENT_TYPES=Object.keys(elemental);
const secondaryEffect={
  bow: {pierce:2,description:'보조 관통'},
  frost: {slow:.70,description:'보조 감속'},
  cannon: {splash:.83,description:'보조 폭발'},
  lightning: {chain:2,description:'보조 연쇄 번개'},
  flame: {burn:7,description:'보조 화상'},
};
const focusedEffect={bow:{pierce:3},frost:{slow:.46},cannon:{splash:1.25},lightning:{chain:4},flame:{burn:15}};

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
    description:main.description+' · '+(focused?main.attribute+' 강화':effects.description),
  };
}

export const RANKED_TYPES=ELEMENT_TYPES.flatMap(primary=>ELEMENT_TYPES.map(secondary=>rankKey(primary,secondary)));
export const TOWERS = {
  arrow:{names:['화살탑'],damageType:'물리',attribute:'화살',assets:['bow'],damage:13,cooldown:.40,reach:1.72,
    color:'#b2d5aa',description:'사거리 안의 적 하나에게 화살을 발사'},
  ...elemental,
  ...Object.fromEntries(RANKED_TYPES.map(key=>[key,rankedProfile(...key.split('-'))])),
};
export const title = ({type,tier}) => {
  const names=TOWERS[type].names;
  return names.length===1?names[0]:names[tier+names.length-6];
};

export function towerWeights(tower) {
  if(tower.weights) return tower.weights;
  const size=2**(tower.tier-1);
  const [primary,secondary=primary]=TOWERS[tower.type].properties??[tower.type];
  return ELEMENT_TYPES.map(type=>(type===primary?Math.ceil(size/2):0)+(type===secondary?Math.floor(size/2):0));
}

export function fusionBlueprint(source,target) {
  if(source.tier===1) return {types:ELEMENT_TYPES};
  const a=towerWeights(source), b=towerWeights(target);
  const weights=a.map((value,i)=>value+b[i]);
  const priority=[...(TOWERS[target.type].properties??[target.type]),...(TOWERS[source.type].properties??[source.type]),...ELEMENT_TYPES];
  const ranked=ELEMENT_TYPES.filter((_,i)=>weights[i]>0).sort((left,right)=>
    weights[ELEMENT_TYPES.indexOf(right)]-weights[ELEMENT_TYPES.indexOf(left)]||priority.indexOf(left)-priority.indexOf(right));
  return {types:[rankKey(ranked[0],ranked[1]??ranked[0])],weights};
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
