import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import test from 'node:test';

globalThis.Image=class {constructor(){this.naturalWidth=160;}};
const {TOWER_ART,AI_TOWER_ART,towerArtMode,towerArtMarkup,drawTower,towerRecoil,towerShotOrigin}=await import('../dist/tower-art.mjs');
const {catalogTypes}=await import('../dist/towers.mjs');
const {redesignFrames,redesignAttacks,redesignEffects}=await import('../dist/tower-redesign-data.mjs');
const {drawRedesignShot,towerMotion}=await import('../dist/tower-redesign.mjs');

const calls=[];
const baseContext={globalAlpha:1};
const context=new Proxy(baseContext,{get:(target,key)=>target[key]??((...args)=>calls.push([key,...args]))});
const fileExists=path=>existsSync(new URL('../dist/'+path,new URL(import.meta.url)));

test('basic towers retain their legacy layers and rotation',()=>{
  assert.equal(TOWER_ART.length,81);
  assert.equal(Object.keys(AI_TOWER_ART).length,81);
  for(const tower of TOWER_ART.filter(entry=>entry.tier<3)){
    const legacy=AI_TOWER_ART[tower.tier+':'+tower.type];
    calls.length=0;
    drawTower(context,tower,100,100,70,Math.PI/2,towerRecoil(tower,70,0));
    const draws=calls.filter(c=>c[0]==='drawImage');
    assert.equal(draws[0][1].src,legacy.body??legacy.base);
    assert.equal(calls.some(c=>c[0]==='rotate'),legacy.mode==='aimed');
  }
});

test('all 92 redesigns share catalog assets and a stable world pivot',()=>{
  assert.equal(Object.keys(redesignFrames).length,92);
  for(const tier of [3,4,5,6]){
    const used=new Set();
    for(const type of catalogTypes(tier)){
      const tower={type,tier};
      const meta=redesignFrames[tier+':'+type];
      const key=[meta.path,meta.column,meta.row].join(':');
      assert(!used.has(key));
      used.add(key);
      assert(fileExists(meta.path));
      assert.equal(towerArtMode(tower),meta.mode);
      const markup=towerArtMarkup(tower);
      assert(markup.includes(meta.path)&&markup.includes('tower-art--redesign'));
      const recoil=towerRecoil(tower,75,0);
      assert.equal(recoil,meta.mode==='aimed'?75*.025:0);
      for(let n=0;n<8;n++){
        const angle=n*Math.PI/4;
        calls.length=0;
        drawTower(context,tower,100,100,75,angle,recoil);
        const draws=calls.filter(call=>call[0]==='drawImage');
        const base=draws[0],head=draws[1];
        assert(base[1].src.endsWith(meta.path.slice(1)));
        assert.deepEqual(base.slice(2,8),[meta.column*160,meta.row*160,160,160,62.5,62.5]);
        assert.deepEqual(head.slice(2,6),[meta.column*160,meta.layerRow*160,160,160]);
        assert.equal(calls.some(call=>call[0]==='rotate'),meta.mode==='aimed');
        const origin=towerShotOrigin(tower,100,100,75,angle,recoil);
        assert(Number.isFinite(origin.x)&&Number.isFinite(origin.y));
        if(meta.mode==='aimed'){
          assert.deepEqual(calls.find(call=>call[0]==='translate'),['translate',100,100]);
          const distance=(meta.muzzle[1]-.5)*75+recoil;
          assert(Math.abs(origin.x-100+distance*Math.sin(angle))<1e-8);
          assert(Math.abs(origin.y-100-distance*Math.cos(angle))<1e-8);
        }else assert.deepEqual(origin,{x:100,y:100});
      }
    }
  }
});

test('new attack assets distinguish the final disc and keep storm effects on the impact event',()=>{
  const from={x:10,y:10};
  const event={type:'bow-cannon',x:30,y:40};
  for(const finisher of [false,true]){
    calls.length=0;
    assert(drawRedesignShot(context,{...event,finisher},from,p=>p,90));
    const effect=redesignEffects[finisher?'finisher-disc':'disc'];
    const [,x,y,w,h]=effect;
    assert.deepEqual(calls.find(call=>call[0]==='drawImage').slice(2,6),[x,y,w,h]);
  }
  assert.equal(drawRedesignShot(context,{type:'cannon-storm',reaction:'storm'},from,p=>p,0),false);
  assert.equal(towerMotion({volley:{start:1}},.75,.5,Infinity).winding,.5);
  for(const attack of Object.values(redesignAttacks)){
    for(const key of Object.values(attack)){
      if(key)assert(fileExists(redesignEffects[key][0]));
    }
  }
});
