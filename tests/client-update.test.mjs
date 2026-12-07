import assert from 'node:assert/strict';
import test from 'node:test';
import {watchGameUpdates} from '../dist/client-update.mjs?v=current';

test('the foreground page installs updates and reloads only after a safe successful save',async t=>{
  const workers=new EventTarget();
  const page=new EventTarget();
  const document=new EventTarget();
  document.hidden=false;
  let checks=0,reloads=0,saves=0,requests=0,ready=false,canSave=false;
  const registration={installing:null,update:async()=>{checks++;return registration;}};
  workers.controller={postMessage(){requests++;}};
  workers.register=async (url,options)=>{
    assert.equal(url,'./sw.js');
    assert.equal(options.updateViaCache,'none');
    return registration;
  };
  page.location={reload(){reloads++;}};
  for(const [name,value] of Object.entries({navigator:{serviceWorker:workers,onLine:true},
    document,window:page,setInterval:()=>{throw new Error('No periodic update checks');}})){
    const descriptor=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true,writable:true});
    t.after(()=>{if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name];});
  }

  const apply=watchGameUpdates(()=>ready,()=>{saves++;return canSave;});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(checks,1);
  assert.equal(requests,1);
  const reportVersion=(version,source=workers.controller)=>{
    workers.dispatchEvent(Object.assign(new Event('message'),{source,data:{type:'GAME_VERSION',version}}));
  };

  ready=true;
  reportVersion('current');
  assert.equal(apply(),false);
  reportVersion('other',{});
  assert.equal(apply(),false);
  assert.equal(saves,0);

  page.dispatchEvent(new Event('focus'));
  page.dispatchEvent(new Event('online'));
  document.hidden=true;
  document.dispatchEvent(new Event('visibilitychange'));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(checks,1);

  ready=false;
  const installing={postMessage(){requests++;}};
  const previousUpdate=registration.update;
  registration.update=async()=>{registration.installing=installing;return previousUpdate();};
  document.hidden=false;
  document.dispatchEvent(new Event('visibilitychange'));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(checks,2);
  assert.equal(requests,2);

  workers.controller=installing;
  registration.installing=null;
  workers.dispatchEvent(new Event('controllerchange'));
  assert.equal(requests,3);
  reportVersion('next');
  assert.equal(apply(),false);
  assert.equal(saves,0);

  ready=true;
  assert.equal(apply(),false);
  assert.equal(reloads,0);
  canSave=true;
  assert.equal(apply(),true);
  assert.equal(apply(),false);
  assert.equal(reloads,1);
});

test('the tower catalog uses the current PWA version for its script and styles',async()=>{
  const {readFileSync}=await import('node:fs');
  const read=name=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');
  const [,version]=read('version.js').match(/GAME_VERSION\s*=\s*'([^']+)'/);
  const html=read('towers.html');
  for(const asset of ['catalog.mjs','catalog.css','tower-art.css','art/icon-192.png']){
    assert(html.includes('./'+asset+'?v='+version),asset);
  }
});
