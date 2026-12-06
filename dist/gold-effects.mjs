const GROUND_TIME=1000;
const FLIGHT_TIME=420;
const LABEL_TIME=2000;

export function createGoldEffects(canvas,treasury,coinLayer,labelLayer,projectCoin) {
  let drops=[], labels=[];
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');

  function drop(event,now) {
    const coin=document.createElement('div');
    coin.className='gold-coin';
    coinLayer.append(coin);
    drops.push({coin,event,now});
  }

  function showGain(amount,now) {
    const row=document.createElement('div');
    const text=document.createElement('span');
    row.className='gold-gain';
    text.textContent='+'+amount.toLocaleString('ko-KR');
    row.append(text);
    labelLayer.append(row);
    labels.unshift({row,until:now+LABEL_TIME});
    labels.forEach(({row},index)=>{row.style.translate='0 '+(-22*index)+'px';});
  }

  function animate(now,onPickup) {
    if(drops.length){
      const board=canvas.getBoundingClientRect();
      const target=treasury.getBoundingClientRect();
      const targetX=target.left+target.width/2, targetY=target.top+target.height/2;
      const reduce=reducedMotion.matches;
      drops=drops.filter(({coin,event,now:started})=>{
        const age=now-started;
        if(age>=GROUND_TIME+FLIGHT_TIME){
          coin.remove();
          showGain(event.amount,now);
          onPickup?.(event);
          return false;
        }
        const point=projectCoin(event);
        const startX=board.left+Math.max(8,Math.min(board.width-8,point.x*board.width));
        const startY=board.top+point.y*board.height;
        const flight=Math.max(0,(age-GROUND_TIME)/FLIGHT_TIME);
        const progress=reduce?0:flight*flight;
        const bounce=reduce?0:Math.max(0,1-age/260)*16*Math.abs(Math.cos(age/55));
        const arc=reduce?0:32*Math.sin(Math.PI*progress);
        const x=startX+(targetX-startX)*progress;
        const y=startY+(targetY-startY)*progress-bounce-arc;
        coin.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%) scale('+(1-.55*progress)+')';
        coin.style.opacity=String(reduce?1-flight:1);
        return true;
      });
    }
    if(labels.length)labels=labels.filter(({row,until})=>{
      if(now<until)return true;
      row.remove();
      return false;
    });
    return drops.length>0||labels.length>0;
  }

  function clear() {
    coinLayer.replaceChildren();
    labelLayer.replaceChildren();
    drops=[];
    labels=[];
  }

  return {drop,animate,clear};
}
