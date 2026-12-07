import assert from 'node:assert/strict';
import test from 'node:test';
import {elementalLinks,fuseTowers,newGame,startBattle,step,streamEndpoint,syncBattleTowers,towerStats} from '../dist/engine.mjs';
import {BELT_TURN_RADIUS,ENTRY_PROTECTION_END,EXIT_PROTECTION_START,FIELD,FLOW_LINES,beltZoneSpan,iceBeltRates,moveOnBelt,roadPoint} from '../dist/map.mjs';
import {restoreBattle,snapshotBattle} from '../dist/battle-session.mjs';
import {stageRoster} from '../dist/stages.mjs';

function encounter(types,offsets,start=ENTRY_PROTECTION_END){
  const state=newGame();
  for(const [slot,type] of types.entries())state.board[slot*4]={
    type,tier:type.includes('-')?3:2,rarity:1,
  };
  const battle=startBattle(state,{columns:[[]]});
  battle.enemies=offsets.map(offset=>{
    const progress=start+offset;
    return {type:stageRoster(0)[0],progress,...roadPoint(progress),hp:300,maxHp:300,slowed:0,burning:0};
  });
  return battle;
}
function aim(tower,enemy){
  tower.aim=Math.atan2(enemy.y-tower.origin.y,enemy.x-tower.origin.x)+Math.PI/2;
}

for(const [type,reaction] of [['lightning','conduct'],['frost','freeze']]){
  test('moving water reacts with '+type+' and leaves dry enemies outside its effect',()=>{
    const battle=encounter([type],[.72,.29,.02],FLOW_LINES.north.start);
    const [target,wet]=battle.enemies;
    battle.water=[{progress:target.progress-.23,radius:.27,remaining:2}];
    aim(battle.towers[0],target);
    step(battle,0);
    const event=battle.events.find(event=>event.kind==='elemental');
    assert.equal(event?.reaction,reaction);
    assert.equal(event.impact.length,2);
    assert.equal(battle.water.length,reaction==='conduct'?1:0);
    if(reaction==='freeze'){
      assert.ok(wet.frostStacks>0 && wet.frostStacks<1);
      assert.equal(wet.held,0);
    }
    else assert.ok(wet.hp<300);
  });
}

test('a storm hits after its alert and the same-target plasma arc grows',()=>{
  const storm=encounter(['frost-lightning'],[.7]);
  aim(storm.towers[0],storm.enemies[0]);
  step(storm,0);
  assert.equal(storm.enemies[0].hp,300);
  assert.equal(storm.storms.length,0);
  step(storm,.24);
  assert.equal(storm.storms.length,1);
  step(storm,.45);
  assert.ok(storm.enemies[0].hp<300);
  assert.equal(storm.events.find(event=>event.kind==='elemental').reaction,'storm');

  const plasma=encounter(['lightning-flame'],[.7]);
  const [unit]=plasma.enemies;
  aim(plasma.towers[0],unit);
  step(plasma,0);
  const firstDamage=300-unit.hp;
  const hp=unit.hp;
  step(plasma,.20);
  assert.ok(hp-unit.hp>firstDamage);
});

test('steam keeps tracking for four half-second ticks and then reloads for two seconds',()=>{
  const battle=encounter(['flame-frost'],[.75,.18,.07]);
  battle.beltSpeed=0;
  const [target,nearby,far]=battle.enemies;
  const tower=battle.towers[0];
  aim(tower,target);
  step(battle,0);
  const shotDamage=300-target.hp;
  assert.ok(shotDamage>0);
  assert.ok(Math.abs(300-nearby.hp-shotDamage*.5)<1e-9);
  assert.equal(far.hp,300);
  for(let i=1;i<4;i++)step(battle,.5);
  assert.ok(Math.abs(300-target.hp-4*shotDamage)<1e-9);
  const hp=target.hp;
  step(battle,.50);
  step(battle,1.99);
  assert.equal(target.hp,hp);
  step(battle,.01);
  assert.ok(target.hp<hp);
});

test('steam picks a new in-range target without restarting its current volley',()=>{
  const battle=encounter(['flame-frost'],[.75,.50]);
  battle.beltSpeed=0;
  const [target,replacement]=battle.enemies;
  const tower=battle.towers[0];
  aim(tower,target);
  step(battle,0);
  const hp=replacement.hp;
  target.hp=0;
  step(battle,.5);
  assert.ok(replacement.hp<hp);
  assert.equal(tower.volley.target,replacement.id);
  assert.equal(tower.volley.start,0);
  assert.equal(tower.volley.shots,2);
});

test('cold stacks leave conveyor movement and ordinary piercing hits intact',()=>{
  const battle=encounter(['bow'],[.35]);
  const [target]=battle.enemies;
  Object.assign(target,{frostStacks:10,frostStackUntil:3,frostUntil:3});
  aim(battle.towers[0],target);
  const before=target.progress;
  step(battle,.1);
  assert.ok(Math.abs(target.progress-before-battle.beltSpeed*.1)<1e-9);
  assert.equal(target.frostStacks,10);
  assert.equal(battle.events.some(event=>event.reaction==='shatter'),false);
});

