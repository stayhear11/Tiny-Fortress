import {MISSIONS} from './missions.mjs?v=0.15.0';
import {MONSTER_STAGES,monsterArt} from './monster-roster.mjs?v=0.15.0';

export const ENEMY_SPAWN_INTERVAL=1.05;
export const BOSS_WARNING_SECONDS=1.8;

// Uppercase marks the second enemy of a close pair.
const waveOrders=[
  ['aaaaaa','aaabaaa','aabacaba','abCabAcba','abacdabacb','abcabdabaca',
    'acabbdcabaac','bacadabccaba','acbbadcaacbad','cabbadacbcabad'],
  ['abacababca','aAbcabCaaba','bacbaccabaa','ccababcabaca','abcabdcabacaa',
    'bacdcabbacaaba','acabcadbbccabaa','bcbadabcaccabab','acbadccabcabadba','ccabadbacacbdabca'],
  ['abcacaabcccab','bCbAcbcaAbccab','ccabacbcabbcaba','acbbccabaaccabb','bcdacabcbcaaabbc',
    'acbcdabcaaccabbc','bacbcacdabccbaabc','cabcdbccabcabacba','acbdccabcacbdabbcaa','cbadccabcbcadcbabaca'],
  ['abcaccabacbcaba','cCabacbBcCacaba','acabccabbccabcaba','bccacabccabaaacba','bcadccabacbcababca',
    'acbcdbcacacabbacba','cbabacdcabccbaacaba','cabcdbacacabbcbacaba','acbdccabcacdbaaccbcaa','ccbadcbacabcadccabacbc'],
  ['bacabccabbacabcab','abaCcabcabaCbcabBa','ccabaccbabcabaccaba','cabcabccbaacabccabba','cacdbabcacbabcabccaba',
    'bcadccabaaccbabccababa','acbcdaccabacbaccabcabba','cbabcddabccabacbcabcaba',
    'acbcdccababcadcbacabbaca','ccbadcabccabcadbacccbadbab'],
  ['abacbcabacabcbacabab','bacabCcabaCbbcAbaAcab','cabcabaccabbcabcabacba','acbbacabcacbabccabacbab','abacdbcabacbcbacdacabbc',
    'bacbcadacabbcabcadabcbac','cabcacbadacabcbbcdbacacab','bcbacdbacacbbacdacabcabaca','acbcadbaccabacdacbbacdbacab','bacabdcacabcbacdabccabdabacb'],
  ['abacabcacabbabccabacba','bcabacAbbcacBacabcAbaca','abcacbcababaacbbacabcabc','cabcabbacabcacbabcabccaba','bacabdacbcabccababdacabcb',
    'cabcdbabacbaccabdbcaabcabc','bcabdacbacabcbcadabccabacab','abcacbdacbcabaabdcbabcadcaba','cabbadcbacabcacdbabcabdabacbc','bacabdabcacdbcbabacabdacbcabca'],
  ['abcabbcacacbabcbacbabcab','bacAcbbacaBbcaAbccabcAcba','cabbcabcabbcacbacbcabbacba','abcabbacccabbcbacabcabccaba','bcabacdbccabcbaccbadacbcaba',
    'acbbcadabcccababcadbaccbacab','bcbadcacbbacacbcdacabcadcbabc','acabdcbbacacbdcabacbbcdacabcab','cabcdbacbabccadbbacacdbcbcaabc','bccabadcbabbacacdbabcabdacbcadab'],
  ['aabcacabbacbccabacabaabcca','bcaAacbaBcacAbbacbacCcabaca','cabacabcacabcabacabbccabaaca','aabcabbcacacbaabbcabcabcaacbc','abacdbbcacabcaabacdabcacbcaac',
    'cabaadcabcabccabbadabacbbcacaa','abcacbdabacabccbadcabaabcabdcaa','cabaabcdbaccabcaadbcabcacabdcaba','bacaacbdacbcabaadcabcabcaadbcabac','acbabcabdacbaacbcdabacbcaadbaccaba'],
  ['abcabbccaabcacbcabacbbcacabc','bacCabacAbcabcCabcbacAbcabcca','cabbcabcabaccbbacbcabbcabcabac','abccabcabbcabcabcacbbacccabcaba','bcabdcabccabcabbcabcadbcabccabc',
    'acbcadbcabcabbcabcdbacbbacccabac','baccadbacabcdbccabcbadacbabcabcca','cbbacdbacbcabccadbabcacdbacbcaabca','abcadbcabcacdbacbbcacdbccabcbacddab','bccabdcabcabcbadccbcababdcabcbacddab'],
  ["abcacabcbcababcacabcbcababcaca","cabcbcababCacabcbcabAbcacabcbc","bcababcacabCbcababcacAbcbcababc","abcacabcbCababcacabCbcababcacab","cabcbcababDacabcbcabaDcacabcbcab","bcababcadabcBcabdbcacabCdcababcac","abcacabCdcababcaCdbcbcabAdcacabcbc","cabcbcadAbcacadcbCabadcacaBcdcababc","bcababdacaBcdcababdAcabcdcabAbdacabc","abcacadcBcabdbcacAdcbcabdbCacadcbcaba"],
  ["cabcbcababcacabcbcababcacabcbcab","bcababcacabCbcababcacaBcbcababca","abcacabcbcAbabcacabcbCababcacabcb","cabcbcababcAcabcbcababCacabcbcaba","bcababcacabdBcababcacadCbcababcaca","abcacabcdcAbabcacdbcbcAbabdacabcbca","cabcbcabaDcacabcbcDbabcacabDbcababca","bcababcdcaBcbcdbabcAcadcbcabAdcacabcb","abcacadcBcabdbcacaBdbcabadcAcabdbcabab","cabcbcdbaBcacdbcbcaDabcacadcbCabdbcacab"],
  ["bcababcacabcbcababcacabcbcababcaca","abcacabcbcAbabcacabcbCababcacabcbc","cabcbcababcAcabcbcababcAcabcbcababc","bcababcacabcBcababcacabcBcababcacab","abcacabcbcaBdbcacabcbcaBdbcacabcbcab","cabcbcabadcaCabcbcdbabcaCabdbcababcac","bcababcacdBcbcababcdCabcbcabdBcacabcbc","abcacabdBcababcdcaBcbcadabcaCabdbcababc","cabcbcdbabCacdbcbcabDbcacadcbcAbadcacabc","bcababdacabCbdababcadAbcbcadabcAcadcbcaba"],
  ["abcacabcbcababcacabcbcababcacabcbcab","cabcbcababcaCabcbcababcaCabcbcababca","bcababcacabcbCababcacabcbCababcacabcb","abcacabcbcaBabcacabcbcaBabcacabcbcaba","cabcbcababcaDabcbcababcacDbcbcababcaca","bcababcacdbcbcAbabcdcabcbcaBadcacabcbca","abcacabcbCdbabcacabCdcababcacAdcbcababca","cabcbcabdbCacabcdcabAbcadabcbcAbdbcacabcb","bcababcdcabCbcdbabcacdBcbcabdbcaCabdbcabab","abcacabdbCababdacabcBdababcadabCbcadabcacab"],
  ["cabcbcababcacabcbcababcacabcbcababcaca","bcababcacabcbCababcacabcbcAbabcacabcbc","abcacabcbcabAbcacabcbcabaBcacabcbcababc","cabcbcababcacAbcbcababcacaBcbcababcacab","bcababcacabcbdAbabcacabcbcdBabcacabcbcab","abcacabcbcdbAbcacabcdcababCacadcbcababcac","cabcbcababDacabcbcabaDcacabcbcaDabcacabcbc","bcababcadabCbcabadcacaBcbdababcacAdcbcababc","abcacabdbcAbabdacabcbCdbabcacdbcBcabdbcacabc","cabcbcadabcAcabdbcababDacabcbcdbaBcacdbcbcaba"],
];
const stageColors=["#aacc6c", "#b697ca", "#c0b1a2", "#dda56a", "#b8cf75", "#e9a375", "#d6c7a1", "#adbe92", "#e5c07f", "#e6ac77", "#b59778", "#9bb4ad", "#b29acc", "#c95e53", "#a48bc9"];
const keys='abcd';

export const ENEMIES=Object.fromEntries(MONSTER_STAGES.flatMap(({monsters},stage)=>monsters.map(
  ({id,armor,...monster},slot)=>[id,{
    ...monster,defense:armor,color:stageColors[stage],art:monsterArt(stage,slot),
  }],
)));

for(const mission of MISSIONS)ENEMIES[mission.id]=mission;

export const STAGE_WAVES=waveOrders.map((waves,stage)=>{
  const {monsters}=MONSTER_STAGES[stage];
  return waves.map((sequence,index)=>({
    columns:[Array.from(sequence,key=>monsters[keys.indexOf(key.toLowerCase())].id)],
    closeSpawns:Array.from(sequence,(key,slot)=>key===key.toUpperCase()?slot:-1).filter(slot=>slot>0),
    openingWave:index===0,
    ...(stage===0&&index===1?{clearGold:50}:{}),
    ...(index===waves.length-1?{boss:monsters[4].id}:{}),
  }));
});
export const STAGE_SIZE=STAGE_WAVES[0].length;
export const CAMPAIGN=STAGE_WAVES.flat();

export function stageRoster(wave) {
  return MONSTER_STAGES[Math.floor(wave/STAGE_SIZE)].monsters.map(({id})=>id);
}
