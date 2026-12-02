// Coordinates are measured in tile widths from the top-left deployment cell.
export const MAP_SIZE=4;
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
const segments=ROAD.slice(1).map((to,i)=>{
  const from=ROAD[i];
  return {from,to,length:Math.hypot(to.x-from.x,to.y-from.y)};
});
export const ROAD_LENGTH=segments.reduce((sum,segment)=>sum+segment.length,0);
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