test('each rapid cannon tier fires its stated number of rounds and splashes only the last',()=>{
  for(const [tier,count,spacing] of [[3,4,.16],[4,5,.14],[5,6,.12]]){
    const battle=encounter(['bow-cannon'],[.64,.39]);
    const [target,nearby]=battle.enemies;
    target.hp=target.maxHp=1000;
    const tower=battle.towers[0];
    tower.tier=tier;
    battle.beltSpeed=0;
    aim(tower,target);
    for(let round=0;round<count;round++){
      step(battle,round===0?0:spacing);
      const shot=battle.events.find(event=>event.kind==='shot');
      assert.ok(shot,`tier ${tier}, round ${round}`);
      assert.equal(shot.finisher,round===count-1);
      assert.equal(shot.impact.length,round===count-1?2:1);
      if(round<count-1)assert.equal(nearby.hp,300);
    }
    assert.ok(nearby.hp<300);
    const hp=target.hp;
    step(battle,1.19);
    assert.equal(target.hp,hp);
    step(battle,.01);
    assert.ok(target.hp<hp);
  }
});

test('the rapid cannon retargets a living enemy during its current burst',()=>{
  const battle=encounter(['bow-cannon'],[.64,.39]);
  const [target,replacement]=battle.enemies;
  const tower=battle.towers[0];
  battle.beltSpeed=0;
  aim(tower,target);
  step(battle,0);
  target.hp=0;
  step(battle,.16);
  assert.ok(replacement.hp<300);
  assert.equal(tower.volley.target,replacement.id);
  assert.equal(tower.volley.shots,2);
});

test('a cannon hits inside the enlarged splash and reports the same radius to the renderer',()=>{
  const battle=encounter(['cannon'],[1.64,.31,.11]);
  const [target,nearby,outside]=battle.enemies;
  battle.beltSpeed=0;
  aim(battle.towers[0],target);
  step(battle,0);
  assert.ok(nearby.hp<300);
  assert.equal(outside.hp,300);
  const shot=battle.events.find(event=>event.kind==='shot');
  assert.equal(shot.area.radius,1.44);
  assert.equal(shot.area.x,target.x);
  assert.equal(shot.area.y,target.y);
});

test('a turret turns toward a target over multiple frames before firing',()=>{
  const battle=encounter(['cannon'],[.64]);
  const [target]=battle.enemies;
  const [tower]=battle.towers;
  battle.beltSpeed=0;
  aim(tower,target);
  tower.aim+=Math.PI-.001;
  const start=tower.aim;
  step(battle,.20);
  assert.ok(Math.abs(start-tower.aim-1.1)<1e-9);
  assert.equal(target.hp,300);
  step(battle,.30);
  assert.equal(target.hp,300);
  step(battle,.10);
  assert.ok(target.hp<300);
});


test('a stream keeps its last direction through a kill and finishes before clearing the wave',()=>{
  const battle=encounter(['flame-frost'],[.75]);
  battle.beltSpeed=0;
  const [target]=battle.enemies;
  const [tower]=battle.towers;
  aim(tower,target);
  target.hp=1;
  step(battle,0);
  assert.equal(battle.enemies.length,0);
  assert.equal(battle.done,false);
  const end=streamEndpoint(tower);
  step(battle,.25);
  assert.deepEqual(streamEndpoint(tower),end);
  assert.equal(tower.volley.shots,3);
  assert.equal(tower.volley.end,2);

  const state=newGame();
  state.board[0]=tower.placement;
  const restored=restoreBattle(state,{columns:[[]]},JSON.parse(JSON.stringify(snapshotBattle(battle))));
  assert.deepEqual(streamEndpoint(restored.towers[0]),end);
  step(battle,1.74);
  assert.equal(battle.done,false);
  step(battle,.01);
  assert.equal(battle.done,true);
});

test('steam sweeps toward the replacement and damages only enemies reached by the spray',()=>{
  const battle=encounter(['flame-frost'],[3,.16]);
  battle.beltSpeed=0;
  const [target,replacement]=battle.enemies;
  const [tower]=battle.towers;
  aim(tower,target);
  target.hp=1;
  step(battle,0);
  const startingAngle=tower.aim;
  step(battle,.25);
  assert.equal(replacement.hp,300);
  assert.ok(Math.abs(Math.abs(tower.aim-startingAngle)-.4375)<1e-9);
  assert.equal(tower.volley.end,2);
  step(battle,.25);
  assert.equal(replacement.hp,300);
  step(battle,.50);
  assert.ok(replacement.hp<300);
  assert.equal(tower.volley.shots,1);
  assert.equal(tower.volley.end,2);
});

