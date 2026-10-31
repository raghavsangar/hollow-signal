import { LIGHTHOUSE, clamp, distance } from './geography.js';

const corners=[{x:-10,z:-11},{x:10,z:-11},{x:10,z:11},{x:-10,z:11}];
export const TOWER_FLIGHTS=Array.from({length:8},(_,i)=>{
  const start=corners[i%4],end=corners[(i+1)%4],length=distance(start,end);
  const dx=(end.x-start.x)/length,dz=(end.z-start.z)/length;
  return {a:{x:start.x+dx*1.5,z:start.z+dz*1.5},b:{x:end.x-dx*1.5,z:end.z-dz*1.5},
    start,end,y0:i*5,y1:(i+1)*5,width:3.2};
});
export const TOWER_LANDINGS=Array.from({length:9},(_,i)=>({...corners[i%4],y:i*5,w:3.8,d:3.8}));
export const TOWER_DECK=[{x:1.8,z:0,w:20,d:25.6},{x:-10,z:-11,w:3.8,d:3.6},{x:-10,z:11,w:3.8,d:3.6}];
export const ROOM_WALLS=[
  {x:-7,z:1,w:.35,d:12},{x:7,z:1,w:.35,d:12},{x:0,z:7,w:14,d:.35},
  {x:-4.2,z:-5,w:5.6,d:.35},{x:4.2,z:-5,w:5.6,d:.35},
];
export const ROOM_DOOR={x:1.2,z:-3.65,w:.26,d:2.7};
const world=(p,y)=>({x:LIGHTHOUSE.x+p.x,z:LIGHTHOUSE.z+p.z,y});
export const TOWER_PATH=[world({x:-10,z:-12},0),world(corners[0],0)];
for(const f of TOWER_FLIGHTS)TOWER_PATH.push(world(f.a,f.y0),world(f.b,f.y1),world(f.end,f.y1));
export const TOWER_LENGTHS=[0];
for(let i=1;i<TOWER_PATH.length;i++)TOWER_LENGTHS.push(TOWER_LENGTHS[i-1]+
  Math.hypot(distance(TOWER_PATH[i-1],TOWER_PATH[i]),TOWER_PATH[i].y-TOWER_PATH[i-1].y));
