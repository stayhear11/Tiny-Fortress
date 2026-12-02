import {ELEMENT_TYPES,HYBRID_RECIPES} from './towers.mjs';

const TYPES = {a:'foot', b:'shield', c:'runner'};

export function wave(...lanes) {
  return {columns:lanes.map(lane=>Array.from(lane,type=>TYPES[type]))};
}

export const STAGE_WAVES = [
  [
    wave('aa','','',''),
    wave('b','','',''),
    wave('b','','','aaa'),
    wave('','c','','aa'),
    wave('','acc','aa',''),
    wave('bb','','c','aa'),
    wave('','b','ccc','ab'),
    wave('ba','aa','c','aaaa'),
    wave('aa','bb','ac','bbc'),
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
    wave('bcb','','ccac','abb'),
    wave('cc','bbaa','aab','bbc'),
    wave('abcc','bbc','cb','aaab'),
    wave('bbab','ccac','baa','aba'),
    wave('ccbc','aaaa','babb','ac'),
    wave('caba','bbaa','caac','bbb'),
    wave('bacb','ccc','ababa','bcac'),
    wave('bcac','abbb','ccc','aaba'),
    wave('bbaa','acbca','abb','cacc'),
    wave('bbabb','cacca','ababaa','bcccb'),
  ],
  [
    wave('cccb','bbba','acaa','abab'),
    wave('baab','cbbc','acac','babb'),
    wave('babb','cccac','aabab','cbac'),
    wave('ccab','aabca','bbabb','cacc'),
    wave('aabba','baabc','bcb','cccb'),
    wave('bbcab','caccc','bbab','acbc'),
    wave('bcacb','bbaaba','cccab','aabb'),
    wave('abbaa','cbcab','ccacb','abbb'),
    wave('bbaabb','ccab','bcbcb','acaaba'),
    wave('babbab','cabccc','aabbaba','bccacb'),
  ],
  [
    wave('bbabc','cacab','ababa','ccabc'),
    wave('ccacc','bcbab','cbaac','aabbba'),
    wave('abbba','ccbac','bbaba','cbccc'),
    wave('babbab','acccb','bacba','bbcca'),
    wave('ccacb','aabbab','bbcbb','abbabc'),
    wave('abcbca','bcbbb','caccba','babab'),
    wave('babbba','cccabc','bcbacb','acabb'),
    wave('ccbccb','bbabba','aabbac','bbcbca'),
    wave('bbcbab','abbabb','cbcacc','acbacb'),
    wave('babbabb','ccbaccb','aabbbab','bcabccb'),
  ],
];

export const STAGE_SIZE = STAGE_WAVES[0].length;
const THREAT = [[1,1],[1.2,1.02],[1.43,1.05],[1.67,1.08],[1.93,1.11]];

export const CAMPAIGN = STAGE_WAVES.flatMap((waves,stage)=>waves.map((plan,index)=>{
  const [healthScale,speedScale]=THREAT[stage];
  const supportGrade=stage>=3&&index===9?3:stage>0&&[0,4,7,9].includes(index)?2:1;
  const supportTier=stage>=2&&index===9?3:stage>=1&&[0,4,7,9].includes(index)?2:1;
  const pool=supportTier===3?[...ELEMENT_TYPES,...HYBRID_RECIPES.map(recipe=>recipe[2])]:ELEMENT_TYPES;
  const offset=(stage*3+index*2)%pool.length;
  const offers=supportTier===1?['arrow']:[pool[offset],pool[(offset+1)%pool.length]];
  return {...plan,offers,healthScale,speedScale,supportGrade,supportTier};
}));