test('a pre-update steam volley resumes on the slower cadence without a repeated hit',()=>{
  const battle=encounter(['flame-frost'],[.75]);
  const [tower]=battle.towers;
  aim(tower,battle.enemies[0]);
  step(battle,0);
  const state=newGame();
  state.board[0]=tower.placement;
  const saved=JSON.parse(JSON.stringify(snapshotBattle(battle)));
  saved.time=.75;
  saved.towers[0].cooldown=2.25;
  const previous=saved.towers[0].volley;
  delete previous.steamCadence;
  previous.shots=4;
  previous.next=1;
  const resumed=restoreBattle(state,{columns:[[]]},saved);
  const active=resumed.towers[0];
  assert.equal(active.volley.shots,2);
  assert.equal(active.volley.next,1);
  assert.equal(active.cooldown,3.25);
});

test('ten stacks hold for three seconds, then lose one every two battle seconds',()=>{
  for(const [chill,duration] of [[0,3],[25,3.75]]){
    const battle=encounter(['frost'],[.35]);
    battle.modifiers.chill=chill;
    const [target]=battle.enemies;
    const [tower]=battle.towers;
    target.hp=10000;
    aim(tower,target);
    for(let hit=0;hit<14;hit++){tower.cooldown=0;step(battle,0);}
    assert.equal(target.frostStacks,10);
    assert.equal(target.frostUntil,duration);
    for(const [time,expected] of [[1,10],[duration,9],[duration+1.99,9],[duration+2,8],[duration+18,0]]){
      battle.time=time;
      tower.cooldown=time===1?0:99;
      step(battle,0);
      assert.equal(target.frostStacks,expected);
    }
  }
});

test('explosive ingredients consume all stacks at five or higher using post-defense hit damage',()=>{
  for(const [stacks,bonus] of [[4.99,0],[5,.1],[6,.15],[7,.25],[8,.4],[9,.6],[10,.85]]){
    const battle=encounter(['cannon'],[.35]);
    const [tower]=battle.towers,[target]=battle.enemies;
    Object.assign(target,{frostStacks:stacks,frostStackUntil:3,frostUntil:stacks===10?3:0});
    aim(tower,target);
    const hp=target.hp;
    step(battle,0);
    assert.equal(target.frostStacks,bonus?0:stacks);
    assert.equal(battle.events.some(e=>e.reaction==='shatter'),bonus>0);
    const after=target.hp;
    tower.cooldown=0;step(battle,0);
    assert.ok(Math.abs((hp-after)-(1+bonus)*(after-target.hp))<1e-9);
  }
});

test('cold ingredients accumulate fractional progress and use the target frost resistance',()=>{
  for(const [type,count,expected] of [[null,1,.75],[null,8,6],['mission-8',8,2.1]]){
    const battle=encounter(['frost'],[.35]);
    const [tower]=battle.towers,[target]=battle.enemies;
    if(type)target.type=type;
    if(count>1)Object.assign(tower,{type:'frost-frost',tier:5,legacyKinds:Array(count).fill('frost')});
    aim(tower,target);
    step(battle,0);
    assert.equal(target.frostStacks,expected);
  }
});

test('physical fire and steam shatter at five stacks while pure variants thaw and water is neutral',()=>{
  const types=[
    ['flame-flame','thaw'],['cannon-flame','shatter'],['bow-flame','shatter'],
    ['flame-frost','thaw'],['cannon-steam','shatter'],['bow-steam','shatter'],
    ['cannon-water','neutral'],['bow-water','neutral'],['frost-flame','neutral'],
  ];
  for(const [type,reaction] of types)for(const stacks of [4,5,8]){
    const run=initialStacks=>{
      const battle=encounter([type],[.75]);
      const [tower]=battle.towers,[enemy]=battle.enemies;
      const weapon=type.split('-')[0];
      const physical=weapon==='bow'||weapon==='cannon'?[weapon,weapon]:['bow','cannon'];
      Object.assign(tower,{tier:5,fusionKinds:['flame','flame','flame','frost','frost','lightning',...physical]});
      Object.assign(enemy,{frostStacks:initialStacks,frostStackUntil:2,hp:10000});
      aim(tower,enemy);
      for(let frames=0;frames<50&&!Number.isFinite(enemy.hit);frames++)step(battle,.016);
      assert.ok(Number.isFinite(enemy.hit),type+' should hit');
      return {enemy,shattered:battle.events.some(e=>e.reaction==='shatter')};
    };
    const {enemy,shattered}=run(stacks);
    const shatter=reaction==='shatter'&&stacks>=5;
    const caseName=type+' with '+stacks+' stacks';
    assert.equal(enemy.frostStacks,reaction==='thaw'?stacks-3:shatter?0:stacks,caseName);
    assert.equal(shattered,shatter,caseName);
    if(shatter){
      const base=10000-run(0).enemy.hp;
      assert.ok(Math.abs(10000-enemy.hp-base*(stacks===5?1.10:1.40))<1e-8,caseName);
    }
  }
});

