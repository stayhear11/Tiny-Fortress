import test from 'node:test';
import assert from 'node:assert/strict';
import {newGame,restoreGame,fuseTowers,canFuse,buildUpgrade,startBattle,step} from '../dist/engine.mjs';
import {ASCENSIONS,TOWERS} from '../dist/towers.mjs';
import {ENTRY_PROTECTION_END,roadPoint} from '../dist/map.mjs';
import {stageRoster} from '../dist/stages.mjs';
import {snapshotBattle,restoreBattle} from '../dist/battle-session.mjs';
const recipes={"ascension-sky":["bow","bow","bow","bow","bow","bow","bow","bow"],"ascension-icebolt":["frost","bow","bow","bow","bow","bow","bow","bow"],"ascension-overdrive":["cannon","bow","bow","bow","bow","bow","bow","bow"],"ascension-rail":["lightning","bow","bow","bow","bow","bow","bow","bow"],"ascension-phoenix":["flame","bow","bow","bow","bow","bow","bow","bow"],"ascension-mark":["lightning","frost","bow","bow","bow","bow","bow","bow"],"ascension-cutter":["flame","frost","bow","bow","bow","bow","bow","bow"],"ascension-execute":["flame","lightning","bow","bow","bow","bow","bow","bow"],"ascension-hydro":["frost","flame","bow","bow","bow","bow","bow","bow"],"ascension-armorbreak":["cannon","cannon","cannon","cannon","bow","bow","bow","bow"],"ascension-icefield":["cannon","cannon","cannon","frost","frost","bow","bow","bow"],"ascension-stormfall":["lightning","cannon","cannon","cannon","frost","bow","bow","bow"],"ascension-push":["flame","cannon","cannon","cannon","frost","bow","bow","bow"],"ascension-emp":["lightning","cannon","cannon","cannon","cannon","bow","bow","bow"],"ascension-lava":["flame","cannon","cannon","cannon","cannon","bow","bow","bow"],"ascension-antimatter":["flame","lightning","cannon","cannon","cannon","bow","bow","bow"],"ascension-mine":["frost","flame","cannon","cannon","cannon","bow","bow","bow"],"ascension-zero":["frost","frost","frost","frost","frost","frost","frost","frost"],"ascension-cloud":["lightning","frost","frost","frost","frost","frost","frost","frost"],"ascension-tsunami":["flame","frost","frost","frost","frost","frost","frost","frost"],"ascension-steamjet":["flame","flame","flame","flame","frost","frost","frost","frost"],"ascension-erosion":["flame","flame","lightning","lightning","lightning","lightning","frost","frost"],"ascension-armageddon":["cannon","cannon","cannon","cannon","cannon","cannon","cannon","cannon"],"ascension-genesis":["lightning","lightning","lightning","lightning","lightning","lightning","lightning","lightning"],"ascension-solar":["flame","flame","flame","flame","flame","flame","flame","flame"]};
test('25 ascensions reachable, saved and active in combat',()=>{assert.equal(Object.keys(ASCENSIONS).length,25);for(const [type,legacyKinds] of Object.entries(recipes)){const leaf={tier:5,rarity:4,type:'bow-bow',legacyKinds};const tower=fuseTowers([leaf,leaf],0,1,{evolve:true,roll:.9})[1];assert.equal(tower.type,type);assert.equal(tower.fusionKinds.length,16);assert.equal(canFuse(tower,tower),true);assert.equal(fuseTowers([leaf,leaf],0,1)[1].tier,5);const state=newGame();state.board[0]=tower;state.board[1]={tier:2,type:'lightning',rarity:4};assert.equal(restoreGame(JSON.parse(JSON.stringify(state))).board[0].type,type);const plan={columns:[[]]},enemy=stageRoster(0)[0],start=ENTRY_PROTECTION_END+.3;let battle=startBattle(state,plan),fired=false;battle.beltSpeed=0;battle.enemies=Array.from({length:9},(_,i)=>({type:enemy,progress:start+i*.22,...roadPoint(start+i*.22),hp:1e6,maxHp:1e6}));for(let i=0;i<600;i++){step(battle,1/60);if(battle.events.some(x=>x.ascension===TOWERS[type].special))fired=true;if(i===240){battle=restoreBattle(state,plan,JSON.parse(JSON.stringify(snapshotBattle(battle))));assert.ok(battle);battle.beltSpeed=0;}}assert.ok(fired,type);assert.ok(battle.enemies.every(u=>Number.isFinite(u.hp)));}assert.equal(buildUpgrade({...newGame(),buildTier:5}),null);});

test('tier six fusion keeps its tier, protects grades, and saves the pruned lineage',()=>{
  const ice={type:'ascension-zero',tier:6,rarity:4,fusionKinds:Array(16).fill('frost'),invested:2800};
  const fire={type:'ascension-solar',tier:6,rarity:3,fusionKinds:Array(16).fill('flame')};
  assert.equal(canFuse(ice,{...fire,tier:5}),false);
  assert.equal(fuseTowers([fire,ice],0,1,{evolve:true}),null);
  const [empty,fused]=fuseTowers([fire,ice],0,1,{roll:.55});
  assert.equal(empty,null);
  assert.deepEqual(fused,{...ice,invested:3200});
  const [_,reverse]=fuseTowers([ice,fire],0,1,{roll:.99});
  assert.deepEqual(reverse,{...fire,rarity:5,invested:3200});
  const state=newGame();
  state.board[0]=fused;
  state.board[1]=reverse;
  const restored=restoreGame(JSON.parse(JSON.stringify(state)));
  assert.deepEqual(restored.board.slice(0,2),[fused,reverse]);
  assert.equal(fuseTowers(restored.board,0,1)[1].rarity,5);
});
