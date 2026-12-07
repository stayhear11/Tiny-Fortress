import assert from 'node:assert/strict';
import {accessSync} from 'node:fs';
import test from 'node:test';
import {finish,newGame,restoreGame,startBattle,step,towerStats} from '../dist/engine.mjs';
import {restoreBattle,snapshotBattle} from '../dist/battle-session.mjs';
import {ENTRY_ARRIVAL_PROGRESS,ENTRY_PROTECTION_END,ROAD_LENGTH,roadPoint,towerPoint} from '../dist/map.mjs';
import {BOSS_WARNING_SECONDS,CAMPAIGN,CLOSE_SPAWN_INTERVAL,ENEMIES,ENEMY_SPAWN_INTERVAL,STAGE_SIZE,stageRoster} from '../dist/stages.mjs';

test('the 150 waves use unique stage rosters and a common movement and spawn pace',()=>{
  assert.equal(CAMPAIGN.length,150);
  const allTypes=new Set();
  const art=new Set();
  for(let i=0;i<CAMPAIGN.length;i++){
    const plan=CAMPAIGN[i], index=i%STAGE_SIZE;
    const roster=stageRoster(i);
    if(index===0){
      assert.deepEqual(roster.map(type=>ENEMIES[type].role),['normal','normal','normal','elite','boss']);
      for(const type of roster){
        assert.ok(!allTypes.has(type));
        allTypes.add(type);
        assert.ok(!art.has(ENEMIES[type].art));
        art.add(ENEMIES[type].art);
        accessSync(new URL('../dist/art/'+ENEMIES[type].art+'.webp',import.meta.url));
      }
    }
    const roles=plan.columns.flat().map(type=>{
      assert.ok(roster.includes(type));
      return ENEMIES[type].role;
    });
    assert.equal(roles.includes('elite'),index>=4);
    assert.ok(!roles.includes('boss'));
    assert.equal(plan.boss,index===STAGE_SIZE-1?roster[4]:undefined);
    const battle=startBattle(newGame(),plan);
    assert.equal(battle.beltSpeed,1.6225);
    const entryDelay=index===0?1:.24;
    assert.equal(battle.queue[0].at,entryDelay);
  }
  assert.equal(allTypes.size,75);
});

test('the first wave reaches the visible inlet after one second of normal belt movement',()=>{
  const battle=startBattle(newGame(),CAMPAIGN[0]);
  step(battle,.99);
  assert.equal(battle.enemies.length,0);
  step(battle,.01);
  assert.equal(battle.enemies.length,1);
  const {progress}=battle.enemies[0];
  assert.ok(progress>=ENTRY_ARRIVAL_PROGRESS&&progress<ENTRY_PROTECTION_END);
});

test('the opening wave waits while the inlet conveyor is stopped and restarting',()=>{
  const state={...newGame(),wave:STAGE_SIZE,shutdown:5};
  const battle=startBattle(state,CAMPAIGN[state.wave]);
  step(battle,3);
  assert.equal(battle.entryTime,0);
  assert.equal(battle.enemies.length,0);
  step(battle,1.75);
  assert.equal(battle.enemies.length,0);
  step(battle,.25);
  assert.equal(battle.entryTime,1);
  assert.equal(battle.enemies.length,1);
});

test('the boss waits until no escorts remain and its spawn delay survives a reload',()=>{
  const state={...newGame(),wave:9};
  const plan=CAMPAIGN[state.wave];
  const battle=startBattle(state,plan);
  battle.queue=[];
  const escort=stageRoster(state.wave)[0];
  battle.enemies=[{type:escort,hp:1,x:0,y:0,progress:0,slowed:0,burning:0}];
  step(battle,0);
  assert.equal(battle.bossPhase,'escort');
  battle.enemies[0].hp=0;
  assert.equal(step(battle,.1),ENEMIES[escort].gold);
  assert.equal(battle.bossPhase,'warning');
  assert.deepEqual(battle.queue,[{type:plan.boss,at:battle.time+BOSS_WARNING_SECONDS}]);
  assert.equal(battle.done,false);

  const resumed=restoreBattle(state,plan,JSON.parse(JSON.stringify(snapshotBattle(battle))));
  step(resumed,BOSS_WARNING_SECONDS-.1);
  assert.equal(resumed.enemies.length,0);
  step(resumed,.11);
  assert.equal(resumed.bossPhase,'active');
  assert.equal(resumed.enemies[0].type,plan.boss);
  assert.equal(resumed.enemies[0].hp,ENEMIES[plan.boss].hp);
  assert.equal(resumed.done,false);
  resumed.enemies[0].hp=0;
  assert.equal(step(resumed,.01),ENEMIES[plan.boss].gold);
  assert.equal(finish(state,resumed,CAMPAIGN.length).intermission,true);
});

