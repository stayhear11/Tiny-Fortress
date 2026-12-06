import assert from 'node:assert/strict';
import test from 'node:test';
import {accessSync} from 'node:fs';
import {buildPrice,buildTower,ELEMENT_TYPES,enemyDefense,enemyHealth,finish,fuseTowers,mergeRoll,newGame,restoreGame,retryGame,selectReward,sellTower,startBattle,step} from '../dist/engine.mjs';
import {restoreBattle,snapshotBattle} from '../dist/battle-session.mjs';
import {CARDS,cardEffects,offerEffectRows,remaining} from '../dist/reward-cards.mjs';
import {CAMPAIGN,ENEMIES,STAGE_SIZE} from '../dist/stages.mjs';

test('52 unique illustrations and exactly nine stage rewards',()=>{
  assert.equal(Object.keys(CARDS).length,52);
  assert.equal(new Set(Object.values(CARDS).map(card=>card.art)).size,52);
  for(const {art} of Object.values(CARDS))accessSync(new URL('../dist/'+art,import.meta.url));
  let state=newGame();
  state.board[0]={type:'arrow',tier:1,rarity:1};
  assert.deepEqual(state.cards,[]);
  assert.equal(state.cardOffer,null);
  for(let stage=1;stage<=10;stage++){
    state=finish({...state,wave:stage*STAGE_SIZE-1},{hp:5,done:true},CAMPAIGN.length);
    if(stage===10){
      assert.equal(state.outcome,'win');
      assert.equal(state.cardOffer,null);
      assert.equal(state.cards.length,9);
      break;
    }
    assert.deepEqual(state.cardOffer.map(id=>CARDS[id].type),['A','B','C']);
    const [id]=state.cardOffer;
    state=selectReward(restoreGame(JSON.parse(JSON.stringify(state))),id);
    assert.equal(state.cards.at(-1).stage,stage);
    assert.equal(selectReward(state,id),null);
  }
  assert.equal(state.shownCards.length,27);
});

test('armor trade-off and stage-scaled gold apply once and survive retry',()=>{
  const campaign={...newGame(),wave:50,cardOffer:[23]};
  const armored=selectReward(campaign,23);
  const effects=cardEffects(armored);
  assert.deepEqual(effects,{hp:-5,armorRate:10});
  const type=Object.keys(ENEMIES).find(key=>ENEMIES[key].defense>=10);
  assert.equal(enemyDefense(type,effects),ENEMIES[type].defense*1.1);
  assert.equal(enemyHealth(type,effects),Math.round(ENEMIES[type].hp*.95));
  const reward=selectReward({...armored,cardOffer:[52]},52);
  assert.equal(reward.gold,armored.gold+500);
  const retried=retryGame({...reward,outcome:'loss',gold:0});
  assert.equal(retried.gold,reward.gold);
  assert.equal(retried.cards.at(-1).id,52);
});

test('free construction tracks consumption and prevents free resale profit',()=>{
  let state=selectReward({...newGame(),wave:10,cardOffer:[43]},43);
  assert.equal(buildPrice(state,3),100);
  state=buildTower(state,0);
  assert.equal(remaining(state,43),1);
  state=sellTower(state,0);
  assert.equal(state.gold,newGame().gold);
  assert.equal(remaining(retryGame({...state,outcome:'loss'}),43),2);
});

test('the fifth reward unlocks saved, deterministic tier-two construction',()=>{
  const state={...newGame(),wave:5*STAGE_SIZE-1,gold:600,seed:10};
  assert.equal(buildPrice(state),100);
  assert.equal(buildTower(state,0).board[0].type,'arrow');
  const cleared=finish(state,{hp:5,done:true},CAMPAIGN.length);
  assert.equal(buildTower(cleared,0),null);
  const claimed=selectReward(cleared,cleared.cardOffer[0]);
  const resumed=restoreGame(JSON.parse(JSON.stringify(claimed)));
  assert.equal(resumed.buildUnlockPending,true);
  assert.equal(buildTower(resumed,0),null);
  delete resumed.buildUnlockPending;
  const ready={...resumed,cards:[]};
  assert.equal(buildPrice(ready),200);
  assert.equal(buildTower({...ready,gold:199},0),null);
  const built=buildTower(ready,0);
  assert.equal(built.gold,ready.gold-200);
  assert.equal(built.board[0].tier,2);
  const arrow={type:'arrow',tier:1,rarity:1};
  const roll=mergeRoll(ready.seed^0x7f4a7c15,0);
  assert.equal(built.board[0].rarity,fuseTowers([arrow,arrow],0,1,{roll})[1].rarity);
  const grades=new Set(Array.from({length:24},(_,seed)=>buildTower({...ready,seed},0).board[0].rarity));
  assert.deepEqual(grades,new Set([1,2]));
  assert.ok(ELEMENT_TYPES.includes(built.board[0].type));
  assert.equal(buildTower(built,0),null);
  assert.deepEqual(buildTower(restoreGame(built),1),buildTower(built,1));
  const retried=retryGame({...built,outcome:'loss'});
  assert.deepEqual(buildTower({...retried,cards:[]},0).board[0],built.board[0]);
});

