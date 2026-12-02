// Coordinates are measured in tile widths. The road wraps around three sides of the board.
export const MAP_SIZE=4;
export const ROAD=[
  {x:-.67,y:-.58},
  {x:4.58,y:-.58},
  {x:4.58,y:4.58},
  {x:-.67,y:4.58},
];
const segments=ROAD.slice(1).map((to,i)=>{
  const from=ROAD[i];
  return {from,to,length:Math.hypot(to.x-from.x,to.y-from.y)};
});
export const ROAD_LENGTH=segments.reduce((sum,segment)=>sum+segment.length,0);
export const towerPoint=cell=>({x:cell%MAP_SIZE+.5,y:Math.floor(cell/MAP_SIZE)+.5});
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
