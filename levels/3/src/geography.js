import { createRidge } from './ridge.js';
import { createEastCampus } from './east-campus.js';
import { createEastHighlands } from './east-highlands.js';
import { cars } from './cars.js';

export const MAP_SIZE = 1200, BOUNDARY = 598, WATER_LEVEL = 0, TERRAIN_SIZE = 1240, TERRAIN_STEP = 2;
export const LAKE_STRETCH = .95;
export const ISLAND={x:85,z:38,radius:17,peak:4.4,name:'Heron Isle'};
export const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
export const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);
const lerp = (a,b,t) => a+(b-a)*t;
const smooth = n => {const t=clamp(n,0,1);return t*t*(3-2*t);};
export function randomGenerator(seed=73191) {
  return () => {seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
export function shoreRadius(a) {return 345+Math.sin(a*3+.6)*16+Math.cos(a*5-.2)*8;}
export function shoreDistance(x,z) {
  return Math.hypot(x,z/LAKE_STRETCH)-shoreRadius(Math.atan2(z/LAKE_STRETCH,x));
}
export function shorePoint(a,offset=0) {
  const r=shoreRadius(a)+offset;return {x:Math.cos(a)*r,z:Math.sin(a)*r*LAKE_STRETCH};
}
export const LIGHTHOUSE = {...shorePoint(1.95,62),height:40,w:14,d:16};
export const KEEPER = {id:'watch-room',x:LIGHTHOUSE.x,z:LIGHTHOUSE.z+1,w:14,d:12,turn:0,
  floors:1,open:true,tower:true,elevation:40,name:'South Quay Watch Room'};
export const BINOCULAR_PICKUP={x:KEEPER.x+2.45,z:KEEPER.z-2.35};
export const SPAWN = shorePoint(1.82,11);
export const FIRE = shorePoint(-1.28,210);
export const FIRST_SIGHTING = {x:FIRE.x+5.5,z:FIRE.z+3.5};
export const KEY = {x:FIRE.x+3.4,z:FIRE.z+1.4};
export const GRID = {...shorePoint(-.80,210),w:25,d:24};
export const GRID_GATE = {x:GRID.x,z:GRID.z+12};
export const SWITCH = {x:GRID.x+7,z:GRID.z-5};
export const FEEDER_HUT={x:GRID.x-8,z:GRID.z+6,w:6,d:5};
export const WORKSHOP_KEY={x:FEEDER_HUT.x-1.6,z:FEEDER_HUT.z-.8};
export const WORKSHOP={...shorePoint(.73,113),w:10,d:8,turn:3,name:'KASAI ELECTRICAL'};
export const WORKSHOP_DOOR=localPoint(WORKSHOP,0,WORKSHOP.d/2);
export const WORKSHOP_FUSE=localPoint(WORKSHOP,-3.6,-2.5);
export const WORKSHOP_FLARES=localPoint(WORKSHOP,3.8,.3);
export const SHRINE={...shorePoint(Math.PI+.08,215),w:44,d:48};
export const SHRINE_ENTRY={x:SHRINE.x+18,z:SHRINE.z+16};
export const SHRINE_SCROLL={x:SHRINE.x-5,z:SHRINE.z+8};
export const SHRINE_POOL={x:SHRINE.x+1,z:SHRINE.z-10,w:10,d:13};
export const POOL_EDGE={x:SHRINE_POOL.x-1,z:SHRINE_POOL.z+8.4};
export const PAPER_SCROLL={x:SHRINE_POOL.x+7.7,z:SHRINE_POOL.z+5.7};
export const POND_OUTLINE=Array.from({length:48},(_,i)=>{
  const a=i/48*Math.PI*2,r=1+.045*Math.sin(a*5)+.025*Math.cos(a*3);
  return{x:Math.cos(a)*SHRINE_POOL.w/2*r,z:Math.sin(a)*SHRINE_POOL.d/2*r};
});
export const POND_ROCKS=POND_OUTLINE.filter((_,i)=>i%2===0).map((p,i)=>({
  x:SHRINE_POOL.x+p.x*1.045,z:SHRINE_POOL.z+p.z*1.045,
  radius:.65+(Math.sin(i*2.7)+1)*.12,height:.55+(Math.cos(i*3.1)+1)*.22,turn:i*2.4,
}));
export const MOON_YAW=Math.atan2(300,-1800);
export const GARGOYLES=[['EAST MARINE DRIVE',.35,3],['SOUTH QUAY',1.92,8],['WEST ESPLANADE',2.78,5]]
  .map(([name,a,initialTurn],id)=>({id,name,angle:a,...shorePoint(a,20.5),initialTurn}));
export const MOONSTONE_POINT=shorePoint(1.95,19.5);
export const CAGE={x:FIRE.x-6,z:FIRE.z+3,w:5.2,d:5.2};
export const CAGE_ROPE={x:CAGE.x-8,z:CAGE.z+5};
export const CAGE_POSTS=[[-3,-3],[3,-3],[-3,3],[3,3]].map(([x,z])=>({x:CAGE.x+x,z:CAGE.z+z}));
export const CELEBRATION_SITES=GARGOYLES.flatMap((drive,i)=>[-.04,.04].map((offset,j)=>({
  ...shorePoint(drive.angle+offset,9),drive:drive.name,delay:(i*2+j)*.85,
})));
export const SHRINE_LANTERNS=[[-17,-18],[17,-18],[-17,18],[17,18],[-3,14],[-3,2]]
  .map(([x,z])=>({x:SHRINE.x+x,z:SHRINE.z+z}));
export const FRIEND={x:LIGHTHOUSE.x+6.3,z:LIGHTHOUSE.z-10.3,towerY:40};
export const RESCUE_FLARE={...shorePoint(1.95,32),towerY:null};
export const FRIEND_NOTE={x:KEEPER.x+2.35,z:KEEPER.z-2.45};
export const FRIEND_FLARES={x:KEEPER.x+3.8,z:KEEPER.z-3.1};
export const KEEPER_MAP={x:KEEPER.x-.5,z:KEEPER.z+4.6};
export const STAIRS = {x:LIGHTHOUSE.x-10,z:LIGHTHOUSE.z-12};
export const TERRACES = [{offset:32},{offset:90},{offset:150}];
function raised(p) {return {...p,y:rawHeight(p.x,p.z)};}
export const TERRACE_ROADS = TERRACES.map(({offset},tier) => {
  if(tier>0)return Array.from({length:257},(_,i)=>raised(shorePoint(i/256*Math.PI*2,offset)));
  const pts=[];
  const ramp=(a0,a1,s0,s1)=>{
    for(let k=1;k<=16;k++){
      const t=k/16,e=.8*t+.2*smooth(t);
      pts.push(raised(shorePoint(lerp(a0,a1,t),lerp(s0,s1,e))));
    }
  };
  for(let i=0;i<=256;i++){
    const a=i/256*Math.PI*2,ang=a>Math.PI?a-Math.PI*2:a;
    if(ang>-1.505&&ang<-0.960){
      if(pts.length&&Math.atan2(pts.at(-1).z/.95,pts.at(-1).x)<=-1.505){
        ramp(-1.505+Math.PI*2,-1.312+Math.PI*2,32,90);
      }
      if(ang>=-1.312&&ang<=-1.030)pts.push(raised(shorePoint(a,90)));
      if(ang>-1.030&&pts.length&&Math.atan2(pts.at(-1).z/.95,pts.at(-1).x)<=-1.030){
        ramp(-1.030+Math.PI*2,-0.960+Math.PI*2,90,32);
      }
      continue;
    }
    pts.push(raised(shorePoint(a,32)));
  }
  return pts;
});
export const RING_ROAD = TERRACE_ROADS[0];
export const PROMENADE = Array.from({length:513},(_,i)=>shorePoint(i/512*Math.PI*2,9));
export const MARINE_STRETCHES = [[.1,.68],[1.45,2.05],[2.5,2.95],[-2.65,-2.15]];
export function marineAngle(a) {return MARINE_STRETCHES.some(([from,to])=>a>=from&&a<=to);}
export const LANTERN_MARKET=(()=>{
  const from=1.484,to=1.689,deck=1.55,point=(t,offset)=>shorePoint(lerp(from,to,t),offset);
  const shops=[
    [.065,8.1,6.5,'Citrus Wharf','fruit'],[.182,7.8,7.4,'Blue Willow','pottery'],
    [.30,8.2,6.8,'Lantern House','silk'],[.46,8.6,6.4,'Quayside Tea','tea'],
    [.59,8.4,7.2,'Plum Blossom','fruit'],[.727,8.5,6.6,'River Clay','pottery'],
    [.91,8.8,7.1,'The Last Lantern','silk'],
  ].map(([t,w,h,name,wares],i)=>({...point(t,20.8),w,d:6.8,h,name,wares,turn:2,
    counter:{x:i%2?1.05:-1.05,z:5.65,w:wares==='tea'?2.4:2.75,d:1.05}}));
  return {name:'Lantern Quay Market',from,to,deck,...point(.5,10),shops,
    path:Array.from({length:33},(_,i)=>point(i/32,10)),
    posts:Array.from({length:11},(_,i)=>point(i/10,4.35)),
    trees:[point(.383,5.6),point(.815,5.6)],
    boats:[[.07,-5,.18],[.32,-12,-.16],[.58,-5.7,.12],[.85,-9,-.26]].map(([t,s,yaw])=>({...point(t,s),yaw})),
  };
})();
export const marketArc=a=>a>=LANTERN_MARKET.from&&a<=LANTERN_MARKET.to;
const marketReach=distance(LANTERN_MARKET.path[0],LANTERN_MARKET.path.at(-1))/2+32;
export const WATERFRONT_PROPS=MARINE_STRETCHES.flatMap(([from,to],stretch)=>{
  const props=[],count=Math.ceil((to-from)*355/2.5);
  for(let i=4;i<=count;i+=9){
    const a=from+(to-from)*i/count,p=shorePoint(a,16),water=shorePoint(a,6.5);
    if(marketArc(a)||marketArc(a+.012)||Math.abs(a-.235)<.032||Math.abs(a-2.588)<.032||
      Math.abs(a-.410)<.045||Math.abs(a+2.356)<.045)continue;
    const angle=Math.atan2(water.x-p.x,water.z-p.z);
    props.push({...p,angle,kind:'bench',w:2.4,d:1,height:1.3},
      {...shorePoint(a+.012,17),angle:0,kind:'planter',w:2,d:2,height:1.4},
      {...shorePoint(a,20),angle:0,kind:'bollard',w:.24,d:.24,height:.9});
    if(i===4)props.push({...shorePoint(a-.015,19),angle,kind:stretch%2?'bicycle':'newsbox',w:1.8,d:.8,height:1.4});
  }
  return props;
});
export const HILL_ROADS = [.95,2.7,-.45,-2.65].map(a=>{
  const points=[[-60,32],[60,60]];
  for(let i=1;i<=16;i++){const t=-Math.PI/2+i/16*Math.PI;points.push([60+11*Math.cos(t),71+11*Math.sin(t)]);}
  points.push([-60,112]);
  for(let i=1;i<=16;i++){const t=-Math.PI/2+i/16*Math.PI;points.push([-60-11*Math.cos(t),123+11*Math.sin(t)]);}
  points.push([10,150]);
  const firstBend=raised(shorePoint(a+60/(345+71),90)).y,secondBend=raised(shorePoint(a-60/(345+123),138)).y;
  const controls=points.map(([u,v],i)=>{
    const p=raised(shorePoint(a+u/(345+v),v));
    if(i>0&&i<=17)p.y=firstBend;
    if(i>=18&&i<=34)p.y=secondBend;
    return {u,v,y:p.y};
  });
  const crossing=raised(shorePoint(a+28/(345+90),90));
  controls.splice(18,0,{u:28,v:90,y:crossing.y});
  const path=[];
  for(let i=1;i<controls.length;i++){
    const start=controls[i-1],end=controls[i],count=Math.ceil(Math.hypot(end.u-start.u,end.v-start.v)/3);
    for(let j=i===1?0:1;j<=count;j++){
      const t=j/count,u=lerp(start.u,end.u,t),v=lerp(start.v,end.v,t);
      path.push({...shorePoint(a+u/(345+v),v),y:lerp(start.y,end.y,t)});
    }
  }
  return path;
});
export const VALLEY_STAIRS = Array.from({length:8},(_,i)=>i===6?-1.535:i*Math.PI/4+.18).flatMap((a,i)=>
  [[32,58,60,90],[90,118,120,150]].map((offsets,tier)=>{
    const path=offsets.map((s,j)=>raised(shorePoint(a+[0,.012,.026,.013][j],s)));
    const first=distance(path[0],path[1])-9,last=distance(path[2],path[3])-9;
    path[1].y=path[2].y=lerp(path[0].y,path[3].y,first/(first+last));
    return {id:`valley-stair-${i}-${tier}`,a:path[0],b:path.at(-1),low:path[0].y,high:path.at(-1).y,width:3.6,path};
  })).filter(stair=>stair.path.slice(1).every((b,i)=>{
    const a=stair.path[i],count=Math.ceil(distance(a,b));
    return Array.from({length:count+1},(_,j)=>({x:lerp(a.x,b.x,j/count),z:lerp(a.z,b.z,j/count)}))
      .every(p=>pathDistance(p,HILL_ROADS)>10&&
        (stair.id.endsWith('-1')||distance(p,stair.path[0])<12||distance(p,stair.path.at(-1))<12||pathDistance(p,[TERRACE_ROADS[0]])>10));
  }));
export const STAIR_PATHS = VALLEY_STAIRS.map(s=>s.path);
export const VALLEY_LANDINGS=VALLEY_STAIRS.flatMap(stair=>stair.path.slice(1,-1).map((p,j)=>{
  const index=j+1,a=stair.path[index-1],b=stair.path[index+1];
  const before=distance(a,p),after=distance(p,b),inset=Math.min(2.5,before*.35,after*.35);
  const u={x:(p.x-a.x)/before,z:(p.z-a.z)/before},v={x:(b.x-p.x)/after,z:(b.z-p.z)/after};
  const entry={x:p.x-u.x*inset,z:p.z-u.z*inset},exit={x:p.x+v.x*inset,z:p.z+v.z*inset},half=stair.width/2;
  const points=[];
  for(const [center,dir]of[[entry,u],[exit,v]])for(const side of [-1,1])
    points.push({x:center.x+dir.z*half*side,z:center.z-dir.x*half*side});
  for(const x of [-1,1])for(const z of [-1,1])
    points.push({x:p.x+u.x*half*x+u.z*half*z,z:p.z+u.z*half*x-u.x*half*z});
  points.sort((a,b)=>a.x-b.x||a.z-b.z);
  const cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
  const chain=points=>{
    const hull=[];
    for(const point of points){while(hull.length>1&&cross(hull.at(-2),hull.at(-1),point)<=0)hull.pop();hull.push(point);}
    return hull.slice(0,-1);
  };
  return {id:`${stair.id}-landing-${index}`,stair:stair.id,index,...p,entry,exit,
    outline:[...chain(points),...chain(points.toReversed())]};
}));
export const VALLEY_FLIGHTS=VALLEY_STAIRS.flatMap(stair=>stair.path.slice(1).map((p,i)=>{
  const start=VALLEY_LANDINGS.find(l=>l.stair===stair.id&&l.index===i);
  const end=VALLEY_LANDINGS.find(l=>l.stair===stair.id&&l.index===i+1);
  const a=start?{...start.exit,y:start.y}:stair.path[i],b=end?{...end.entry,y:end.y}:p;
  const curb=(road,inside)=>{
    let low=0,high=1;
    for(let n=0;n<18;n++){
      const t=(low+high)/2,q={x:lerp(road.x,inside.x,t),z:lerp(road.z,inside.z,t)};
      if(pathDistance(q,[...TERRACE_ROADS,...HILL_ROADS])<6.5)low=t;else high=t;
    }
    return {x:lerp(road.x,inside.x,high),z:lerp(road.z,inside.z,high),y:road.y};
  };
  return {stair:stair.id,width:stair.width,a:start?a:curb(a,b),b:end?b:curb(b,a)};
}));
export const FOREST_PATH = [raised(shorePoint(-1.32,150)),raised(shorePoint(-1.34,180)),
  {...FIRE,y:rawHeight(FIRE.x,FIRE.z)},raised(shorePoint(-1.26,242))];
export const GRID_APPROACH=(()=>{
  const road=TERRACE_ROADS[2],x=GRID.x+8;
  const start=road.slice(1).flatMap((b,i)=>{
    const a=road[i],t=(x-a.x)/(b.x-a.x);
    return t>=0&&t<=1?[{x,z:lerp(a.z,b.z,t)}]:[];
  }).filter(p=>p.z>GRID_GATE.z).sort((a,b)=>a.z-b.z)[0];
  const length=distance(start,GRID_GATE),point=t=>({x:lerp(start.x,GRID_GATE.x,t),z:lerp(start.z,GRID_GATE.z,t)});
  let low=0,high=1;
  for(let i=0;i<18;i++){
    const t=(low+high)/2;
    if(pathDistance(point(t),[...TERRACE_ROADS,...HILL_ROADS])<6.5)low=t;else high=t;
  }
  const bottom=rawHeight(start.x,start.z),top=rawHeight(FIRE.x,FIRE.z),landing=1-4/length;
  const flight=((landing-high)*length-4*2.2)/5,path=[{...start,y:bottom},{...point(high),y:bottom}];
  let along=high*length;
  for(let i=1;i<=5;i++){
    along+=flight;const y=lerp(bottom,top,i/5);
    path.push({...point(along/length),y});
    if(i<5){along+=2.2;path.push({...point(along/length),y});}
  }
  path.push({...GRID_GATE,y:top});return path;
})();
export const GRID_ROAD = [FIRE,...Array.from({length:24},(_,i)=>shorePoint(-1.28+(i+1)/24*.4,210)),
  {x:GRID.x-24,z:GRID_APPROACH.at(-2).z},GRID_APPROACH.at(-2),GRID_GATE].map(p=>({...p,y:rawHeight(FIRE.x,FIRE.z)}));
const towerStreet=RING_ROAD.slice(1).flatMap((b,i)=>{
  const a=RING_ROAD[i],x=LIGHTHOUSE.x-10,t=(x-a.x)/(b.x-a.x);
  return t>=0&&t<=1?[{x,z:lerp(a.z,b.z,t)}]:[];
}).filter(p=>p.z<LIGHTHOUSE.z-14).sort((a,b)=>b.z-a.z)[0];
export const TOWER_APPROACH = [towerStreet,{x:LIGHTHOUSE.x-10,z:LIGHTHOUSE.z-14},STAIRS]
  .map((p,i)=>({...p,y:i?rawHeight(LIGHTHOUSE.x,LIGHTHOUSE.z):rawHeight(p.x,p.z)}));
export const ROADS = [...TERRACE_ROADS,...HILL_ROADS];
export const TRAILS = [PROMENADE,FOREST_PATH,GRID_ROAD,GRID_APPROACH,...STAIR_PATHS,TOWER_APPROACH];
export function segmentProgress(p,a,b) {
  const dx=b.x-a.x,dz=b.z-a.z;return clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
}
export function segmentDistance(p,a,b) {
  const t=segmentProgress(p,a,b);return Math.hypot(p.x-lerp(a.x,b.x,t),p.z-lerp(a.z,b.z,t));
}
export function pathDistance(point,paths=[...ROADS,...TRAILS]) {
  let d=Infinity;
  for(const path of paths)for(let i=1;i<path.length;i++)d=Math.min(d,segmentDistance(point,path[i-1],path[i]));
  return d;
}
export function localPoint(b,x,z) {
  const a=b.turn*Math.PI/2;return {x:b.x+x*Math.cos(a)+z*Math.sin(a),z:b.z-x*Math.sin(a)+z*Math.cos(a)};
}
export const BUILDINGS = (() => {
  const buildings=[],random=randomGenerator(7112);
  const names=['MORROW GROCERY','LAKE VIEW INN','SHORE PHARMACY','NORTH POST','REED CAFE','HARBOR REPAIRS',
    'STILLWATER BANK','QUAY BOOKSHOP','EAST SHORE CLINIC','CINEMA / ORPHEUM'];
  for(let tier=0;tier<3;tier++)for(let i=0;i<120;i++){
    const a=i/120*Math.PI*2+.025+tier*.018;
    if(tier===2&&Math.sin(a)<-.7)continue;
    if(tier===0&&i%2===0&&marineAngle(Math.atan2(Math.sin(a),Math.cos(a))))continue;
    const offset=TERRACES[tier].offset+(i%2?19:-18),p=shorePoint(a,offset);
    if(Math.abs(p.x)>565||Math.abs(p.z)>565||distance(p,LIGHTHOUSE)<31||distance(p,GRID)<29||
      pathDistance(p,[...HILL_ROADS,...STAIR_PATHS,FOREST_PATH,GRID_ROAD,TOWER_APPROACH])<17)continue;
    const desired=Math.atan2(i%2?-p.x:p.x,i%2?-p.z:p.z);
    const turn=(Math.round(desired/(Math.PI/2))+4)%4,shop=tier<2&&i%3===0;
    const b={id:`block-${tier}-${i}`,...p,w:12+random()*5,d:10+random()*4,turn,tier,
      floors:shop?3+(i%5===0?1:0):2+(i%3===0?1:0),open:i%11===1||i%19===3,
      shop,name:shop?names[(i+tier*3)%names.length]:`Shore residence ${tier+1}-${i+1}`,
      color:(i+tier)%8,flatRoof:shop||i%4===0};
    if([-1,1].some(x=>[-1,1].some(z=>pathDistance(localPoint(b,x*(b.w/2+2),z*(b.d/2+2)),ROADS)<6.2)))continue;
    buildings.push(b);
  }
  for(const b of buildings.filter(b=>b.open)){
    const choices=[];
    for(let side=0;side<4;side++){
      const turn=(b.turn+side)%4,w=side%2?b.d:b.w,d=side%2?b.w:b.d;
      const dx=Math.round(Math.sin(turn*Math.PI/2)),dz=Math.round(Math.cos(turn*Math.PI/2));
      for(const path of ROADS)for(let i=1;i<path.length;i++){
        const a=path[i-1],end=path[i],t=dx?(b.z-a.z)/(end.z-a.z):(b.x-a.x)/(end.x-a.x);
        if(t<0||t>1||!Number.isFinite(t))continue;
        const p={x:lerp(a.x,end.x,t),z:lerp(a.z,end.z,t)},length=(p.x-b.x)*dx+(p.z-b.z)*dz;
        if(length<d/2+6||length>85)continue;
        const door={x:b.x+dx*(d/2+1.2),z:b.z+dz*(d/2+1.2)},count=Math.ceil(distance(door,p)/.5);
        let clear=true;
        for(let j=0;j<=count&&clear;j++){
          const x=lerp(door.x,p.x,j/count),z=lerp(door.z,p.z,j/count);
          clear=!buildings.some(h=>h!==b&&Math.abs(x-h.x)<(h.turn%2?h.d:h.w)/2+1.7&&
            Math.abs(z-h.z)<(h.turn%2?h.w:h.d)/2+1.7);
        }
        if(clear)choices.push({turn,w,d,p,length});
      }
    }
    choices.sort((a,b)=>a.length-b.length);
    if(!choices.length)throw new Error(`No road-facing entrance for ${b.id}`);
    const choice=choices[0];
    Object.assign(b,{turn:choice.turn,w:choice.w,d:choice.d,frontRoad:choice.p});
  }
  // Closed infill lots cleared for shrines, temple, east stream, highland pass, Sakura Villa & expanded High School.
  return buildings.filter(b=>!['block-2-57','block-1-43','block-2-43','block-0-7','block-1-7','block-2-7','block-2-5','block-0-9','block-1-13','block-1-97','block-1-98','block-0-90','block-0-92','block-0-95','block-0-97','block-0-98','block-0-99','block-0-100','block-0-94','block-0-96','block-1-94'].includes(b.id));
})();
export const HIDDEN_HOUSE={...BUILDINGS.find(b=>b.open&&!b.shop&&b.tier===1&&b.x<0&&b.z>0),address:'17 WILLOW LANE'};
export const HOLY_WATER=localPoint(HIDDEN_HOUSE,1.5,-1.8);
export const PRIEST_NOTE=localPoint(HIDDEN_HOUSE,2.2,-1.35);
export function rawHeight(x,z) {
  const islandDist=Math.hypot(x-ISLAND.x,z-ISLAND.z);
  if(islandDist<ISLAND.radius+10){
    if(islandDist<ISLAND.radius)return lerp(.1,ISLAND.peak,smooth(1-islandDist/ISLAND.radius));
    return lerp(-24,.1,smooth(1-(islandDist-ISLAND.radius)/10));
  }
  const s=shoreDistance(x,z);
  if(s<0)return lerp(-24,.5,smooth((s+22)/22));
  if(s<12)return lerp(.5,8,smooth(s/6));
  const h=Math.max(0,s-32),a=Math.atan2(z/LAKE_STRETCH,x);
  const rise=h<=185?h:185+70*(1-Math.exp(-(h-185)/70));
  return 8+rise*.15+rise*rise*.0012+
    smooth(h/65)*(Math.sin(a*4+.7)*3+Math.sin(x*.018)*Math.cos(z*.014)*3);
}
const gradeCells=new Map();
export const RIDGE_CASTLE=createRidge(shorePoint,rawHeight);
export const EAST_CAMPUS=createEastCampus(shorePoint,rawHeight);
export const EAST_HIGHLANDS=createEastHighlands(shorePoint,rawHeight);
export const HIGH_SCHOOL=EAST_CAMPUS.school;
export const EAST_STREAM=EAST_CAMPUS.eastStream;
export const SAKURA_HOUSE=EAST_CAMPUS.sakuraHouse;
export const LAKE_CHAPEL={...shorePoint(-2.24,51),w:11,d:14,turn:0,name:'Lakeshore Chapel'};
function rayRoadHit(base,u,road,minD=4){
  const far={x:base.x+u.x*220,z:base.z+u.z*220};
  const denom=(far.x-base.x);
  for(let i=1;i<road.length;i++){
    const a=road[i-1],b=road[i];
    const den=(far.x-base.x)*(b.z-a.z)-(far.z-base.z)*(b.x-a.x);
    if(Math.abs(den)<1e-8)continue;
    const t=((a.x-base.x)*(b.z-a.z)-(a.z-base.z)*(b.x-a.x))/den;
    const s=((a.x-base.x)*(far.z-base.z)-(a.z-base.z)*(far.x-base.x))/den;
    if(t>=0&&t<=1&&s>=0&&s<=1){
      const d=t*220;if(d>=minD)return d;
    }
  }
  return null;
}
export const YOKOCHO_MARKET=(()=>{
  const base=shorePoint(2.29,32),far=shorePoint(2.29,174),len=distance(base,far);
  const u={x:(far.x-base.x)/len,z:(far.z-base.z)/len};
  const yaw=Math.atan2(-u.x,-u.z);
  const at=(d,s=0)=>({x:base.x+u.x*d+u.z*s,z:base.z+u.z*d-u.x*s});
  const d1=rayRoadHit(base,u,TERRACE_ROADS[1],20)??58;
  const d2=rayRoadHit(base,u,TERRACE_ROADS[2],d1+15)??118;
  const road0Y=rawHeight(base.x,base.z),alleyY0=road0Y+.2,alleyY1=road0Y+3.0;
  const pRoad1=at(d1),road1Y=rawHeight(pRoad1.x,pRoad1.z);
  const pRoad2=at(d2),road2Y=rawHeight(pRoad2.x,pRoad2.z);
  const mid1=(d1+7.4+d2-7.4)/2,mid1Y=lerp(road1Y,road2Y,.5);
  const topD=Math.max(d2+24,142),templeTop={...at(topD),y:rawHeight(at(topD).x,at(topD).z)};
  const shops=[];
  const shopNames=[
    ['Komorebi Tea','tea'],['Tsukimi Soba','noodles'],['Akari Paper','lanterns'],['Hana Florist','flowers'],
    ['Miso & Hearth','ramen'],['Cedar Craft','craft'],['Night Sake','sake'],['Koi Confection','sweets'],
  ];
  for(let i=0;i<4;i++)for(const side of [-1,1]){
    const d=11+i*6.4,p=at(d,side*6.3),y=lerp(alleyY0,alleyY1,(d-7)/27);
    const [name,kind]=shopNames[i*2+(side>0?1:0)];
    shops.push({...p,y,w:5.4,d:5.0,side,yaw:yaw+(side>0?Math.PI/2:-Math.PI/2),name,kind});
  }
  const stalls=[];
  const stallNames=[
    ['Yatai Ramen','ramen',0xc94263],['Kitsune Masks','masks',0x2b7e86],['Dango Sweets','dango',0x2e4e85],
    ['Yakisoba','yakisoba',0xb63e38],['Matcha Ice','tea',0xd1942c],['Goldfish Scoop','festival',0x467963],
  ];
  for(let i=0;i<3;i++)for(const side of [-1,1]){
    const d=36.8+i*5.2,p=at(d,side*4.6),y=lerp(alleyY1,road1Y,(d-34)/(d1-7.4-34));
    const [name,kind,color]=stallNames[i*2+(side>0?1:0)];
    stalls.push({...p,y,w:4.0,d:2.4,side,yaw:yaw+(side>0?Math.PI/2:-Math.PI/2),name,kind,color});
  }
  const paths=[
    [{...at(0),y:road0Y},{...at(7),y:alleyY0},{...at(34),y:alleyY1},{...at(d1-7.4),y:road1Y},{...at(d1),y:road1Y}],
    [{...at(d1),y:road1Y},{...at(d1+7.4),y:road1Y},{...at(mid1-1.6),y:mid1Y},{...at(mid1+1.6),y:mid1Y},{...at(d2-7.4),y:road2Y},{...at(d2),y:road2Y}],
    [{...at(d2),y:road2Y},{...at(d2+7.4),y:road2Y},{...at(topD-6),y:templeTop.y},{...templeTop}],
  ];
  const torii=[34.8,d1-8.8,mid1,topD-7.5].map(d=>({...at(d),y:rawHeight(at(d).x,at(d).z),yaw}));
  return {name:'Komorebi Yokocho',base,u,yaw,center:at(28),alleyEnd:at(34),marketEntry:at(35),templeTop,
    alleyY0,alleyY1,road1Y,d1,d2,topD,shops,stalls,torii,paths,at};
})();
export const PINE_SHRINE=(()=>{
  const base=shorePoint(-0.95,8),far=shorePoint(-0.95,128),len=distance(base,far);
  const u={x:(far.x-base.x)/len,z:(far.z-base.z)/len},yaw=Math.atan2(-u.x,-u.z);
  const at=(d,s=0)=>({x:base.x+u.x*d+u.z*s,z:base.z+u.z*d-u.x*s});
  const d0=rayRoadHit(base,u,TERRACE_ROADS[0],6)??24.0;
  const d1=rayRoadHit(base,u,TERRACE_ROADS[1],d0+20)??82.0;
  const d2=rayRoadHit(base,u,TERRACE_ROADS[2],d1+20)??142.0;
  const mid=(d0+7.2+d1-7.2)/2;
  const p0=at(0),pR0=at(d0),pR1=at(d1),pR2=at(d2,5.2),pTop=at(len);
  const y0=rawHeight(p0.x,p0.z),yR0=rawHeight(pR0.x,pR0.z),yR1=rawHeight(pR1.x,pR1.z),yR2=rawHeight(pR2.x,pR2.z),yMid=lerp(yR0,yR1,.5),yTop=rawHeight(pTop.x,pTop.z);
  const paths=[
    [{...p0,y:y0},{...at(d0-6.8),y:yR0},{...pR0,y:yR0}],
    [{...pR0,y:yR0},{...at(d0+7.2),y:yR0},{...at(mid-1.5),y:yMid},{...at(mid+1.5),y:yMid},{...at(d1-7.2),y:yR1},{...pR1,y:yR1}],
    [{...pR1,y:yR1},{...at(d1+7.2),y:yR1},{...at(len-5.5),y:yTop},{...pTop,y:yTop}],
  ];
  const topPath=[
    {...pR2,y:yR2},{...at(d2-6.8,5.2),y:yR2},{...at(len+3.0,5.2),y:yTop},{...at(len,5.2),y:yTop},{...pTop,y:yTop},
  ];
  const torii=[d0+10,mid,d1+11,len-7].map(d=>({...at(d),y:rawHeight(at(d).x,at(d).z),yaw}));
  const topTorii={...at(d2-8.2,5.2),y:rawHeight(at(d2-8.2,5.2).x,at(d2-8.2,5.2).z),yaw:yaw+Math.PI};
  return {name:'Pine Cedar Shrine',base,u,yaw,at,d0,d1,d2,len,sanctuary:{...pTop,y:yTop},torii,topTorii,paths,topPath};
})();
export const CHAPEL_STAIRS=(()=>{
  const end={x:LAKE_CHAPEL.x,z:LAKE_CHAPEL.z+7.8};
  let best=RING_ROAD[0];
  for(const p of RING_ROAD)if(p.z>end.z&&Math.abs(p.x-end.x)<Math.abs(best.x-end.x))best=p;
  const start={x:end.x,z:best.z},len=distance(start,end),curb=7.2;
  const y0=rawHeight(start.x,start.z),y1=rawHeight(LAKE_CHAPEL.x,LAKE_CHAPEL.z);
  return [{...start,y:y0},{x:end.x,z:lerp(start.z,end.z,curb/len),y:y0},{...end,y:y1}];
})();
for(const path of [...ROADS,...VALLEY_FLIGHTS.map(f=>[f.a,f.b]),FOREST_PATH,GRID_ROAD]){
  for(let i=1;i<path.length;i++){
    const start=path[i-1],end=path[i],stair=!ROADS.includes(path),flight=stair&&path!==FOREST_PATH&&path!==GRID_ROAD;
    const width=stair?3.9:5.8,blend=stair?4:12;
    const count=Math.ceil(distance(start,end)/3);
    for(let j=0;j<count;j++){
    const point=t=>{const p={x:lerp(start.x,end.x,t),z:lerp(start.z,end.z,t)};
      return {...p,y:stair||HILL_ROADS.includes(path)||path===GRID_ROAD
        ?lerp(start.y,end.y,t):rawHeight(p.x,p.z)};};
    const a=point(j/count),b=point((j+1)/count);
    const pad=width+blend,segment={a,b,width,blend,stair,flight};
    for(let x=Math.floor((Math.min(a.x,b.x)-pad)/32);x<=Math.floor((Math.max(a.x,b.x)+pad)/32);x++)
      for(let z=Math.floor((Math.min(a.z,b.z)-pad)/32);z<=Math.floor((Math.max(a.z,b.z)+pad)/32);z++){
        const key=`${x},${z}`;if(!gradeCells.has(key))gradeCells.set(key,[]);gradeCells.get(key).push(segment);
      }
    }
  }
}
export function roadGrade(x,z) {
  const p={x,z};let sum=0,total=0,influence=0,roadDistance=Infinity,stairSum=0,stairTotal=0,stairInfluence=0;
  for(const segment of gradeCells.get(`${Math.floor(x/32)},${Math.floor(z/32)}`)||[]){
    const d=segmentDistance(p,segment.a,segment.b);
    if(!segment.stair)roadDistance=Math.min(roadDistance,d);
    const weight=(1-smooth(d/(segment.width+segment.blend)))**2;
    if(weight<=0)continue;
    const y=lerp(segment.a.y,segment.b.y,segmentProgress(p,segment.a,segment.b));
    const blend=1-smooth((d-segment.width)/segment.blend);
    if(segment.stair){stairSum+=y*weight;stairTotal+=weight;stairInfluence=Math.max(stairInfluence,blend);}
    else{sum+=y*weight;total+=weight;influence=Math.max(influence,blend);}
  }
  const stairY=stairTotal?stairSum/stairTotal:rawHeight(x,z);
  let y=total?lerp(stairY,sum/total,influence):stairY,inf=Math.max(influence,stairInfluence);
  if(x>465){
    const er=EAST_HIGHLANDS.roadGrade(x,z);
    if(er.distance<roadDistance){roadDistance=er.distance;}
    if(er.distance<9.5){
      const ew=1-smooth(Math.max(0,er.distance-4.2)/5.3);
      y=lerp(y,er.y,ew);inf=Math.max(inf,ew);
    }
  }
  return {y,influence:inf,distance:roadDistance};
}
function gradedHeight(x,z) {
  const grade=roadGrade(x,z);return lerp(rawHeight(x,z),grade.y,grade.influence);
}
const padCells=new Map();
for(const b of BUILDINGS){
  b.groundY=gradedHeight(b.x,b.z);
  if(b.open){
    const street=gradedHeight(b.frontRoad.x,b.frontRoad.z);
    const rise=Math.max(.3,(distance(b,b.frontRoad)-b.d/2-7.5)*.45);
    b.groundY=clamp(b.groundY,street-rise,street+rise);
  }
  const rx=(b.turn%2?b.d:b.w)/2+9,rz=(b.turn%2?b.w:b.d)/2+9;
  for(let x=Math.floor((b.x-rx)/32);x<=Math.floor((b.x+rx)/32);x++)
    for(let z=Math.floor((b.z-rz)/32);z<=Math.floor((b.z+rz)/32);z++){
      const key=`${x},${z}`;if(!padCells.has(key))padCells.set(key,[]);padCells.get(key).push(b);
    }
}
const landingCells=new Map();
for(const landing of VALLEY_LANDINGS){
  const xs=landing.outline.map(p=>p.x),zs=landing.outline.map(p=>p.z);
  for(let x=Math.floor((Math.min(...xs)-3)/32);x<=Math.floor((Math.max(...xs)+3)/32);x++)
    for(let z=Math.floor((Math.min(...zs)-3)/32);z<=Math.floor((Math.max(...zs)+3)/32);z++){
      const key=`${x},${z}`;if(!landingCells.has(key))landingCells.set(key,[]);
      landingCells.get(key).push(landing);
    }
}
function baseHeight(x,z) {
  let value=gradedHeight(x,z);
  const pads=padCells.get(`${Math.floor(x/32)},${Math.floor(z/32)}`)||[];
  for(const b of pads){
    const w=b.turn%2?b.d:b.w,d=b.turn%2?b.w:b.d;
    if(Math.abs(x-b.x)<=w/2+2&&Math.abs(z-b.z)<=d/2+2)return b.groundY;
  }
  for(const b of pads){
    const w=b.turn%2?b.d:b.w,d=b.turn%2?b.w:b.d;
    const edge=Math.max(Math.abs(x-b.x)-w/2,Math.abs(z-b.z)-d/2)-2;
    if(edge<7)value=lerp(value,b.groundY,1-smooth(Math.max(0,edge)/7));
  }
  const grade=roadGrade(x,z);
  value=lerp(value,grade.y,grade.influence);
  const towerEdge=Math.max(Math.abs(x-LIGHTHOUSE.x)-12,Math.abs(z-LIGHTHOUSE.z)-14);
  if(towerEdge<8)value=lerp(value,rawHeight(LIGHTHOUSE.x,LIGHTHOUSE.z),
    (1-smooth(towerEdge/8))*smooth((grade.distance-5.5)/2));
  for(const [p,radius,blend,level]of[[GRID,20,14,rawHeight(FIRE.x,FIRE.z)],[FIRE,21,20,rawHeight(FIRE.x,FIRE.z)],
    [SHRINE,25,18,rawHeight(SHRINE.x,SHRINE.z)],[WORKSHOP,8,6,rawHeight(WORKSHOP.x,WORKSHOP.z)]]){
    const edge=p===SHRINE?Math.max(Math.abs(x-p.x)-p.w/2,Math.abs(z-p.z)-p.d/2):distance({x,z},p)-radius;
    if(edge<blend)value=lerp(value,level,1-smooth(Math.max(0,edge)/blend));
  }
  const parkEdge=Math.max(Math.abs(x+12.2)-10.4,Math.abs(z-365.8)-7.4);
  if(parkEdge<6)value=lerp(value,11.7,(1-smooth(Math.max(0,parkEdge)/6))*smooth((grade.distance-5)/2));
  let nearest=Infinity,stairHeight=value;
  for(const s of gradeCells.get(`${Math.floor(x/32)},${Math.floor(z/32)}`)||[]){
    if(!s.flight)continue;
    const d=segmentDistance({x,z},s.a,s.b);
    if(d<nearest){nearest=d;stairHeight=lerp(s.a.y,s.b.y,segmentProgress({x,z},s.a,s.b));}
  }
  value=lerp(value,stairHeight,(1-smooth((nearest-3.9)/3))*smooth((grade.distance-5.3)/1.2));
  for(const landing of landingCells.get(`${Math.floor(x/32)},${Math.floor(z/32)}`)||[]){
    let inside=true,edge=Infinity;
    for(let i=0;i<landing.outline.length;i++){
      const a=landing.outline[i],b=landing.outline[(i+1)%landing.outline.length];
      if((b.x-a.x)*(z-a.z)-(b.z-a.z)*(x-a.x)<0)inside=false;
      edge=Math.min(edge,segmentDistance({x,z},a,b));
    }
    if(inside)edge=0;
    value=lerp(value,landing.y,(1-smooth(edge/2))*smooth((grade.distance-5.5)/2));
  }
  // The old quay sits below Marine Drive. Ease back to the existing promenade at both ends.
  const m=LANTERN_MARKET;
  if(Math.abs(x-m.x)<marketReach&&Math.abs(z-m.z)<marketReach){
    const a=Math.atan2(z/LAKE_STRETCH,x),s=shoreDistance(x,z);
    const cut=smooth((a-m.from+.045)/.045)*smooth((m.to+.045-a)/.045)*
      smooth((s+7)/6)*(1-smooth((s-17.5)/8));
    value=lerp(value,lerp(-1.4,m.deck,smooth((s-.6)/3)),cut);
  }
  const chapelEdge=Math.max(Math.abs(x-LAKE_CHAPEL.x)-9,Math.abs(z-LAKE_CHAPEL.z)-8);
  if(chapelEdge<4)value=lerp(value,rawHeight(LAKE_CHAPEL.x,LAKE_CHAPEL.z),
    (1-smooth(chapelEdge/4))*smooth((grade.distance-5.8)/3.2));
  const yk=YOKOCHO_MARKET;
  if(Math.abs(x-yk.center.x)<55&&Math.abs(z-yk.center.z)<55){
    const dx=x-yk.base.x,dz=z-yk.base.z,along=dx*yk.u.x+dz*yk.u.z,across=Math.abs(dx*yk.u.z-dz*yk.u.x);
    if(along>6.5&&along<52&&across<12.5){
      const target=along<=34?lerp(yk.alleyY0,yk.alleyY1,smooth((along-7)/27)):lerp(yk.alleyY1,yk.road1Y,smooth((along-34)/18));
      const w=smooth((12.5-across)/3.5)*smooth((grade.distance-5.4)/1.6);
      value=lerp(value,target,w);
    }
  }
  const topDist=distance({x,z},yk.templeTop);
  if(topDist<15)value=lerp(value,yk.templeTop.y,(1-smooth(Math.max(0,topDist-9)/6))*smooth((grade.distance-5.4)/1.6));
  const pineDist=distance({x,z},PINE_SHRINE.sanctuary);
  if(pineDist<14)value=lerp(value,PINE_SHRINE.sanctuary.y,(1-smooth(Math.max(0,pineDist-8)/6))*smooth((grade.distance-5.4)/1.6));
  return EAST_HIGHLANDS.terrain(x,z,EAST_CAMPUS.terrain(x,z,RIDGE_CASTLE.terrain(x,z,value,grade.distance),grade.distance),grade.distance);
}
const shoreCars=[
  [1.84,93,cars.punto],[1.35,35,cars.civic],[.75,35,cars.supra],[.15,35,cars.golf],
  [-.25,93,cars.wrx],[-.9,93,cars.hilux],[-1.3,147,cars.gallardo],[-1.85,35,cars.miata],
  [-2.5,35,cars.mustang],[2.85,93,cars.viper],[2.35,35,cars.cruiser],
  [2.09,93,cars.golf],[1.03,35,cars.gtr],[.5,93,cars.miata],[.03,147,cars.mustang],
  [-1.57,93,cars.civic],[-2.09,93,cars.viper],[3.1,35,cars.punto],[2.52,93,cars.wrx],[1.57,93,cars.supra],
].map(([a,offset,model],i)=>{
  const p=shorePoint(a,offset),next=shorePoint(a-.01,offset);
  return {...p,id:`shore-car-${i}`,yaw:Math.atan2(p.x-next.x,p.z-next.z),speed:0,model};
});
export const CAR_SPAWNS=[...shoreCars,
  {id:'kiri-car',x:702,z:149,yaw:-Math.PI/2,speed:0,model:cars.gtr},
  {id:'vista-car',x:955,z:151,yaw:Math.PI/2,speed:0,model:cars.m4},
  {id:'canal-car',x:680,z:215,yaw:-Math.PI/2,speed:0,model:cars.cruiser},
  {id:'farm-car',x:874,z:319,yaw:Math.PI/2,speed:0,model:cars.hilux},
];
export const HOUSE_ACCESS=BUILDINGS.filter(b=>b.open).map(b=>{
  const landing={...localPoint(b,0,b.d/2+1.2),y:b.groundY};
  const door={...localPoint(b,0,b.d/2-.6),y:b.groundY},road=b.frontRoad;
  let low=0,high=1;
  for(let i=0;i<16;i++){
    const t=(low+high)/2,q={x:lerp(road.x,landing.x,t),z:lerp(road.z,landing.z,t)};
    if(pathDistance(q,ROADS)<6.5)low=t;else high=t;
  }
  const curb={x:lerp(road.x,landing.x,high),z:lerp(road.z,landing.z,high)};
  curb.y=baseHeight(curb.x,curb.z);
  return {id:`entrance-${b.id}`,building:b.id,width:2.6,
    path:[{...road,y:baseHeight(road.x,road.z)},curb,landing,door]};
});
const approachStart=TOWER_APPROACH[0],approachEnd=TOWER_APPROACH[1];
const approachCurb={x:lerp(approachStart.x,approachEnd.x,6/distance(approachStart,approachEnd)),
  z:lerp(approachStart.z,approachEnd.z,6/distance(approachStart,approachEnd))};
TOWER_APPROACH[0].y=baseHeight(approachStart.x,approachStart.z);
TOWER_APPROACH.splice(1,0,{...approachCurb,y:baseHeight(approachCurb.x,approachCurb.z)});
const gridLow=GRID_APPROACH[1].y,gridHigh=GRID_APPROACH.at(-1).y;
GRID_APPROACH[0].y=baseHeight(GRID_APPROACH[0].x,GRID_APPROACH[0].z);
const gridCurb=baseHeight(GRID_APPROACH[1].x,GRID_APPROACH[1].z);
for(const p of GRID_APPROACH.slice(1))p.y=lerp(gridCurb,gridHigh,(p.y-gridLow)/(gridHigh-gridLow));
export const SHRINE_APPROACH=(()=>{
  const start=shorePoint(3,150),end=SHRINE_ENTRY,length=distance(start,end);
  const point=d=>({x:lerp(start.x,end.x,d/length),z:lerp(start.z,end.z,d/length)});
  let curb=0;while(pathDistance(point(curb),ROADS)<6.5)curb+=.1;
  const first=point(curb),low=baseHeight(first.x,first.z),high=rawHeight(SHRINE.x,SHRINE.z);
  const path=[{...start,y:baseHeight(start.x,start.z)},{...first,y:low}],flight=(length-curb-4-5*2.4)/6;
  let d=curb;
  for(let i=1;i<=6;i++){
    d+=flight;path.push({...point(d),y:lerp(low,high,i/6)});
    if(i<6){d+=2.4;path.push({...point(d),y:lerp(low,high,i/6)});}
  }
  path.push({...end,y:high});return path;
})();
export const WORKSHOP_APPROACH=(()=>{
  const path=TERRACE_ROADS[1],z=WORKSHOP.z;
  const start=path.slice(1).flatMap((b,i)=>{
    const a=path[i],t=(z-a.z)/(b.z-a.z);
    return t>=0&&t<=1?[{x:lerp(a.x,b.x,t),z}]:[];
  }).filter(p=>p.x<WORKSHOP.x).sort((a,b)=>b.x-a.x)[0];
  const curb={x:start.x+7.5,z},porch={x:WORKSHOP_DOOR.x-1.5,z};
  return [{...start,y:baseHeight(start.x,z)},{...curb,y:baseHeight(curb.x,z)},
    {...porch,y:rawHeight(WORKSHOP.x,WORKSHOP.z)},{...WORKSHOP_DOOR,y:rawHeight(WORKSHOP.x,WORKSHOP.z)}];
})();
TRAILS.push(SHRINE_APPROACH,WORKSHOP_APPROACH,...YOKOCHO_MARKET.paths,...PINE_SHRINE.paths,PINE_SHRINE.topPath,CHAPEL_STAIRS,HIGH_SCHOOL.entryPath,SAKURA_HOUSE.stepPath);
export const ENTRANCE_PATHS=[...HOUSE_ACCESS,{id:'watchtower-front-approach',width:3.2,path:TOWER_APPROACH},
  {id:'feeder-road-approach',width:3.2,path:GRID_APPROACH,landings:true},
  {id:'shrine-approach',width:4.4,path:SHRINE_APPROACH,landings:true,rural:true},
  {id:'workshop-approach',width:2.6,path:WORKSHOP_APPROACH},
  ...YOKOCHO_MARKET.paths.map((path,i)=>({id:`yokocho-temple-${i}`,width:i===0?5.6:5.0,path,landings:i===1,rural:true})),
  ...PINE_SHRINE.paths.map((path,i)=>({id:`pine-shrine-${i}`,width:4.2,path,landings:i===1,rural:true})),
  {id:'pine-shrine-top',width:4.0,path:PINE_SHRINE.topPath,rural:true},
  {id:'chapel-approach',width:4.0,path:CHAPEL_STAIRS,rural:true}];
const entranceCells=new Map();
for(const access of ENTRANCE_PATHS)for(let i=1;i<access.path.length;i++){
  const a=access.path[i-1],b=access.path[i],pad=access.width/2+3.4;
  for(let x=Math.floor((Math.min(a.x,b.x)-pad)/16);x<=Math.floor((Math.max(a.x,b.x)+pad)/16);x++)
    for(let z=Math.floor((Math.min(a.z,b.z)-pad)/16);z<=Math.floor((Math.max(a.z,b.z)+pad)/16);z++){
      const key=`${x},${z}`;
      if(!entranceCells.has(key))entranceCells.set(key,[]);
      entranceCells.get(key).push({a,b,width:access.width});
    }
}
export function heightAt(x,z) {
  const value=baseHeight(x,z),segments=entranceCells.get(`${Math.floor(x/16)},${Math.floor(z/16)}`);
  if(!segments)return value;
  for(const b of padCells.get(`${Math.floor(x/32)},${Math.floor(z/32)}`)||[]){
    const w=b.turn%2?b.d:b.w,d=b.turn%2?b.w:b.d;
    if(Math.abs(x-b.x)<=w/2+1&&Math.abs(z-b.z)<=d/2+1)return value;
  }
  let closest=Infinity,target=value,influence=0;
  for(const {a,b,width}of segments){
    const d=segmentDistance({x,z},a,b);
    if(d>=closest)continue;
    closest=d;target=lerp(a.y,b.y,segmentProgress({x,z},a,b));
    influence=1-smooth((d-width/2-.9)/2.5);
  }
  return lerp(value,target,influence*smooth((roadGrade(x,z).distance-5.3)/1.2));
}

const terrainSamples=new Map();
function terrainVertex(x,z){
  const key=`${x},${z}`;
  if(!terrainSamples.has(key))terrainSamples.set(key,Math.fround(heightAt(x,z)));
  return terrainSamples.get(key);
}
export function terrainHeight(x,z){
  const step=TERRAIN_STEP,x0=Math.floor(x/step)*step,z0=Math.floor(z/step)*step,u=(x-x0)/step,v=(z-z0)/step;
  const a=terrainVertex(x0,z0),b=terrainVertex(x0+step,z0),c=terrainVertex(x0,z0+step),d=terrainVertex(x0+step,z0+step);
  return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
}
export const STAIR_TREADS=[];
function stairTreads(id,a,b,width,landing=false){
  const length=distance(a,b),dx=(b.x-a.x)/length,dz=(b.z-a.z)/length;
  const count=landing?1:Math.max(1,Math.ceil(Math.abs(b.y-a.y)/.14),Math.ceil(length/.25));
  for(let i=0;i<count;i++){
    const x=lerp(a.x,b.x,(i+.5)/count),z=lerp(a.z,b.z,(i+.5)/count);
    if(roadGrade(x,z).distance<5.4)continue;
    let y=-Infinity;
    for(const along of landing?[-.5,-.25,0,.25,.5]:[-.5,0,.5])for(let across=-width/2;across<=width/2+.001;across+=width/4)
      y=Math.max(y,terrainHeight(x+dx*along*length/count+dz*across,z+dz*along*length/count-dx*across));
    STAIR_TREADS.push({id,x,z,y:y+.08,width,depth:length/count+.025,dx,dz,landing});
  }
}
for(const f of VALLEY_FLIGHTS)stairTreads(f.stair,f.a,f.b,f.width);
for(const access of ENTRANCE_PATHS)for(let i=1;i<access.path.length;i++){
  const a=access.path[i-1],b=access.path[i];
  if(Math.abs(b.y-a.y)/distance(a,b)>.12)stairTreads(access.id,a,b,access.width);
  else if(access.landings&&i>1&&i<access.path.length-1)stairTreads(access.id,a,b,access.width,true);
}
// Join the flights to the actual slab tops, not the terrain interpolated beneath them.
for(const access of ENTRANCE_PATHS.filter(a=>a.landings)){
const treads=STAIR_TREADS.filter(t=>t.id===access.id),landings=treads.filter(t=>t.landing);
for(let i=1;i<access.path.length;i++){
  const a=access.path[i-1],b=access.path[i],length=distance(a,b);
  if(Math.abs(b.y-a.y)/length<=.12)continue;
  const start=landings.find(t=>Math.abs(distance(t,a)-t.depth/2)<.05)?.y??a.y+.08;
  const end=landings.find(t=>Math.abs(distance(t,b)-t.depth/2)<.05)?.y??b.y+.08;
  for(const t of treads)if(!t.landing&&segmentDistance(t,a,b)<.001)
    t.y=Math.max(t.y,lerp(start,end,clamp(segmentProgress(t,a,b)+t.depth/(2*length),0,1)));
}
for(const t of treads){
  let base=Infinity;
  for(const along of [-.5,0,.5])for(const across of [-.5,0,.5])
    base=Math.min(base,terrainHeight(t.x+t.dx*along*t.depth+t.dz*across*t.width,
      t.z+t.dz*along*t.depth-t.dx*across*t.width));
  t.thickness=Math.max(.24,t.y-base+.06);
}
}
const treadCells=new Map();
for(const tread of STAIR_TREADS){
  const r=(tread.width+tread.depth)/2;
  for(let x=Math.floor((tread.x-r)/8);x<=Math.floor((tread.x+r)/8);x++)
    for(let z=Math.floor((tread.z-r)/8);z<=Math.floor((tread.z+r)/8);z++){
      const key=`${x},${z}`;if(!treadCells.has(key))treadCells.set(key,[]);treadCells.get(key).push(tread);
    }
}
export function walkHeightAt(x,z){
  let y=terrainHeight(x,z);
  for(const t of treadCells.get(`${Math.floor(x/8)},${Math.floor(z/8)}`)||[]){
    const dx=x-t.x,dz=z-t.z;
    if(Math.abs(dx*t.dx+dz*t.dz)<=t.depth/2&&Math.abs(dx*t.dz-dz*t.dx)<=t.width/2)y=Math.max(y,t.y);
  }
  for(const l of landingCells.get(`${Math.floor(x/32)},${Math.floor(z/32)}`)||[]){
    if(roadGrade(l.x,l.z).distance>8&&l.outline.every(p=>roadGrade(p.x,p.z).distance>7.5)&&
      l.outline.every((a,i)=>{const b=l.outline[(i+1)%l.outline.length];return (b.x-a.x)*(z-a.z)-(b.z-a.z)*(x-a.x)>=0;}))
      y=Math.max(y,l.y+.08);
  }
  if(Math.abs(x-RIDGE_CASTLE.x)<68&&Math.abs(z-RIDGE_CASTLE.z)<85)
    y=Math.max(y,RIDGE_CASTLE.deckHeight(x,z));
  return Math.max(y,EAST_CAMPUS.deckHeight(x,z),EAST_HIGHLANDS.deckHeight(x,z));
}
export const SHRINE_TORII=[SHRINE_APPROACH[2],SHRINE_APPROACH[6],SHRINE_APPROACH[10],SHRINE_ENTRY]
  .map(p=>({...p,y:walkHeightAt(p.x,p.z),yaw:Math.atan2(SHRINE_ENTRY.x-SHRINE_APPROACH[0].x,SHRINE_ENTRY.z-SHRINE_APPROACH[0].z)}));
export function streetLampSites(){
  const sites=[];
  const entries=[...ENTRANCE_PATHS.map(a=>a.path[0]),FOREST_PATH[0],
    ...VALLEY_STAIRS.flatMap(s=>[s.a,s.b])];
  const bends=HILL_ROADS.flatMap(path=>path.slice(1,-1).filter((p,i)=>{
    const a=path[i],b=path[i+2];
    return Math.abs(Math.atan2((p.x-a.x)*(b.z-p.z)-(p.z-a.z)*(b.x-p.x),
      (p.x-a.x)*(b.x-p.x)+(p.z-a.z)*(b.z-p.z)))>.15;
  }));
  function clear(p){
    return distance(p,LIGHTHOUSE)>26&&distance(p,SPAWN)>3&&
      pathDistance(p,ROADS)>5.8&&pathDistance(p,[FOREST_PATH,GRID_ROAD])>4&&
      ENTRANCE_PATHS.every(a=>pathDistance(p,[a.path])>a.width/2+1.4)&&
      pathDistance(p,[SAKURA_HOUSE.stepPath])>2.6&&
      pathDistance(p,[EAST_HIGHLANDS.passRoad])>6.8&&
      pathDistance(p,[HIGH_SCHOOL.entryPath,...(HIGH_SCHOOL.roadWalkways||[])])>5.5&&
      pathDistance(p,HIGH_SCHOOL.upperWalks||[])>4.5&&
      pathDistance(p,(HIGH_SCHOOL.upperFlights||[]).map(f=>[f.a,f.b]))>4.5&&
      pathDistance(p,[...(EAST_STREAM.gorgeFlights||[]).map(f=>[f.a,f.b]),...(EAST_STREAM.waterfall?.flights||[]).map(f=>[f.a,f.b])])>5.2&&
      VALLEY_STAIRS.every(s=>pathDistance(p,[s.path])>s.width/2+1.5)&&
      VALLEY_LANDINGS.every(l=>distance(p,l)>Math.max(...l.outline.map(q=>distance(q,l)))+1)&&
      (HIGH_SCHOOL.local(p.x,p.z)[0]<-51||HIGH_SCHOOL.local(p.x,p.z)[0]>54||HIGH_SCHOOL.local(p.x,p.z)[1]<-26||HIGH_SCHOOL.local(p.x,p.z)[1]>24)&&
      !EAST_CAMPUS.bridgeDeck?.(p.x,p.z,2.5)&&
      BUILDINGS.every(b=>Math.abs(p.x-b.x)>(b.turn%2?b.d:b.w)/2+2||
        Math.abs(p.z-b.z)>(b.turn%2?b.w:b.d)/2+2)&&
      CAR_SPAWNS.every(c=>distance(p,c)>4)&&sites.every(l=>distance(p,l)>12);
  }
  function along(path,spacing,kind,route){
    let travelled=0,next=spacing/2,index=0,last=-Infinity;
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],length=distance(a,b),dx=(b.x-a.x)/length,dz=(b.z-a.z)/length;
      while(next<=travelled+length){
        const t=(next-travelled)/length,scale=kind==='promenade'?1:1.18;
        const center={x:lerp(a.x,b.x,t),z:lerp(a.z,b.z,t)};
        let gap=spacing;
        if(kind==='street'){
          const y=heightAt(center.x,center.z);
          const dwellings=BUILDINGS.filter(b=>distance(b,center)<45&&Math.abs(b.groundY-y)<9).length;
          const important=entries.some(p=>distance(p,center)<16)||bends.some(p=>distance(p,center)<10)||
            pathDistance(center,ROADS.filter(road=>road!==path))<10;
          if(!important)gap*=dwellings===0?3:dwellings<3?2:1;
        }
        if(next-last<gap-.01){next+=spacing;index++;continue;}
        for(const side of kind==='promenade'?[0]:[index%2?1:-1,index%2?-1:1]){
          const p={x:center.x+dz*side*6.4,z:center.z-dx*side*6.4};
          if(!clear(p))continue;
          const heights=[];
          for(const x of [-.42,0,.42])for(const z of [-.42,0,.42])
            heights.push(terrainHeight(p.x+x*scale,p.z+z*scale));
          const low=Math.min(...heights),high=Math.max(...heights);
          if(high-low>.65)continue;
          sites.push({...p,id:`${route}-lamp-${index}`,route,kind,scale,y:high+.17,bottom:low-.15,
            yaw:Math.atan2(dx,dz),radius:.6*scale});
          last=next;
          break;
        }
        next+=spacing;index++;
      }
      travelled+=length;
    }
  }
  MARINE_STRETCHES.forEach(([from,to],i)=>along(
    Array.from({length:129},(_,j)=>shorePoint(lerp(from,to,j/128),7.9)),16,'promenade',`marine-${i}`));
  TERRACE_ROADS.forEach((path,i)=>along(path,28,'street',`terrace-${i}`));
  HILL_ROADS.forEach((path,i)=>along(path,24,'street',`hairpin-${i}`));
  const ruralSites=[];
  {
    const path=TERRACE_ROADS[0];let travelled=0,next=18,idx=0;
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],length=distance(a,b),dx=(b.x-a.x)/length,dz=(b.z-a.z)/length;
      while(next<=travelled+length){
        const t=(next-travelled)/length,center={x:lerp(a.x,b.x,t),z:lerp(a.z,b.z,t)};
        const p={x:center.x+dz*6.05,z:center.z-dx*6.05};
        const yaw=Math.atan2(dx,dz);
        if(clear(p)&&sites.every(l=>distance(p,l)>3.4)&&distance(p,SHRINE)>25&&
          pathDistance(p,[YOKOCHO_MARKET.paths[0],PINE_SHRINE.paths[0],CHAPEL_STAIRS])>5.5){
          ruralSites.push({...p,y:terrainHeight(p.x,p.z),yaw,kind:'pole',mirror:idx%5===2,
            prop:idx%4===1?'postbox':idx%6===3?'vending':idx%7===4?'notice':null});
        }
        next+=34;idx++;
      }
      travelled+=length;
    }
  }
  sites.ruralSites=ruralSites;
  return sites;
}
export const RURAL_SITES=streetLampSites().ruralSites;
