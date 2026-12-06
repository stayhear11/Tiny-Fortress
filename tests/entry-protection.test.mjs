import assert from 'node:assert/strict';
import test from 'node:test';
import {enemyDefense,fuseTowers,newGame,restoreGame,startBattle,step,towerStats} from '../dist/engine.mjs';
import {ENTRY_PROTECTION_END,EXIT_PROTECTION_START,ROAD,ROAD_LENGTH,roadPoint,isAttackableProgress} from '../dist/map.mjs';
import {stageRoster} from '../dist/stages.mjs';

const slime=stageRoster(0)[0];
const unit=progress=>({
  type:slime,progress,...roadPoint(progress),hp:100,maxHp:100,slowed:0,burning:0,burnDps:0,
});
const stageBattle=(type,tier=type==='arrow'?1:2,cards=[])=>{
  const state=newGame();
  state.cards=cards;
  state.board[4]={type,tier,rarity:1};
  return startBattle(state,{columns:[[]]});
};
const aimAt=(tower,enemy)=>{
  tower.aim=Math.atan2(enemy.y-tower.origin.y,enemy.x-tower.origin.x)+Math.PI/2;
};

test('the first bend is the boundary for targeting and old status effects cannot hurt entrants',()=>{
  const battle=stageBattle('arrow');
  const entrant=unit(ENTRY_PROTECTION_END-.05);
  entrant.burning=1;
  entrant.burnDps=500;
  entrant.slowed=1;
  entrant.slowFactor=.5;
  battle.enemies=[entrant];
  aimAt(battle.towers[0],entrant);

  assert.equal(isAttackableProgress(ENTRY_PROTECTION_END),false);
  step(battle,.01);
  assert.equal(battle.events.length,0);
  assert.equal(entrant.hp,100);
  assert.equal(entrant.burning,0);
  assert.equal(entrant.slowed,0);
  step(battle,.04);
  assert.ok(isAttackableProgress(entrant.progress));
  assert.ok(battle.events.some(event=>event.kind==='shot'));
  assert.ok(entrant.hp<100);
});

test('area attacks, piercing shots and chain lightning ignore enemies in the protected segment',()=>{
  for(const type of ['bow','cannon','frost','flame','lightning']){
    const battle=stageBattle(type);
    const entrant=unit(ENTRY_PROTECTION_END-.04);
    const target=unit(ENTRY_PROTECTION_END+.04);
    battle.enemies=[entrant,target];
    aimAt(battle.towers[0],target);

    step(battle,0);
    assert.ok(target.hp<100,type);
    assert.equal(entrant.hp,100,type);
    assert.equal(entrant.slowed,0,type);
    assert.equal(entrant.burning,0,type);
    assert.equal(battle.events[0].impact.length,1,type);
    assert.equal(battle.events[0].chain.length,0,type);
  }
});

test('attacks stop at the last bend, before enemies reach the gate',()=>{
  const corner=roadPoint(EXIT_PROTECTION_START);
  assert.ok(Math.hypot(corner.x-ROAD.at(-2).x,corner.y-ROAD.at(-2).y)<1e-9);
  assert.equal(isAttackableProgress(EXIT_PROTECTION_START-.04),true);
  assert.equal(isAttackableProgress(EXIT_PROTECTION_START),false);
  for(const type of ['bow','cannon','frost','flame','lightning']){
    const battle=stageBattle(type);
    const target=unit(EXIT_PROTECTION_START-.04);
    const protectedEnemy=unit(EXIT_PROTECTION_START+.04);
    battle.towers[0].origin={x:.5,y:corner.y};
    battle.enemies=[protectedEnemy,target];
    aimAt(battle.towers[0],target);
    step(battle,0);
    assert.ok(target.hp<100,type);
    assert.equal(protectedEnemy.hp,100,type);
    assert.equal(battle.events[0].impact.length,1,type);
  }
});

test('burning and delayed lightning cannot finish an enemy after the last bend',()=>{
  const battle=stageBattle('flame');
  const enemy={...unit(EXIT_PROTECTION_START-.02),hp:5,burning:1,burnDps:500};
  battle.enemies=[enemy];
  battle.storms=[{reaction:'storm',...roadPoint(EXIT_PROTECTION_START+.02),at:0,damage:50,radius:1,elements:['lightning']}];
  assert.equal(step(battle,.05),0);
  assert.ok(enemy.progress>EXIT_PROTECTION_START);
  assert.equal(enemy.hp,5);
  assert.equal(enemy.burning,0);
  assert.deepEqual(battle.events[0].impact,[]);
  enemy.progress=ROAD_LENGTH-.02;
  assert.equal(step(battle,.05),0);
  assert.equal(battle.hp,4);
});

test('the second tier adds at most .12 tiles over a same-grade arrow tower',()=>{
  for(const rarity of [1,2,3,4,5]){
    const arrow=towerStats({type:'arrow',tier:1,rarity}).range;
    for(const type of ['bow','cannon','frost','flame','lightning']){
      const range=towerStats({type,tier:2,rarity}).range;
      assert.ok(range>arrow&&range-arrow<=.1200000001,type);
    }
  }
});

test('magic primary towers have shorter range than physical primaries at every matching tier and grade',()=>{
  for(const rarity of [1,2,3,4,5]){
    for(const tier of [2,3,4,5]){
      const range=type=>towerStats({type:tier===2?type:type+'-lightning',tier,rarity}).range;
      for(const type of ['frost','flame','lightning']){
        assert.ok(range(type)<range('bow'));
        assert.ok(range(type)<range('cannon'));
      }
    }
  }
});

