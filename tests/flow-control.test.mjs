import test from 'node:test';
import assert from 'node:assert/strict';
import {activateFlow,activateShutdown,advanceFlow,beltMotionTime,buySupply,finish,newGame,restoreGame,retryGame,startBattle,step} from '../dist/engine.mjs';
import {restoreBattle,snapshotBattle} from '../dist/battle-session.mjs';
import {FLOW_LINES,moveOnBelt,roadPoint} from '../dist/map.mjs';
import {CAMPAIGN,stageRoster,STAGE_SIZE} from '../dist/stages.mjs';

test('only north, east and south can reverse, with enemies confined to the selected segment',()=>{
  const state=buySupply({...newGame(),gold:200},'flow');
  const plan={columns:[[]]};
  const [type]=stageRoster(0);
  for(const [line,{start,end}] of Object.entries(FLOW_LINES)){
    const battle=startBattle(state,plan);
    const charge={...state};
    assert.equal(activateFlow(charge,battle,'west'),false);
    assert.equal(activateFlow(charge,battle,line),true);
    assert.equal(charge.supplies.flow,0);
    assert.equal(activateFlow(charge,battle,line),false);
    battle.enemies=[start+.3,start-.05,end+.3].map(progress=>({
      type,progress,...roadPoint(progress),hp:5,slowed:0,burning:0,
    }));
    step(battle,.1);
    const [reversed,approaching,beyond]=battle.enemies.map(unit=>unit.progress);
    assert.ok(reversed<start+.3);
    assert.equal(approaching,start);
    assert.ok(beyond>end+.3);
    step(battle,1);
    assert.equal(battle.enemies[0].progress,start);
    assert.equal(battle.enemies[1].progress,start);
    step(battle,3.9);
    assert.equal(battle.flow,null);
    step(battle,.1);
    assert.ok(battle.enemies[0].progress>start);
  }
  const {start}=FLOW_LINES.north;
  assert.equal(moveOnBelt(start,2,.5,{line:'north',remaining:.25}),start+.5);
});

test('the shop charges gold once and supplies carry stages without free refills',()=>{
  const fresh=newGame();
  assert.deepEqual(fresh.supplies,{});
  assert.equal(buySupply(fresh,'flow'),null);
  const flow=buySupply({...fresh,gold:700},'flow');
  const stock=buySupply(flow,'shutdown');
  assert.equal(stock.gold,0);
  assert.deepEqual(stock.supplies,{flow:1,shutdown:1});
  assert.equal(buySupply(stock,'other'),null);
  for(const wave of [4,STAGE_SIZE+4]){
    const legacy=restoreGame({...fresh,wave,flowCharges:2,flowRefillWave:wave});
    assert.deepEqual(legacy.supplies,{});
    assert.equal(legacy.flowCharges,undefined);
  }
  const next=finish({...stock,wave:STAGE_SIZE-1},{hp:5,done:true},CAMPAIGN.length);
  assert.deepEqual(next.supplies,stock.supplies);
  assert.deepEqual(retryGame({...next,supplies:{},outcome:'loss'}).supplies,stock.supplies);
});

test('a saved reversal keeps its time and only remaining time carries through waves',()=>{
  const state=buySupply({...newGame(),gold:200},'flow');
  const plan={columns:[[]]};
  const battle=startBattle(state,plan);
  activateFlow(state,battle,'east');
  step(battle,1);
  const saved=restoreBattle(state,plan,JSON.parse(JSON.stringify(snapshotBattle(battle))));
  assert.deepEqual(saved.flow,[{line:'east',remaining:4}]);
  const next=finish(state,saved,CAMPAIGN.length);
  next.flow=advanceFlow(next.flow,3);
  assert.deepEqual(startBattle(next,plan).flow,[{line:'east',remaining:1}]);
  assert.equal(advanceFlow(next.flow,1),null);
});


test('shutdown ramps for two seconds, stops enemies and arrivals for three, then ramps for two',()=>{
  const state=buySupply({...newGame(),gold:500},'shutdown');
  const [type]=stageRoster(0);
  const plan={columns:[Array(12).fill(type)]};
  const battle=startBattle(state,plan);
  assert.equal(activateShutdown(state,battle),true);
  assert.equal(state.supplies.shutdown,0);
  assert.equal(activateShutdown({...state,supplies:{shutdown:1}},battle),false);
  assert.equal(beltMotionTime(7,1),.75);
  assert.equal(beltMotionTime(6,1),.25);
  assert.equal(beltMotionTime(5,3),0);
  assert.equal(beltMotionTime(2,1),.25);
  assert.equal(beltMotionTime(1,1),.75);

  for(let i=0;i<120;i++)step(battle,1/60);
  assert.ok(Math.abs(battle.beltTime-1)<1e-9);
  assert.equal(battle.enemies.length,1);
  const queueLength=battle.queue.length;
  const progress=battle.enemies[0].progress;
  for(let i=0;i<180;i++)step(battle,1/60);
  assert.equal(battle.queue.length,queueLength);
  assert.ok(Math.abs(battle.enemies[0].progress-progress)<1e-9);

  const resumed=restoreBattle(state,plan,JSON.parse(JSON.stringify(snapshotBattle(battle))));
  assert.deepEqual(snapshotBattle(resumed),snapshotBattle(battle));
  for(let i=0;i<120;i++)step(resumed,1/60);
  assert.ok(resumed.shutdown<1e-9);
  assert.ok(Math.abs(resumed.entryTime-2)<1e-9);
  assert.equal(resumed.enemies.length,2);
  assert.ok(resumed.enemies[0].progress>progress);
});

test('a passive slower belt delays arrivals even without a shutdown',()=>{
  const [type]=stageRoster(0);
  const plan={columns:[[type]]};
  const state={...newGame(),cards:[{id:20,stage:1}]};
  const battle=startBattle(state,plan);
  step(battle,.24);
  assert.equal(battle.enemies.length,0);
  step(battle,.05);
  assert.equal(battle.enemies.length,1);
});


test('reversals can overlap, refreshing a line spends one charge and keeps the other timers',()=>{
  const state={...newGame(),supplies:{flow:3}};
  const plan=CAMPAIGN[0];
  const battle=startBattle(state,plan);
  assert.ok(activateFlow(state,battle,'north'));
  step(battle,1);
  assert.ok(activateFlow(state,battle,'east'));
  step(battle,1);
  assert.ok(activateFlow(state,battle,'north'));
  assert.equal(state.supplies.flow,0);
  assert.deepEqual(battle.flow,[{line:'east',remaining:4},{line:'north',remaining:5}]);
  const [north,east]=['north','east'].map(line=>FLOW_LINES[line].start+.5);
  for(const progress of [north,east]){
    assert.ok(moveOnBelt(progress,2,.2,battle.flow)<progress);
  }
  const snapshot=snapshotBattle(battle);
  assert.deepEqual(restoreBattle(state,plan,snapshot).flow,battle.flow);
  assert.deepEqual(restoreBattle(state,plan,{...snapshot,flow:{line:'east',remaining:2}}).flow,
    [{line:'east',remaining:2}]);
  assert.deepEqual(advanceFlow(battle.flow,4),[{line:'north',remaining:1}]);
  assert.equal(advanceFlow(battle.flow,5),null);
});
