export const briefing=[
  {
    heading:'Your first night on watch.',
    story:'Twenty years ago, your father kept the lighthouse beam on a burning ferry until all forty passengers reached shore. Every year after that, at 2:17 in the morning, he would sit on the gallery with a spare pair of children’s shoes.',
    action:'Tonight the tower is yours. Ren is covering the first shift. You are on Marine Drive when the radio crackles: “Look across the lake. Tell me you see it too.”',
    keys:'Move with WASD and look with the mouse. Press E when a prompt appears.',
    pad:'Move with the left stick and look with the right. Press A when a prompt appears.',
  },
  {
    heading:'Follow the gold marker.',
    story:'The gold marker points to your next story destination. An arrow at the edge means it is beyond the nearby streets. Sometimes a clue is all you have.',
    action:'The small map follows you. Open the full survey to plan a route around the lake. Blue squares are parked cars. Teal marks the launch and its piers.',
    keys:'M opens and closes the map. Shift runs. F switches the torch on and off.',
    pad:'Y opens and closes the map. LB runs. X switches the torch on and off.',
  },
  {
    heading:'Your story journal.',
    story:'Your journal records what you have learned, why it matters and what to do next. Time stops while you read, even during a chase.',
    action:'Question marks are optional investigations. Pin one for a blue marker alongside the gold story route. You can ignore them, change your mind or come back later. Story checkpoints save automatically.',
    keys:'J opens the journal. Press J again to return. Esc pauses and lets you reread letters.',
    pad:'D-pad right opens the journal. B returns. Menu pauses and lets you reread letters.',
  },
];

// Only show information the player has reached, including when resuming an older checkpoint.
const notes={
  arrival:'Ren called from the gallery at 2:17, the minute Dad always went quiet. Tonight I take his watch. I can see the whole shore from Marine Drive.',
  blackout:'Every streetlight went out together. There is smoke over the north ridge, too far away to see from here. Dad kept field glasses upstairs. I need the outside stairs at South Quay.',
  equip:'Ren is gone. Dad’s glasses are still on the desk. I should remember the way back from the gallery to this room. There is space beneath the bed.',
  scout:'The smoke is my landmark. I need to find what is moving beside the flames. Before I look, I should know how to get back to the bed or wardrobe.',
  approach:'The figure beside the fire saw me. The keeper called her the Geisha. The stairs are her way in, not my way out.',
  hide:'She is searching the room. A door will not stop her. I need to stay in cover until her footsteps fade and the objective changes.',
  forest:'The footsteps are fading. While she searched the room I heard her humming the tune Dad used to whistle on watch. The fire started by the utility crew’s supply crate. They keep a spare key there.',
  grid:'The key survived the fire. It fits the padlock on the ridge substation. If the feeder is intact, I can bring the lights back.',
  restore:'The gate is open. The feeder supplies the entire shore. Resetting it should also unlock the service hut.',
  complete:'The lights came back. The service hut door swung open with them. I should check the hut before I leave.',
  'feeder-danger':'The fuse blew and the noise carried. She is coming to the substation. I need distance between us.',
  signal:'A flare drew her away from me. Someone at the lighthouse knew exactly when to light it. From more than 45 metres away, I can study the gallery at 4x or higher.',
  return:'Two short flashes and a long one. Ren and I used that signal as children. It meant “I can see you.” I need to get back to the desk. The wall survey might help, too.',
  shrine:'Ren counted forty-one tickets. Dad swore forty people sailed that night. Why would he keep a ticket folded into a boat? There is room for a second message on the letter.',
  moonstone:'The woman from the theatre was looking for a child. She carried the same shoes Dad kept in the tower. The priest wrote that the great lens can end her vigil. What did he mean by his warning?',
  'reveal-note':'The ink is changing in the moonlit water. I should wait beside the pond and read the letter again.',
  house:'Mio was alone in the little boat. Dad saw her and kept the light on the ferry. He hid the truth on this sheet. The priest at the address in the margin knew about the stone.',
  gargoyles:'The priest described stone watchers along Marine Drive. Each turns a little at a time. The moon is my reference, not the direction I am facing.',
  'moonstone-found':'The watchers are aligned. Their answer came from the shore below the lighthouse. I need to collect it before I can use it.',
  trap:'She ran toward Ren’s flare because she thought it was Mio. I can use that to hold her in the clearing while I repair the light. The winch is beside the cage. If I am out of flares, the workshop has more.',
  purify:'The cage will hold her, but the seal still blocks the feeder. The priest kept holy water for this. I need to use it at the gate without walking into the smoke.',
  repair:'The first reset failed because the fuse was damaged. The service hut has the workshop key. The keeper’s survey shows where to look for a replacement.',
  lantern:'With power restored, the lantern room is accessible above the gallery. The stone belongs in the lighthouse lens.',
  banish:'Dad made his choice at this wheel. Five seconds of moonlight on the cage will end the haunting. But below the ridge a lamp is repeating Ren’s signal. I could turn the beam away from the cage and answer it instead.',
  retire:'The beam passed through the cage. Nothing is moving in the clearing. For the first time tonight, I can go back to the keeper’s room and rest.',
  balcony:'The lights went out once more. I can hear Ren trying to reach me on the pier radio. Reception is better on the balcony.',
  celebration:'Ren can still see a light off Heron Isle. Even now, between the fireworks, I can make out the same three flashes.',
};

export function journalEntry(game,controller){
  const key=(keyboard,pad)=>controller?pad:keyboard;
  const use=key('E','A'),optics=key('B','RT');
  let tip=`${key('M','Y')} opens the full map. Follow gold for the story. Use ${use} at a prompt.`;
  if(game.stage==='scout')tip=`${optics} raises the binoculars. Zoom with ${key('the wheel or + / -','D-pad up / down')}. Hold the figure at 20x for five seconds.`;
  else if(['approach','hide'].includes(game.stage))tip=`Lower the glasses with ${optics}. Press ${use} near a bed or wardrobe to hide. Only press it again when you are ready to leave.`;
  else if(game.stage==='signal')tip=`Use ${optics} and keep the person centred. Move away from the tower if you are too close.`;
  else if(game.stage==='banish')tip=`${key('A / D and W / S','The left stick')} aims. Hold ${key('Shift','LB')} for fine control. To answer Mio, aim at the amber lamp, tap ${key('F','X')} twice and follow her boat with the beam. ${use} leaves the wheel.`;
  else if(game.flareStock&&game.stage==='trap')tip=`Use ${use} at the winch. One signal is reserved for the trap. Other flares take 15 seconds to ignite.`;
  else if(game.ghostActive&&game.encounter==='done')tip=`Sight shows how close she is to noticing you. Noise shows how far sound carries. Crouch with ${key('C','B')} and turn off the torch. On foot outdoors, ${key('Q','D-pad left')} sets a radio that rings four seconds later. Move away quietly.`;
  const story=game.broughtHome?'The little boat made it to Stream Landing. I saw a woman waiting on the pier with a pair of shoes. When I looked back, the cage was empty.':notes[game.stage];
  return {story,tip};
}