test('a surviving gate takes escort damage and still faces the boss',()=>{
  const state={...newGame(),wave:9};
  const plan=CAMPAIGN[state.wave];
  const battle=startBattle(state,plan);
  battle.queue=[];
  battle.enemies=[{type:stageRoster(state.wave)[0],hp:1,progress:ROAD_LENGTH}];
  assert.equal(step(battle,.01),0);
  assert.equal(battle.hp,4);
  assert.equal(battle.bossPhase,'warning');
  assert.equal(battle.done,false);
  step(battle,BOSS_WARNING_SECONDS+.01);
  assert.equal(battle.bossPhase,'active');
  assert.equal(battle.enemies[0].type,plan.boss);
  battle.enemies[0].progress=ROAD_LENGTH;
  step(battle,.01);
  assert.equal(battle.failure,'boss-escaped');
  assert.equal(battle.done,true);
  assert.equal(battle.hp,1);
  const result=finish(state,battle,CAMPAIGN.length);
  assert.equal(result.outcome,'loss');
  assert.equal(result.gold,state.gold);
});

test('formations preserve enemy order and counts and only shorten marked gaps',()=>{
  for(let stage=0;stage<CAMPAIGN.length/STAGE_SIZE;stage++){
    const plans=CAMPAIGN.slice(stage*10,stage*10+10);
    assert.ok(plans.some(plan=>plan.closeSpawns.length));
    for(const plan of plans){
      assert.ok(!plan.closeSpawns.some(index=>plan.closeSpawns.includes(index+1)&&plan.closeSpawns.includes(index+2)));
      const {queue}=startBattle(newGame(),plan);
      assert.deepEqual(queue.map(unit=>unit.type),plan.columns.flat());
      for(let index=1;index<queue.length;index++){
        const gap=queue[index].at-queue[index-1].at;
        const expected=plan.closeSpawns.includes(index)?CLOSE_SPAWN_INTERVAL:ENEMY_SPAWN_INTERVAL;
        assert.ok(Math.abs(gap-expected)<1e-9);
      }
    }
  }
});

test('an orc elite enters between two tightly spaced normal monsters',()=>{
  const wave=5*STAGE_SIZE+4;
  const {queue}=startBattle({...newGame(),wave},CAMPAIGN[wave]);
  const elite=queue.findIndex(unit=>ENEMIES[unit.type].role==='elite');
  const trio=queue.slice(elite-1,elite+2);
  assert.deepEqual(trio.map(unit=>ENEMIES[unit.type].role),['normal','elite','normal']);
  for(let index=1;index<trio.length;index++){
    assert.ok(Math.abs(trio[index].at-trio[index-1].at-CLOSE_SPAWN_INTERVAL)<1e-9);
  }
});

test('cannon splash and lightning chains hit multiple enemies in a spawned trio',()=>{
  for(const [type,tier,expectedHits,expectedJumps] of [
    ['cannon',2,3,0],['lightning',2,2,1],['lightning-lightning',3,3,2],
  ]){
    const state={...newGame(),wave:1};
    const cell=1;
    state.board[cell]={type,tier,rarity:1};
    const battle=startBattle(state,CAMPAIGN[state.wave]);
    const blockedCells=new Set([cell]);
    const tower=battle.towers[0];
    while(battle.time<5&&(battle.enemies[0]?.x??-Infinity)<tower.origin.x){
      step(battle,1/60,blockedCells);
    }
    const lead=battle.enemies[0];
    tower.aim=Math.atan2(lead.y-tower.origin.y,lead.x-tower.origin.x)+Math.PI/2;
    step(battle,0);

    const shot=battle.events.find(event=>event.kind==='shot');
    assert.equal(shot?.impact.length,expectedHits,type);
    assert.equal(shot?.chain.length,expectedJumps,type);
  }
});

test('an in-progress save from the old campaign keeps its position and maps its roster',()=>{
  const state={...newGame(),wave:10};
  const plan=CAMPAIGN[state.wave];
  const previous={hp:4,time:3,queue:[{type:'runner',at:4},{type:'shield',at:4.17}],
    enemies:[{type:'foot',progress:1.2,hp:17,maxHp:34}],towers:[]};
  const battle=restoreBattle(state,plan,previous);
  assert.equal(battle.hp,4);
  assert.equal(battle.time,3);
  const [forest,cave,venom]=stageRoster(state.wave);
  assert.deepEqual(battle.queue,[{type:cave,at:4},{type:venom,at:4+ENEMY_SPAWN_INTERVAL}]);
  assert.equal(battle.enemies[0].type,forest);
  assert.equal(battle.enemies[0].progress,1.2);
  assert.equal(battle.enemies[0].hp,ENEMIES[forest].hp/2);
});


