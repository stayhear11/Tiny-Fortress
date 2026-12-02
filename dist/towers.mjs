const element = (names, damageType, attribute, asset, combat) => ({
  names, damageType, attribute, assets:[asset], ...combat,
});

const elemental = {
  bow: element(['석궁탑','연노탑','공성 연노','요새 관통포'],'물리','관통','bow',
    {damage:17,cooldown:.49,reach:2.35,pierce:2,color:'#80e0ae',description:'같은 열의 적 둘을 관통하고 방패를 무시'}),
  frost: element(['냉기탑','빙결탑','극지탑','영구동토탑'],'마법','냉기','frost',
    {damage:9,cooldown:.76,radius:1.37,slow:.52,color:'#7ad7ff',description:'주변의 적을 공격하고 강하게 감속'}),
  cannon: element(['대포탑','곡사포대','중곡사포','공성 대포'],'물리','폭발','cannon',
    {damage:31,cooldown:1.25,reach:2.5,splash:1.05,color:'#ffbd6c',description:'착탄 지점 주변에 폭발 피해'}),
  lightning: element(['전기탑','뇌전탑','폭뢰탑','천둥 첨탑'],'마법','전격','lightning',
    {damage:20,cooldown:.75,reach:2.32,chain:3,color:'#bba8ff',description:'최대 3명에게 튕기는 연쇄 번개'}),
  flame: element(['화염탑','화염기둥','용암탑','태양 화로'],'마법','화염','flame',
    {damage:11,cooldown:.72,radius:1.25,burn:11,color:'#ff9a75',description:'가까운 적을 태워 지속 피해'}),
};

export const ELEMENT_TYPES=Object.keys(elemental);
const hybrid = (a,b,names,combat) => ({
  names,
  damageType:elemental[a].damageType===elemental[b].damageType?elemental[a].damageType:'물리·마법',
  attribute:elemental[a].attribute+'·'+elemental[b].attribute,
  assets:[elemental[a].assets[0],elemental[b].assets[0]], ...combat,
});

export const HYBRID_RECIPES = [
  ['bow','frost','icebow',['서리 쇠뇌','극지 쇠뇌','빙하 연노'],{damage:17,cooldown:.57,reach:2.25,pierce:2,slow:.64,color:'#84f0df',description:'방패를 관통하는 화살로 두 적을 감속'}],
  ['bow','cannon','bolt',['관통 포대','공성 포대','철갑 관통포'],{damage:32,cooldown:1.14,reach:2.6,pierce:2,splash:.79,color:'#e9b872',description:'적 둘을 관통하는 포탄과 착탄 폭발'}],
  ['bow','lightning','sparkbow',['번개 연노','뇌격 연노','낙뢰 연노'],{damage:17,cooldown:.59,reach:2.42,pierce:2,chain:2,color:'#bcb9ff',description:'관통 화살과 가까운 적에게 이어지는 번개'}],
  ['bow','flame','firebow',['화염 연노','작열 연노','태양 연노'],{damage:19,cooldown:.60,reach:2.43,pierce:2,burn:8,color:'#f4a678',description:'방패를 관통하는 불화살로 두 적을 점화'}],
  ['frost','cannon','mortar',['서리 박격포','극지 박격포','빙하 폭격포'],{damage:23,cooldown:1.2,reach:2.38,splash:1.13,slow:.65,color:'#a6cfff',description:'폭발 범위 안의 적에게 피해와 감속'}],
  ['frost','lightning','storm',['뇌빙탑','극지 뇌빙탑','빙하 폭풍탑'],{damage:16,cooldown:.76,radius:1.46,chain:3,slow:.56,color:'#a8c4ff',description:'가까운 적을 감속하고 주변 열로 번개를 연결'}],
  ['frost','flame','steam',['증기탑','증기 분출탑','간헐천 첨탑'],{damage:12,cooldown:.73,radius:1.46,slow:.66,burn:8,color:'#ffcfb4',description:'주변 적에게 감속과 지속 피해를 동시에 적용'}],
  ['cannon','lightning','shockcannon',['전격 곡사포','뇌전 곡사포','천둥 공성포'],{damage:25,cooldown:1.09,reach:2.46,splash:.95,chain:2,color:'#cfacff',description:'폭발 후 가까운 적에게 추가 번개'}],
  ['cannon','flame','firecannon',['소이포','용암 소이포','재앙 화포'],{damage:25,cooldown:1.22,reach:2.43,splash:1.17,burn:8,color:'#ffa66b',description:'폭발 범위의 적을 동시에 점화'}],
  ['lightning','flame','plasma',['플라스마탑','플라스마 첨탑','태양 폭풍탑'],{damage:18,cooldown:.70,reach:2.37,chain:3,burn:7,color:'#ed9bff',description:'연쇄 번개에 맞은 적들에게 지속 피해'}],
];

export const TOWERS = {
  arrow:{names:['화살탑'],damageType:'물리',attribute:'화살',assets:['bow'],damage:13,cooldown:.40,reach:2.12,
    color:'#b2d5aa',description:'같은 열 전방의 적 하나에게 화살을 발사'},
  ...elemental,
  ...Object.fromEntries(HYBRID_RECIPES.map(([a,b,key,names,combat])=>[key,hybrid(a,b,names,combat)])),
};

const pairKey = (a,b) => [a,b].sort().join(':');
const hybridByPair = new Map(HYBRID_RECIPES.map(([a,b,key])=>[pairKey(a,b),key]));
export const title = ({type,tier}) => {
  const names=TOWERS[type].names;
  return names[tier-(6-names.length)]??names[0];
};

export function fusionTypes(a,b) {
  if(a.tier===1) return ELEMENT_TYPES;
  if(a.type===b.type) return [a.type];
  return [hybridByPair.get(pairKey(a.type,b.type))];
}
