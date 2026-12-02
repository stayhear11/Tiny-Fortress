import assert from 'node:assert/strict';
globalThis.Image=class {constructor(){this.naturalWidth=160;}};
const {TOWER_ART,AI_TOWER_ART,towerArtMode,towerArtMarkup,drawTower,towerRecoil,towerShotOrigin}=await import('../dist/tower-art.mjs');
assert.equal(TOWER_ART.length,81);
assert.equal(TOWER_ART.filter(t=>towerArtMode(t)==='aimed').length,33);
assert.equal(TOWER_ART.filter(t=>towerArtMode(t)==='fixed').length,48);
assert.equal(Object.keys(AI_TOWER_ART).length,6);
const calls=[];
const ctx=new Proxy({}, {get:(_,method)=>(...args)=>calls.push([method,...args])});
for(const tower of TOWER_ART){
  const art=AI_TOWER_ART[tower.tier+':'+tower.type];
  const size=65+tower.tier*2;
  assert.equal(Boolean(art),tower.tier<=2);
  assert.equal(towerArtMarkup(tower).includes('tower-art--ai'),Boolean(art));
  calls.length=0;
  const recoil=towerRecoil(tower,size,0);
  drawTower(ctx,tower,100,100,size,Math.PI/2,recoil);
  const draws=calls.filter(c=>c[0]==='drawImage');
  const mode=towerArtMode(tower);
  assert.equal(calls.some(c=>c[0]==='rotate'),mode==='aimed');
  if(art){
    assert.equal(art.mode,mode);
    assert(towerArtMarkup(tower).includes('tower-art--'+art.type+'-t'+String(art.tier).padStart(2,'0')));
    assert.equal(draws[0][1].src,art.body??art.base);
    if(mode==='fixed'){
      assert.equal(draws.length,1);
      assert.equal(recoil,0);
      assert(!calls.some(c=>c[0]==='translate'));
      assert.deepEqual(towerShotOrigin(tower,100,100,size,Math.PI,5),{x:100,y:100});
    }else{
      assert.equal(draws.length,2);
      assert.equal(draws[1][1].src,art.head);
      assert.deepEqual(calls.find(c=>c[0]==='rotate'),['rotate',Math.PI/2]);
      assert.equal(recoil,size*art.recoil.distance);
      assert.equal(towerRecoil(tower,size,150),0);
      for(let i=0;i<360;i++){
        const a=i*Math.PI/180;
        const p=towerShotOrigin(tower,100,100,size,a,recoil);
        const [u,v]=art.muzzles[0], [px,py]=art.pivot;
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
console.log('tower art: 81 modes, 6 AI entries, 75 atlas entries, 1080 muzzle transforms and draw calls OK');