test('steam formed on the belt inherits the fire source reaction',()=>{
  for(const reaction of [{blast:true},{heat:2}]){
    const battle=encounter([],[1],FLOW_LINES.north.start);
    const [target]=battle.enemies;
    Object.assign(target,{frostStacks:5,frostStackUntil:2});
    const zone={progress:target.progress,radius:.35,remaining:2,dps:10};
    battle.water=[{...zone}];
    battle.flameZones=[{...zone,frostReaction:reaction,heat:.65}];
    step(battle,.1);
    step(battle,.1);
    assert.equal(target.frostStacks,reaction.blast?0:4.8);
  }
});

test('cannon ancestry can shatter even on a finished piercing tower, while cold only adds',()=>{
  for(const [type,expected] of [['bow-bow',0],['cannon-frost',7.75]]){
    const battle=encounter([type],[.35]);
    const [tower]=battle.towers,[enemy]=battle.enemies;
    Object.assign(tower,{tier:4,fusionKinds:type==='bow-bow'?['bow','bow','bow','cannon']:['cannon','cannon','bow','frost']});
    Object.assign(enemy,{frostStacks:7,frostStackUntil:2,hp:10000});
    aim(tower,enemy);
    for(let frame=0;frame<50&&!Number.isFinite(enemy.hit);frame++)step(battle,.016);
    assert.equal(enemy.frostStacks,expected,type);
  }
});

test('an old frozen save resumes with its remaining deadline and new saves preserve fractions',()=>{
  const state=newGame(),plan={columns:[[]]},battle=encounter(['frost'],[.35]);
  const snapshot=snapshotBattle(battle);
  delete snapshot.frostRules;
  Object.assign(snapshot.enemies[0],{frostUntil:1.5,frostStacks:3,frostStackUntil:2});
  const old=restoreBattle(state,plan,snapshot);
  assert.equal(old.enemies[0].frostStacks,10);
  assert.equal(old.enemies[0].frostStackUntil,1.5);
  Object.assign(old.enemies[0],{frostStacks:6.35,frostUntil:0,frostStackUntil:1.7});
  const resumed=restoreBattle(state,plan,JSON.parse(JSON.stringify(snapshotBattle(old))));
  assert.equal(resumed.enemies[0].frostStacks,6.35);
  assert.equal(resumed.enemies[0].frostStackUntil,1.7);
});

const basicTower=type=>({type,tier:2,rarity:1});

test('every connected lightning tower adds a target and damage on each attack up to a full board',()=>{
  for(const size of [1,2,3,16]){
    const state=newGame();
    for(let cell=0;cell<size;cell++)state.board[cell]=basicTower('lightning');
    if(size<16)state.board[15]=basicTower('lightning');
    const battle=encounter([],Array.from({length:18},(_,i)=>1.2-i*.05));
    syncBattleTowers(battle,state.board);
    const [tower,...others]=battle.towers;
    for(const other of others)other.cooldown=99;
    aim(tower,battle.enemies[0]);
    const expectedDamage=towerStats(tower).damage*(1+.20*(size-1));
    step(battle,0);
    assert.equal(battle.events.find(event=>event.kind==='shot')?.chain.length,size);
    for(const [index,enemy] of battle.enemies.entries()){
      assert.ok(Math.abs(300-enemy.hp-(index<=size?expectedDamage:0))<1e-9);
    }

    const resumed=restoreBattle(state,{columns:[[]]},JSON.parse(JSON.stringify(snapshotBattle(battle))));
    resumed.towers[0].cooldown=0;
    step(resumed,0);
    assert.equal(resumed.events.find(event=>event.kind==='shot')?.chain.length,size);
  }
});

test('each orthogonally connected lightning tower adds .2 tiles of jump range',()=>{
  for(const [cells,expected] of [[[7,10],0],[[7,6],1],[[7,6,5],2]]){
    const state=newGame();
    for(const cell of cells)state.board[cell]=basicTower('lightning');
    const battle=encounter([],[]);
    const start=FLOW_LINES.east.start;
    const progress=[start+3,start+1.90,start+.60];
    battle.enemies=progress.map(value=>({
      type:stageRoster(0)[0],progress:value,...roadPoint(value),hp:300,maxHp:300,
    }));
    syncBattleTowers(battle,state.board);
    for(const tower of battle.towers){
      if(tower.cell===7)aim(tower,battle.enemies[0]);
      else tower.cooldown=99;
    }
    step(battle,0);
    assert.equal(battle.events.find(event=>event.kind==='shot')?.chain.length,expected);
  }
});