test('pure lightning increases its chain count and jump distance as it gains lightning materials',()=>{
  const lead=(ROAD[3].x+ROAD[2].x)/2;
  const start=ENTRY_PROTECTION_END+(ROAD[1].y-ROAD[2].y);
  const progress=start+lead-ROAD[2].x;
  for(const [tier,limit,range] of [[2,2,.942],[3,3,1.25],[4,4,1.60],[5,5,1.93]]){
    const type=tier===2?'lightning':'lightning-lightning';
    const battle=stageBattle(type,tier);
    const tower=battle.towers[0];
    const stats=towerStats(tower);
    assert.equal(stats.chainLimit,limit);
    assert.ok(Math.abs(stats.chainRange-range)<1e-9);
    assert.equal(towerStats(tower,{chain:1}).chainLimit,tier===2?2:limit+1);
    battle.enemies=Array.from({length:6},(_,i)=>unit(progress-i*.4));
    tower.origin={x:lead,y:.5};
    aimAt(tower,battle.enemies[0]);
    step(battle,0);
    assert.equal(battle.events[0].impact.length,limit);
  }
  const battle=stageBattle('lightning');
  const tower=battle.towers[0];
  battle.enemies=[unit(progress),unit(progress-.95)];
  tower.origin={x:lead,y:.5};
  aimAt(tower,battle.enemies[0]);
  step(battle,0);
  assert.equal(battle.events[0].chain.length,0);
});

test('mixed towers calculate chain reach and cap from actual materials, including after reload',()=>{
  const bow={type:'bow',tier:2,rarity:1};
  const lightning={type:'lightning',tier:2,rarity:1};
  const merge=(a,b)=>fuseTowers([a,b],0,1)[1];
  const mixed=merge(bow,lightning);
  const oneLightning=merge(merge(bow,bow),mixed);
  const twoLightning=merge(mixed,mixed);
  const threeLightning=merge(merge(lightning,lightning),mixed);
  const chain=({chainMaterials,chainLimit,chainRange})=>[chainMaterials,chainLimit,chainRange];
  assert.equal(oneLightning.type,twoLightning.type);
  assert.equal(oneLightning.tier,twoLightning.tier);
  assert.deepEqual(chain(towerStats(oneLightning)),chain(towerStats(mixed)));
  assert.deepEqual(chain(towerStats(oneLightning,{chain:1})),[1,2,.942]);
  assert.deepEqual(chain(towerStats(twoLightning,{chain:1})),[2,4,1.25]);
  assert.deepEqual(chain(towerStats(threeLightning)),[3,3,1.43]);

  const campaign=newGame();
  campaign.board[0]=oneLightning;
  campaign.board[1]=threeLightning;
  const resumed=restoreGame(JSON.parse(JSON.stringify(campaign)));
  assert.deepEqual(chain(towerStats(resumed.board[0])),[1,2,.942]);
  assert.deepEqual(chain(towerStats(resumed.board[1])),[3,3,1.43]);
});


test('higher tiers multiply the existing range at each grade',()=>{
  const multipliers=[1,1,1.10,1.15,1.20];
  for(const rarity of [1,2,3,4,5]){
    for(const type of ['arrow','bow','cannon','frost','flame','lightning']){
      const range=tier=>towerStats({type:tier<3||type==='arrow'?type:type+'-'+type,tier,rarity}).range;
      for(let tier=2;tier<=5;tier++){
        const expected=(range(1)+.10*(tier-1))*multipliers[tier-1];
        assert.ok(Math.abs(range(tier)-expected)<1e-10,type);
      }
    }
  }
});

test('bow penetration reduces the effective defense of one target, including the reward bonus',()=>{
  for(const [type,tier,ignore,cards] of [['bow',2,.30,[]],['bow-bow',3,.45,[]],['bow',2,.38,[{id:10}]]]){
    const battle=stageBattle(type,tier,cards);
    const target={...unit(ENTRY_PROTECTION_END+.10),type:stageRoster(0)[3]};
    const nearby=unit(ENTRY_PROTECTION_END+.05);
    battle.enemies=[target,nearby];
    aimAt(battle.towers[0],target);
    step(battle,0);
    const defense=enemyDefense(target.type)*(1-ignore);
    assert.ok(defense>0);
    const expectedDamage=towerStats(battle.towers[0]).damage*100/(100+defense);
    assert.ok(Math.abs(target.hp-(100-expectedDamage))<1e-9,type);
    assert.equal(nearby.hp,100,type);
    assert.equal(battle.events[0].impact.length,1,type);
  }
});

test('secondary penetration reduces armor on a cannon blast without changing its targets',()=>{
  const battle=stageBattle('cannon-bow',3);
  const type=stageRoster(0)[3];
  const target={...unit(ENTRY_PROTECTION_END+.10),type};
  const nearby={...unit(ENTRY_PROTECTION_END+.05),type};
  battle.enemies=[target,nearby];
  aimAt(battle.towers[0],target);
  step(battle,0);
  step(battle,.24);
  const defense=enemyDefense(type)*.8;
  const expectedDamage=towerStats(battle.towers[0]).damage*100/(100+defense);
  assert.ok(Math.abs(target.hp-(100-expectedDamage))<1e-9);
  assert.equal(nearby.hp,target.hp);
});
