import { LIGHTHOUSE, KEEPER, GRID, GRID_GATE, SWITCH, WORKSHOP_KEY, WORKSHOP, WORKSHOP_FUSE,
  WORKSHOP_FLARES, HIDDEN_HOUSE, HOLY_WATER, PRIEST_NOTE, GARGOYLES, MOONSTONE_POINT, CAGE, CAGE_ROPE,
  heightAt, walkHeightAt, distance, clamp, localPoint } from './geography.js';
import { LANTERN_ENTRY, LANTERN_HEIGHT, LANTERN_LENS, LANTERN_WHEEL, insideWatchRoom, onTowerDeck } from './tower.js';
import { storyStage } from './story.js';
import { BOAT_DOCKS, ISLAND_DOCK } from './boat.js';

export const BANISH_SECONDS=5;
export const darkBarrierActive=game=>game.workshopKey&&game.barrierRaised&&!game.barrierCleared;
export const lanternReady=game=>game.hasMoonstone&&game.ghostTrapped&&game.barrierCleared&&game.powerStable;
export const underCage=actor=>actor.towerY==null&&Math.abs(actor.x-CAGE.x)<1.1&&Math.abs(actor.z-CAGE.z)<1.1;
export const trapReserve=game=>game.pickedFlares.includes(4)&&!game.trapSignalUsed&&!game.ghostTrapped;
const keeperFloor=game=>game.player.towerY!==null&&Math.abs(game.player.towerY-40)<.3&&insideWatchRoom(game.player);
const within=(p,b)=>Math.abs(p.x-b.x)<(b.turn%2?b.d:b.w)/2-.2&&Math.abs(p.z-b.z)<(b.turn%2?b.w:b.d)/2-.2;
const difference=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const landing=BOAT_DOCKS.find(d=>d.id==='stream-landing').end;
export function tenderPosition(t){
  const x=ISLAND_DOCK.end.x-8,z=ISLAND_DOCK.end.z;
  return {x:x+(landing.x+5-x)*t,z:z+(landing.z+5-z)*t,y:4};
}
export function lensAim(game,target={x:game.enemy.x,z:game.enemy.z,y:walkHeightAt(game.enemy.x,game.enemy.z)+2.35}){
  const y=heightAt(LIGHTHOUSE.x,LIGHTHOUSE.z)+LANTERN_LENS.y;
  return{origin:{...LANTERN_LENS,y},target,
    yaw:Math.atan2(target.x-LANTERN_LENS.x,target.z-LANTERN_LENS.z),
    pitch:Math.atan2(target.y-y,distance(LANTERN_LENS,target))};
}
export function tenderBearing(game){
  const aim=lensAim(game,tenderPosition(game.crossing));
  const yaw=difference(aim.yaw,game.lensYaw),pitch=aim.pitch-game.lensPitch;
  return {yaw,pitch,aligned:Math.hypot(yaw,pitch)<.023};
}
export function signalTender(game){
  if(!game.operatingLens||game.banished||game.lampReplies>=2||game.elapsed<game.lampFlashUntil)return;
  if(!tenderBearing(game).aligned){
    game.events.push({type:'missed-signal'});return;
  }
  game.lampFlashUntil=game.elapsed+.45;
  game.lampReplies++;
  game.events.push({type:game.lampReplies===1?'first-reply':'tender-moving'});
  if(game.lampReplies===2)checkpoint(game);
}
export function finaleInteraction(game){
  if(!game.rescued)return null;
  const p=game.player,near=(point,r=2.3)=>distance(p,point)<r;
  const action=(id,label,extra={})=>({type:'finale',id,label,...extra});
  if(game.operatingLens)return action('lens-leave','Leave the lens controls');
  if(keeperFloor(game)&&game.finalBlackout&&near({x:KEEPER.x-5.7,z:KEEPER.z+1},2.8))
    return action(game.celebrating?'finish':'bed-wait',game.celebrating?'Rest in the keeper bed / end this level':'Check the balcony.');
  if(p.towerY!==null&&Math.abs(p.towerY-40)<.3&&near(LANTERN_ENTRY,2.1))
    return action('lantern-door',game.lanternOpen?'Lantern access open':lanternReady(game)?'Open the main lighthouse room':'Main lantern / locked');
  if(p.towerY>=LANTERN_HEIGHT-.3){
    if(!game.moonstonePlaced&&near(LANTERN_LENS,2.9))return action('moonstone-install','Place the moonstone before the lens');
    if(game.moonstonePlaced&&near(LANTERN_WHEEL,2.2))return action('lens-control','Take the brass wheel');
    return null;
  }
  if(p.towerY!==null)return null;
  if(darkBarrierActive(game)&&near(GRID_GATE,5.3))
    return action('cleanse',game.holyWaterFound?'Pour holy water over the dark seal':'Get Rid of the Dark Magic');
  if(game.workshopOpen&&within(p,WORKSHOP)){
    if(!game.fuseFound&&near(WORKSHOP_FUSE,2.2))return action('fuse','Take the replacement feeder fuse');
    const remaining=[2,3,4].filter(id=>!game.pickedFlares.includes(id));
    if(remaining.length&&near(WORKSHOP_FLARES,2.2))
      return action('workshop-flare',`Take a workshop flare / ${remaining.length} remaining`,{pickup:remaining[0]});
  }
  if(game.houseRevealed&&within(p,HIDDEN_HOUSE)){
    if(!game.holyWaterFound&&near(HOLY_WATER,2.2))return action('holy-water','Take the sealed holy water');
    if(near(PRIEST_NOTE,2.2))return action('priest-note','Read the priest\'s note');
  }
  const guardian=GARGOYLES.find(site=>near(site,3.2));
  if(guardian)return action('gargoyle',game.gargoylesSolved?'The guardian holds the moonlight':
    game.priestNoteRead?'Turn the gargoyle':'Inspect the stone guardian',{guardian:guardian.id});
  if(game.gargoylesSolved&&!game.hasMoonstone&&near(MOONSTONE_POINT,2.5))
    return action('moonstone','Take the moonstone');
  if(game.hasMoonstone&&!game.ghostTrapped&&near(CAGE_ROPE,2.4)){
    if(!game.cageArmed)return action('cage-set','Raise the cage over the fire clearing');
    if(game.cageLured&&underCage(game.enemy))return action('cage-cut','CUT THE ROPE / trap the Geisha');
    const bait=game.flares.some(f=>f.cageBait&&f.state!=='spent')||game.cageLured&&game.enemy.decoy;
    if(!bait&&game.flareStock)return action('cage-signal','Throw a signal beneath the cage / 15-second fuse');
    return action('cage-wait',game.cageLured?'Wait at the rope until she enters the cage':'A signal flare is needed / check the workshop supplies');
  }
  if(game.fuseFailedAt!==null&&!game.powerStable&&near(SWITCH,2.8))
    return action('repair',!game.ghostTrapped?'The feeder is unsafe / trap the Geisha first':
      !game.barrierCleared?'The feeder is cursed / cleanse the gate':!game.fuseFound?'The fuse carrier is empty / find a replacement':
        'Fit the replacement fuse and restore the town');
  return null;
}
function checkpoint(game,point){
  if(point)game.checkpoint=point;
  game.stage=storyStage(game);game.events.push({type:'checkpoint'});
}
export function useFinaleInteraction(game,action){
  const event=type=>game.events.push({type});
  switch(action.id){
    case 'holy-water':
      game.holyWaterFound=true;event('holy-water');checkpoint(game,'priest');break;
    case 'priest-note':
      game.priestNoteRead=true;game.events.push({type:'document',id:'priest-note'});checkpoint(game,'priest');break;
    case 'fuse':
      game.fuseFound=true;event('fuse-collected');checkpoint(game,'workshop');break;
    case 'workshop-flare':
      if(!game.pickedFlares.includes(action.pickup)){
        game.pickedFlares.push(action.pickup);game.flareStock++;
        event(action.pickup===4?'trap-reserve':'flare-collected');checkpoint(game,'workshop');
      }
      break;
    case 'cleanse':
      game.barrierSeen=true;
      if(game.holyWaterFound){game.barrierCleared=true;game.cleansedAt=game.elapsed;event('seal-cleansed');}
      else event('dark-barrier');
      checkpoint(game);break;
    case 'gargoyle':
      if(game.gargoylesSolved)break;
      if(!game.priestNoteRead){event('guardian-locked');break;}
      game.gargoyleTurns[action.guardian]=(game.gargoyleTurns[action.guardian]+1)%12;
      event(game.gargoyleTurns[action.guardian]===0?'guardian-aligned':'guardian-turned');
      if(game.gargoyleTurns.every(turn=>turn===0)){game.gargoylesSolved=true;event('moonstone-revealed');}
      checkpoint(game);break;
    case 'moonstone':
      game.hasMoonstone=true;event('moonstone-collected');checkpoint(game,'keeper');break;
    case 'cage-set':
      game.cageArmed=true;game.cageRaisedAt=game.elapsed;event('cage-set');checkpoint(game,'trap');break;
    case 'cage-cut':
      if(!game.cageLured||!underCage(game.enemy))break;
      game.ghostTrapped=true;game.capturedAt=game.elapsed;game.ghostActive=false;game.rescueLeaving=false;game.threat=0;
      Object.assign(game.enemy,{mode:'caged',speed:0,decoy:null,target:null,route:[],stairTravel:null,towerY:null});
      event('cage-caught');checkpoint(game,'trap');break;
    case 'cage-wait':event('cage-wait');break;
    case 'repair':
      if(!game.ghostTrapped){event('repair-unsafe');break;}
      if(!game.barrierCleared){event('repair-cursed');break;}
      if(!game.fuseFound){event('fuse-missing');break;}
      game.powerStable=game.power=true;event('power-stable');checkpoint(game,'feeder');break;
    case 'lantern-door':
      if(!lanternReady(game)){event('lantern-locked');break;}
      game.lanternOpen=true;event('lantern-open');checkpoint(game);break;
    case 'moonstone-install':
      if(!lanternReady(game)||!game.lanternOpen)break;
      game.moonstonePlaced=true;event('moonstone-installed');checkpoint(game,'lantern');break;
    case 'lens-control':
      if(game.banished){event('lens-quiet');break;}
      game.operatingLens=true;game.player.crouching=false;game.flashlight=false;event('lens-control');break;
    case 'lens-leave':game.operatingLens=false;game.binoculars=false;event('lens-leave');break;
    case 'bed-wait':event('bed-wait');break;
    case 'finish':
      if(!game.celebrating||!game.banished)break;
      game.phase='won';game.binoculars=false;event('win');break;
    default:return false;
  }
  return true;
}
export function moveLens(game,input,dt){
  const fine=input.sprint?.18:game.binoculars?Math.max(.06,1/game.zoom):1;
  game.lensYaw+=(clamp(input.left||0,0,1)-clamp(input.right||0,0,1))*dt*.32*fine;
  game.lensYaw=Math.atan2(Math.sin(game.lensYaw),Math.cos(game.lensYaw));
  game.lensPitch=clamp(game.lensPitch+((input.forward||0)-(input.backward||0))*dt*.12*fine,-.18,.28);
  const end={x:LANTERN_LENS.x+Math.sin(game.lensYaw)*Math.cos(game.lensPitch)*1100,
    z:LANTERN_LENS.z+Math.cos(game.lensYaw)*Math.cos(game.lensPitch)*1100,
    y:heightAt(LIGHTHOUSE.x,LIGHTHOUSE.z)+LANTERN_LENS.y+Math.sin(game.lensPitch)*1100};
  game.player.yaw=Math.atan2(game.player.x-end.x,game.player.z-end.z);
  game.player.pitch=Math.atan2(end.y-heightAt(LIGHTHOUSE.x,LIGHTHOUSE.z)-LANTERN_HEIGHT-.17-1.7,distance(game.player,end));
}
export function updateFinale(game,dt,world,clearSight){
  if(!game.rescued)return;
  const p=game.player;
  if(game.workshopKey&&!game.barrierRaised&&(Math.abs(p.x-GRID.x)>GRID.w/2+3||Math.abs(p.z-GRID.z)>GRID.d/2+5)){
    game.barrierRaised=true;checkpoint(game);
  }
  if(darkBarrierActive(game)&&p.towerY===null&&distance(p,GRID_GATE)<7&&!game.barrierSeen){
    game.barrierSeen=true;game.events.push({type:'dark-barrier'});checkpoint(game);
  }
  game.darkExposure=game.barrierContact?game.darkExposure+dt:Math.max(0,game.darkExposure-dt*2);
  if(game.darkExposure>=2.5){
    game.phase='dead';game.deathCause='smoke';game.binoculars=false;game.threat=1;game.events.push({type:'death'});return;
  }
  if(game.cageArmed&&game.flares.some(f=>f.cageBait&&f.state==='burning'))game.cageLured=true;
  if(game.moonstonePlaced&&!game.banished){
    const aim=lensAim(game);
    const hits=game.powerStable&&game.power&&game.ghostTrapped
      &&Math.abs(difference(game.lensYaw,aim.yaw))<.008
      &&Math.abs(game.lensPitch-aim.pitch)<.005
      &&clearSight(aim.origin,aim.target,world,aim.origin.y,aim.target.y,{gateOpen:true});
    game.beamFocus=hits?game.beamFocus+dt:0;
    if(game.operatingLens&&game.lampReplies===2&&game.elapsed>=game.lampFlashUntil&&tenderBearing(game).aligned){
      // The tender waits at the edge of the light rather than resetting the crossing on a missed turn.
      game.crossing=Math.min(1,game.crossing+dt/15);
      if(game.crossing>=1-1e-8)game.broughtHome=true;
    }
    if(game.broughtHome||game.beamFocus+1e-8>=BANISH_SECONDS){
      game.banished=true;game.banishedAt=game.elapsed;game.ghostActive=false;game.threat=0;
      game.events.push({type:game.broughtHome?'landed':'banished'});checkpoint(game,'lantern');
    }
  }
  if(game.banished&&!game.finalBlackout&&keeperFloor(game)){
    game.finalBlackout=true;game.power=false;game.events.push({type:'final-blackout'});checkpoint(game,'keeper');
  }
  if(game.finalBlackout&&!game.celebrating&&p.towerY!==null&&Math.abs(p.towerY-40)<.3
    &&onTowerDeck(p)&&!insideWatchRoom(p)
    &&(p.z<LIGHTHOUSE.z-7.5||p.z>LIGHTHOUSE.z+9||Math.abs(p.x-LIGHTHOUSE.x)>8.5)){
    game.celebrating=true;game.celebrationAt=game.elapsed;game.events.push({type:'celebration'});checkpoint(game,'keeper');
  }
}
export function finaleSpawn(game){
  if(game.checkpoint==='priest')return localPoint(HIDDEN_HOUSE,0,HIDDEN_HOUSE.d/2+1.6);
  if(game.checkpoint==='workshop')return localPoint(WORKSHOP,0,WORKSHOP.d/2+2);
  if(game.checkpoint==='trap')return{...CAGE_ROPE};
  if(game.checkpoint==='feeder')return{x:GRID_GATE.x,z:GRID_GATE.z+5};
  if(game.checkpoint==='lantern')return game.lanternOpen?
    {x:LIGHTHOUSE.x+2.5,z:LIGHTHOUSE.z-3,towerY:LANTERN_HEIGHT}:{x:KEEPER.x-1.5,z:KEEPER.z-1,towerY:40};
  if(game.checkpoint==='rescue'&&game.barrierRaised)return{x:GRID_GATE.x,z:GRID_GATE.z+5};
  return null;
}
export function workshopTarget(game){
  if(!game.workshopKey)return{point:WORKSHOP_KEY,label:'SERVICE HUT / WORKSHOP KEY'};
  return{point:game.mapRead||game.workshopOpen?WORKSHOP:null,label:game.mapRead||game.workshopOpen?'HARDWARE WORKSHOP':'WORKSHOP / LOCATION UNKNOWN'};
}
export function finaleObjective(game){
  return{
    gargoyles:['Locate the moonstone.',`Turn the three Marine Drive gargoyles toward the moon. ${game.gargoyleTurns.filter(turn=>turn===0).length} / 3 aligned.`],
    'moonstone-found':['The moonstone has answered.','Collect it from the lighthouse Marine Drive.'],
    trap:['The clearing',game.cageArmed?'Lure her beneath the cage with a flare. Wait at the winch, then cut the rope.':'The Geisha follows fire. Raise the cage at the burned clearing to hold her while you relight the tower.'],
    purify:['Get Rid of the Dark Magic',game.holyWaterFound?'Pour the priest\'s holy water over the feeder gate.':'Collect the holy water from the priest\'s house.'],
    repair:['Restore the city power.',game.fuseFound?'Fit the replacement fuse inside the cleansed feeder.':game.workshopKey?
      'Find the replacement fuse in the mid-valley hardware workshop. The keeper\'s survey identifies the address.':'The service hut at the feeder holds the hardware workshop key.'],
    lantern:['Go to the lighthouse and place the moonstone.','The lantern access is unlocked. Take the straight stairs above the keeper\'s gallery.'],
    banish:game.lampReplies===2?['The long light','Keep the beam on Mio’s boat to guide her to Stream Landing. If you lose her, she will wait.']:
      ['The forty-first passenger',game.operatingLens?'Hold the beam on the cage for five seconds to banish her, or aim down at the amber light off Heron Isle and signal twice.':'Use the brass wheel. The cage is on the ridge. A second light is blinking on the lake.'],
    retire:[game.broughtHome?'Forty-one ashore.':'The cage is empty.','Return to the keeper’s room.'],
    balcony:['An open channel','Ren is calling from Stream Landing. Step onto the balcony to hear the transmission.'],
    celebration:[game.broughtHome?'All accounted for.':'The unanswered light.','Watch the fireworks or explore the shore. Rest in the keeper’s bed when you’re ready to end the night.'],
  }[game.stage]||null;
}
export function finaleTarget(game){
  const next=GARGOYLES.filter((_,i)=>game.gargoyleTurns[i]!==0).sort((a,b)=>distance(game.player,a)-distance(game.player,b))[0];
  return{
    gargoyles:{point:next||GARGOYLES[0],label:next?.name||'STONE GUARDIANS'},
    'moonstone-found':{point:MOONSTONE_POINT,label:'MOONSTONE / LIGHTHOUSE QUAY'},
    trap:{point:CAGE_ROPE,label:'FIRE CLEARING / CAGE'},
    purify:{point:game.holyWaterFound?GRID_GATE:HIDDEN_HOUSE,label:game.holyWaterFound?'DARK SEAL / FEEDER GATE':'PRIEST\'S HOUSE / HOLY WATER'},
    repair:game.fuseFound?{point:SWITCH,label:'REPLACE THE FEEDER FUSE'}:workshopTarget(game),
    lantern:{point:LANTERN_ENTRY,label:'LIGHTHOUSE / UPPER LANTERN'},
    banish:game.lampReplies===2?{point:tenderPosition(game.crossing),label:'MIO / STREAM LANDING'}:{point:CAGE,label:'CAGED GEISHA'},
    retire:{point:KEEPER,label:'KEEPER\'S ROOM'},
    balcony:{point:{x:LIGHTHOUSE.x,z:LIGHTHOUSE.z-10.5},label:'OBSERVATION BALCONY'},
    celebration:{point:{x:KEEPER.x-5.7,z:KEEPER.z+1},label:'KEEPER BED / END WHEN READY'},
  }[game.stage]||null;
}