export const TOWER_TRAVEL=TOWER_LENGTHS.at(-1);
export const TOWER_ENTRY={x:LIGHTHOUSE.x-10,z:LIGHTHOUSE.z-14};
export const LOOKOUT={x:LIGHTHOUSE.x,z:LIGHTHOUSE.z-10.5};
export const CORRIDOR_PATH=[{x:LIGHTHOUSE.x-10,z:LIGHTHOUSE.z-10.5},LOOKOUT];
export const LANTERN_HEIGHT=46;
export const LANTERN_ENTRY={x:LIGHTHOUSE.x+10,z:LIGHTHOUSE.z-11};
export const LANTERN_STAIR={a:{x:10,z:-9.5},b:{x:10,z:8},y0:40,y1:LANTERN_HEIGHT,width:2.6};
export const LANTERN_DECK=[{x:0,z:0,w:14,d:14},{x:4.7,z:8,w:13.8,d:3},{x:10,z:8,w:3.2,d:3.2}];
export const LANTERN_LENS={x:LIGHTHOUSE.x,z:LIGHTHOUSE.z,y:LANTERN_HEIGHT+2.25};
export const LANTERN_WHEEL={x:LIGHTHOUSE.x+3.1,z:LIGHTHOUSE.z+1.7};
export const LANTERN_WALLS=[
  {x:-6,z:0,w:.25,d:12},{x:6,z:0,w:.25,d:12},{x:0,z:-6,w:12,d:.25},
  {x:-3.6,z:6,w:4.8,d:.25},{x:3.6,z:6,w:4.8,d:.25},
];
export function onLanternDeck(p,radius=.34){
  const x=p.x-LIGHTHOUSE.x,z=p.z-LIGHTHOUSE.z;
  return [-radius,radius].every(dx=>[-radius,radius].every(dz=>
    LANTERN_DECK.some(b=>Math.abs(x+dx-b.x)<=b.w/2&&Math.abs(z+dz-b.z)<=b.d/2)));
}
export function lanternStairHeight(p,radius=.34){
  const f=LANTERN_STAIR,x=p.x-LIGHTHOUSE.x,z=p.z-LIGHTHOUSE.z;
  if(Math.abs(x-f.a.x)>f.width/2-radius||z<Math.min(f.a.z,f.b.z)||z>Math.max(f.a.z,f.b.z))return null;
  return f.y0+(z-f.a.z)/(f.b.z-f.a.z)*(f.y1-f.y0);
}
export function lanternSurface(p,currentY,radius=.34){
  const stair=lanternStairHeight(p,radius);
  if(stair!==null&&Math.abs(stair-currentY)<.3)return stair;
  if(Math.abs(currentY-LANTERN_HEIGHT)<.3&&onLanternDeck(p,radius))return LANTERN_HEIGHT;
  return null;
}
export function insideTower(p) {
  return Math.abs(p.x-LIGHTHOUSE.x)<11.8&&Math.abs(p.z-LIGHTHOUSE.z)<12.2;
}
export function onTowerDeck(p,radius=.34) {
  const x=p.x-LIGHTHOUSE.x,z=p.z-LIGHTHOUSE.z;
  return [-radius,radius].every(dx=>[-radius,radius].every(dz=>
    TOWER_DECK.some(b=>Math.abs(x+dx-b.x)<=b.w/2&&Math.abs(z+dz-b.z)<=b.d/2)));
}
export function insideWatchRoom(p) {
  return Math.abs(p.x-LIGHTHOUSE.x)<6.8&&p.z>LIGHTHOUSE.z-4.8&&p.z<LIGHTHOUSE.z+6.8;
}
export function towerSurface(p,currentY,radius=.34) {
  const x=p.x-LIGHTHOUSE.x,z=p.z-LIGHTHOUSE.z,ys=[],ramps=[];
  for(const f of TOWER_FLIGHTS){
    const dx=f.b.x-f.a.x,dz=f.b.z-f.a.z,length=Math.hypot(dx,dz);
    const t=((x-f.a.x)*dx+(z-f.a.z)*dz)/(length*length);
    const side=Math.abs((x-f.a.x)*dz-(z-f.a.z)*dx)/length;
    if(t>=0&&t<=1&&side<=f.width/2-radius)ramps.push(f.y0+t*(f.y1-f.y0));
  }
  const ramp=ramps.filter(y=>Math.abs(y-currentY)<.3).sort((a,b)=>Math.abs(a-currentY)-Math.abs(b-currentY))[0];
  if(ramp!==undefined)return ramp;
  for(const landing of TOWER_LANDINGS)
    if(Math.abs(x-landing.x)<=landing.w/2-radius&&Math.abs(z-landing.z)<=landing.d/2-radius)ys.push(landing.y);
  if(onTowerDeck(p,radius))ys.push(LIGHTHOUSE.height);
  return ys.filter(y=>Math.abs(y-currentY)<.3).sort((a,b)=>Math.abs(a-currentY)-Math.abs(b-currentY))[0]??null;
}
export function towerPosition(travel) {
  const d=clamp(travel,0,TOWER_TRAVEL);
  let i=1;while(i<TOWER_LENGTHS.length-1&&TOWER_LENGTHS[i]<d)i++;
  const a=TOWER_PATH[i-1],b=TOWER_PATH[i],t=(d-TOWER_LENGTHS[i-1])/(TOWER_LENGTHS[i]-TOWER_LENGTHS[i-1]||1);
  return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,towerY:a.y+(b.y-a.y)*t};
}
export function towerTravelAt(p) {
  let best=0,error=Infinity;
  for(let i=1;i<TOWER_PATH.length;i++){
    const a=TOWER_PATH[i-1],b=TOWER_PATH[i],dx=b.x-a.x,dz=b.z-a.z,dy=b.y-a.y;
    const t=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz+((p.towerY||0)-a.y)*dy)/(dx*dx+dz*dz+dy*dy||1),0,1);
    const e=Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t,(p.towerY||0)-a.y-dy*t);
    if(e<error){error=e;best=TOWER_LENGTHS[i-1]+t*(TOWER_LENGTHS[i]-TOWER_LENGTHS[i-1]);}
  }
  return best;
}
