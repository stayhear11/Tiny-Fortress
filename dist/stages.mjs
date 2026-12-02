const TYPES = {a:'foot', b:'shield', c:'runner', d:'heavy', e:'charger', f:'captain'};

export function wave(...lanes) {
  return {columns:lanes.map(lane=>Array.from(lane,type=>TYPES[type]))};
}

export const STAGE_WAVES = [
  [
    wave('aaaaaa','','',''),
    {...wave('aaaaaaa','','',''),clearGold:50},
    wave('aaaaaaaa','','',''),
    wave('aaaacaaaa','','',''),
    wave('aaaaacaaab','','',''),
    wave('aabaa','aaaa','','ac'),
    wave('aaab','aaaa','ca','ab'),
    wave('baaa','aaaa','ca','aab'),
    wave('aaaa','bbaa','ac','abba'),
    wave('bab','ccc','abaa','aabba'),
  ],
  [
    wave('acc','aa','','bb'),
    wave('','aba','bbb','cc'),
    wave('bcb','cc','aaa',''),
    wave('aaaa','bbc','','cc'),
    wave('bba','cc','aaa','aba'),
    wave('cc','bab','cac','bbb'),
    wave('baab','aa','bcc','cc'),
    wave('cabc','cc','bbb','aab'),
    wave('bb','aaba','cbbc','cc'),
    wave('babb','caca','aabaa','bcbc'),
  ],
  [
    wave('bcb','','ccac','abd'),
    wave('cc','bbaa','aab','bbc'),
    wave('abcc','bbc','cb','aaab'),
    wave('bbab','ccac','baa','aba'),
    wave('ccbc','aaaa','badb','ac'),
    wave('caba','bbaa','caac','bbb'),
    wave('bacb','ccc','ababa','bcac'),
    wave('bcac','abbb','ccc','aaba'),
    wave('bbaa','acbca','abb','cacc'),
    wave('bbadb','cacca','ababaa','bcccd'),
  ],
  [
    wave('cceb','bbda','acaa','abab'),
    wave('baab','cbbc','acac','babb'),
    wave('babb','cccac','aabab','cbac'),
    wave('ccab','aabca','bbabb','cacc'),
    wave('aadba','baabe','bcb','cccb'),
    wave('bbcab','caccc','bbab','acbc'),
    wave('bcacb','bbaaba','cccab','aabb'),
    wave('abbaa','cbcab','ccacb','abbb'),
    wave('bbaabb','ccab','bcbcb','acaaba'),
    wave('babdab','cabcec','aabbaba','bcdace'),
  ],
  [
    wave('bbdbc','caeab','ababa','ccabf'),
    wave('ccacc','bcbab','cbaac','aabbba'),
    wave('abbba','ccbac','bbaba','cbccc'),
    wave('babbab','acccb','bacba','bbcca'),
    wave('ccacb','aabbab','bbcbb','abbabc'),
    wave('abcbca','bcbbb','caccba','babab'),
    wave('babbba','cccabc','bcbacb','acabb'),
    wave('ccbccb','bbabba','aabbac','bbcbca'),
    wave('bbcbab','abbabb','cbcacc','acbacb'),
    wave('babdadb','cebaccb','aabbbab','bcabcff'),
  ],
];

export const STAGE_SIZE = STAGE_WAVES[0].length;
const THREAT = [[1,1],[1.55,1.02],[2.2,1.05],[3,1.08],[4.1,1.11]];

let previousCount=0;
export const CAMPAIGN = STAGE_WAVES.flatMap((waves,stage)=>waves.map((plan,index)=>{
  const [healthScale,speedScale]=THREAT[stage];
  if(stage===0){
    previousCount=plan.columns.flat().length;
    return {...plan,healthScale,speedScale,spawnInterval:1.02};
  }
  const columns=plan.columns.map(column=>column.slice());
  const minimum=Math.max(previousCount,16+Math.floor(((stage-1)*STAGE_SIZE+index)/3));
  let count=columns.flat().length;
  while(count<minimum){
    const shortest=columns.reduce((a,b)=>a.length<=b.length?a:b);
    shortest.push('foot');
    count++;
  }
  previousCount=count;
  return {...plan,columns,healthScale,speedScale};
}));
