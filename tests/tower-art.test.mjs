import assert from 'node:assert/strict';
globalThis.Image=class {constructor(){this.naturalWidth=160;}};
const {TOWER_ART,AI_TOWER_ART,towerArtMode,towerArtMarkup,drawTower,towerRecoil,towerShotOrigin}=await import('../dist/tower-art.mjs');
assert.equal(TOWER_ART.length,81);
assert.equal(TOWER_ART.filter(t=>towerArtMode(t)==='aimed').length,33);
assert.equal(TOWER_ART.filter(t=>towerArtMode(t)==='fixed').length,48);
assert.equal(Object.keys(AI_TOWER_ART).length,81);
const {TOWERS,catalogTypes}=await import('../dist/towers.mjs');
const calls=[];
const ctx=new Proxy({}, {get:(_,method)=>(...args)=>calls.push([method,...args])});
const tier3Frames=new Set(),tier4Frames=new Set(),tier5Frames=new Set();
let muzzleChecks=0;
for(const tower of TOWER_ART){
  const art=AI_TOWER_ART[tower.tier+':'+tower.type];
  const size=65+tower.tier*2;
  assert.equal(Boolean(art),tower.tier<=5);
  const markup=towerArtMarkup(tower);
  assert.equal(markup.includes('tower-art--ai'),Boolean(art));
  calls.length=0;
  const recoil=towerRecoil(tower,size,0);
  drawTower(ctx,tower,100,100,size,Math.PI/2,recoil);
  const draws=calls.filter(c=>c[0]==='drawImage');
  const mode=towerArtMode(tower);
  assert.equal(calls.some(c=>c[0]==='rotate'),mode==='aimed');
  if(art){
    assert.equal(art.mode,mode);
    assert(markup.includes('tower-art--'+art.type+'-t'+String(art.tier).padStart(2,'0')));
    assert.equal(draws[0][1].src,art.body??art.base);
    if(tower.tier>=3){
      assert.equal(art.atlasCols,5);
      assert(markup.includes('tower-art--atlas'));
      assert(markup.includes('--atlas-x:'+art.atlasCol*25+'%'));
      assert.deepEqual(draws[0].slice(2,6),[art.atlasCol*160,0,160,160]);
      (tower.tier===3?tier3Frames:tower.tier===4?tier4Frames:tier5Frames).add((art.body??art.base)+':'+art.atlasCol);
    }
    if(mode==='fixed'){
      assert.equal(draws.length,TOWERS[tower.type].reaction?2:1);
      assert.equal(recoil,0);
      assert(!calls.some(c=>c[0]==='translate'));
      assert.deepEqual(towerShotOrigin(tower,100,100,size,Math.PI,5),{x:100,y:100});
    }else{
      assert.equal(draws.length,2);
      assert.equal(draws[1][1].src,art.head);
      assert.deepEqual(calls.find(c=>c[0]==='rotate'),['rotate',Math.PI/2]);
      assert.equal(recoil,size*art.recoil.distance);
      assert.equal(towerRecoil(tower,size,150),0);
      for(let m=0;m<art.muzzles.length;m++)for(let i=0;i<360;i++){
        muzzleChecks++;
        const a=i*Math.PI/180;
        const p=towerShotOrigin(tower,100,100,size,a,recoil,m);
        const [u,v]=art.muzzles[m], [px,py]=art.pivot;
        const lx=(u-px)*size,ly=(v-py)*size+recoil;
        assert(Math.abs(p.x-100-(lx*Math.cos(a)-ly*Math.sin(a)))<1e-9);
        assert(Math.abs(p.y-100-(lx*Math.sin(a)+ly*Math.cos(a)))<1e-9);
      }
    }
  }else{
    assert.equal(draws.length,2);
    assert.equal(draws[0][1].src,'./art/tower-bases-2x.webp');
    assert.equal(draws[1][1].src,'./art/tower-heads-2x.webp');
  }
}
assert.equal(tier3Frames.size,25);
assert.equal(tier4Frames.size,25);
assert.equal(tier5Frames.size,25);
assert.equal(muzzleChecks,27720);
console.log('81 modes, 81 AI entries, 75 unique tier-3/4/5 frames and '+muzzleChecks+' muzzle transforms passed');

for(const tier of [3,4,5]){
  for(const type of catalogTypes(tier)){
    const tower={type,tier};
    const markup=towerArtMarkup(tower);
    assert.ok(markup.includes('tower-art--ai'));
    assert.equal(markup.includes('tower-fusion-core'),Boolean(TOWERS[type].reaction));
    calls.length=0;
    drawTower(ctx,tower,100,100,75,Math.PI/4);
    assert.ok(calls.some(call=>call[0]==='drawImage'));
    assert.equal(calls.some(call=>call[0]==='rotate'),towerArtMode(tower)==='aimed');
  }
}
