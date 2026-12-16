import { HIGH_SCHOOL, SAKURA_HOUSE, RIDGE_CASTLE, EAST_HIGHLANDS, distance, walkHeightAt } from './geography.js';
import { circuit, raceTarget, updateRace } from './kiri-race.js';

const station=EAST_HIGHLANDS.station.northPlat,roof=RIDGE_CASTLE.rooftopDeck;
export const jetty=SAKURA_HOUSE.world(0,7),overlook=SAKURA_HOUSE.stepPath[1];
export const darkroom=HIGH_SCHOOL.world(2,15);
export const lamps=Array.from({length:5},(_,i)=>({x:roof.x-16+i*4,z:roof.z-1}));
export const ticket={x:station.x,z:station.z};
export const cases=[
  {id:'lamps',name:'Five Windows',location:'Highmere rooftop',point:lamps[2],
    lead:'Five lamps once guided the boats home. Each switch changes its own light and both neighbours. Light all five.',
    record:'The lit windows spell a name in reflected light: MIO. The radio now carries farther.'},
  {id:'porter',name:'No Return Service',location:'Kiri station',point:ticket,
    lead:'A ticket has been stamped for tomorrow. Someone at the east end of the platform is waiting for it.',
    record:'The porter cuts a crescent in your ticket. The last train carried no passengers, only their names. The radio rewinds faster.'},
  {id:'negative',name:'The Extra Face',location:'High School / Sakura House',point:darkroom,
    lead:'A class photograph is drying by the school entrance. In the reflection of a window, someone is taking a photograph of you.',
    record:'Mio was holding the camera. The last face in the picture is yours. You draw less attention while using field glasses.'},
  {id:'race',name:'The Last Courier',location:'East Town / Kiri',point:circuit[0],
    lead:'Race the ghost of the night courier around two bridges. The last delivery is addressed to you.',
    record:'A parcel arrives with your own ignition key inside. Engines carry less noise.'},
];
export function createNight(saved){
  const done=cases.filter(c=>Array.isArray(saved?.done)&&saved.done.includes(c.id)).map(c=>c.id);
  const pin=cases.find(c=>c.id===saved?.pin)?.id;
  return {done,pin:pin&&(!done.includes(pin)||pin==='race')?pin:null,
    race:null,best:done.includes('race')&&Number.isFinite(saved.best)&&saved.best>0?saved.best:null,
    negative:!done.includes('negative')&&saved?.negative===true,exposure:0,shutter:null,
    lamps:done.includes('lamps')?31:Number.isInteger(saved?.lamps)&&saved.lamps>=0&&saved.lamps<=31?saved.lamps:10,
    porter:null};
}
export function saveNight(game){
  const {done,pin,lamps,negative,best}=game.night;
  return pin||done.length||lamps!==10||negative?{night:{lamps,pin,negative,best,done:[...done]}}:{};
}
export function caseTarget(game,entry){
  const n=game.night;
  let point=entry.point,detail=entry.lead;
  if(entry.id==='race')return {title:entry.name,label:'KIRI START',...raceTarget(game)};
  if(entry.id==='negative'&&n.negative){
    point=overlook;
    detail=!game.hasBinoculars?'Collect the watchtower binoculars first.':
      n.shutter==='glint'?'Lower your binoculars before she takes your picture!':
      n.shutter==='open'?`Now! Raise the binoculars and centre her face. ${n.exposure.toFixed(1)} s left.`:
      'From the Sakura House steps, find the photographer on the jetty. Lower the glasses when her lens glows. Look back after the click.';
  }else if(entry.id==='lamps'){
    detail=`West to east: ${lamps.map((_,i)=>n.lamps&(1<<i)?'ON':'--').join(' ')}. Each switch flips its neighbours too. Light all five.`;
  }else if(entry.id==='porter'&&n.porter){
    detail=`Stay by the punch. Look away to let him approach. Face him within 5 m and present the ticket. ${distance(ticket,n.porter).toFixed(1)} m`;
  }
  return {title:entry.name,point,detail,label:entry.name.toUpperCase()};
}
function message(game,text,tone=360){
  game.events.push({type:'echo',text,tone});
}
function complete(game,id,announce=true){
  const n=game.night,entry=cases.find(c=>c.id===id);
  if(!n.done.includes(id))n.done.push(id);
  if(n.pin===id)n.pin=null;
  if(announce)message(game,`${entry.name} / ${entry.record}`,880);
  game.events.push({type:'checkpoint'});
}
export function nightInteraction(game){
  if(game.life||game.player.towerY!=null||game.binoculars)return null;
  const p=game.player,n=game.night;
  const near=(q,r=2.05)=>distance(p,q)<r&&Math.abs(walkHeightAt(p.x,p.z)-walkHeightAt(q.x,q.z))<1.8;
  const action=(id,label,index=0)=>({type:'echo',id,label,index});
  if(!n.done.includes('negative')&&!n.negative&&near(darkroom))return action('negative','Take the class photograph');
  if(!n.done.includes('lamps')){
    const i=lamps.findIndex(q=>near(q,1.95));
    if(i>=0)return action('lamps',`Switch lamp ${i+1} / ${n.lamps&(1<<i)?'lit':'dark'}`,i);
  }
  if(!n.done.includes('porter')&&near(ticket))return action('porter',n.porter?'Present the ticket':'Take the punched ticket');
  return null;
}
function watching(game){
  const p=game.player,q=game.night.porter;
  return Math.cos(p.yaw-Math.atan2(p.x-q.x,p.z-q.z))>.77&&Math.abs(p.pitch)<.8;
}
export function useNight(game,{id,index}){
  const n=game.night;
  n.pin=id;
  switch(id){
    case 'negative':
      n.negative=true;
      message(game,'On the back: "Sakura House. Watch the jetty from the steps. When her lens lights up, don’t let her see you looking."',266);
      break;
    case 'race':
      n.race={start:game.elapsed+3,gate:1,count:3};
      message(game,'3',330);break;
    case 'lamps':
      n.lamps^=((7<<index)>>1)&31;
      if(n.lamps===31)complete(game,id);
      else message(game,'A click on either side. All five windows must shine.',260+index*45);
      break;
    case 'porter':
      if(!n.porter){
        n.porter={...ticket,x:ticket.x+18};
        message(game,'A whistle to the east. He only moves when you look away. Stay at the punch.',175);
      }else if(distance(ticket,n.porter)<=5&&watching(game)){
        n.porter=null;complete(game,id);
      }else message(game,'Face the porter when he is within five metres.',155);
      break;
  }
  if(!n.done.includes(id))game.events.push({type:'checkpoint'});
  return true;
}