test('water fusion widens a wet belt and water evaporates at the turning hardware',()=>{
  const water={type:'frost-flame',tier:3,rarity:1};
  const promoted=fuseTowers([water,water],0,1).find(Boolean);
  assert.equal(promoted.type,water.type);
  assert.ok(towerStats(promoted).waterRadius>towerStats(water).waterRadius);
  const {end,segment}=FLOW_LINES.north;
  const turn=BELT_TURN_RADIUS/FIELD.tile;
  const patch={progress:end-turn-.12,radius:towerStats(promoted).waterRadius,remaining:2,segment};
  assert.ok(Math.abs(beltZoneSpan(patch).right-(end-turn))<1e-9);
  const battle=encounter([], [2]);
  battle.water=[patch];
  step(battle,.20);
  assert.deepEqual(battle.water,[]);
  assert.equal(beltZoneSpan({progress:end+turn+.2,radius:.6,segment}),null);

  const reverse=encounter([], [2]);
  reverse.water=[{...patch,progress:FLOW_LINES.north.start+turn+.12}];
  reverse.rollback=1;
  step(reverse,.20);
  assert.deepEqual(reverse.water,[]);
});

test('linked flames leave damaging ground, and the overlap with water becomes damaging steam with wet edges',()=>{
  const state=newGame();
  state.board[0]=basicTower('flame');
  state.board[1]=basicTower('flame');
  const battle=encounter([], [1.08,.75,.31],FLOW_LINES.north.start);
  battle.shutdown=4;
  syncBattleTowers(battle,state.board);
  const [lead,wet,dry]=battle.enemies;
  aim(battle.towers[0],lead);
  step(battle,0);
  assert.equal(battle.flameZones.length,1);
  assert.equal(battle.flameZones[0].remaining,1.5);

  const hp=lead.hp;
  step(battle,.1,new Set([0,1]));
  assert.ok(lead.hp<hp);
  battle.water=[{progress:wet.progress,radius:.15,remaining:2}];
  step(battle,0,new Set([0,1]));
  assert.equal(battle.water.length,0);
  assert.equal(battle.steamZones.length,1);
  assert.equal(battle.flameZones.length,3);
  const steamSpan=beltZoneSpan(battle.steamZones[0]);
  assert.equal(steamSpan.segment,FLOW_LINES.north.segment);
  assert.ok(Math.abs(steamSpan.left-(wet.progress-.15))<1e-9);
  assert.ok(Math.abs(steamSpan.right-(wet.progress+.15))<1e-9);

  const resumed=restoreBattle(state,{columns:[[]]},JSON.parse(JSON.stringify(snapshotBattle(battle))));
  assert.deepEqual(resumed.flameZones,battle.flameZones);
  assert.deepEqual(resumed.steamZones,battle.steamZones);
  for(const unit of resumed.enemies)unit.burning=0;
  const steamDps=resumed.steamZones[0].dps;
  const flameDps=resumed.flameZones.find(zone=>beltZoneSpan(zone).left<wet.progress&&beltZoneSpan(zone).right>wet.progress).dps;
  const hpBeforeSteam=resumed.enemies[1].hp;
  const dryHp=resumed.enemies[2].hp;
  step(resumed,.20,new Set([0,1]));
  assert.ok(Math.abs(hpBeforeSteam-resumed.enemies[1].hp-(steamDps+flameDps)*.20)<1e-9);
  assert.equal(resumed.enemies[2].hp,dryHp);
  state.board[0]=basicTower('lightning');
  state.board[1]=null;
  syncBattleTowers(resumed,state.board);
  resumed.enemies=resumed.enemies.filter(unit=>unit.id!==lead.id);
  const [wetAfter,dryAfter]=resumed.enemies;
  const edge=steamSpan.right-.01;
  Object.assign(wetAfter,{progress:edge,...roadPoint(edge)});
  aim(resumed.towers[0],wetAfter);
  step(resumed,0);
  assert.ok(wetAfter.wetUntil>resumed.time);
  assert.equal(resumed.steamZones.length,1);
  assert.equal(dryAfter.progress,dry.progress);
});


test('only immediate flame neighbors raise zone duration and damage',()=>{
  for(const [cells,neighbors] of [[[0,5],0],[[0,1,2],1],[[0,1,4,5],2]]){
    const state=newGame();
    for(const cell of cells)state.board[cell]=basicTower('flame');
    const battle=encounter([], [.80],FLOW_LINES.north.start);
    syncBattleTowers(battle,state.board);
    const [tower,...others]=battle.towers;
    for(const other of others)other.cooldown=99;
    aim(tower,battle.enemies[0]);
    step(battle,0);
    assert.equal(battle.flameZones.length,neighbors?1:0);
    if(!neighbors)continue;
    const [zone]=battle.flameZones;
    assert.equal(zone.remaining,1.5+.5*(neighbors-1));
    assert.ok(Math.abs(zone.dps-towerStats(tower).damage*.35*(1+.30*neighbors))<1e-9);
  }
});

