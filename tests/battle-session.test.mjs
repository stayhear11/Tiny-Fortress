import assert from 'node:assert/strict';
import test from 'node:test';
import {finish,newGame,restoreGame,startBattle,step} from '../dist/engine.mjs';
import {CAMPAIGN,stageRoster} from '../dist/stages.mjs';
import {restoreBattle,snapshotBattle} from '../dist/battle-session.mjs';

test('restoring a mid-wave save resumes the same combat',()=>{
  const state=newGame();
  state.board[0]={type:'frost-flame',tier:3,rarity:2,legacyKinds:['frost','flame']};
  state.board[3]={type:'cannon',tier:2,rarity:1};
  const [normal,light,tough,elite]=stageRoster(0);
  const plan={columns:[[elite,tough,normal,light,tough,tough]]};
  const original=startBattle(state,plan);
  const hasStatuses=()=>original.water.length>0;
  for(let frame=0;frame<600&&!hasStatuses();frame++)state.gold+=step(original,1/60);

  assert.ok(hasStatuses());
  const saved=JSON.parse(JSON.stringify({state,battle:snapshotBattle(original)}));
  const restored=restoreGame(saved.state);
  const resumed=restoreBattle(restored,plan,saved.battle);
  assert.deepEqual(snapshotBattle(resumed),snapshotBattle(original));
  assert.strictEqual(resumed.towers[0].placement,restored.board[0]);

  while(!original.done){
    state.gold+=step(original,1/60);
    restored.gold+=step(resumed,1/60);
    assert.deepEqual(snapshotBattle(resumed),snapshotBattle(original));
  }
  assert.equal(resumed.done,true);
  assert.deepEqual(finish(restored,resumed,CAMPAIGN.length),finish(state,original,CAMPAIGN.length));
});

test('only the towers taking part in a board action stop attacking',()=>{
  const state=newGame();
  for(const cell of [0,1,2])state.board[cell]={type:'frost',tier:2,rarity:1};
  const type=stageRoster(0)[3];
  const battle=startBattle(state,{columns:[[type]]});
  // Position three targets along the belt within range of the three towers.
  battle.queue=[4.5,5.5,6.5].map(progress=>({type,progress,at:0}));
  step(battle,1/60,new Set([0,1]));
  assert.deepEqual(battle.events.filter(event=>event.kind==='shot').map(event=>event.cell),[2]);
  const fired=new Set();
  for(let frame=0;frame<15;frame++){
    step(battle,1/60,new Set([2]));
    for(const event of battle.events)if(event.kind==='shot')fired.add(event.cell);
  }
  assert.deepEqual(fired,new Set([0,1]));
});

test('a terminal battle can be restored while a tower action is still finishing',()=>{
  const state=newGame();
  const plan=CAMPAIGN[state.wave];
  const battle=startBattle(state,plan);
  Object.assign(battle,{hp:0,done:true});
  const resumed=restoreBattle(state,plan,JSON.parse(JSON.stringify(snapshotBattle(battle))));
  assert.equal(resumed.done,true);
  assert.equal(resumed.hp,0);
  assert.equal(finish(state,resumed,CAMPAIGN.length).outcome,'loss');
});
