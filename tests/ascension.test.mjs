import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,restoreGame,fuseTowers,canFuse,buildUpgrade,towerStats} from '../dist/engine.mjs';
import {ASCENSIONS} from '../dist/towers.mjs';
test('prototype evolutions preserve original fusion and saves',()=>{
 for(const [base,type] of Object.entries(ASCENSIONS)){
  const kinds=base==='cannon-plasma'?['cannon','cannon','cannon','cannon','lightning','lightning','flame','flame']:Array(8).fill(base.split('-')[0]);
  const leaf={type:base,tier:5,rarity:4,legacyKinds:kinds};
  const normal=fuseTowers([leaf,leaf],0,1,{roll:.9})[1];assert.equal(normal.tier,5);assert.equal(normal.fusionKinds.length,8);
  const evolved=fuseTowers([leaf,leaf],0,1,{evolve:true,roll:.9})[1];assert.equal(evolved.type,type);assert.equal(evolved.tier,6);assert.equal(evolved.fusionKinds.length,16);assert.equal(evolved.rarity,5);assert.equal(canFuse(evolved,evolved),false);assert.ok(Number.isFinite(towerStats(evolved).damage));
  const state=newGame();state.board[0]=evolved;assert.deepEqual(restoreGame(JSON.parse(JSON.stringify(state))).board[0],evolved);
 }assert.equal(buildUpgrade({...newGame(),buildTier:5}),null);
});
