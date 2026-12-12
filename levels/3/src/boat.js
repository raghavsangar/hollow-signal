import { ISLAND, LANTERN_MARKET, WATER_LEVEL, clamp, distance, shoreDistance, shorePoint, terrainHeight } from './geography.js';

export const BOAT_ID='passenger-launch', BOAT_SPEED=8, BOAT_DECK=WATER_LEVEL+.64;
export const HELM={x:.48,z:-1.15};
const halfBeam=1.6,halfLength=4.8,halfPier=1.24,pontoonY=WATER_LEVEL+.78;

// Local -Z is the bow, as it is for the town cars and camera.
export function boatPoint(p,x,z){
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  return {x:p.x+c*x+s*z,z:p.z-s*x+c*z};
}
function makeDock(id,name,angle,flat,rampEnd,length,side){
  const land=shorePoint(angle,8),lake=shorePoint(angle,-12);
  const d={id,name,angle,...land,yaw:Math.atan2(land.x-lake.x,land.z-lake.z),
    top:terrainHeight(land.x,land.z)+.20,flat,rampEnd,length,side,halfWidth:halfPier,pontoonY};
  d.end=boatPoint(d,0,-length);
  d.board=boatPoint(d,side*.30,-length+2.7);
  d.berth={...boatPoint(d,side*3.25,-length+2.7),yaw:d.yaw};
  d.sin=Math.sin(d.yaw);d.cos=Math.cos(d.yaw);
  d.minX=Math.min(d.x,d.end.x)-2;d.maxX=Math.max(d.x,d.end.x)+2;
  d.minZ=Math.min(d.z,d.end.z)-2;d.maxZ=Math.max(d.z,d.end.z)+2;
  return d;
}
export const BOAT_DOCKS=[
  makeDock('lantern-quay',LANTERN_MARKET.name,LANTERN_MARKET.from+(LANTERN_MARKET.to-LANTERN_MARKET.from)*.95,8.2,14.7,21.5,-1),
  // On the dry bank just east of the stream mouth, not in the streambed.
  makeDock('stream-landing','Stream Landing',-2.312,3.3,24,31,1),
  makeDock('cedar-bay','Cedar Bay Pier',.235,8.2,14.7,21.5,-1),
  makeDock('west-esplanade','West Esplanade Pier',2.588,8.2,14.7,21.5,1),
  makeDock('pine-cove','Pine Cove Pier',-0.95,4.2,17.0,25.0,-1),
];
export const ISLAND_DOCK=(()=>{
  const x=ISLAND.x-11,z=ISLAND.z,yaw=Math.PI/2,length=16,side=1;
  const d={id:'heron-isle',name:ISLAND.name,angle:0,x,z,yaw,
    top:terrainHeight(x,z)+.20,flat:3.0,rampEnd:9.5,length,side,halfWidth:halfPier,pontoonY};
  d.end=boatPoint(d,0,-length);
  d.board=boatPoint(d,side*.30,-length+2.7);
  d.berth={...boatPoint(d,side*3.25,-length+2.7),yaw:d.yaw};
  d.sin=Math.sin(d.yaw);d.cos=Math.cos(d.yaw);
  d.minX=Math.min(d.x,d.end.x)-2;d.maxX=Math.max(d.x,d.end.x)+2;
  d.minZ=Math.min(d.z,d.end.z)-2;d.maxZ=Math.max(d.z,d.end.z)+2;
  return d;
})();
export const ALL_DOCKS=[...BOAT_DOCKS,ISLAND_DOCK];
export function pierY(d,u){
  return d.top+(d.pontoonY-d.top)*clamp((u-d.flat)/(d.rampEnd-d.flat),0,1);
}
function pierCoordinates(x,z,pad=0){
  for(const d of ALL_DOCKS){
    if(x<d.minX-pad||x>d.maxX+pad||z<d.minZ-pad||z>d.maxZ+pad)continue;
    const dx=x-d.x,dz=z-d.z,u=-dx*d.sin-dz*d.cos,v=dx*d.cos-dz*d.sin;
    if(u>=-pad&&u<=d.length+pad&&Math.abs(v)<=halfPier+pad)return {d,u,v};
  }
  return null;
}
export function dockFloor(x,z,pad=0){
  const q=pierCoordinates(x,z,pad);
  return q?pierY(q.d,q.u):null;
}
export function dockWalkBlocked(p,radius){
  const q=pierCoordinates(p.x,p.z,radius);
  if(!q)return null;
  const {d,u,v}=q;
  if(u>.3&&u<d.rampEnd&&Math.abs(Math.abs(v)-(halfPier-.08))<radius+.06)return true;
  if(u>=0&&u<=d.length-radius&&Math.abs(v)<=halfPier-radius)return false;
  return null;
}

