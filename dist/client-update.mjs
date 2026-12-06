const GAME_VERSION=new URL(import.meta.url).searchParams.get('v');

export function watchGameUpdates(canReload,save){
  const workers=navigator.serviceWorker;
  if(!workers)return ()=>{};

  let registration,updateWorker=null,readyVersion=null,requested=false,reloading=false;

  function askVersion(){
    workers.controller?.postMessage({type:'GET_GAME_VERSION'});
  }

  function check(){
    if(!registration||document.hidden||!navigator.onLine||requested)return;
    const controller=workers.controller;
    askVersion();
    if(registration.installing){
      updateWorker=registration.installing;
      return;
    }
    requested=true;
    registration.update().then(current=>{
      updateWorker=current.installing??current.waiting??null;
      if(workers.controller!==controller)askVersion();
    }).catch(()=>{}).finally(()=>{requested=false;});
  }

  workers.addEventListener('controllerchange',()=>{
    readyVersion=null;
    if(!requested&&workers.controller!==updateWorker)return;
    updateWorker=null;
    askVersion();
  });
  workers.addEventListener('message',event=>{
    if(event.source!==workers.controller||event.data?.type!=='GAME_VERSION')return;
    const {version}=event.data;
    readyVersion=typeof version==='string'&&version!==GAME_VERSION?version:null;
  });
  document.addEventListener('visibilitychange',check);


  workers.register('./sw.js',{updateViaCache:'none'}).then(value=>{
    registration=value;
    check();
  }).catch(error=>console.warn('오프라인 캐시 등록 실패',error));

  return ()=>{
    if(!readyVersion||reloading||document.hidden||!canReload()||!save())return false;
    reloading=true;
    window.location.reload();
    return true;
  };
}