test('flame zones drift with the belt and are extinguished at a corner in either direction',()=>{
  const {start,end,segment}=FLOW_LINES.north;
  const turn=BELT_TURN_RADIUS/FIELD.tile;
  for(const reverse of [false,true]){
    const battle=encounter([], [2]);
    const initial=reverse?start+turn+.22:end-turn-.22;
    battle.flameZones=[{progress:initial,radius:.5,remaining:2,dps:5,segment}];
    if(reverse)battle.rollback=1;
    step(battle,.08);
    assert.ok(Math.abs(battle.flameZones[0].progress-initial-battle.beltSpeed*.08*(reverse?-1:1))<1e-9);
    step(battle,.10);
    assert.deepEqual(battle.flameZones,[]);
  }
});

test('frost attacks create ice using only immediately adjacent frost towers',()=>{
  for(const [cells,neighbors] of [[[0,5],0],[[0,1,2],1],[[0,1,4,5],2],[[1,4,5,6,9],4]]){
    const state=newGame();
    for(const cell of cells)state.board[cell]=basicTower('frost');
    const battle=encounter([], [.80],FLOW_LINES.north.start);
    const firingCell=neighbors===4?5:0;
    syncBattleTowers(battle,state.board);
    const tower=battle.towers.find(unit=>unit.cell===firingCell);
    for(const other of battle.towers)if(other!==tower)other.cooldown=99;
    // Aim the center test tower at a target in range on the north belt.
    if(firingCell===5){
      const progress=FLOW_LINES.north.start+2.12;
      Object.assign(battle.enemies[0],roadPoint(progress),{progress});
      tower.origin={x:1.5,y:.5};
    }
    aim(tower,battle.enemies[0]);
    step(battle,0);
    assert.equal(battle.iceZones.length,neighbors?1:0);
    if(!neighbors)continue;
    const [ice]=battle.iceZones;
    assert.ok(Math.abs(ice.radius-(.5+.2*(neighbors-1)))<1e-9);
    assert.equal(ice.remaining,1.5+.5*(neighbors-1));
    tower.cooldown=0;
    step(battle,0);
    assert.equal(battle.iceZones.length,2);
  }
});

test('ice reduces belt speed at every coverage threshold and counts overlapping ice only once',()=>{
  const {start,end,segment}=FLOW_LINES.north;
  const turn=BELT_TURN_RADIUS/FIELD.tile;
  const span=end-start-2*turn;
  const patch=(from,to)=>({
    progress:start+turn+span*(from+to)/2,radius:span*(to-from)/2,remaining:1.5,segment,
  });
  for(const [coverage,expected] of [[.29,1],[.30,.90],[.39,.90],[.40,.85],[.49,.85],[.50,.80],[.59,.80],[.60,.75],[.70,.70],[.80,.65],[.90,.60],[.99,.60],[1,.55]]){
    const rates=iceBeltRates([patch(0,coverage),patch(0,coverage)]);
    assert.equal(rates[segment]??1,expected);
    assert.equal(rates[FLOW_LINES.east.segment],undefined);
  }
  assert.equal(iceBeltRates([patch(.48,.75),patch(.15,.52)])[segment],.75);
  assert.equal(iceBeltRates([patch(0,.25),patch(.50,.75)])[segment],.80);
});

test('ice slows its own belt in both directions, drifts, and survives saving',()=>{
  const {start,end,segment}=FLOW_LINES.north;
  const turn=BELT_TURN_RADIUS/FIELD.tile;
  const ice={progress:(start+end)/2,radius:end-start,remaining:2,segment};
  for(const reverse of [false,true]){
    const state=newGame(),plan={columns:[[]]};
    const battle=encounter([], [1]);
    const [north]=battle.enemies;
    const eastProgress=FLOW_LINES.east.start+1;
    Object.assign(north,roadPoint(ice.progress),{progress:ice.progress});
    battle.enemies.push({...north,...roadPoint(eastProgress),progress:eastProgress});
    battle.iceZones=[{...ice}];
    if(reverse)battle.rollback=1;
    const restored=restoreBattle(state,plan,JSON.parse(JSON.stringify(snapshotBattle(battle))));
    assert.deepEqual(restored.iceZones,[ice]);
    step(restored,.1);
    const travel=restored.beltSpeed*.1*(reverse?-1:1);
    assert.ok(Math.abs(restored.enemies[0].progress-ice.progress-travel*.55)<1e-9);
    assert.ok(Math.abs(restored.enemies[1].progress-eastProgress-travel)<1e-9);
    assert.ok(Math.abs(restored.iceZones[0].progress-ice.progress-travel*.55)<1e-9);

    restored.iceZones=[{...ice,progress:reverse?start+turn+.08:end-turn-.08,radius:.1}];
    step(restored,.10);
    assert.equal(restored.iceZones.length,0);
  }
  const rates=iceBeltRates([ice]);
  const forward=moveOnBelt(end-.11,2,.2,null,0,rates);
  const backwards=moveOnBelt(start+.11,2,.2,null,.2,rates);
  assert.ok(Math.abs(forward-(end+.2))<1e-9);
  assert.ok(Math.abs(backwards-(start-.2))<1e-9);
  assert.ok(Math.abs(moveOnBelt(ice.progress,2,.1,{line:'north',remaining:1},0,rates)-(ice.progress-.11))<1e-9);
});

