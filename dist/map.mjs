// Coordinates are measured in tile widths from the top-left deployment cell.
export const MAP_SIZE=4;
export const BELT_EDGE_MARGIN=44;
export const BELT_TURN_RADIUS=20;
export const FIELD={width:576,height:464,tile:76,originX:136,originY:80};
const OFFSCREEN_LEFT=(-FIELD.originX-32)/FIELD.tile;
const SIDE_CLEARANCE=.62;
const LEFT_BELT=-SIDE_CLEARANCE;
const RIGHT_BELT=MAP_SIZE+SIDE_CLEARANCE;
export const ROAD=[
  {x:OFFSCREEN_LEFT,y:1.14},
  {x:LEFT_BELT,y:1.14},
  {x:LEFT_BELT,y:-.55},
  {x:RIGHT_BELT,y:-.55},
  {x:RIGHT_BELT,y:4.55},
  {x:LEFT_BELT,y:4.55},
  {x:LEFT_BELT,y:2.86},
  {x:OFFSCREEN_LEFT,y:2.86},
];
let roadLength=0;
const segments=ROAD.slice(1).map((to,i)=>{
  const from=ROAD[i];
  const length=Math.hypot(to.x-from.x,to.y-from.y);
  const start=roadLength;
  roadLength+=length;
  return {from,to,length,start,end:roadLength};
});
export const FLOW_LINES=Object.fromEntries(Object.entries({north:2,east:3,south:4}).map(([id,segment])=>{
  const {start,end}=segments[segment];
  return [id,{segment,start,end}];
}));

export function beltZoneSpan({progress,radius,segment=roadPoint(progress).segment}) {
  if(segment<1||segment>=segments.length-1)return null;
  const turn=BELT_TURN_RADIUS/FIELD.tile;
  const {start,end}=segments[segment];
  if(progress<start+turn||progress>end-turn)return null;
  const left=Math.max(start+turn,progress-radius);
  const right=Math.min(end-turn,progress+radius);
  return right>left?{left,right,segment}:null;
}

export const FLOW_DURATION=5;
export const flowEntries=flow=>Array.isArray(flow)?flow:flow?[flow]:[];

export function restoreFlow(flow) {
  const active=new Map();
  for(const entry of flowEntries(flow)){
    if(!entry||!Object.hasOwn(FLOW_LINES,entry.line)||!Number.isFinite(entry.remaining)||
      entry.remaining<=0||entry.remaining>FLOW_DURATION)continue;
    active.set(entry.line,{line:entry.line,remaining:entry.remaining});
  }
  return active.size?[...active.values()]:null;
}

export function moveOnBelt(progress,speed,dt,flow,rollbackMotion=0) {
  // Already protected arrivals wait in place; never teleport them to the corner.
  const reverse=Math.min(dt,Math.max(0,rollbackMotion));
  if(reverse>0&&progress>ENTRY_PROTECTION_END)progress=Math.max(ENTRY_PROTECTION_END,progress-speed*reverse);
  dt-=reverse;
  if(!flow)return progress+speed*dt;
  const entries=flowEntries(flow);
  let elapsed=0;
  while(elapsed<dt){
    let first=null;
    let until=dt;
    for(const {line,remaining} of entries){
      if(remaining<=elapsed)continue;
      until=Math.min(until,remaining);
      const segment=FLOW_LINES[line];
      if(progress<segment.end&&(!first||segment.start<first.start))first=segment;
    }
    const travel=speed*(until-elapsed);
    if(!first)progress+=travel;
    else if(progress<first.start)progress=Math.min(first.start,progress+travel);
    else progress=Math.max(first.start,progress-travel);
    elapsed=until;
  }
  return progress;
}

export const ROAD_LENGTH=roadLength;
export const ENTRY_PROTECTION_END=segments[0].length;
export const EXIT_PROTECTION_START=ROAD_LENGTH-segments.at(-1).length;
export const ENTRY_ARRIVAL_PROGRESS=ENTRY_PROTECTION_END-BELT_EDGE_MARGIN/FIELD.tile;
export const isAttackableProgress=progress=>progress>ENTRY_PROTECTION_END&&progress<EXIT_PROTECTION_START;

export function roadAngle(segment) {
  const {from,to}=segments[segment];
  return Math.atan2(to.y-from.y,to.x-from.x);
}
export const towerPoint=cell=>({x:cell%MAP_SIZE+.5,y:Math.floor(cell/MAP_SIZE)+.5});
export function towerFacing(cell) {
  const col=cell%MAP_SIZE;
  if(col===0)return -Math.PI/2;
  if(col===MAP_SIZE-1)return Math.PI/2;
  return cell>=MAP_SIZE*MAP_SIZE/2?Math.PI:0;
}
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

export function roadPoint(progress) {
  let left=Math.max(0,progress);
  for(const [segment,{from,to,length}] of segments.entries()){
    if(left<=length||segment===segments.length-1){
      const t=Math.min(1,left/length);
      return {x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t,segment};
    }
    left-=length;
  }
}
