import { HIDDEN_HOUSE, CELEBRATION_SITES, heightAt } from './geography.js';

export const RESTORED_SECONDS=10;
export const FLARE={range:35,fuse:15,burn:12,flightSpeed:24};
export const FLARE_IDS=[0,1,2,3,4];
export const STORY_FLAGS=['friendSeen','noteRead','feederHutOpen','workshopKey','mapRead','workshopOpen','scrollRead','paperScrollRead','houseRevealed',
  'fuseFound','barrierRaised','barrierSeen','barrierCleared','holyWaterFound','priestNoteRead','gargoylesSolved','hasMoonstone',
  'cageArmed','cageLured','ghostTrapped','trapSignalUsed','powerStable','lanternOpen','moonstonePlaced','banished',
  'finalBlackout','celebrating'];
export const FRIEND_LETTER="Dear friend, the Geisha is back and she wants revenge. I can't go back home so I am going into hiding. Leaving you with 2 flares, it helps distract the ghost. May the kami be with us and guide you to enlightenment";
export const POOL_INSCRIPTION="Under the lunar rays, the water can reveal what's written";
export const PRIEST_CLUE='The moonstone can be found by anyone who shows the lunar light to the city gargoyles';
export function documentText(id,game){
  if(id==='paper-scroll')return{
    title:'The scroll beside the lunar pond',
    body:'What is hidden in plain sight may still answer the sky. Carry the paper to the still water. Lay its empty length across the moon\'s reflection, and wait without disturbing the surface.',
    inscription:POOL_INSCRIPTION,
    thought:'The unusually long letter may contain a second message. The other scroll rests beside the guardian statue.',
  };
  if(id==='priest-note')return{
    title:'The priest\'s last instruction',
    body:PRIEST_CLUE,
    thought:'The city\'s stone watchers. Their faces may matter more than their names.',
  };
  if(id==='scroll')return{
    title:'The record beneath the guardian',
    body:'Long before the first houses, this shore sheltered a place the town chose to forget. Its dead were not laid to rest. When the old seals were broken, their resentment found a face.\n\nThese entities hate the light. Flame may draw their fury, but ordinary fire cannot end their wandering. The moonstone holds a purer light: enough to send the spirit back where it belongs.\n\nSeek the moonstone. Let no hand mistake a distraction for deliverance.',
    thought:'Locate the moonstone. Another rolled scroll lies beside the rock-bordered pond.',
  };
  return{
    title:game.houseRevealed?'The letter beneath the letter':"A friend's letter",
    body:FRIEND_LETTER,
    hidden:game.houseRevealed?`${HIDDEN_HOUSE.address}\n\nThe house is marked below. Follow this lead in your search for the moonstone. Keep the paper out of other hands.`:'',
    thought:game.houseRevealed?'The concealed address is now marked on your survey.'
      :'The message fills only the top of an unusually long sheet. The rest looks blank. Kami. Enlightenment. Perhaps the old shrine above the western road holds an answer.',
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