test('ground effects can only be created on the north, east and south belts',()=>{
  const cases=[
    [ENTRY_PROTECTION_END+.8,false],
    ...Object.values(FLOW_LINES).map(({start,end})=>[(start+end)/2,true]),
    [EXIT_PROTECTION_START-.8,false],
  ];
  for(const [progress,allowed] of cases){
    const point=roadPoint(progress);
    for(const [type,tier,field] of [
      ['frost',2,'iceZones'],['flame',2,'flameZones'],['frost-flame',3,'water'],
      ['ascension-lava',6,'ascensionZones'],
    ]){
      const state=newGame();
      state.board[0]={type,tier,rarity:1};
      state.board[1]=basicTower(type==='frost'?'frost':'flame');
      const battle=encounter([], [progress],0);
      syncBattleTowers(battle,state.board);
      battle.towers[1].cooldown=99;
      const tower=battle.towers[0];
      tower.origin={x:point.x+.5,y:point.y};
      aim(tower,battle.enemies[0]);
      step(battle,0);
      assert.equal(battle[field].length,allowed?1:0,type);
      assert.ok(battle.enemies[0].hp<300,type);
    }
  }
});

test('resuming a battle removes every ground zone outside the three combat belts',()=>{
  const state=newGame(),plan={columns:[[]]};
  const battle=startBattle(state,plan);
  const valid={progress:FLOW_LINES.north.start+1,remaining:2,radius:.5,dps:4};
  const outside={...valid,progress:ENTRY_PROTECTION_END+.8};
  for(const field of ['water','iceZones','flameZones','steamZones'])battle[field]=[valid,outside];
  battle.ascensionZones=[
    {...valid,kind:'lava'},
    {...outside,kind:'icefield'},
    {...outside,kind:'cloud'},
  ];
  const resumed=restoreBattle(state,plan,JSON.parse(JSON.stringify(snapshotBattle(battle))));
  for(const field of ['water','iceZones','flameZones','steamZones'])assert.deepEqual(resumed[field],[valid]);
  assert.deepEqual(resumed.ascensionZones.map(zone=>zone.kind),['lava','cloud']);
});


test('cannon frost, flame and water cast ground zones twice as wide as matching crossbows',()=>{
  for(const [element,field,cases] of [
    ['frost','iceZones',[[3,1,.36],[3,2,.46],[5,2,.46]]],
    ['flame','flameZones',[[3,1,.36],[5,2,.36]]],
    ['water','water',[[3,0,.30],[4,0,.45],[5,0,.60]]],
  ]){
    for(const [tier,neighbors,bowRadius] of cases){
      for(const [weapon,multiplier] of [['bow',1],['cannon',2]]){
        const type=weapon+'-'+element;
        const state=newGame();
        state.board[0]={type,tier,rarity:1};
        for(const cell of [1,4].slice(0,neighbors))state.board[cell]=basicTower(element);
        const battle=encounter([], [.85],FLOW_LINES.north.start);
        battle.shutdown=4;
        syncBattleTowers(battle,state.board);
        const [tower,...others]=battle.towers;
        for(const other of others)other.cooldown=99;
        aim(tower,battle.enemies[0]);
        step(battle,0);
        if(weapon==='cannon')step(battle,.30);
        assert.equal(battle[field].length,1,type);
        assert.ok(Math.abs(battle[field][0].radius-bowRadius*multiplier)<1e-9,type);
        assert.ok(battle.enemies[0].hp<300,type);
      }
    }
  }
});

test('ascended water crossbows and cannon mines use the same radius ratio',()=>{
  const north=FLOW_LINES.north.start;
  for(const [type,radius] of [['ascension-hydro',.75],['ascension-mine',1.50]]){
    const state=newGame();
    state.board[0]={type,tier:6,rarity:1};
    const battle=encounter([], [1.05],north);
    battle.shutdown=4;
    syncBattleTowers(battle,state.board);
    aim(battle.towers[0],battle.enemies[0]);
    step(battle,0);
    if(type==='ascension-mine')step(battle,.15);
    assert.equal(battle.water.length,1,type);
    assert.ok(Math.abs(battle.water[0].radius-radius)<1e-9,type);
    assert.equal(battle.water[0].radius,towerStats(state.board[0]).waterRadius,type);
  }
});