function updatePhotograph(game,dt,world,aimsAt,lineOfSight,playerEye){
  const n=game.night,p=game.player;
  if(game.driving||game.hiding||distance(p,overlook)>=3){
    n.shutter=null;n.exposure=0;return;
  }
  const y=walkHeightAt(jetty.x,jetty.z)+1.7;
  const focus=game.binoculars&&aimsAt(game,jetty,y,.06)&&lineOfSight(p,jetty,world,playerEye(game),y);
  if(!n.shutter){
    n.exposure=focus?n.exposure+dt:0;
    if(n.exposure>=.8-1e-8){
      n.shutter='glint';n.exposure=1.6;
      message(game,'Her lens is glowing. Lower the glasses!',740);
    }
    return;
  }
  n.exposure-=dt;
  if(n.shutter==='glint'&&n.exposure<=1e-8){
    game.events.push({type:'photo-snap'});
    if(game.binoculars){
      game.binoculars=false;n.shutter=null;n.exposure=0;game.noisePulse=42;
      message(game,'Your face appears in the photograph. Try again. Lower the glasses before the click.',98);
    }else{
      n.shutter='open';n.exposure=3;
      message(game,'She missed. Look back through the glasses before she disappears!',520);
    }
  }else if(n.shutter==='open'){
    if(focus){
      n.negative=false;n.shutter=null;n.exposure=0;
      game.events.push({type:'photo-snap'});complete(game,'negative');
    }else if(n.exposure<=1e-8){
      n.shutter=null;n.exposure=0;
      message(game,'She slipped out of frame. Find her on the jetty again.',155);
    }
  }
}
export function updateNight(game,dt,world,aimsAt,lineOfSight,playerEye){
  const n=game.night,p=game.player;
  if(n.race&&updateRace(game))complete(game,'race',false);
  if(n.negative)updatePhotograph(game,dt,world,aimsAt,lineOfSight,playerEye);
  if(n.porter){
    if(distance(p,ticket)>6||game.driving||game.hiding){
      n.porter=null;message(game,'The platform empties. The ticket is back in the punch.',115);
    }else if(!watching(game)){
      n.porter.x-=dt*2.6;
      if(n.porter.x<=ticket.x+.85){
        n.porter=null;game.noisePulse=42;
        message(game,'A whistle shrieks against your ear. Take another ticket.',90);
      }
    }
  }
}
