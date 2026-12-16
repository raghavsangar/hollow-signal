import { HIDDEN_HOUSE, CELEBRATION_SITES, heightAt } from './geography.js';

export const RESTORED_SECONDS=10;
export const FLARE={range:35,fuse:15,burn:12,flightSpeed:24};
export const FLARE_IDS=[0,1,2,3,4];
export const STORY_FLAGS=['friendSeen','noteRead','feederHutOpen','workshopKey','mapRead','workshopOpen','scrollRead','paperScrollRead','houseRevealed',
  'fuseFound','barrierRaised','barrierSeen','barrierCleared','holyWaterFound','priestNoteRead','gargoylesSolved','hasMoonstone',
  'cageArmed','cageLured','ghostTrapped','trapSignalUsed','powerStable','lanternOpen','moonstonePlaced','banished',
  'finalBlackout','celebrating','broughtHome'];
export const SIGNAL_PERIOD=5;
export function rescueSignalOn(time){
  const t=time%SIGNAL_PERIOD;
  return t<.35||t>=.75&&t<1.1||t>=1.5&&t<3.1;
}
export const FRIEND_LETTER=`I fired the flare. Sorry about your ears.

You were right about the logbook. Your father signed for forty people at Stream Landing the night the ferry burned. I found forty-one tickets in the lining of his coat. One is folded into a little boat.

I tried our old signal from the gallery. Two short flashes, then a long one. Something off Heron Isle answered me. Then I heard wet feet on the stairs.

I’m going down to Stream Landing. I can get the pier radio working from there. I left you two flares. If she gets close, send one away from you and move before it lights.

Take this page to the pond at the western shrine. Your father used to write there after dark. Hold it the way he did.

Ren`;
export const POOL_INSCRIPTION="Under the lunar rays, the water can reveal what's written";
export const PRIEST_CLUE='When the lunar light meets the gaze of stone gargoyles, the moonstone will appear';
export function documentText(id,game){
  if(id==='paper-scroll')return{
    title:'The scroll beside the lunar pond',
    body:'The keeper came here every year on the night of the fire. He would kneel and lay a blank sheet on the water. Once I stood behind him. In the reflection, I could read every word.',
    inscription:POOL_INSCRIPTION,
    thought:'The unusually long letter may contain a second message.',
  };
  if(id==='priest-note')return{
    title:'The priest\'s last instruction',
    body:PRIEST_CLUE,
    thought:'The city\'s stone watchers. Their faces may matter more than their names.',
  };
  if(id==='scroll')return{
    title:'The record beneath the guardian',
    body:'She came straight from the theatre, white paint still on her face. She had a pair of small shoes in her hands. She asked to borrow my lantern. I said the last boat was in. She said, “Then whose light is that?”\n\nBy dawn they were calling her the Geisha. Nobody went into the water after her.\n\nFire draws her close. The moonstone, set in the great lens, can put an end to her vigil. My predecessor wrote one warning in the margin: “Be certain what you point it at.”',
    thought:'A second scroll lies beside the rock pond. The priest may have left a way to read the rest of Ren’s letter.',
  };
  return{
    title:game.houseRevealed?'The letter beneath the letter':"A friend's letter",
    body:FRIEND_LETTER,
    hidden:game.houseRevealed?`02:17 / Correction to the watch log\n\nThe light off Heron Isle was a girl in a tender. Mio. She had my spare lamp. I saw her signal twice. If I turned the beam away from the rocks, I could lose the forty aboard the ferry. So I kept it on them.\n\nWhen I turned back, the water was empty. I wrote “all accounted for.”\n\nThe priest has the stone. ${HIDDEN_HOUSE.address}. If you see her lamp, give her two short flashes. Keep the long light on her all the way to Stream Landing.\n\nForgive me.\nDad`:'',
    thought:game.houseRevealed?'That is my father’s handwriting. The priest’s house is marked on the map.'
      :'Ren wrote on the back of an unusually long sheet. The lower half is blank. I should take it to the western shrine.',
  };
}
export function storyStage(game){
  if(game.banished)return game.celebrating?'celebration':game.finalBlackout?'balcony':'retire';
  if(game.moonstonePlaced)return 'banish';
  if(game.hasMoonstone)return !game.ghostTrapped?'trap':!game.barrierCleared?'purify':!game.powerStable?'repair':'lantern';
  if(game.gargoylesSolved)return 'moonstone-found';
  if(game.priestNoteRead)return 'gargoyles';
  return game.houseRevealed?'house':game.poolRevealAt!==null?'reveal-note':game.noteRead?
    game.scrollRead?'moonstone':'shrine':game.friendSeen?'return':'signal';
}
export function celebrationFlares(game){
  if(!game?.celebrating||game.celebrationAt===null)return[];
  return CELEBRATION_SITES.flatMap((p,i)=>{
    const age=game.elapsed-game.celebrationAt-p.delay;
    if(age<0)return[];
    const burstAt=game.celebrationAt+p.delay+Math.floor(age/15)*15;
    return game.elapsed-burstAt<FLARE.burn?[{...p,id:`celebration-${i}`,y:heightAt(p.x,p.z)+1,
      burstAt,state:'burning',rooftop:true}]:[];
  });
}
export function burningFlares(game){
  return [game.rescueFlare,...game.flares,...celebrationFlares(game)].filter(f=>f?.state==='burning');
}
export function flarePosition(flare,time){
  const t=Math.max(0,Math.min(1,(time-flare.launchedAt)/(flare.landsAt-flare.launchedAt)));
  return{x:flare.origin.x+(flare.x-flare.origin.x)*t,z:flare.origin.z+(flare.z-flare.origin.z)*t,
    y:flare.origin.y+(flare.y-flare.origin.y)*t+Math.sin(t*Math.PI)*3};
}