function rectangle(p,w,l){
  return {...p,w,l,c:Math.cos(p.yaw),s:Math.sin(p.yaw)};
}
const obstacles=[
  ...ALL_DOCKS.map(d=>rectangle({...boatPoint(d,0,-d.length/2),yaw:d.yaw},halfPier+.09,d.length/2+.10)),
  ...LANTERN_MARKET.boats.map(p=>rectangle({...p,yaw:p.yaw+Math.PI/2},.89,3.4)),
];
function overlaps(a,b){
  const dx=b.x-a.x,dz=b.z-a.z;
  if(Math.abs(dx)>a.l+a.w+b.l+b.w||Math.abs(dz)>a.l+a.w+b.l+b.w)return false;
  const c=Math.abs(a.c*b.c+a.s*b.s),s=Math.abs(a.s*b.c-a.c*b.s);
  return Math.abs(dx*a.c-dz*a.s)<a.w+b.w*c+b.l*s && Math.abs(dx*a.s+dz*a.c)<a.l+b.l*c+b.w*s
    && Math.abs(dx*b.c-dz*b.s)<b.w+a.w*c+a.l*s && Math.abs(dx*b.s+dz*b.c)<b.l+a.l*c+a.w*s;
}
export function boatBlocked(p){
  const shore=shoreDistance(p.x,p.z),nearIsland=distance(p,ISLAND)<ISLAND.radius+11;
  if(shore>0)return true;
  // The deep basin is unobstructed except around Heron Isle.
  if(shore< -42&&!nearIsland)return false;
  const hull=rectangle(p,halfBeam,halfLength);
  if(obstacles.some(o=>overlaps(hull,o)))return true;
  if(shore> -14||nearIsland){
    for(const z of [-halfLength,0,halfLength])for(const x of [-halfBeam,0,halfBeam]){
      const q=boatPoint(p,x,z);
      if(shoreDistance(q.x,q.z)>-2.2||terrainHeight(q.x,q.z)>WATER_LEVEL-.58)return true;
    }
  }
  return false;
}
export function createBoat(){
  const d=BOAT_DOCKS[0];
  return {id:BOAT_ID,...d.berth,speed:0,rudder:0,moored:d.id};
}
export const aboard=game=>game?.driving===BOAT_ID;
export function mooringFor(boat){
  return ALL_DOCKS.find(d=>distance(boat,d.berth)<=6.4 &&
    ((boat.x-d.x)*d.cos-(boat.z-d.z)*d.sin)*d.side>halfPier);
}
export function boatAction(game){
  if(aboard(game)){
    const d=mooringFor(game.boat);
    return d?{type:'boat-exit',label:`${Math.abs(game.boat.speed)>.45?'Stop to moor':'Moor and step ashore'} / ${d.name}`}:null;
  }
  if(game.driving||game.hiding||game.operatingLens||game.player.towerY!=null)return null;
  const d=ALL_DOCKS.find(d=>d.id===game.boat.moored&&distance(game.player,d.board)<2.2);
  return d&&dockFloor(game.player.x,game.player.z)!==null?{type:'boat-enter',label:'Board passenger launch / take the helm'}:null;
}
function atHelm(game){
  Object.assign(game.player,boatPoint(game.boat,HELM.x,HELM.z),{towerY:null,crouching:false,sprinting:false});
}
export function useBoat(game,world,blocked){
  if(game.phase!=='playing')return false;
  const b=game.boat;
  if(!aboard(game)){
    if(boatAction(game)?.type!=='boat-enter'||blocked(game.player,world))return false;
    game.driving=BOAT_ID;game.hidden=false;game.flashlight=!game.binoculars;
    Object.assign(b,{speed:0,rudder:0,moored:null});atHelm(game);
    Object.assign(game.player,{yaw:b.yaw,pitch:-.085,moving:false});
    game.events.push({type:'boat-enter'});return true;
  }
  if(Math.abs(b.speed)>.45){
    b.speed=0;game.player.moving=false;game.events.push({type:'boat-brake'});return false;
  }
  const d=mooringFor(b);
  if(!d||blocked(d.board,world)||boatBlocked(d.berth)){
    game.events.push({type:'boat-no-dock'});return false;
  }
  Object.assign(b,d.berth,{speed:0,rudder:0,moored:d.id});
  Object.assign(game.player,d.board,{yaw:d.yaw+Math.PI,pitch:0,moving:false});
  game.driving=null;game.flashlight=false;game.events.push({type:'boat-exit',dock:d.name});return true;
}
export function driveBoat(game,throttle,steer,brake,dt){
  const b=game.boat,stopping=brake||game.binoculars;
  const target=stopping?0:throttle*(throttle<0?2.4:BOAT_SPEED);
  const rate=stopping?6:throttle===0?.85:b.speed*target<0?3.5:1.9;
  b.speed+=clamp(target-b.speed,-rate*dt,rate*dt);
  b.rudder+=clamp(steer-b.rudder,-3.2*dt,3.2*dt);
  const steps=Math.max(1,Math.ceil(Math.abs(b.speed)*dt/.24));
  let travelled=0;
  for(let i=0;i<steps&&b.speed;i++){
    const ds=b.speed*dt/steps,turn=b.rudder*ds*.093,yaw=b.yaw+turn;
    const next={x:b.x-Math.sin(yaw)*ds,z:b.z-Math.cos(yaw)*ds,yaw};
    if(boatBlocked(next)){b.speed=0;break;}
    Object.assign(b,next);game.player.yaw+=turn;travelled+=Math.abs(ds);
  }
  atHelm(game);game.player.moving=travelled>.001;
  game.player.stamina=clamp(game.player.stamina+dt*13,0,100);game.driven+=travelled;
}