test('the last release resumes an old boss warning as the new boss without moving the timer',()=>{
  const state={...newGame(),wave:49};
  const plan=CAMPAIGN[state.wave];
  const time=10;
  const at=time+BOSS_WARNING_SECONDS;
  const old={hp:4,time,queue:[{type:'archdemon',at}],enemies:[],towers:[],
    bossPhase:'warning',escortEscaped:false};
  const battle=restoreBattle(state,plan,old);
  assert.deepEqual(battle.queue,[{type:plan.boss,at}]);
  assert.equal(ENEMIES[plan.boss].name,'고블린 로드');
  step(battle,BOSS_WARNING_SECONDS);
  assert.equal(battle.bossPhase,'active');
  assert.equal(battle.enemies[0].type,plan.boss);
});

test('a save that finished the five-stage campaign starts the sixth stage with the same gold',()=>{
  const cleared={...newGame(),wave:49,hp:3,gold:420,outcome:'win'};
  const continued=restoreGame(cleared);
  assert.equal(continued.wave,50);
  assert.equal(continued.outcome,null);
  assert.equal(continued.hp,5);
  assert.equal(continued.gold,420);
  assert.equal(continued.checkpoint.wave,50);
  assert.equal(ENEMIES[stageRoster(continued.wave)[0]].name,'오크');
  const expanded=restoreGame({...cleared,wave:99});
  assert.equal(expanded.wave,100);
  assert.equal(expanded.outcome,null);
  assert.equal(expanded.gold,420);
  assert.equal(expanded.hp,5);
  assert.equal(expanded.checkpoint.wave,100);
  assert.equal(expanded.cardOffer.length,3);
  assert.equal(restoreGame(expanded).wave,100);
  assert.equal(restoreGame({...cleared,wave:149}).outcome,'win');
});

test('the cold resistance in the catalog also reduces cold damage in battle',()=>{
  const state=newGame();
  state.board[0]={type:'frost',tier:2,rarity:1};
  const battle=startBattle(state,{columns:[[]]});
  const [slime,blue]=stageRoster(0);
  const progress=2.65;
  const point=roadPoint(progress);
  for(const type of [slime,blue])battle.enemies.push({type,hp:ENEMIES[type].hp,progress,
    ...point,slowed:0,burning:0});
  const origin=towerPoint(0);
  battle.towers[0].aim=Math.atan2(point.y-origin.y,point.x-origin.x)+Math.PI/2;
  step(battle,.001);
  const damage=towerStats(state.board[0]).damage;
  assert.equal(battle.enemies[0].hp,ENEMIES[slime].hp-damage);
  assert.equal(battle.enemies[1].hp,ENEMIES[blue].hp-damage*.9);
});


test('new campaign wave counts, elite gates and stage 15 victory',()=>{
  const counts=[30,30,31,31,32,33,34,35,36,37];
  for(let s=10;s<15;s++)for(let w=0;w<10;w++){
    const plan=CAMPAIGN[s*STAGE_SIZE+w];
    assert.equal(plan.columns.flat().length,counts[w]+2*(s-10));
    assert.equal(plan.columns.flat().some(type=>ENEMIES[type].role==='elite'),w>=4);
  }
  const s10=finish({...newGame(),wave:99},{hp:5,done:true},CAMPAIGN.length);
  assert.equal(s10.wave,100);assert.equal(s10.outcome,null);assert.equal(s10.cardOffer.length,3);
  const final=finish({...newGame(),wave:149},{hp:5,done:true},CAMPAIGN.length);
  assert.equal(final.outcome,'win');assert.equal(final.cardOffer,null);
});


test('late campaign has stronger base monster stats while retaining early campaign and reward values',()=>{
  assert.deepEqual(stageRoster(90).map(id=>ENEMIES[id].hp),[4200,4750,4500,6300,9680]);
  const expectedHP=[[6480,7320,6960,9840,15600],[8750,9500,8125,13125,21875],[11440,12350,11960,17550,29900],[14850,15525,16200,23625,41850],[19600,20300,21000,30800,63000]];
  const expectedDefense=[[40,63,98,81,104],[81,138,52,161,184],[17,29,35,46,58],[63,69,75,127,150],[104,109,115,173,207]];
  const expectedGold=[[30,32,32,42,400],[36,38,38,50,500],[43,45,45,60,650],[52,54,54,75,800],[65,68,68,95,1200]];
  for(let i=0;i<5;i++){
    const monsters=stageRoster((10+i)*STAGE_SIZE).map(id=>ENEMIES[id]);
    assert.deepEqual(monsters.map(m=>m.hp),expectedHP[i]);
    assert.deepEqual(monsters.map(m=>m.defense),expectedDefense[i]);
    assert.deepEqual(monsters.map(m=>m.gold),expectedGold[i]);
    assert.deepEqual(monsters.map(m=>m.gateDamage),[1,1,1,2,3]);
    assert.ok(monsters.every(m=>Object.values(m.elementalResistancePct).every(r=>r<=65)));
  }
  assert.equal(ENEMIES[stageRoster(100)[4]].elementalResistancePct.flame,15);
  assert.equal(ENEMIES[stageRoster(140)[0]].elementalResistancePct.flame,65);
});
