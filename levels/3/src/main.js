import './style.css';
import { Controller, lookWithController } from '../../2/src/controller.js';
import { createScene } from './world.js';
import { Soundscape } from './audio.js';
import { createWorldData, createGame, saveGame, updateGame, interact as act, interaction, objective, objectiveTarget, playerEye,
  toggleBinoculars, changeZoom, toggleDrivingView, drivingCamera, clamp, shorePoint, LIGHTHOUSE, FIRE,
  GRID, BUILDINGS, ROADS, FOREST_PATH, GRID_ROAD, GRID_APPROACH, PROMENADE, MAP_SIZE, STAIR_PATHS, heightAt, ghostCanSee } from './core.js';
import { isValidSave,sideObjectives,throwFlare,documentText,POOL_INSCRIPTION,SHRINE_APPROACH,WORKSHOP_APPROACH,
  GARGOYLES,MOON_YAW,WORKSHOP,trapReserve } from './core.js';

const $ = (id) => document.getElementById(id), canvas=$('scene'), sound=new Soundscape(), controller=new Controller(), keys=new Set();
const SAVE_KEY='hollow-signal-level-3-save-v1',SETTINGS_KEY='hollow-signal-level-3-settings-v1';
const defaults={volume:65,sensitivity:50,controllerSensitivity:50,brightness:100,quality:'balanced',motion:true,scares:true,invertControllerY:false};
let settings={...defaults},saved=null,world,view,game=null,paused=false,mode='keyboard',pad=null,controllerCrouch=false;
let lastFrame=0,time=0,frames=0,subtitleUntil=0,menuReturn=null,lastMenu=null,expanded=false,endingAt=0;
let readingReturn=false;
try{
  const parsed=JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}');
  for(const key of ['volume','sensitivity','controllerSensitivity','brightness'])if(Number.isFinite(parsed[key]))
    settings[key]=clamp(parsed[key],key==='brightness'?65:key==='volume'?0:10,key==='brightness'?160:100);
  for(const key of ['motion','scares','invertControllerY'])if(typeof parsed[key]==='boolean')settings[key]=parsed[key];
  if(['high','balanced','low'].includes(parsed.quality))settings.quality=parsed.quality;
  const candidate=JSON.parse(localStorage.getItem(SAVE_KEY)||'null');
  if(isValidSave(candidate))saved=candidate;
}catch{/* Storage is optional. */}
if(matchMedia('(prefers-reduced-motion: reduce)').matches)settings.motion=false;
function subtitle(text,seconds=7){$('subtitle').textContent=text;$('subtitle').style.opacity='1';subtitleUntil=time+seconds;}
function save(){
  if(!game||game.phase==='won')return;
  saved=saveGame(game);
  try{localStorage.setItem(SAVE_KEY,JSON.stringify(saved));}catch{subtitle('This browser could not store the checkpoint.');}
}
function setMode(value){
  if(mode===value)return;mode=value;document.body.classList.toggle('controller-mode',value==='controller');
  for(const element of document.querySelectorAll('[data-controller]'))element.textContent=element.dataset[value==='controller'?'controller':'keyboard'];
  if(value==='keyboard'){controllerCrouch=false;document.querySelectorAll('.controller-focus').forEach(e=>e.classList.remove('controller-focus'));}
}
function controls(){
  const move=pad?.move||{x:0,y:0};
  return{forward:Math.max(Number(keys.has('KeyW')||keys.has('ArrowUp')),-move.y,0),
    backward:Math.max(Number(keys.has('KeyS')||keys.has('ArrowDown')),move.y,0),
    left:Math.max(Number(keys.has('KeyA')||keys.has('ArrowLeft')),-move.x,0),
    right:Math.max(Number(keys.has('KeyD')||keys.has('ArrowRight')),move.x,0),
    sprint:keys.has('ShiftLeft')||keys.has('ShiftRight')||pad?.sprint,
    brake:keys.has('Space')||pad?.sprint,
    crouch:keys.has('ControlLeft')||keys.has('ControlRight')||keys.has('KeyC')||controllerCrouch};
}
async function lockPointer(){
  try{await canvas.requestPointerLock();return document.pointerLockElement===canvas;}
  catch{subtitle('Click Resume to capture the mouse.');return false;}
}
function applySettings(){
  sound.configure(settings);view?.configure(settings);
  $('grain').style.display=settings.motion?'':'none';
  for(const key of ['volume','sensitivity','controllerSensitivity','brightness']){
    $(key).value=settings[key];$(`${key}-value`).textContent=`${settings[key]}%`;
  }
  $('quality').value=settings.quality;
  for(const key of ['motion','scares','invertControllerY'])$(key).checked=settings[key];
}
async function start(continuing=false){
  sound.pause();game=createGame(continuing?saved:null);paused=false;endingAt=0;
  keys.clear();controller.suppress();controllerCrouch=false;
  for(const id of ['menu','ending','pause','guide','settings','capture','reading'])$(id).hidden=true;
  $('hud').hidden=false;document.activeElement?.blur();expanded=false;$('map-panel').classList.remove('expanded');
  save();sound.start().catch(()=>subtitle('Audio is unavailable. Visual cues remain active.'));
  if(!(mode==='controller'&&pad?.connected)&&!await lockPointer())pause();
  subtitle(continuing?'The last signal returns. Pick up the trail.':'Late lights shimmer across Stillwater. For a moment, the shore is peaceful.',6);
  refresh();
}
function pause(){
  if(!game||game.phase!=='playing'||paused)return;
  paused=true;keys.clear();controller.suppress();sound.pause();save();$('pause').hidden=false;
  if(document.pointerLockElement)document.exitPointerLock();
}
async function resume(){
  if(!game)return;
  if(!(mode==='controller'&&pad?.connected)&&!await lockPointer())return;
  paused=false;keys.clear();controller.suppress();$('pause').hidden=true;document.activeElement?.blur();sound.start().catch(()=>{});
}
function title(){
  if(game?.phase!=='won')save();sound.pause();game=null;paused=false;endingAt=0;keys.clear();controller.suppress();
  if(document.pointerLockElement)document.exitPointerLock();
  for(const id of ['hud','pause','ending','capture','binocular-view','hide-view','reading','rush-warning'])$(id).hidden=true;
  $('menu').hidden=false;$('continue').hidden=!saved;document.body.classList.remove('in-optics');$('danger').style.opacity='0';
}
function openModal(id){
  menuReturn=!$('pause').hidden?'pause':'menu';$(menuReturn).hidden=true;$(id).hidden=false;controller.suppress();lastMenu=null;
}
function closeModals(){for(const id of ['settings','guide'])$(id).hidden=true;$(menuReturn||'menu').hidden=false;controller.suppress();lastMenu=null;}
function openDocument(id){
  if(!game)return;
  const text=documentText(id,game);readingReturn=paused;
  paused=true;keys.clear();controller.suppress();sound.pause();save();
  $('pause').hidden=true;$('reading').hidden=false;
  $('document-title').textContent=text.title;$('document-body').textContent=text.body;
  $('document-inscription').textContent=text.inscription||'';$('document-inscription').hidden=!text.inscription;
  $('document-hidden').textContent=text.hidden||'';$('document-hidden').hidden=!text.hidden;
  $('document-thought').textContent=text.thought;$('document-sheet').classList.toggle('long-letter',id==='note');
  $('reading').querySelector('.modal-panel').scrollTop=0;
  if(document.pointerLockElement)document.exitPointerLock();
  $('close-reading').focus({preventScroll:true});lastMenu=null;
}
function closeDocument(){
  $('reading').hidden=true;$('pause').hidden=false;
  if(!readingReturn)resume();
  controller.suppress();lastMenu=null;
}
function menu(){return ['reading','settings','guide','pause','ending','menu'].map($).find(e=>!e.hidden);}
function focusControl(element,scroll=true){
  document.querySelectorAll('.controller-focus').forEach(e=>e.classList.remove('controller-focus'));
  element.classList.add('controller-focus');element.focus({preventScroll:true});
  if(scroll)element.scrollIntoView({block:'nearest'});
}
function controllerMenu(element,dt){
  if(mode!=='controller')return;
  const list=[...element.querySelectorAll('button:not(:disabled),input,select')].filter(e=>e.getClientRects().length);
  if(!list.length)return;
  let index=list.indexOf(document.activeElement);
  if(lastMenu!==element||index<0){index=0;focusControl(list[index],element.id!=='reading');}lastMenu=element;
  if(pad.menuY){index=(index+pad.menuY+list.length)%list.length;focusControl(list[index]);}
  const selected=list[index];
  if(pad.menuX){
    if(selected.type==='range')selected.value=clamp(Number(selected.value)+pad.menuX*5,Number(selected.min),Number(selected.max));
    else if(selected instanceof HTMLSelectElement)selected.selectedIndex=clamp(selected.selectedIndex+pad.menuX,0,selected.options.length-1);
    selected.dispatchEvent(new Event('input'));
  }
  const panel=element.querySelector('.modal-panel');if(panel)panel.scrollTop+=pad.look.y*dt*450;
  if(pad.back||pad.pause){
    if(element.id==='reading')closeDocument();
    else if(['settings','guide'].includes(element.id))closeModals();
    else if(element.id==='pause')resume();
    else if(element.id==='ending')title();
    return;
  }
  if(pad.confirm)selected.click();
}
function toggleLight(){
  if(game.hiding||game.binoculars||['approach','hide'].includes(game.stage)){subtitle('Keep the light covered.',3);return;}
  game.flashlight=!game.flashlight;sound.event('flashlight',game);
}
function useOptics(){toggleBinoculars(game);}
function toggleMap(){expanded=!expanded;$('map-panel').classList.toggle('expanded',expanded);}
function poll(dt){
  const cameraWasDown=!!controller.buttons[11];
  const flareWasDown=!!controller.buttons[6];
  pad=controller.poll(time,document.hasFocus()&&!document.hidden);
  const cameraPressed=!cameraWasDown&&controller.buttons[11]&&!controller.waitForNeutral;
  const flarePressed=!flareWasDown&&controller.buttons[6]&&!controller.waitForNeutral;
  $('controller-status').textContent=pad.connected?'CONTROLLER CONNECTED / A TO SELECT / RT BINOCULARS'
    :pad.status==='unavailable'?'CONTROLLER ACCESS UNAVAILABLE / KEYBOARD AND MOUSE READY':'KEYBOARD / MOUSE / STANDARD CONTROLLER';
  if(pad.disconnected&&mode==='controller'){pause();setMode('keyboard');return;}
  if(pad.active)setMode('controller');
  const activeMenu=menu();if(activeMenu){controllerMenu(activeMenu,dt);return;}
  if(!game||paused||game.phase!=='playing')return;
  if(pad.pause){pause();return;}
  if(pad.back){if(game.hiding||game.operatingLens)act(game,world);else controllerCrouch=!controllerCrouch;}
  if(pad.light)toggleLight();if(pad.map)toggleMap();if(pad.flare)useOptics();
  if(cameraPressed)toggleDrivingView(game);
  if(flarePressed)throwFlare(game,world);
  const scale=game.binoculars?1/game.zoom:game.hiding?.5:1;
  if(!game.operatingLens)lookWithController(game.player,pad.look,dt,settings.controllerSensitivity*scale,settings.invertControllerY);
  if(game.binoculars&&pad.menuY&&Math.abs(pad.move.y)<.55)changeZoom(game,-pad.menuY);
  if(pad.confirm)act(game,world);
}
$('start').onclick=()=>start();$('continue').onclick=()=>start(true);
$('resume').onclick=resume;$('quit').onclick=title;$('ending-menu').onclick=title;
$('retry').onclick=()=>start(game?.phase==='dead');
$('guide-toggle').onclick=()=>openModal('guide');$('settings-toggle').onclick=()=>openModal('settings');
$('pause-settings').onclick=()=>openModal('settings');
$('close-reading').onclick=closeDocument;
$('read-note').onclick=()=>openDocument('note');$('read-scroll').onclick=()=>openDocument('scroll');
$('read-paper-scroll').onclick=()=>openDocument('paper-scroll');$('read-priest-note').onclick=()=>openDocument('priest-note');
document.querySelectorAll('.close-modal').forEach(button=>button.onclick=closeModals);
for(const key of Object.keys(defaults))$(key).addEventListener('input',()=>{
  settings[key]=typeof defaults[key]==='boolean'?$(key).checked:typeof defaults[key]==='number'?Number($(key).value):$(key).value;
  applySettings();try{localStorage.setItem(SETTINGS_KEY,JSON.stringify(settings));}catch{/* Keep settings in memory. */}
});
canvas.onclick=()=>{if(paused)resume();else if(game?.phase==='playing'){lockPointer();sound.start().catch(()=>{});}};
canvas.addEventListener('contextmenu',event=>event.preventDefault());
canvas.addEventListener('mousedown',event=>{if(event.button===2&&game?.phase==='playing'&&!paused)useOptics();});
canvas.addEventListener('wheel',event=>{if(game?.binoculars&&!paused){event.preventDefault();changeZoom(game,-Math.sign(event.deltaY));}},{passive:false});
document.addEventListener('pointerdown',()=>setMode('keyboard'));
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==canvas)pause();});
document.addEventListener('mousemove',event=>{
  if(!game||paused||game.phase!=='playing'||game.operatingLens||document.pointerLockElement!==canvas)return;
  if(!event.movementX&&!event.movementY)return;setMode('keyboard');
  const multiplier=.0017*settings.sensitivity/50/(game.binoculars?game.zoom:1);
  game.player.yaw-=event.movementX*multiplier;
  game.player.pitch=clamp(game.player.pitch-event.movementY*multiplier,-1.42,1.42);
});
document.addEventListener('keydown',event=>{
  setMode('keyboard');
  if(!$('reading').hidden&&['Escape','KeyE'].includes(event.code)){event.preventDefault();if(!event.repeat)closeDocument();return;}
  if(!game||paused||game.phase!=='playing')return;
  if(['KeyW','KeyA','KeyS','KeyD','KeyE','KeyF','KeyB','KeyM','KeyC','KeyV','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Equal','Minus','BracketLeft','BracketRight'].includes(event.code))event.preventDefault();
  keys.add(event.code);if(event.repeat)return;
  if(event.code==='Escape')pause();
  if(event.code==='KeyE')act(game,world);
  if(event.code==='KeyF')toggleLight();
  if(event.code==='KeyM')toggleMap();
  if(event.code==='KeyB')useOptics();
  if(event.code==='KeyV')toggleDrivingView(game);
  if(event.code==='KeyG')throwFlare(game,world);
  if(event.code==='KeyJ'&&(game.noteRead||game.scrollRead))openDocument(game.noteRead?'note':'scroll');
  if(['Equal','BracketRight'].includes(event.code))changeZoom(game,1);
  if(['Minus','BracketLeft'].includes(event.code))changeZoom(game,-1);
});
document.addEventListener('keyup',event=>keys.delete(event.code));
addEventListener('blur',()=>{keys.clear();controller.suppress();pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
addEventListener('beforeunload',()=>{if(game?.phase!=='won')save();});
$('enable-audio').onclick=()=>sound.start().catch(()=>{});
function events(){
  for(const event of game.events.splice(0)){
    sound.event(event.type,game);
    const text={
      stairs:'The exterior stair winds toward the gallery. The lantern has no power.',
      blackout:'Every window goes dark. A column of smoke rises from the northern forest. The watchtower has a better view.',
      summit:game.hasBinoculars?'The whole basin is visible from here. Inspect the northern treeline.'
        :"The keeper left field glasses on the desk. The room opens off this gallery.",
      'optics-missing':"There are binoculars in the watchtower's keeper room.",
      'optics-collected':'The field glasses still work. Return to the gallery and examine the figure at 20x.',
      ground:'The shore road is ahead. Keep to cover.',
      revealed:'The beacon exposed you. Hide quickly! Get under the keeper\'s bed or inside the wardrobe.',
      'search-house':'The last stair creaks. Footsteps cross the watch room.',
      hide:'You draw the light beneath your coat. Stay still.',
      unhide:'Listen before moving.',
      departed:'The footsteps recede toward the shore road. The burned clearing is still waiting.',
      spotted:'She has seen you. Break the sightline.',
      lost:'She is following your last trace. Leave it behind.',
      clear:'The search has moved on.',
      'grid-seen':'A chain holds the substation gate shut. The feeder cabinet is dark.',
      locked:'A utility padlock. The access key is missing.',
      key:'A scorched tag reads NORTH FEEDER. The key is intact.',
      unlock:'The chain falls away. The main feeder is inside.',
      power:'The contactor closes. Streetlights return, and the service-hut door swings open.',
      'fuse-failed':'A fuse ruptures. The entire shore falls dark again. Footsteps are racing toward the facility.',
      'flare-rescue':'Flares rise from the road in front of the lighthouse. She races toward their launch point. Someone is waving upstairs.',
      'friend-seen':'A figure is waving from the gallery. Whoever sent those flares just saved your life.',
      'workshop-key':'KASAI ELECTRICAL. A workshop key, but no address. The workshop is not yet marked on your survey.',
      'workshop-marked':'A service annotation identifies Kasai Electrical. Its location is now marked on your map.',
      'workshop-locked':'The electrical workshop is locked. Its service key is missing.',
      'workshop-open':'The workshop lock turns. Access is secured.',
      'flare-collected':'A delayed signal flare. Aim at clear ground and press G / LT. The fifteen-second fuse begins after landing.',
      'flare-empty':'No flares remain in your pack.',
      'flare-invalid':'Lower the binoculars. On foot and out of cover, aim down at clear ground within 35 metres.',
      'flare-thrown':'The flare is away. Move before it burns.',
      'flare-landed':'The flare has landed. Fifteen seconds.',
      'flare-burst':'The flare ignites. Her attention turns toward the light.',
      'pool-inscription':POOL_INSCRIPTION,
      'moon-water':'The long paper settles over the reflected moon. Pale marks begin to gather beneath the writing.',
      'house-revealed':'A second message emerges. The concealed address is now marked on your survey.',
      'fuse-collected':'A replacement ceramic feeder fuse. The black seal and the Geisha must be dealt with before the power can stay on.',
      'holy-water':'A sealed flask of holy water. The priest left a note beside it.',
      'dark-barrier':'Dark magic seals the feeder gate. The smoke burns; do not push into it. Holy water may break the seal.',
      'seal-cleansed':'The holy water breaks the black seal. The feeder entrance is clear.',
      'guardian-locked':'A heavy pedestal with a concealed locking pin. Someone in town must know how it turns.',
      'guardian-turned':'Stone scrapes against stone. Its face must meet the moon, not the lake.',
      'guardian-aligned':'Moonlight catches its eyes. The guardian has found its bearing.',
      'moonstone-revealed':'The three guardians agree. A blue light gathers on the lighthouse Marine Drive.',
      'moonstone-collected':'The moonstone is warm. First trap the Geisha at the burned clearing; then restore the feeder and carry the stone to the main lantern.',
      'trap-reserve':'Three workshop signals recovered. Keep the sealed final flare for the prepared cage; the other signals can be thrown normally.',
      'flare-reserved':'The final sealed signal belongs beneath the prepared cage. Raise the cage at the clearing first.',
      'cage-set':'The cage rises onto its ropes. Send a flare beneath it and wait at the winch. Cut only when she enters.',
      'cage-wait':'Keep your hand near the rope. Let the signal draw her completely under the cage.',
      'cage-caught':'The rope parts. Iron slams around her, and the scream tears through the clearing.',
      'repair-unsafe':'She will destroy the feeder again. Trap her before restoring the current.',
      'repair-cursed':'The black seal still binds the feeder. Cleanse the gate with holy water.',
      'fuse-missing':'The carrier needs a replacement fuse. Kasai Electrical is in the middle valley.',
      'power-stable':'The new fuse holds. Street lamps and indoor lights return. The main lantern access is now unlocked.',
      'lantern-locked':game.hasMoonstone?'The main lantern remains sealed until the Geisha is caged and the feeder is safe.':'The main lantern is sealed.',
      'lantern-open':'The main lighthouse room opens. Follow the straight stair above the keeper\'s room.',
      'moonstone-installed':'The moonstone sits before the Fresnel lens. Use the brass wheel to turn its light toward the cage.',
      'lens-control':'A/D or left stick turns the lens; W/S tilts it. Hold Shift / LB for fine adjustments. Binoculars still work. E / A leaves the controls.',
      'lens-leave':'The lens holds its bearing.',
      'lens-quiet':'Only the ordinary light remains. It is time to return to the keeper\'s room.',
      'banished':'The moonstone light chars the pale face into drifting ash. The Geisha is gone. Return to the keeper\'s room.',
      'final-blackout':'Now what happened? Not again. I should check the balcony.',
      'bed-wait':'Something is happening outside. Check the balcony first.',
      celebration:'Flares flower over the lake. This time, the signals are for you. Watch as long as you like; E at the keeper bed ends the night.',
      'car-enter':'W / S: throttle and reverse. A / D: steer. Space / LB: brake. V / R3: change view. E / A: leave when stopped.',
      'car-brake':'The car stops. Press interact again to leave.',
      'car-blocked':'The doors are obstructed. Move to a clear stretch of road.',
      'car-exit':'The engine falls quiet. Listen before moving.',
    }[event.type];
    if(text)subtitle(text,['revealed','summit','departed'].includes(event.type)?10:6);
    if(['key','unlock','departed','checkpoint'].includes(event.type))save();
    if(event.type==='document')openDocument(event.id);
    if(event.type==='death'){
      save();keys.clear();game.binoculars=false;
      if(document.pointerLockElement)document.exitPointerLock();
      $('capture').hidden=!settings.scares||game.deathCause==='smoke';endingAt=time+(settings.scares?1.1:.1);
    }
    if(event.type==='win'){
      saved=null;try{localStorage.removeItem(SAVE_KEY);}catch{/* The ending works without storage. */}
      if(document.pointerLockElement)document.exitPointerLock();showEnding(true);
    }
  }
}
function showEnding(won){
  $('capture').hidden=true;$('hud').hidden=true;$('binocular-view').hidden=true;$('hide-view').hidden=true;$('ending').hidden=false;
  $('ending-eyebrow').textContent=won?'THE GEISHA BANISHED / STILLWATER':'SIGNAL LOST';
  $('ending-title').textContent=won?'The shore answers.':'The dark found you.';
  $('ending-description').textContent=won?'The cage is empty. The curse is broken. Across the lake, the last signals fade as the keeper finally sleeps.'
    :game.deathCause==='smoke'?'The dark seal is lethal. Stay back from the feeder smoke and return with the priest\'s holy water.'
      :'A door is not enough. Break her view, find cover, and wait for the footsteps to pass.';
  $('ending-stats').textContent=`${Math.floor(game.elapsed/60)}:${Math.floor(game.elapsed%60).toString().padStart(2,'0')} / ${Math.round(game.walked+game.driven)} METRES`;
  $('retry').textContent=won?'RETURN TO SOUTH QUAY':'RETURN TO CHECKPOINT';
  $('danger').style.opacity='0';
}
const map=$('map').getContext('2d'),background=document.createElement('canvas');
background.width=background.height=420;
function mapPoint(p){return{x:12+(p.x+MAP_SIZE/2)/MAP_SIZE*396,y:12+(p.z+MAP_SIZE/2)/MAP_SIZE*396};}
function drawPath(ctx,path,color,width=1){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
  path.forEach((p,i)=>{const a=mapPoint(p);if(!i)ctx.moveTo(a.x,a.y);else ctx.lineTo(a.x,a.y);});ctx.stroke();
}
function createMap(){
  const ctx=background.getContext('2d');ctx.fillStyle='#0a1a1e';ctx.fillRect(0,0,420,420);
  for(let offset=45;offset<265;offset+=35)drawPath(ctx,Array.from({length:97},(_,i)=>shorePoint(i/96*Math.PI*2,offset)),'#809b761b');
  ctx.beginPath();for(let i=0;i<=128;i++){const p=mapPoint(shorePoint(i/128*Math.PI*2));if(!i)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);}
  ctx.closePath();ctx.fillStyle='#325660';ctx.fill();
  ctx.fillStyle='#7fa0a4';ctx.font='10px monospace';ctx.textAlign='center';ctx.fillText('STILLWATER',210,205);ctx.fillText('LAKE',210,221);
  for(const road of ROADS)drawPath(ctx,road,'#c7c7a580',2);
  for(const stair of STAIR_PATHS)drawPath(ctx,stair,'#bba67c99');
  drawPath(ctx,GRID_APPROACH,'#bba67c99',1.5);
  drawPath(ctx,SHRINE_APPROACH,'#bba67c99',1.5);
  for(const trail of [FOREST_PATH,GRID_ROAD])drawPath(ctx,trail,'#bba67c99',1.5);
  drawPath(ctx,PROMENADE,'#789b9160');
  for(const b of BUILDINGS){const p=mapPoint(b);ctx.fillStyle=b.open?'#adc5a7':'#6d8078';ctx.fillRect(p.x-2,p.y-2,4,4);}
  ctx.strokeStyle='#a1b1a044';ctx.strokeRect(12,12,396,396);ctx.fillStyle='#c2d0b6';ctx.font='10px monospace';ctx.fillText('N',210,25);
}
function drawMap(){
  map.clearRect(0,0,420,420);map.drawImage(background,0,0);
  const target=objectiveTarget(game),sides=sideObjectives(game);
  function marker(target,color,size=18){
    if(!target?.point)return;
    const goal=mapPoint(target.point);map.strokeStyle=color;map.lineWidth=2;
    map.beginPath();map.arc(goal.x,goal.y,6,0,Math.PI*2);map.stroke();
    map.font=`bold ${size}px monospace`;map.textAlign='left';
    const width=map.measureText(target.label).width+14,x=clamp(goal.x+12,14,406-width),y=clamp(goal.y-24,28,390);
    map.fillStyle='#071317ed';map.fillRect(x,y-15,width,23);
    map.beginPath();map.moveTo(goal.x,goal.y-6);map.lineTo(clamp(goal.x,x,x+width),y+8);map.stroke();
    map.fillStyle=color;map.fillText(target.label,x+7,y+1);
  }
  if(game.mapRead||game.workshopOpen)drawPath(map,WORKSHOP_APPROACH,'#91bacb',1.5);
  for(const side of sides)marker(side,'#91bacb',12);
  if((game.mapRead||game.workshopOpen)&&!sides.some(s=>s.point===WORKSHOP)&&target.point!==WORKSHOP)
    marker({point:WORKSHOP,label:'ELECTRICAL WORKSHOP'},'#91bacb',11);
  if(game.priestNoteRead&&!game.gargoylesSolved)for(const [i,g]of GARGOYLES.entries()){
    const p=mapPoint(g),aligned=game.gargoyleTurns[i]===0;
    map.save();map.translate(p.x,p.y);map.rotate(-(MOON_YAW+game.gargoyleTurns[i]*Math.PI/6));
    map.strokeStyle=aligned?'#acdfec':'#d7c5a2';map.lineWidth=2;map.beginPath();map.moveTo(0,0);map.lineTo(0,9);map.stroke();
    map.restore();map.fillStyle=aligned?'#acdfec':'#d7c5a2';map.font='12px monospace';map.textAlign='left';map.fillText(`G${i+1}`,p.x+5,p.y-4);
  }
  marker(target,'#f3d996');
  if(game.gridSeen){const p=mapPoint(GRID);map.strokeStyle=game.gateOpen?'#96c994':'#b2866d';map.strokeRect(p.x-8,p.y-7,16,14);}
  if(game.survey&&!game.banished){const p=mapPoint(game.survey);map.strokeStyle='#d59183';map.beginPath();map.arc(p.x,p.y,5,0,Math.PI*2);map.stroke();}
  for(const car of game.cars){const p=mapPoint(car);map.fillStyle='#8dc3d2';map.fillRect(p.x-2,p.y-2,4,4);}
  const p=mapPoint(game.player);map.save();map.translate(p.x,p.y);map.rotate(-game.player.yaw);
  map.fillStyle='#e3edcc';map.beginPath();map.moveTo(0,-6);map.lineTo(-4,5);map.lineTo(0,3);map.lineTo(4,5);map.closePath();map.fill();map.restore();
  $('map').setAttribute('aria-label',`Town survey; current objective: ${target.label}${game.mapRead||game.workshopOpen?'; electrical workshop marked':''}${sides.filter(s=>s.point).map(s=>`; ${s.label}`).join('')}`);
  $('map-caption').textContent=game.banished?'STILLWATER / THE CURSE IS BROKEN':game.stage==='gargoyles'?`GUARDIANS / ${game.gargoyleTurns.filter(n=>n===0).length} OF 3 ALIGNED`
    :game.stage==='arrival'?'STILLWATER / MARINE DRIVE'
    :game.survey?`LAST SIGHTING / ${Math.floor(game.elapsed-game.survey.time)}s AGO`
    :game.hasBinoculars?'NO PURSUER FIX / USE BINOCULARS':'FIELD GLASSES / WATCH ROOM';
}
function refresh(){
  if(!game)return;
  $('rush-warning').hidden=paused||game.phase!=='playing'||game.encounter!=='approach'||!!game.hiding;
  const [title,detail]=objective(game);$('objective-text').textContent=title;$('objective-detail').textContent=detail;
  const sides=sideObjectives(game);$('side-objective').hidden=!sides.length;
  $('side-objective').textContent=sides.map(side=>`${side.title} ${side.detail}`).join('\n');
  $('inventory').textContent=[game.hasBinoculars?'FIELD GLASS / 2-20x':'PERSONAL TORCH',
    game.workshopKey?'WORKSHOP KEY':game.key?'UTILITY KEY':'',game.noteRead?'LETTER':'',
    game.fuseFound&&!game.powerStable?'FEEDER FUSE':'',game.holyWaterFound&&!game.barrierCleared?'HOLY WATER':'',
    game.hasMoonstone&&!game.moonstonePlaced?'MOONSTONE':'',
    game.pickedFlares.length?`FLARES ${game.flareStock} / 5${trapReserve(game)?' (1 SEALED)':''}`:''].filter(Boolean).join(' / ');
  $('flare-control').hidden=!game.pickedFlares.length;
  const armed=game.flares.find(f=>f.state==='armed');
  $('flare-timer').hidden=!armed;$('flare-timer').textContent=armed?`FLARE FUSE / ${Math.ceil(armed.detonatesAt-game.elapsed)}s`:'';
  $('read-note').hidden=!game.noteRead;$('read-scroll').hidden=!game.scrollRead;
  $('read-paper-scroll').hidden=!game.paperScrollRead;$('read-priest-note').hidden=!game.priestNoteRead;
  $('lens-status').hidden=!game.moonstonePlaced||game.banished;
  $('lens-status').textContent=`LUNAR CONTACT / ${Math.min(5,game.beamFocus).toFixed(1)} / 5s${game.operatingLens?' / E: LEAVE WHEEL':''}`;
  $('optics-control').hidden=!game.hasBinoculars;
  const bearing=((-game.player.yaw*180/Math.PI)%360+360)%360,dirs=['N','NE','E','SE','S','SW','W','NW'];
  $('heading').textContent=`${dirs[Math.round(bearing/45)%8]} ${Math.round(bearing).toString().padStart(3,'0')}`;
  $('position').textContent=`${Math.round(game.player.x+MAP_SIZE/2)} E / ${Math.round(MAP_SIZE/2-game.player.z)} N`;
  const action=interaction(game,world);
  $('interaction').hidden=!action||game.binoculars;
  if(action)$('interaction').querySelector('span').textContent=action.label;
  const hidden=!!game.hiding,seen=ghostCanSee(game,world);
  $('stealth').textContent=game.banished?'THE SHORE IS SAFE':game.darkExposure>0?'LETHAL SMOKE / STEP BACK':game.ghostTrapped?'GEISHA / CAGED':
    game.power?'SHORE LIGHTS ON':hidden?'CONCEALED / KEEP STILL':game.encounter==='search'?'FOOTSTEPS INSIDE':
    game.enemy.mode==='chase'?(seen?'SEEN / BREAK SIGHT':'BREAKING SIGHT'):game.enemy.mode==='search'?'SEARCHING':
      game.encounter==='approach'?'SOMETHING IS COMING':game.hidden?'CONCEALED':game.flashlight?'TORCH EXPOSED':'IN THE DARK';
  $('stance').textContent=game.operatingLens?'LENS CONTROL / A-D, W-S / SHIFT: FINE':game.driving?`DRIVING / ${Math.round(Math.abs(game.cars.find(car=>car.id===game.driving).speed)*3.6)} KM/H / ${game.carView==='first'?'1P':'3P'} [V / R3]`:
    ['stairs','lantern-stairs'].includes(game.place)?`EXTERIOR STAIRS / ${Math.round(game.climb*LIGHTHOUSE.height)}m`:
    hidden?game.hiding.type==='bed'?'BENEATH THE BED':'IN THE WARDROBE':game.player.crouching?'CROUCHED':game.player.sprinting?'SPRINTING':'STANDING';
  $('stamina').style.width=`${game.player.stamina}%`;$('light-status').textContent=game.flashlight?'ON':'OFF';
  $('binocular-view').hidden=!game.binoculars;document.body.classList.toggle('in-optics',game.binoculars);
  $('zoom-readout').textContent=`${game.zoom}x`;
  $('optics-target').textContent=game.operatingLens?`LUNAR CONTACT / ${Math.min(5,game.beamFocus).toFixed(1)} / 5s`:
    game.stage==='scout'?(game.clueFocus>0?`FIGURE / HOLD STEADY ${Math.min(5,game.clueFocus).toFixed(1)} / 5s`
    :game.zoom<20?'20x REQUIRED / INCREASE MAGNIFICATION':'SCAN THE FAR TREELINE')
    :game.stage==='signal'?(game.friendFocus?'FIGURE / WAVING FROM GALLERY':'INSPECT THE WATCHTOWER GALLERY')
    :game.survey&&game.elapsed-game.survey.time<.3?'FIGURE / POSITION RECORDED':'SURVEY MODE';
  $('hide-view').hidden=!hidden;$('hide-view').className=hidden?game.hiding.type:'';
  $('hide-label').textContent=hidden?'STAY STILL / LISTEN':'';
  drawMap();
}
function frame(ms){
  requestAnimationFrame(frame);const dt=Math.min((ms-lastFrame)/1000||.016,.05);lastFrame=ms;time+=dt;frames++;
  poll(dt);
  if(game){
    if(!paused){updateGame(game,controls(),dt,world);events();sound.update(game);}
    if(game.phase==='dead'&&endingAt&&time>=endingAt){endingAt=0;showEnding(false);}
    const p=game.player,bob=settings.motion&&p.moving&&!game.driving&&!paused&&!game.binoculars?Math.sin(game.stepClock*Math.PI*2)*.025:0;
    const rig=drivingCamera(game,world);
    if(rig){
      view.camera.position.set(rig.position.x,rig.position.y,rig.position.z);
      view.camera.lookAt(rig.target.x,rig.target.y,rig.target.z);
    }else{
      const targetY=playerEye(game)+bob;
      view.camera.position.x=p.x;view.camera.position.z=p.z;
      if(Math.abs(view.camera.position.y-targetY)>4||game.hiding||game.driving)view.camera.position.y=targetY;
      else view.camera.position.y+=(targetY-view.camera.position.y)*Math.min(1,dt*15);
      view.camera.rotation.set(p.pitch,p.yaw,0,'YXZ');
    }
    const fov=game.binoculars?zoomedFov(73,game.zoom):p.sprinting?78:73;
    view.camera.fov+=(fov-view.camera.fov)*Math.min(1,dt*17);view.camera.updateProjectionMatrix();
    $('danger').style.opacity=game.phase==='playing'?String(game.threat*.28):'0';
    if(time>subtitleUntil)$('subtitle').style.opacity='0';
    refresh();
  }else{
    view.camera.position.set(LIGHTHOUSE.x-60,heightAt(LIGHTHOUSE.x,LIGHTHOUSE.z)+80,LIGHTHOUSE.z+5);view.camera.lookAt(30,40,-180);
  }
  $('enable-audio').hidden=!game||paused||game.phase!=='playing'||!sound.ctx||sound.ctx.state==='running';
  view.animate(time,game);
}
function zoomedFov(base,zoom){return 2*Math.atan(Math.tan(base*Math.PI/360)/zoom)*180/Math.PI;}
async function boot(){
  applySettings();
  try{
    const clips=sound.preload();world=createWorldData();
    view=await createScene(canvas,world,p=>{$('load-bar').style.width=`${Math.min(100,p*100)}%`;$('load-text').textContent=`Receiving materials / ${Math.round(p*100)}%`;});
    await clips;applySettings();createMap();$('capture-face').src=view.faceURL;
    if(sound.missingClip){$('menu-error').hidden=false;$('menu-error').textContent='The alert recording is missing. Synthesized audio remains available.';}
    $('start').disabled=false;$('start-label').textContent='ENTER STILLWATER';$('loading').hidden=true;$('continue').hidden=!saved;
    if(import.meta.env.DEV&&new URLSearchParams(location.search).has('test'))window.__hollow={
      get game(){return game;},get paused(){return paused;},get frames(){return frames;},get audio(){return sound;},world,view,
    };
    requestAnimationFrame(frame);
  }catch(error){console.error(error);$('menu-error').hidden=false;$('menu-error').textContent='The shore could not load. Check WebGL 2 support and the local town textures.';}
}
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();pause();$('pause').querySelector('p').textContent='Graphics context lost. Reload to resume from your checkpoint.';});
boot();
