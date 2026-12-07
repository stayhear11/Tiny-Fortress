import assert from 'node:assert/strict';
import test from 'node:test';
import {restoreBattle,snapshotBattle} from '../dist/battle-session.mjs';
import {carryMissionBattle,finish,finishMissionBattle,launchMission,newGame,restoreGame,retryGame,startBattle,step} from '../dist/engine.mjs';
import {ROAD_LENGTH} from '../dist/map.mjs';
import {MISSIONS,MISSION_COOLDOWN_MS,enemySpritePath,activeMission,advanceMissionClock,missionStageActive,missionStatus,restoreMissionClears} from '../dist/missions.mjs';
import {CAMPAIGN,ENEMIES} from '../dist/stages.mjs';

test('mission difficulties unlock in order with independent play-time cooldowns',()=>{
  const state=newGame();
  const [first,second,third]=MISSIONS.map(mission=>mission.id);
  assert.equal(launchMission(state,null,first),null);
  assert.equal(launchMission(state,null,second,2),null);
  state.missionClears[first]=1000;
  state.missionClears[second]=11000;
  state.missionPlayTime=1000+MISSION_COOLDOWN_MS-1;
  assert.equal(launchMission(state,null,first,2),null);
  state.missionPlayTime++;
  assert.ok(launchMission(state,null,first,2));
  assert.equal(missionStatus(state,second).remaining,10000);
  assert.ok(launchMission(state,null,third,2));
  const retried=retryGame({...restoreGame(state),outcome:'loss'});
  assert.deepEqual(retried.missionClears,state.missionClears);
  assert.equal(missionStatus(retried,second).remaining,10000);
});

test('old saves keep unlocks and migrate remaining cooldown once',()=>{
  const [first,second]=MISSIONS.map(mission=>mission.id);
  const {missionPlayTime,...old}=newGame();
  old.missionClears[first]=1000000;
  const clears=restoreMissionClears(old,1060000);
  const state=restoreGame({...old,missionPlayTime:0,missionClears:clears});
  assert.equal(missionStatus(state,first).remaining,240000);
  assert.equal(missionStatus(state,second).locked,false);
  assert.deepEqual(restoreMissionClears(state,3000000),clears);
});

test('stage time includes wave breaks and excludes preparation and legacy standalone missions',()=>{
  const state=newGame();
  const first=MISSIONS[0].id;
  assert.equal(missionStageActive(null,null),false);
  assert.equal(missionStageActive(null,1),true);
  assert.equal(missionStageActive(startBattle(state,CAMPAIGN[0]),null),true);
  const between=launchMission(state,null,first,1);
  assert.equal(missionStageActive(between,1),true);
  assert.equal(missionStageActive(between,null),false);
});

test('a mission between waves restores its boss and blocks another mission until it ends',()=>{
  for(const [index,mission] of MISSIONS.entries()){
    const state=newGame();
    if(index)state.missionClears[MISSIONS[index-1].id]=1000;
    const started=launchMission(state,null,mission.id,2);
    const battle=restoreBattle(state,CAMPAIGN[0],snapshotBattle(started));
    assert.equal(battle.missionOnly,true);
    assert.equal(activeMission(battle),mission.id);
    const other=MISSIONS[index===0?1:0].id;
    state.missionClears[mission.id]=0;
    state.missionPlayTime=MISSION_COOLDOWN_MS;
    assert.equal(launchMission(state,battle,other,2),null);
    battle.modifiers.killGold=100;
    step(battle,1);
    assert.equal(battle.enemies.length,1);
    assert.equal(launchMission(state,battle,other,2),null);
    battle.enemies[0].hp=0;
    assert.equal(step(battle,0),mission.gold);
    assert.equal(battle.events[0].mission,mission.id);
    assert.equal(battle.events[0].boss,undefined);
    assert.equal(battle.events.filter(event=>event.kind==='death').length,1);
    assert.equal(battle.events.find(event=>event.kind==='death').type,mission.id);
    const finished=finishMissionBattle({...state,gold:state.gold+mission.gold},battle);
    assert.equal(finished.wave,state.wave);
    assert.equal(finished.gold,state.gold+mission.gold);
  }
});

test('escaping mission bosses cost three lives and do not suppress the campaign boss',()=>{
  const mission=MISSIONS[0];
  const state={...newGame(),hp:7,maxHp:7};
  const battle=startBattle(state,CAMPAIGN[9]);
  launchMission(state,battle,mission.id);
  battle.queue=battle.queue.filter(unit=>unit.type===mission.id);
  step(battle,1);
  assert.equal(battle.bossPhase,'warning');
  battle.enemies[0].progress=ROAD_LENGTH;
  assert.equal(step(battle,0),0);
  assert.equal(battle.hp,4);
  assert.equal(battle.failure,null);
  assert.equal(battle.queue[0].type,CAMPAIGN[9].boss);
  assert.equal(missionStatus(state,mission.id).remaining,0);
});

