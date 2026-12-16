import { EAST_HIGHLANDS, distance } from './geography.js';

const [west,,east]=EAST_HIGHLANDS.bridges;
export const raceLimit=65;
export const circuit=[
  {x:720,z:152,name:'Kiri start'},
  {x:850,z:150,name:'Shopping street'},
  {x:east.x-13,z:148,name:'Right onto Gion Bridge'},
  {...east,name:'Gion Bridge'},
  {x:east.x,z:202,name:'Right at the station road'},
  {x:845,z:211,name:'Kiri station'},
  {x:710,z:212,name:'Canal row'},
  {x:west.x+13,z:212,name:'Right onto Kiri Stone Bridge'},
  {...west,name:'Kiri Stone Bridge'},
  {x:west.x,z:161,name:'Right onto the high street'},
  {x:720,z:152,name:'Finish'},
];

// The spectral pace car follows the road bends between the timed gates.
export const racePath=[...circuit.slice(0,3),{x:east.x,z:148},circuit[3],circuit[4],{x:east.x,z:210},
  ...circuit.slice(5,8),{x:west.x,z:212},circuit[8],circuit[9],{x:west.x,z:152},circuit[10]];
const lengths=racePath.slice(1).map((p,i)=>distance(p,racePath[i]));
const length=lengths.reduce((a,b)=>a+b,0);
export function paceCar(seconds){
  let remaining=Math.max(0,seconds)*length/raceLimit;
  for(let i=0;i<lengths.length;i++){
    if(remaining<=lengths[i]||i===lengths.length-1){
      const a=racePath[i],b=racePath[i+1],t=Math.min(1,remaining/lengths[i]);
      return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,yaw:Math.atan2(a.x-b.x,a.z-b.z)};
    }
    remaining-=lengths[i];
  }
}
export function raceAction(game,car){
  if(game.life||game.night.pin!=='race'||game.night.race||game.binoculars||
    distance(car,circuit[0])>6||Math.hypot(car.speed,car.sideSpeed)>.5||-Math.sin(car.yaw)<.8)return null;
  return {type:'echo',id:'race',label:'Race the Last Courier / 3 second countdown'};
}
export function raceTarget(game){
  const {race,best}=game.night;
  const record=best?` Best ${best.toFixed(2)} s.`:'';
  if(!race)return {point:circuit[0],detail:`Stop a car under the Kiri arch facing east. E / A to race the ghost. ${raceLimit} s.${record}`};
  const time=game.elapsed-race.start,point=circuit[race.gate];
  return {point,label:point.name.toUpperCase(),detail:time<0?`Starting in ${Math.ceil(-time)}...`:
    `${(raceLimit-time).toFixed(1)} s left / ${race.gate} of ${circuit.length-1} / ${point.name} / ${Math.round(distance(game.player,point))} m`};
}
export function updateRace(game){
  const n=game.night,r=n.race,time=game.elapsed-r.start;
  if(!game.driving||n.pin!=='race'||time>=raceLimit){
    n.race=null;
    game.events.push({type:'echo',tone:110,text:time>=raceLimit?'The courier arrived first. Try again at Kiri.':'Race abandoned.'});
    return false;
  }
  const count=Math.max(0,Math.ceil(-time));
  if(count!==r.count){
    r.count=count;game.events.push({type:'echo',tone:count?330:880,text:count?String(count):'GO',duration:1});
  }
  if(time<0||distance(game.player,circuit[r.gate])>8)return false;
  if(++r.gate<circuit.length){
    game.events.push({type:'race-gate'});return false;
  }
  n.race=null;n.best=Math.min(n.best||Infinity,time);
  game.events.push({type:'echo',tone:880,text:`Courier beaten / ${time.toFixed(2)} s / best ${n.best.toFixed(2)} s. The engine runs quieter now.`});
  return true;
}
