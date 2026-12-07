import assert from 'node:assert/strict';
import test from 'node:test';
import {canFuse,fuseTowers,fusionBlueprint,newGame,restoreGame,title,towerWeights} from '../dist/engine.mjs';
import {catalogTypes} from '../dist/towers.mjs';

const leaf=type=>({type,tier:2,rarity:1});
function merge(source,target){
  return fuseTowers([source,target],0,1)[1];
}

test('the receiving ancestry breaks physical and magic ties',()=>{
  assert.equal(title(merge(leaf('flame'),leaf('frost'))),'수차');
  assert.equal(title(merge(leaf('frost'),leaf('flame'))),'구리 증류기');
  assert.equal(title(merge(leaf('cannon'),leaf('bow'))),'톱니바퀴 투척기');
  assert.equal(title(merge(leaf('bow'),leaf('cannon'))),'공성 망치');
});

test('the full ancestry contributes on later fusions and survives a reload',()=>{
  const water=merge(merge(leaf('frost'),leaf('flame')),merge(leaf('bow'),leaf('frost')));
  assert.equal(title(water),'수압 작살기');
  const storm=merge(merge(leaf('lightning'),leaf('lightning')),merge(leaf('lightning'),leaf('flame')));
  const finalTower=merge(storm,water);
  assert.equal(title(finalTower),'낙뢰 표식기');
  assert.deepEqual(towerWeights(finalTower),[1,2,0,3,2]);
  const state=newGame();
  state.board[0]=finalTower;
  const saved=restoreGame(JSON.parse(JSON.stringify(state)));
  assert.equal(title(saved.board[0]),title(finalTower));
  assert.deepEqual(towerWeights(saved.board[0]),towerWeights(finalTower));
  assert.equal(saved.board[0].materials[0].type,'bow-water');
  assert.equal(fusionBlueprint(storm,water).types[0],finalTower.type);
});

test('legacy board and checkpoint recover counts from available historical weights',()=>{
  const state=newGame();
  state.board[0]={type:'flame-frost',tier:4,rarity:2,weights:[1,2,1,0,4]};
  state.checkpoint={board:state.board,gold:75};
  const saved=restoreGame(state);
  assert.equal(title(saved.board[0]),'구리 증류기');
  assert.deepEqual(towerWeights(saved.board[0]),[0,1,0,0,3]);
  assert.deepEqual(saved.checkpoint.board[0],saved.board[0]);
  assert.deepEqual(restoreGame(saved).board[0],saved.board[0]);
});

test('the catalog lists every reachable name for each tier',()=>{
  let layer=['bow','frost','cannon','lightning','flame'].map(leaf);
  for(let tier=3;tier<=5;tier++){
    const next=new Map();
    for(const source of layer)for(const target of layer){
      const tower=merge(source,target);
      const weights=towerWeights(tower);
      const key=tower.type+' '+weights.join(',');
      if(!next.has(key))next.set(key,tower);
    }
    layer=[...next.values()];
    assert.deepEqual([...new Set(layer.map(tower=>tower.type))].sort(),catalogTypes(tier).sort());
  }
});

test('maximum-tier fusion prunes from the least common element, favoring destination on ties',()=>{
  const cold={type:'frost-frost',tier:5,rarity:2,legacyKinds:['frost','frost','frost','frost','frost','bow','lightning','flame']};
  const fire={type:'flame-flame',tier:5,rarity:2,legacyKinds:['flame','flame','flame','flame','cannon','bow','lightning','lightning']};
  const coldResult=merge(fire,cold);
  const fireResult=merge(cold,fire);
  assert.equal(coldResult.tier,5);
  assert.equal(coldResult.type,'frost-flame');
  assert.deepEqual(coldResult.fusionKinds,['frost','frost','frost','frost','frost','flame','flame','flame']);
  assert.equal(fireResult.type,'flame-frost');
  assert.deepEqual(fireResult.fusionKinds,['flame','flame','flame','flame','flame','frost','frost','frost']);
  const state=newGame();
  state.board[0]=coldResult;
  assert.deepEqual(restoreGame(JSON.parse(JSON.stringify(state))).board[0],coldResult);
  assert.equal(merge(coldResult,fireResult).fusionKinds.length,8);
});

test('maximum-tier fusion maintains or raises the higher grade including mythic ingredients',()=>{
  const source={type:'bow-bow',tier:5,rarity:1};
  const target={type:'cannon-cannon',tier:5,rarity:4};
  for(const roll of [0,.45,.75,.94]){
    const result=fuseTowers([source,target],0,1,{roll});
    assert.equal(result[0],null);
    assert.equal(result[1].rarity,4);
  }
  assert.equal(fuseTowers([source,target],0,1,{roll:.97})[1].rarity,5);
  const mythic={...target,rarity:5};
  assert.equal(canFuse(source,mythic),true);
  assert.equal(canFuse(mythic,{...source,tier:4}),false);
  for(const roll of [0,.2,.5,.9,.999]){
    for(const [a,b] of [[source,mythic],[mythic,source],[mythic,{...source,rarity:5}]]){
      const result=fuseTowers([a,b],0,1,{roll});
      assert.equal(result[0],null);
      assert.equal(result[1].tier,5);
      assert.equal(result[1].rarity,5);
      assert.equal(result[1].fusionKinds.length,8);
      const state=newGame();
      state.board[0]=result[1];
      assert.deepEqual(restoreGame(JSON.parse(JSON.stringify(state))).board[0],result[1]);
    }
  }
});