test('a storm landing in water shocks enemies outside the strike radius and leaves the water in place',()=>{
  const battle=encounter([], [1.9,.35],FLOW_LINES.north.start);
  battle.shutdown=4;
  const progress=FLOW_LINES.north.start+.65;
  battle.water=[{progress:progress+.7,radius:.75,remaining:3}];
  battle.storms=[{...roadPoint(progress),progress,at:0,radius:.12,damage:40,reaction:'storm',elements:['lightning','frost']}];
  step(battle,0);
  assert.ok(battle.enemies[0].hp<300);
  assert.equal(battle.enemies[1].hp,300);
  assert.equal(battle.water.length,1);
  const hp=battle.enemies[0].hp;
  const strike={...roadPoint(progress),progress,at:0,radius:.12,damage:40,reaction:'storm',elements:['lightning']};
  battle.storms=[strike];
  step(battle,.3);
  assert.equal(battle.enemies[0].hp,hp);
  battle.storms=[strike];
  step(battle,.4);
  assert.ok(battle.enemies[0].hp<hp);
});

test('cold freezes only the struck section of a larger waterway',()=>{
  const battle=encounter(['frost'],[1.2],FLOW_LINES.north.start);
  const [target]=battle.enemies;
  battle.water=[{progress:target.progress,radius:.9,remaining:2}];
  aim(battle.towers[0],target);
  step(battle,0);
  assert.equal(battle.water.length,2);
  assert.equal(battle.iceZones.length,1);
  assert.equal(battle.iceZones[0].radius,.5);
});

test('fire melts only overlapping ice and briefly leaves liquid before sustained heat boils it',()=>{
  const battle=encounter([], [1],FLOW_LINES.north.start);
  const progress=battle.enemies[0].progress;
  battle.shutdown=4;
  battle.iceZones=[{progress,radius:.65,remaining:2}];
  battle.flameZones=[{progress,radius:.23,remaining:2,dps:5}];
  step(battle,0);
  assert.equal(battle.iceZones.length,2);
  assert.equal(battle.water.length,1);
  assert.equal(battle.steamZones.length,0);
  step(battle,.10);
  assert.equal(battle.water.length,1);
  step(battle,.20);
  assert.equal(battle.water.length,0);
  assert.equal(battle.steamZones.length,1);
});

test('a single thin water patch leaves heat, while two layers extinguish it and leave water',()=>{
  for(const count of [1,2]){
    const battle=encounter([], [1],FLOW_LINES.north.start);
    const progress=battle.enemies[0].progress;
    battle.water=Array.from({length:count},(_,source)=>({progress,radius:.2,remaining:2,source}));
    battle.flameZones=[{progress,radius:.2,remaining:2,dps:5}];
    step(battle,0);
    assert.equal(battle.water.length,count-1);
    assert.equal(battle.flameZones.length,2-count);
    assert.equal(battle.steamZones.length,count);
  }
});

test('wetness boosts lightning alone and plasma heat boosts the next physical strike',()=>{
  const singleDamage=(type,status,armor=0)=>{
    const battle=encounter([type],[.72],FLOW_LINES.north.start);
    battle.modifiers={armor};
    Object.assign(battle.enemies[0],status);
    aim(battle.towers[0],battle.enemies[0]);
    step(battle,0);
    return 300-battle.enemies[0].hp;
  };
  assert.ok(Math.abs(singleDamage('lightning',{wetUntil:1})/singleDamage('lightning',{})-1.25)<1e-9);
  assert.equal(singleDamage('flame',{wetUntil:1}),singleDamage('flame',{}));
  const plasma=encounter(['lightning-flame'],[.72],FLOW_LINES.north.start);
  plasma.shutdown=4;
  aim(plasma.towers[0],plasma.enemies[0]);
  for(let i=0;i<5;i++)step(plasma,i===0?0:.2);
  assert.ok(plasma.enemies[0].plasmaHeatUntil>plasma.time);
  assert.ok(singleDamage('bow',{plasmaHeatUntil:1},100)>singleDamage('bow',{},100));
});


test('adjacency links use only the primary magical element shown by each tower',()=>{
  const types=[
    'cannon-frost','bow-frost','frost-lightning','cannon-plasma',
    'bow-storm','cannon-lightning','bow-flame','cannon-flame',
    'bow-plasma',null,'frost-flame','cannon-flame',
    'bow','frost','flame-frost',null,
  ];
  const board=types.map(type=>type?{type}:null);
  assert.deepEqual(elementalLinks(board),[
    {element:'frost',from:0,to:1},
    {element:'flame',from:6,to:7},
    {element:'flame',from:7,to:11},
  ]);
  assert.deepEqual(elementalLinks([
    {type:'ascension-cloud'},{type:'frost'},
    {type:'ascension-rail'},{type:'lightning'},
    {type:'ascension-steamjet'},{type:'flame'},
    {type:'ascension-erosion'},{type:'flame'},
  ]),[{element:'lightning',from:2,to:3}]);
});