test('temporary enemy effects persist through a reload and expire after their stage',()=>{
  const state=selectReward({...newGame(),wave:10,cardOffer:[49]},49);
  const plan=CAMPAIGN[state.wave];
  const battle=startBattle(state,plan);
  step(battle,1);
  assert.equal(remaining(battle,49),11);
  assert.equal(battle.enemies[0].maxHp,Math.round(ENEMIES[battle.enemies[0].type].hp*.75));
  const resumed=restoreBattle(state,plan,JSON.parse(JSON.stringify(snapshotBattle(battle))));
  assert.equal(remaining(resumed,49),11);
  assert.equal(resumed.enemies[0].maxHp,battle.enemies[0].maxHp);
  const after=finish({...state,wave:19},{...resumed,done:true},CAMPAIGN.length);
  assert.equal(remaining(after,49),0);
  assert.equal(Object.hasOwn(after.cardUses,49),false);
});

test('pending opening test offers are removed without blocking construction or the first clear reward',()=>{
  const saved={...newGame(),cardOffer:[12,23,52],shownCards:[12,23,52],openingOfferRandomized:true};
  assert.equal(selectReward(saved,52),null);
  const resumed=restoreGame(saved);
  assert.equal(resumed.cardOffer,null);
  assert.deepEqual(resumed.shownCards,[]);
  assert.equal(resumed.gold,saved.gold);
  assert.ok(buildTower(resumed,0));
  const cleared=finish({...resumed,wave:STAGE_SIZE-1},{hp:5,done:true},CAMPAIGN.length);
  assert.equal(cleared.wave,STAGE_SIZE);
  assert.equal(cleared.cardOffer.length,3);
  assert.deepEqual(restoreGame(cleared).cardOffer,cleared.cardOffer);
});

test('a claimed opening test card and its resources survive an update and retry',()=>{
  const saved={...newGame(),gold:200,cards:[{id:52,stage:0,result:'+100G'}],shownCards:[12,23,52]};
  const resumed=restoreGame({...saved,checkpoint:{...saved}});
  assert.deepEqual(resumed.cards,saved.cards);
  const retried=retryGame({...resumed,outcome:'loss'});
  assert.equal(retried.cardOffer,null);
  assert.equal(retried.gold,200);
  assert.deepEqual(retried.cards,saved.cards);
});

test('every card has compact effect labels and values, with long conditions on their own line',()=>{
  for(const card of Object.values(CARDS)){
    const rows=offerEffectRows(card,3);
    assert.ok(rows.length>0,card.name);
    assert.ok(rows.every(([label,value])=>label.length&&value.length),card.name);
    if(card.effects)assert.equal(rows.length,Object.keys(card.effects).length);
  }
  assert.deepEqual(offerEffectRows(CARDS[4],0),[['첫 타격 피해','+25%','새 적에게 처음 맞힐 때']]);
  assert.deepEqual(offerEffectRows(CARDS[38],0),[['공격력','+25%','3등급 이상 포탑'],['공격력','−15%','1등급 포탑']]);
  assert.deepEqual(offerEffectRows(CARDS[48],0),[['처치 골드','2배','다음 스테이지 첫 15마리']]);
});

test('a targeted promotion applies once to the selected common tower and records its name',()=>{
  const state={...newGame(),wave:30,intermission:true,cardOffer:[8,36,42]};
  state.board[0]={type:'frost',tier:2,rarity:1};
  state.board[1]={type:'bow',tier:2,rarity:2};
  state.board[5]={type:'cannon',tier:2,rarity:1};
  for(const invalid of [undefined,1,2])assert.equal(selectReward(state,42,invalid),null);
  const next=selectReward(state,42,5);
  assert.deepEqual(next.board[5],{...state.board[5],rarity:2});
  assert.equal(next.board[0],state.board[0]);
  assert.equal(next.cardOffer,null);
  assert.equal(next.cards.at(-1).result,'대포탑 (2열 2행) 등급 상승');
  assert.equal(next.checkpoint.board[5].rarity,2);
  assert.equal(selectReward(next,42,5),null);
});

test('gate health bonuses can exceed five and survive a reload without increasing the maximum',()=>{
  const state=selectReward({...newGame(),wave:10,cardOffer:[40]},40);
  assert.equal(state.hp,8);
  assert.equal(state.maxHp,5);
  assert.equal(state.checkpoint.maxHp,5);
  const rewarded=selectReward({...state,wave:20,cardOffer:[46]},46);
  assert.equal(rewarded.hp,9);
  assert.equal(rewarded.maxHp,5);
  const oldSave={...state,maxHp:8,checkpoint:{...state.checkpoint,maxHp:8}};
  const restored=restoreGame(JSON.parse(JSON.stringify(oldSave)));
  assert.equal(restored.hp,8);
  assert.equal(restored.maxHp,5);
  assert.equal(restored.checkpoint.maxHp,5);
  const plan=CAMPAIGN[restored.wave];
  const battle=startBattle(restored,plan);
  assert.equal(restoreBattle(restored,plan,snapshotBattle(battle)).hp,8);
});
