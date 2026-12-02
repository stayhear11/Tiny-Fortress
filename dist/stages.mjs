const TYPES = {a:'foot', b:'shield', c:'runner'};

export function wave(offers, ...lanes) {
  return {offers, columns:lanes.map(lane=>Array.from(lane,type=>TYPES[type]))};
}

const bow='bow', cannon='cannon', frost='frost';
export const STAGE_WAVES = [
  [
    wave([bow,cannon],'aa','','',''),
    wave([bow,cannon],'b','','',''),
    wave([cannon,bow],'b','','','aaa'),
    wave([frost,bow],'','c','','aa'),
    wave([cannon,frost],'','acc','aa',''),
    wave([bow,cannon],'bb','','c','aa'),
    wave([frost,bow],'','b','ccc','ab'),
    wave([bow,cannon],'ba','aa','c','aaaa'),
    wave([cannon,frost],'aa','bb','ac','bbc'),
    wave([bow,cannon],'bab','ccc','abaa','aabba'),
  ],
  [
    wave([frost,bow],'acc','aa','','bb'),
    wave([cannon,bow],'','aba','bbb','cc'),
    wave([bow,frost],'bcb','cc','aaa',''),
    wave([cannon,frost],'aaaa','bbc','','cc'),
    wave([bow,cannon],'bba','cc','aaa','aba'),
    wave([frost,bow],'cc','bab','cac','bbb'),
    wave([cannon,bow],'baab','aa','bcc','cc'),
    wave([frost,cannon],'cabc','cc','bbb','aab'),
    wave([bow,frost],'bb','aaba','cbbc','cc'),
    wave([cannon,bow],'babb','caca','aabaa','bcbc'),
  ],
  [
    wave([bow,frost],'bcb','','ccac','abb'),
    wave([cannon,bow],'cc','bbaa','aab','bbc'),
    wave([frost,cannon],'abcc','bbc','cb','aaab'),
    wave([bow,cannon],'bbab','ccac','baa','aba'),
    wave([frost,bow],'ccbc','aaaa','babb','ac'),
    wave([cannon,frost],'caba','bbaa','caac','bbb'),
    wave([bow,cannon],'bacb','ccc','ababa','bcac'),
    wave([frost,bow],'bcac','abbb','ccc','aaba'),
    wave([cannon,frost],'bbaa','acbca','abb','cacc'),
    wave([bow,cannon],'bbabb','cacca','ababaa','bcccb'),
  ],
  [
    wave([frost,bow],'cccb','bbba','acaa','abab'),
    wave([cannon,frost],'baab','cbbc','acac','babb'),
    wave([bow,cannon],'babb','cccac','aabab','cbac'),
    wave([frost,bow],'ccab','aabca','bbabb','cacc'),
    wave([cannon,frost],'aabba','baabc','bcb','cccb'),
    wave([bow,cannon],'bbcab','caccc','bbab','acbc'),
    wave([frost,bow],'bcacb','bbaaba','cccab','aabb'),
    wave([cannon,frost],'abbaa','cbcab','ccacb','abbb'),
    wave([bow,cannon],'bbaabb','ccab','bcbcb','acaaba'),
    wave([frost,cannon],'babbab','cabccc','aabbaba','bccacb'),
  ],
  [
    wave([bow,cannon],'bbabc','cacab','ababa','ccabc'),
    wave([frost,bow],'ccacc','bcbab','cbaac','aabbba'),
    wave([cannon,frost],'abbba','ccbac','bbaba','cbccc'),
    wave([bow,cannon],'babbab','acccb','bacba','bbcca'),
    wave([frost,bow],'ccacb','aabbab','bbcbb','abbabc'),
    wave([cannon,frost],'abcbca','bcbbb','caccba','babab'),
    wave([bow,cannon],'babbba','cccabc','bcbacb','acabb'),
    wave([frost,bow],'ccbccb','bbabba','aabbac','bbcbca'),
    wave([cannon,frost],'bbcbab','abbabb','cbcacc','acbacb'),
    wave([bow,cannon],'babbabb','ccbaccb','aabbbab','bcabccb'),
  ],
];

export const STAGE_SIZE = STAGE_WAVES[0].length;
const THREAT = [[1,1],[1.2,1.02],[1.43,1.05],[1.67,1.08],[1.93,1.11]];

export const CAMPAIGN = STAGE_WAVES.flatMap((waves,stage)=>waves.map((plan,index)=>{
  const [healthScale,speedScale]=THREAT[stage];
  const supportGrade=stage>=3&&index===9?3:stage>0&&[0,4,7,9].includes(index)?2:1;
  const supportTier=stage>=2&&index===9?3:stage>=1&&[0,4,7,9].includes(index)?2:1;
  return {...plan,healthScale,speedScale,supportGrade,supportTier};
}));