test('a living mission carries across the break and into the next campaign wave',()=>{
  const state=newGame();
  const {id}=MISSIONS[0];
  const battle=startBattle(state,CAMPAIGN[0]);
  launchMission(state,battle,id);
  battle.queue=battle.queue.filter(unit=>unit.type===id);
  step(battle,1);
  assert.equal(battle.done,true);
  const [boss]=battle.enemies;
  boss.hp-=20;
  const between=finish(state,battle,CAMPAIGN.length);
  assert.equal(between.wave,1);
  const carry=carryMissionBattle(between,battle);
  const resumed=restoreBattle(between,CAMPAIGN[1],JSON.parse(JSON.stringify(snapshotBattle(carry))));
  assert.equal(resumed.missionOnly,true);
  const progress=resumed.enemies[0].progress;
  step(resumed,1);
  assert.equal(resumed.done,false);
  assert.ok(resumed.enemies[0].progress>progress);
  const next=startBattle(between,CAMPAIGN[1],resumed);
  assert.equal(next.enemies[0].hp,boss.hp);
  assert.equal(next.enemies[0].id,boss.id);
  assert.ok(next.queue[0].at>next.entryTime);
  step(next,.25);
  assert.ok(next.enemies.some(enemy=>enemy.type!==id));
  assert.equal(next.done,false);
});

test('a queued mission survives a stage clear and keeps its arrival time',()=>{
  const state={...newGame(),wave:9};
  const battle=startBattle(state,CAMPAIGN[9]);
  battle.bossPhase='active';
  battle.queue=[];
  launchMission(state,battle,MISSIONS[0].id);
  step(battle,0);
  assert.equal(battle.done,true);
  const between=finish(state,battle,CAMPAIGN.length);
  assert.equal(between.wave,10);
  assert.ok(between.cardOffer.length);
  const carry=carryMissionBattle(between,battle);
  const deadline=carry.queue[0].at;
  step(carry,.25);
  const next=startBattle(between,CAMPAIGN[10],carry);
  assert.equal(next.queue.find(unit=>unit.type===MISSIONS[0].id).at,deadline);
  assert.equal(next.waveStartedAt,carry.time);
});

test('a queued mission also blocks other challenges during a wave',()=>{
  const state=newGame();
  const [first,second]=MISSIONS.map(mission=>mission.id);
  state.missionClears[first]=0;
  state.missionPlayTime=MISSION_COOLDOWN_MS;
  const battle=startBattle(state,CAMPAIGN[0]);
  assert.equal(launchMission(state,battle,first),battle);
  assert.equal(activeMission(battle),first);
  assert.equal(launchMission(state,battle,second),null);
});

test('mission cooldown completion is reported once when the play clock crosses its deadline',()=>{
  const state=newGame();
  const [first,second]=MISSIONS;
  state.missionClears[first.id]=0;
  state.missionClears[second.id]=2000;
  assert.deepEqual(advanceMissionClock(state,MISSION_COOLDOWN_MS-1),[]);
  assert.deepEqual(advanceMissionClock(state,1),[first]);
  assert.deepEqual(advanceMissionClock(state,1),[]);
  assert.deepEqual(advanceMissionClock(state,1999),[second]);
  assert.deepEqual(advanceMissionClock(restoreGame(state),1000),[]);
});


test('despair unlocks after nightmare, uses its own sprite and preserves existing clear records',()=>{
  assert.equal(MISSIONS.length,8);
  const nightmare=MISSIONS[6],despair=MISSIONS[7];
  assert.equal(nightmare.difficulty,'악몽');
  assert.equal(despair.id,'mission-8');
  assert.equal(despair.difficulty,'절망');
  assert.equal(despair.name,'프로스트 드래곤');
  assert.equal(despair.hp,60000);
  assert.equal(despair.defense,100);
  assert.equal(despair.gold,8000);
  assert.deepEqual(despair.elementalResistancePct,{frost:65});
  assert.equal(enemySpritePath(nightmare.art),'./art/missions/7.webp');
  assert.equal(enemySpritePath(despair.art),'./art/missions/8.svg');
  assert.equal(ENEMIES[despair.id].hp,despair.hp);
  const state=newGame();
  assert.equal(missionStatus(state,despair.id).locked,true);
  assert.equal(launchMission(state,null,despair.id,2),null);
  state.missionClears[nightmare.id]=1000;
  const restored=restoreGame(state);
  assert.equal(missionStatus(restored,despair.id).locked,false);
  assert.ok(launchMission(restored,null,despair.id,2));
  restored.missionClears[despair.id]=1000;
  restored.missionPlayTime=1000+MISSION_COOLDOWN_MS-1;
  assert.equal(missionStatus(restored,despair.id).remaining,1);
  assert.equal(launchMission(restored,null,despair.id,2),null);
  restored.missionPlayTime++;
  assert.ok(launchMission(restored,null,despair.id,2));
});
