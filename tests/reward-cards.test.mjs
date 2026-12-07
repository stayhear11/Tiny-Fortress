import assert from 'node:assert/strict';
import test from 'node:test';
import {accessSync} from 'node:fs';
import {buildTier,buildUpgrade,buyBuildUpgrade,buildPrice,buildTower,ELEMENT_TYPES,enemyDefense,enemyHealth,finish,fuseTowers,mergeRoll,newGame,restoreGame,retryGame,selectReward,salePercent,salePrice,sellTower,startBattle,step} from '../dist/engine.mjs';
import {restoreBattle,snapshotBattle} from '../dist/battle-session.mjs';
import {CARDS,cardEffects,offerEffectRows,remaining} from '../dist/reward-cards.mjs';
import {CAMPAIGN,ENEMIES,STAGE_SIZE} from '../dist/stages.mjs';

test('52 unique illustrations and exactly fourteen stage rewards',()=>{
  assert.equal(Object.keys(CARDS).length,52);
  assert.equal(new Set(Object.values(CARDS).map(card=>card.art)).size,52);
  for(const {art} of Object.values(CARDS))accessSync(new URL('../dist/'+art,import.meta.url));
  let state=newGame();
  state.board[0]={type:'arrow',tier:1,rarity:1};
  assert.deepEqual(state.cards,[]);
  assert.equal(state.cardOffer,null);
  for(let stage=1;stage<=15;stage++){
    state=finish({...state,wave:stage*STAGE_SIZE-1},{hp:5,done:true},CAMPAIGN.length);
    if(stage===15){
      assert.equal(state.outcome,'win');
      assert.equal(state.cardOffer,null);
      assert.equal(state.cards.length,14);
      break;
    }
    assert.deepEqual(state.cardOffer.map(id=>CARDS[id].type),['A','B','C']);
    const [id]=state.cardOffer;
    state=selectReward(restoreGame(JSON.parse(JSON.stringify(state))),id);
    assert.equal(state.cards.at(-1).stage,stage);
    assert.equal(selectReward(state,id),null);
  }
  assert.ok(state.shownCards.length>=27&&state.shownCards.length<=42);
  assert.equal(new Set(state.shownCards).size,state.shownCards.length);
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

test('each purchased build upgrade adds five points to previews and paid sales',()=>{
  let state={...newGame(),gold:15000};
  const arrow={type:'arrow',tier:1,rarity:1};
  const legend={type:'cannon',tier:2,rarity:4,invested:180};
  const resaleCard=Object.values(CARDS).find(card=>card.effects?.sale===15);
  const withSaleCard={cards:[{id:resaleCard.id}]};
  assert.equal(salePercent(arrow),50);
  for(let upgrades=0;upgrades<=4;upgrades++){
    const restored=restoreGame(JSON.parse(JSON.stringify(state)));
    for(const [tower,expected] of [[arrow,50+5*upgrades],[legend,100+5*upgrades]]){
      restored.board[0]=tower;
      const investment=tower.invested??100;
      const price=Math.floor(investment*expected/100);
      assert.equal(salePercent(tower,restored),expected);
      assert.equal(salePrice(tower,restored),price);
      assert.equal(sellTower(restored,0).gold-restored.gold,price);
      assert.equal(salePrice({...tower,invested:0},restored),0);
    }
    assert.equal(salePercent(arrow,{...restored,...withSaleCard}),65+5*upgrades);
    if(upgrades<4)state=buyBuildUpgrade(state);
  }
});

test('shop upgrades preserve construction grade, ancestry, price and save state',()=>{
  let state={...newGame(),gold:15000,seed:10};
  assert.equal(buildTier(state),1);
  assert.equal(buyBuildUpgrade({...state,gold:499}),null);
  assert.equal(buyBuildUpgrade({...state,cardOffer:[1]}),null);
  for(const [tier,price,cost] of [[2,500,200],[3,1000,400],[4,2000,800]]){
    assert.deepEqual(buildUpgrade(state),{tier,price});
    const previous=state;
    state=buyBuildUpgrade(state);
    assert.equal(state.gold,previous.gold-price);
    assert.equal(buildTier(restoreGame(state)),tier);
    assert.equal(buildPrice(state),cost);
    assert.equal(buildTower({...state,gold:cost-1},0),null);
    const grades=new Set();
    for(let seed=0;seed<80;seed++){
      const built=buildTower({...state,seed},0),tower=built.board[0];
      grades.add(tower.rarity);
      assert.equal(tower.tier,tier);
      assert.equal(built.gold,state.gold-cost);
      if(tier>=3){
        assert.equal(tower.materials.length,2);
        assert.ok(tower.materials.every(m=>m.tier===tier-1&&m.rarity===tier-1));
        assert.equal(tower.type,fuseTowers([tower.materials[1],tower.materials[0]],0,1)[1].type);
      }else assert.ok(ELEMENT_TYPES.includes(tower.type));
      assert.deepEqual(buildTower(restoreGame(built),1),buildTower(built,1));
    }
    assert.deepEqual(grades,new Set([tier-1,tier]));
  }
  assert.deepEqual(buildUpgrade(state),{tier:5,price:4000});
  assert.equal(buyBuildUpgrade({...state,gold:3999}),null);
  const beforeFinal=state;
  state=buyBuildUpgrade(state);
  assert.equal(state.gold,beforeFinal.gold-4000);
  assert.equal(buildPrice(state),1600);
  assert.equal(buildTier(restoreGame(state)),5);
  assert.equal(buildTower({...state,gold:1599},0),null);
  for(let seed=0;seed<500;seed++){
    const built=buildTower({...state,seed},0),tower=built.board[0];
    assert.equal(tower.tier,5);
    assert.equal(tower.rarity,mergeRoll(seed^0x7f4a7c15,state.builds)<.30?3:4);
    assert.equal(built.gold,state.gold-1600);
    assert.equal(tower.materials.length,2);
    assert.ok(tower.materials.every(m=>m.tier===4&&m.rarity===3));
    assert.equal(tower.materials.flatMap(m=>m.materials).flatMap(m=>m.materials).length,8);
    assert.deepEqual(buildTower(restoreGame(built),1),buildTower(built,1));
    assert.deepEqual(restoreGame(built).board[0],tower);
  }
  assert.equal(buildUpgrade(state),null);
  assert.equal(buyBuildUpgrade(state),null);
  const cleared=finish({...state,wave:STAGE_SIZE-1},{hp:5,done:true},CAMPAIGN.length);
  assert.equal(buildTier(retryGame({...cleared,outcome:'loss'})),5);
  assert.equal(buildTier(newGame()),1);
});
test('stage five does not unlock construction; legacy saves keep earned access',()=>{
  const state={...newGame(),wave:5*STAGE_SIZE-1,gold:600,seed:10};
  const cleared=finish(state,{hp:5,done:true},CAMPAIGN.length);
  const claimed=selectReward(cleared,cleared.cardOffer[0]);
  assert.equal(claimed.buildUnlockPending,undefined);
  assert.equal(buildTier(restoreGame(claimed)),1);
  const old={...claimed,buildUnlockPending:true};
  delete old.buildTier;
  const resumed=restoreGame(old);
  assert.equal(buildTier(resumed),2);
  assert.equal(resumed.buildUnlockPending,undefined);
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
