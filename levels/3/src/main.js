import './style.css';
import { Controller, lookWithController } from '../../2/src/controller.js';
import { createScene } from './world.js';
import { Soundscape } from './audio.js';
import { BOAT_DOCKS, ISLAND_DOCK, aboard, drivenVehicle } from './core.js';
import { createWorldData, createGame, createTownGame, saveGame, updateGame, interact as act, interaction, objective, objectiveTarget, playerEye, blocked,
  toggleBinoculars, changeZoom, toggleDrivingView, drivingCamera, clamp, shorePoint, LIGHTHOUSE, FIRE, ISLAND,
  GRID, BUILDINGS, ROADS, FOREST_PATH, GRID_ROAD, GRID_APPROACH, PROMENADE, MAP_SIZE, STAIR_PATHS, heightAt, ghostCanSee, aimsAt, lineOfSight } from './core.js';
import { isValidSave,sideObjectives,throwFlare,documentText,POOL_INSCRIPTION,SHRINE_APPROACH,WORKSHOP_APPROACH,
  GARGOYLES,MOON_YAW,WORKSHOP,LANTERN_MARKET,PINE_SHRINE,RIDGE_CASTLE,EAST_HIGHLANDS,HIGH_SCHOOL,EAST_STREAM,SAKURA_HOUSE,YOKOCHO_MARKET,trapReserve } from './core.js';
import { SEASONS, TOWN_SAVE_KEY, WEATHERS, formatClock, isValidTownSave, setTownPreset, townNow, townPeriodLabel } from './town-life.js';
import { DISCOVERIES, PHOTO_SUBJECTS, ensureTownBikes, snapPhoto } from './town-activities.js';
import { TOWN_PLACES } from './residents.js';

const $ = (id) => document.getElementById(id), canvas=$('scene'), sound=new Soundscape(), controller=new Controller(), keys=new Set();
const SAVE_KEY='hollow-signal-level-3-save-v1',SETTINGS_KEY='hollow-signal-level-3-settings-v1',MODE_KEY='hollow-signal-level-3-mode-v1';
const defaults={volume:65,sensitivity:50,controllerSensitivity:50,brightness:100,quality:'balanced',motion:true,scares:true,invertControllerY:false};
let settings={...defaults},saved=null,townSaved=null,lastMode='town',world,view,game=null,menuPreview=null,paused=false,mode='keyboard',pad=null,controllerCrouch=false;
let lastFrame=0,time=0,frames=0,subtitleUntil=0,menuReturn=null,lastMenu=null,expanded=false,endingAt=0;
let readingReturn=false,arcadeTimer=null,lastMapDraw=-1,lastMapAria='',lastMapCaption='';
const domCache=new Map();
function setText(id,val){const k='t:'+id;if(domCache.get(k)!==val){domCache.set(k,val);$(id).textContent=val;}}
function setHidden(id,val){const b=!!val,k='h:'+id;if(domCache.get(k)!==b){domCache.set(k,b);$(id).hidden=b;}}
function syncMenuPreview(){
  if(!$('menu-time'))return;
  if(!menuPreview)menuPreview=createTownGame();
  const hour=Number($('menu-time').value),season=$('menu-season').value,weather=$('menu-weather').value;
  setTownPreset(menuPreview,{hour,season,weather,festival:season==='summer'&&hour>=18});
  const now=townNow(menuPreview.life);
  const eyebrow=document.querySelector('#menu .eyebrow');
  if(eyebrow&&now)eyebrow.textContent=`STILLWATER / ${formatClock(now.minuteOfDay)} · ${now.season.toUpperCase()} · ${now.weather.toUpperCase()}`;
}
try{
  const parsed=JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}');
  for(const key of ['volume','sensitivity','controllerSensitivity','brightness'])if(Number.isFinite(parsed[key]))
    settings[key]=clamp(parsed[key],key==='brightness'?65:key==='volume'?0:10,key==='brightness'?160:100);
  for(const key of ['motion','scares','invertControllerY'])if(typeof parsed[key]==='boolean')settings[key]=parsed[key];
  if(['high','balanced','low'].includes(parsed.quality))settings.quality=parsed.quality;
  const candidate=JSON.parse(localStorage.getItem(SAVE_KEY)||'null');
  if(isValidSave(candidate))saved=candidate;
  const townCandidate=JSON.parse(localStorage.getItem(TOWN_SAVE_KEY)||'null');
  if(isValidTownSave(townCandidate))townSaved=townCandidate;
  const storedMode=localStorage.getItem(MODE_KEY);
  if(storedMode==='story'||storedMode==='town')lastMode=storedMode;
}catch{/* Storage is optional. */}
if(matchMedia('(prefers-reduced-motion: reduce)').matches)settings.motion=false;
function subtitle(text,seconds=7){$('subtitle').textContent=text;$('subtitle').style.opacity='1';subtitleUntil=time+seconds;}
function save(){
  if(!game||game.phase==='won')return;
  lastMode=game.life?'town':'story';
  try{localStorage.setItem(MODE_KEY,lastMode);}catch{/* Storage is optional. */}
  if(game.life){
    townSaved=saveGame(game);
    try{localStorage.setItem(TOWN_SAVE_KEY,JSON.stringify(townSaved));}catch{subtitle('This browser could not store Town Life.');}
    return;
  }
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
  for(const id of ['menu','ending','pause','guide','settings','capture','reading','arcade-modal'])$(id).hidden=true;
  $('hud').hidden=false;document.activeElement?.blur();expanded=false;$('map-panel').classList.remove('expanded');lastMapDraw=-1;
  save();sound.start().catch(()=>subtitle('Audio is unavailable. Visual cues remain active.'));
  if(!(mode==='controller'&&pad?.connected)&&!await lockPointer())pause();
  subtitle(continuing?'What a peaceful night':'A full moon, with the city glow reflecting in the lake.',6);
  refresh(true);
}
async function startTown(continuing=false){
  sound.pause();game=createTownGame(continuing?townSaved:null);paused=false;endingAt=0;
  if(world)ensureTownBikes(game.life,world,blocked,Math.random);
  if(!continuing&&$('menu-time')){
    setTownPreset(game,{hour:Number($('menu-time').value),season:$('menu-season').value,weather:$('menu-weather').value});
  }
  keys.clear();controller.suppress();controllerCrouch=false;
  for(const id of ['menu','ending','pause','guide','settings','capture','reading','arcade-modal'])$(id).hidden=true;
  $('hud').hidden=false;document.activeElement?.blur();expanded=false;$('map-panel').classList.remove('expanded');lastMapDraw=-1;
  save();sound.start().catch(()=>subtitle('Audio is unavailable. Visual cues remain active.'));
  if(!(mode==='controller'&&pad?.connected)&&!await lockPointer())pause();
  refresh(true);
}
function switchMode(){
  if(!game||game.phase!=='playing')return;
  save();
  if(game.life)start(false);
  else startTown(!!townSaved);
}
function syncTownPause(){
  $('mode-switch').textContent=game?.life?'START STORY & BLACKOUT →':'SWITCH TO TOWN LIFE →';
  const panel=$('town-life-panel');
  if(!game?.life){panel.hidden=true;return;}
  panel.hidden=false;
  const now=townNow(game.life);
  $('town-weather').textContent=`WEATHER: ${now.weather.toUpperCase()}`;
  $('town-season').textContent=`SEASON: ${now.season.toUpperCase()}`;
  $('town-festival').textContent=`FESTIVAL: ${now.festival?'ON':'OFF'}`;
}
function pause(){
  if(!game||game.phase!=='playing'||paused)return;
  paused=true;keys.clear();controller.suppress();sound.pause();save();syncTownPause();$('pause').hidden=false;
  if(document.pointerLockElement)document.exitPointerLock();
}
async function resume(){
  if(!game)return;
  if(!(mode==='controller'&&pad?.connected)&&!await lockPointer())return;
  paused=false;keys.clear();controller.suppress();$('pause').hidden=true;document.activeElement?.blur();sound.start().catch(()=>{});
}
function title(){
  if(game?.phase!=='won')save();sound.pause();game=null;paused=false;endingAt=0;keys.clear();controller.suppress();
  if(arcadeTimer){clearInterval(arcadeTimer);arcadeTimer=null;}
  if(document.pointerLockElement)document.exitPointerLock();
  for(const id of ['hud','pause','ending','capture','binocular-view','hide-view','reading','rush-warning','arcade-modal'])$(id).hidden=true;
  $('menu').hidden=false;$('continue').hidden=!saved&&!townSaved;
  document.body.classList.remove('in-optics');$('danger').style.opacity='0';
}
function openModal(id){
  menuReturn=!$('pause').hidden?'pause':'menu';$(menuReturn).hidden=true;$(id).hidden=false;controller.suppress();lastMenu=null;
}
function closeModals(){for(const id of ['settings','guide'])$(id).hidden=true;$(menuReturn||'menu').hidden=false;controller.suppress();lastMenu=null;}
function openTownJournal(discovery=null){
  if(!game?.life)return;
  const life=game.life,now=townNow(life);
  readingReturn=paused;paused=true;keys.clear();controller.suppress();sound.pause();save();
  $('pause').hidden=true;$('reading').hidden=false;
  if(discovery){
    $('document-title').textContent=discovery.photoTitle;
    $('document-body').textContent=discovery.story;
    $('document-inscription').textContent=`Discovered at ${discovery.title} (${life.finds.length}/${DISCOVERIES.length} family photographs)`;
    $('document-inscription').hidden=false;
    $('document-hidden').hidden=true;
    $('document-thought').textContent='Saved to your Stillwater Family Album (press J anytime to view).';
  }else{
    const albums=DISCOVERIES.map(d=>life.finds.includes(d.id)?`[x] ${d.photoTitle}\n    ${d.story}`:`[ ] ${d.title} — Undiscovered`).join('\n\n');
    const fishList=Object.entries(life.fishCaught).map(([k,n])=>`${k} x${n}`).join(', ')||'None yet';
    const photoList=PHOTO_SUBJECTS.map(s=>`${life.photos.includes(s.id)?'[x]':'[ ]'} ${s.name}`).join('  ');
    $('document-title').textContent=`Stillwater Almanac — Day ${now.day} (${now.season.toUpperCase()})`;
    $('document-body').textContent=`FAMILY ALBUM (${life.finds.length}/${DISCOVERIES.length})\n${albums}\n\nPHOTOGRAPHY CHECKLIST (${life.photos.length}/${PHOTO_SUBJECTS.length})\n${photoList}`;
    $('document-inscription').textContent=`Fishing Log: ${fishList}\nPack: ${life.inventory.join(', ')||'Empty'}\nArcade High Score: ${life.arcadeBest}`;
    $('document-inscription').hidden=false;
    $('document-hidden').hidden=true;
    $('document-thought').textContent=life.helpedHana?'Elder Hana’s window boxes are blooming outside 17 Willow Lane.':'Collected photographs and moments from around Stillwater.';
  }
  $('document-sheet').classList.remove('long-letter');
  $('reading').querySelector('.modal-panel').scrollTop=0;
  if(document.pointerLockElement)document.exitPointerLock();
  $('close-reading').focus({preventScroll:true});lastMenu=null;
}
function openArcade(){
  if(!game?.life)return;
  paused=true;keys.clear();controller.suppress();sound.pause();
  if(document.pointerLockElement)document.exitPointerLock();
  $('arcade-modal').hidden=false;
  const ctx=$('arcade-canvas').getContext('2d');
  let boatX=160,score=0,ticks=0,drops=Array.from({length:6},(_,i)=>({x:30+i*52,y:-i*40,rock:i%3===1}));
  if(arcadeTimer)clearInterval(arcadeTimer);
  arcadeTimer=setInterval(()=>{
    ticks++;
    if(keys.has('KeyA')||keys.has('ArrowLeft'))boatX=clamp(boatX-6,20,300);
    if(keys.has('KeyD')||keys.has('ArrowRight'))boatX=clamp(boatX+6,20,300);
    ctx.fillStyle='#09191f';ctx.fillRect(0,0,320,220);
    ctx.fillStyle='#1f474d';ctx.fillRect(0,180,320,40);
    for(const d of drops){
      d.y+=3.4;
      if(Math.abs(d.x-boatX)<18&&Math.abs(d.y-184)<14){
        if(d.rock)score=Math.max(0,score-5);else score+=10;
        d.y=-10;d.x=20+Math.random()*280;
      }else if(d.y>228){d.y=-10;d.x=20+Math.random()*280;}
      ctx.fillStyle=d.rock?'#7c6c5d':'#ffbf59';
      ctx.beginPath();ctx.arc(d.x,d.y,d.rock?8:6,0,Math.PI*2);ctx.fill();
    }
    ctx.fillStyle='#8effdf';ctx.fillRect(boatX-16,182,32,10);
    if(score>game.life.arcadeBest)game.life.arcadeBest=score;
    $('arcade-score').textContent=`SCORE ${score} / BEST ${game.life.arcadeBest} / ${Math.max(0,Math.ceil(25-ticks*.05))}s`;
    if(ticks>=500){clearInterval(arcadeTimer);arcadeTimer=null;save();}
  },50);
}
function closeArcade(){
  if(arcadeTimer){clearInterval(arcadeTimer);arcadeTimer=null;}
  $('arcade-modal').hidden=true;save();resume();
}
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
function menu(){return ['arcade-modal','reading','settings','guide','pause','ending','menu'].map($).find(e=>!e.hidden);}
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
  if(game.life?.cycling){sound.event('bike-bell',game);subtitle('Ding-ding! Residents glance over and wave.',3);return;}
  if(game.hiding||game.binoculars||['approach','hide'].includes(game.stage)){subtitle('Keep the light covered.',3);return;}
  game.flashlight=!game.flashlight;sound.event('flashlight',game);
}
function takeTownPhotoOrFlare(){
  if(game.life&&game.binoculars){
    const shot=snapPhoto(game,townNow(game.life),world,lineOfSight,aimsAt);
    sound.event('photo-snap',game);
    subtitle(shot.fresh?`Captured new photo: ${shot.name}! (${shot.total}/${PHOTO_SUBJECTS.length})`:`Snapped ${shot.name}.`,4);
    save();return;
  }
  if(!game.life)throwFlare(game,world);
}
function useOptics(){toggleBinoculars(game);}
function toggleMap(){expanded=!expanded;$('map-panel').classList.toggle('expanded',expanded);lastMapDraw=-1;if(game)drawMap(true);}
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
  if(flarePressed)takeTownPhotoOrFlare();
  const scale=game.binoculars?1/game.zoom:game.hiding?.5:1;
  if(!game.operatingLens)lookWithController(game.player,pad.look,dt,settings.controllerSensitivity*scale,settings.invertControllerY);
  if(game.binoculars&&pad.menuY&&Math.abs(pad.move.y)<.55)changeZoom(game,-pad.menuY);
  if(pad.confirm)act(game,world);
}
$('start').onclick=()=>startTown(false);
$('continue').onclick=()=>lastMode==='story'&&saved?start(true):townSaved?startTown(true):start(true);
$('mode-switch').onclick=switchMode;
$('ingame-mode-btn').onclick=switchMode;
for(const id of ['menu-time','menu-season','menu-weather'])$(id).addEventListener('input',syncMenuPreview);
$('town-dawn').onclick=()=>{setTownPreset(game,{hour:6});syncTownPause();refresh();save();};
$('town-morning').onclick=()=>{setTownPreset(game,{hour:8.5});syncTownPause();refresh();save();};
$('town-day').onclick=()=>{setTownPreset(game,{hour:12.5});syncTownPause();refresh();save();};
$('town-afternoon').onclick=()=>{setTownPreset(game,{hour:15.4});syncTownPause();refresh();save();};
$('town-sunset').onclick=()=>{setTownPreset(game,{hour:18});syncTownPause();refresh();save();};
$('town-night').onclick=()=>{setTownPreset(game,{hour:21.5});syncTownPause();refresh();save();};
$('town-weather').onclick=()=>{const i=(WEATHERS.indexOf(game.life.weather)+1)%WEATHERS.length;setTownPreset(game,{weather:WEATHERS[i]});syncTownPause();refresh();save();};
$('town-season').onclick=()=>{const i=(game.life.seasonIndex+1)%SEASONS.length;setTownPreset(game,{season:SEASONS[i]});syncTownPause();refresh();save();};
$('town-festival').onclick=()=>{const now=townNow(game.life);setTownPreset(game,{festival:!now.festival});syncTownPause();refresh();save();};
$('town-journal').onclick=()=>openTownJournal();
$('arcade-close').onclick=closeArcade;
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
canvas.onclick=()=>{if(paused&&$('arcade-modal').hidden&&$('reading').hidden)resume();else if(game?.phase==='playing'){if(game.life&&game.binoculars&&document.pointerLockElement===canvas)takeTownPhotoOrFlare();else{lockPointer();sound.start().catch(()=>{});}}};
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
  if(!$('arcade-modal').hidden){
    if(event.code==='Escape'){event.preventDefault();if(!event.repeat)closeArcade();return;}
    if(['KeyA','KeyD','ArrowLeft','ArrowRight'].includes(event.code)){event.preventDefault();keys.add(event.code);}
    return;
  }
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
  if(event.code==='KeyG')takeTownPhotoOrFlare();
  if(event.code==='KeyK')switchMode();
  if(event.code==='KeyJ'){if(game.life)openTownJournal();else if(game.noteRead||game.scrollRead)openDocument(game.noteRead?'note':'scroll');}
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
      stairs:'The keeper room of South Quay is at the top of the lighthouse.',
      blackout:'A power cut?. There is smoke visible from the forest area. Perhaps I should take a better look from the watchtower.',
      summit:game.hasBinoculars?'Inspect the forest fire.'
        :"The keeper left field glasses on the desk inside the keeper room.",
      'optics-missing':"There are binoculars in the watchtower's keeper room.",
      'optics-collected':'Return to the gallery and examine the forest fire.',
      ground:'The Geisha is gone for now. I must tread carefully in the city',
      revealed:'Damn, the backup generator of lighthouse went off. Hide quickly! The Geisha is coming.',
      'search-house':'The last stair creaks. Footsteps cross the watch room.',
      hide:'Stay still till the area is safe.',
      unhide:'Listen before moving.',
      departed:'I must investigate the forest fire.',
      spotted:'She has seen you. Break the sightline.',
      lost:'She lost sight of you. Keep cover and wait till she goes away.',
      clear:'It is safe now.',
      'grid-seen':'The substation gate is locked. Perhaps the feeder key will help.',
      locked:'A utility padlock. The access key is missing.',
      key:'This key opens the Feeder Substation Gate.',
      unlock:'The chain falls away. The main feeder is inside.',
      power:'The contactor closes. Streetlights return, and the service-hut door swings open.',
      'fuse-failed':'A fuse ruptures. The entire shore falls dark again. The Geisha might be coming.',
      'flare-rescue':'Flares rise from the road in front of the lighthouse. The Geisha is distracted fortunately.',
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
      'house-revealed':'A second message emerges. It looks like an address.',
      'fuse-collected':'A replacement ceramic feeder fuse.',
      'holy-water':'A sealed flask of holy water.',
      'dark-barrier':'Dark magic seals the feeder gate. I need to find a way to counter it.',
      'seal-cleansed':'The holy water breaks the black seal. The feeder entrance is clear.',
      'guardian-locked':'A heavy pedestal with a concealed locking pin. Someone in town must know how it turns.',
      'guardian-turned':'Stone scrapes against stone. Its face must meet the moon.',
      'guardian-aligned':'Moonlight catches its eyes. The guardian has found its bearing.',
      'moonstone-revealed':'The three guardians agree. A blue light gathers on the lighthouse Marine Drive.',
      'moonstone-collected':'The moonstone is warm. First trap the Geisha at the burned clearing; then restore the feeder and carry the stone to the main lantern.',
      'trap-reserve':'Three workshop signals recovered.',
      'flare-reserved':'The final sealed signal belongs beneath the prepared cage to catch the Geisha',
      'cage-set':'The cage rises onto its ropes. Send a flare beneath it and wait at the winch. Cut when she enters.',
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
      'lens-quiet':'The Geisha is gone for good. It is time to return to the keeper\'s room.',
      'banished':'The moonstone light chars the pale face into drifting ash. The Geisha is gone. Return to the keeper\'s room.',
      'final-blackout':'Now what happened? Not again. I should check the balcony.',
      'bed-wait':'Something is happening outside. Check the balcony first.',
      celebration:'Flares flower over the lake. The city is celebrating; E at the keeper bed ends the night.',
      'car-enter':'W / S: throttle and reverse. A / D: steer. Space / LB: brake. V / R3: change view. E / A: leave when stopped.',
      'car-brake':'The car stops. Press interact again to leave.',
      'car-blocked':'The doors are obstructed. Move to a clear stretch of road.',
      'car-exit':'The engine falls quiet. Listen before moving.',
      'boat-enter':'WASD / left stick: pilot. Space / LB: brake. V / R3: view. E / A: moor at a teal pier.',
      'boat-brake':'Engine idle. Come alongside a marked pier and press E / A to step ashore.',
      'boat-no-dock':'No safe landing here. Approach the open side of a teal pier on the survey.',
      'boat-exit':`Moored at ${event.dock}. Follow the gangway ashore.`,
      'town-ui':event.text,
      'town-talk':event.text,
      'town-shop':event.text,
      'shrine-bell':event.text,
      'fish-cast':event.text,
      'fish-bite':event.text,
      'fish-catch':event.text,
      'bike-enter':event.text,
      'bike-exit':event.text,
      'town-discovery':event.text,
    }[event.type];
    if(text)subtitle(text,['revealed','summit','departed','town-talk','town-discovery'].includes(event.type)?9:6);
    if(event.type==='town-discovery'&&event.discovery)openTownJournal(event.discovery);
    if(event.type==='town-arcade')openArcade();
    if(['key','unlock','departed','checkpoint','town-discovery','fish-catch','town-shop'].includes(event.type))save();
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
function mapPoint(p){
  const scale=396/1750;
  return {x:12+(p.x+600)*scale,y:210+p.z*scale};
}
function drawPath(ctx,path,color,width=1){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
  path.forEach((p,i)=>{const a=mapPoint(p);if(!i)ctx.moveTo(a.x,a.y);else ctx.lineTo(a.x,a.y);});ctx.stroke();
}
function createMap(){
  const ctx=background.getContext('2d');ctx.fillStyle='#0a1a1e';ctx.fillRect(0,0,420,420);
  const mScale=396/1750;
  for(let offset=45;offset<265;offset+=35)drawPath(ctx,Array.from({length:97},(_,i)=>shorePoint(i/96*Math.PI*2,offset)),'#809b761b');
  ctx.beginPath();for(let i=0;i<=128;i++){const p=mapPoint(shorePoint(i/128*Math.PI*2));if(!i)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);}
  ctx.closePath();ctx.fillStyle='#325660';ctx.fill();
  const isle=mapPoint(ISLAND);ctx.beginPath();ctx.arc(isle.x,isle.y,ISLAND.radius*mScale,0,Math.PI*2);ctx.fillStyle='#6c855d';ctx.fill();
  const slbl=mapPoint({x:0,z:-10});ctx.fillStyle='#7fa0a4';ctx.font='9px monospace';ctx.textAlign='center';ctx.fillText('STILLWATER',slbl.x,slbl.y);ctx.fillText('LAKE',slbl.x,slbl.y+12);
  // East Highlands biome zones (Dense North Forest & Golden Farmlands)
  const fb=EAST_HIGHLANDS.forestBox,f0=mapPoint({x:fb.x0,z:fb.z0}),f1=mapPoint({x:fb.x1,z:fb.z1});
  ctx.fillStyle='#193424';ctx.fillRect(f0.x,f0.y,f1.x-f0.x,f1.y-f0.y);
  for(const fp of EAST_HIGHLANDS.farmlands){
    const p0=mapPoint({x:fp.x-fp.w/2,z:fp.z-fp.d/2}),p1=mapPoint({x:fp.x+fp.w/2,z:fp.z+fp.d/2});
    ctx.fillStyle='#7d6f2966';ctx.fillRect(p0.x,p0.y,p1.x-p0.x,p1.y-p0.y);
  }
  for(const road of ROADS)drawPath(ctx,road,'#c7c7a580',1.6);
  for(const road of EAST_HIGHLANDS.roads)drawPath(ctx,road,'#d9cf9ec0',1.6);
  for(const fp of EAST_HIGHLANDS.forestPaths)drawPath(ctx,fp,'#a8a17d99',1.2);
  for(const stair of STAIR_PATHS)drawPath(ctx,stair,'#bba67c99');
  drawPath(ctx,GRID_APPROACH,'#bba67c99',1.2);
  drawPath(ctx,SHRINE_APPROACH,'#bba67c99',1.2);
  for(const path of YOKOCHO_MARKET.paths)drawPath(ctx,path,'#e7ab77cc',1.5);
  for(const path of PINE_SHRINE.paths)drawPath(ctx,path,'#c2b68fcc',1.3);
  drawPath(ctx,PINE_SHRINE.topPath,'#c2b68fcc',1.3);
  for(const trail of [FOREST_PATH,GRID_ROAD])drawPath(ctx,trail,'#bba67c99',1.2);
  drawPath(ctx,RIDGE_CASTLE.stream,'#74acb9',1.4);
  drawPath(ctx,RIDGE_CASTLE.trail,'#ceb38d',1.5);
  drawPath(ctx,EAST_STREAM.points,'#74acb9',1.5);
  drawPath(ctx,EAST_HIGHLANDS.riverPts,'#56a7ba',2.5);
  drawPath(ctx,SAKURA_HOUSE.stepPath,'#e6b6c2cc',1.2);
  drawPath(ctx,HIGH_SCHOOL.entryPath,'#d4ccb8cc',1.4);
  for(const wk of HIGH_SCHOOL.roadWalkways||[])drawPath(ctx,wk,'#d4ccb8cc',1.2);
  for(const b of EAST_HIGHLANDS.bridges){const p=mapPoint(b);ctx.fillStyle='#e8a878';ctx.fillRect(p.x-2,p.y-3,4,6);}
  for(const h of EAST_HIGHLANDS.houses){const p=mapPoint(h);ctx.fillStyle=h.open?'#e2c694':'#787e75';ctx.fillRect(p.x-1.5,p.y-1.5,3,3);}
  const crag=mapPoint(RIDGE_CASTLE);ctx.fillStyle='#eee2bb';ctx.font='bold 9px monospace';ctx.textAlign='left';
  ctx.fillRect(crag.x-2,crag.y-2,4,4);ctx.fillText(RIDGE_CASTLE.name.toUpperCase(),crag.x+5,crag.y-3);
  const hsp=mapPoint(HIGH_SCHOOL);ctx.fillStyle='#d4ccb8';
  ctx.fillRect(hsp.x-4,hsp.y-3,8,6);ctx.fillText('HIGH SCHOOL',hsp.x+6,hsp.y+3);
  const shp=mapPoint(SAKURA_HOUSE);ctx.fillStyle='#f5b8c8';
  ctx.fillRect(shp.x-2,shp.y-2,4,4);ctx.fillText('SAKURA VILLA',shp.x+5,shp.y+3);
  const khp=mapPoint({x:765,z:125});ctx.fillStyle='#f5dcb0';ctx.textAlign='center';
  ctx.fillText('KIRI HIGHLANDS (KYOTO)',khp.x,khp.y);
  const fmp=mapPoint({x:795,z:375});ctx.fillStyle='#ebcf68';ctx.fillText('FARMLANDS',fmp.x,fmp.y);
  const sfp=mapPoint({x:785,z:-50});ctx.fillStyle='#96c89a';ctx.fillText('SACRED FOREST',sfp.x,sfp.y);
  ctx.textAlign='center';
  drawPath(ctx,PROMENADE,'#789b9160');
  ctx.save();
  for(const d of [...BOAT_DOCKS,ISLAND_DOCK]){
    drawPath(ctx,[d,d.end],'#77d6cc',2.4);
    const p=mapPoint(d.end);ctx.fillStyle='#a1ebe1';ctx.fillRect(p.x-2,p.y-2,4,4);
    if(['stream-landing','cedar-bay','west-esplanade','pine-cove','heron-isle'].includes(d.id)){
      ctx.font='bold 9px monospace';ctx.textAlign=d.id==='west-esplanade'?'right':'left';
      ctx.fillText(d.name.toUpperCase(),p.x+(d.id==='west-esplanade'?-6:6),p.y+4);
    }
  }
  ctx.restore();
  for(const b of BUILDINGS){const p=mapPoint(b);ctx.fillStyle=b.open?'#adc5a7':'#6d8078';ctx.fillRect(p.x-2,p.y-2,4,4);}
  drawPath(ctx,LANTERN_MARKET.path,'#f1ae83',3);
  const quay=mapPoint(LANTERN_MARKET);ctx.save();ctx.font='bold 10px monospace';
  ctx.strokeStyle='#0a1a1e';ctx.lineWidth=3;
  ctx.textAlign='center';ctx.strokeText(LANTERN_MARKET.name.toUpperCase(),quay.x+8,quay.y-16);
  ctx.fillStyle='#ffcca7';ctx.fillText(LANTERN_MARKET.name.toUpperCase(),quay.x+8,quay.y-16);
  ctx.textAlign='left';
  const yoko=mapPoint(YOKOCHO_MARKET.center);
  ctx.strokeText('KOMOREBI YOKOCHO',yoko.x-62,yoko.y+12);ctx.fillText('KOMOREBI YOKOCHO',yoko.x-62,yoko.y+12);
  const psh=mapPoint(PINE_SHRINE.sanctuary);
  ctx.strokeText('PINE CEDAR SHRINE',psh.x+5,psh.y-4);ctx.fillText('PINE CEDAR SHRINE',psh.x+5,psh.y-4);
  for(const [k,label,dx,dy]of[['square','SQUARE',-16,-6],['school','SCHOOL',24,11],['shrine','SHRINE',2,-5],['beach','BEACH',18,3]]){
    const q=mapPoint(TOWN_PLACES[k]);ctx.fillStyle='#d8d0af';ctx.font='9px monospace';ctx.textAlign='center';
    ctx.strokeText(label,q.x+dx,q.y+dy);ctx.fillText(label,q.x+dx,q.y+dy);
  }
  ctx.restore();
  ctx.strokeStyle='#a1b1a044';ctx.strokeRect(12,12,396,396);ctx.fillStyle='#c2d0b6';ctx.font='10px monospace';ctx.fillText('N',210,25);
}
function drawMap(force=false){
  const target=objectiveTarget(game),sides=sideObjectives(game);
  const aria=`Town survey; ${LANTERN_MARKET.name} on the south shore; ${YOKOCHO_MARKET.name} on the southwest terrace; ${PINE_SHRINE.name} on the northeast shore; passenger launch and six piers marked in teal; Stream Landing on the northwest shore; ${RIDGE_CASTLE.name} on the northwest ridge; Heron Isle in the lake; current objective: ${target.label}${!game.life&&(game.mapRead||game.workshopOpen)?'; electrical workshop marked':''}${sides.filter(s=>s.point).map(s=>`; ${s.label}`).join('')}`;
  if(aria!==lastMapAria){lastMapAria=aria;$('map').setAttribute('aria-label',aria);force=true;}
  const caption=game.life?'STILLWATER / MARINE DRIVE'
    :game.banished?'STILLWATER / THE CURSE IS BROKEN':game.stage==='gargoyles'?`GUARDIANS / ${game.gargoyleTurns.filter(n=>n===0).length} OF 3 ALIGNED`
    :game.stage==='arrival'?'STILLWATER / MARINE DRIVE'
    :game.survey?`LAST SIGHTING / ${Math.floor(game.elapsed-game.survey.time)}s AGO`
    :game.hasBinoculars?'NO PURSUER FIX / USE BINOCULARS':'FIELD GLASSES / WATCH ROOM';
  if(caption!==lastMapCaption){lastMapCaption=caption;$('map-caption').textContent=caption;force=true;}
  if(!force&&time-lastMapDraw<(expanded?0.05:0.08))return;
  lastMapDraw=time;
  map.clearRect(0,0,420,420);map.drawImage(background,0,0);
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
  if(!game.life&&(game.mapRead||game.workshopOpen))drawPath(map,WORKSHOP_APPROACH,'#91bacb',1.5);
  for(const side of sides)marker(side,'#91bacb',12);
  if(!game.life&&(game.mapRead||game.workshopOpen)&&!sides.some(s=>s.point===WORKSHOP)&&target.point!==WORKSHOP)
    marker({point:WORKSHOP,label:'ELECTRICAL WORKSHOP'},'#91bacb',11);
  if(game.priestNoteRead&&!game.gargoylesSolved)for(const [i,g]of GARGOYLES.entries()){
    const p=mapPoint(g),aligned=game.gargoyleTurns[i]===0;
    map.save();map.translate(p.x,p.y);map.rotate(-(MOON_YAW+game.gargoyleTurns[i]*Math.PI/6));
    map.strokeStyle=aligned?'#acdfec':'#d7c5a2';map.lineWidth=2;map.beginPath();map.moveTo(0,0);map.lineTo(0,9);map.stroke();
    map.restore();map.fillStyle=aligned?'#acdfec':'#d7c5a2';map.font='12px monospace';map.textAlign='left';map.fillText(`G${i+1}`,p.x+5,p.y-4);
  }
  marker(target,'#f3d996');
  if(game.gridSeen&&!game.life){const p=mapPoint(GRID);map.strokeStyle=game.gateOpen?'#96c994':'#b2866d';map.strokeRect(p.x-8,p.y-7,16,14);}
  if(game.survey&&!game.banished){const p=mapPoint(game.survey);map.strokeStyle='#d59183';map.beginPath();map.arc(p.x,p.y,5,0,Math.PI*2);map.stroke();}
  for(const car of game.cars){const p=mapPoint(car);map.fillStyle='#8dc3d2';map.fillRect(p.x-2,p.y-2,4,4);}
  if(game.life?.bikes){
    for(const bk of game.life.bikes){
      const p=mapPoint(bk);map.fillStyle='#b8e89e';map.beginPath();map.arc(p.x,p.y,2.2,0,Math.PI*2);map.fill();
    }
  }
  const b=mapPoint(game.boat);map.save();map.translate(b.x,b.y);map.rotate(-game.boat.yaw);
  map.fillStyle='#8effdf';map.strokeStyle='#143f49';map.lineWidth=1.5;map.beginPath();
  map.moveTo(0,-6);map.lineTo(3,-1);map.lineTo(2.5,4);map.lineTo(-2.5,4);map.lineTo(-3,-1);map.closePath();map.fill();map.stroke();map.restore();
  const p=mapPoint(game.player);map.save();map.translate(p.x,p.y);map.rotate(-game.player.yaw);
  map.fillStyle='#e3edcc';map.beginPath();map.moveTo(0,-6);map.lineTo(-4,5);map.lineTo(0,3);map.lineTo(4,5);map.closePath();map.fill();map.restore();
}
function refresh(forceMap=false){
  if(!game)return;
  const now=townNow(game.life);
  setHidden('rush-warning',paused||game.phase!=='playing'||game.encounter!=='approach'||!!game.hiding||!!now);
  setHidden('ingame-mode-btn',!!(game.hiding||game.operatingLens));
  setText('ingame-mode-btn',now?'START STORY & BLACKOUT':'SWITCH TO TOWN LIFE');
  setText('mode-key-label',now?'STORY':'TOWN LIFE');
  if(now){
    const life=game.life;
    setText('hud-eyebrow',`DAY ${now.day} · ${now.season.toUpperCase()} · ${now.weather.toUpperCase()}${now.festival?' · FESTIVAL':''}`);
    setText('objective-text',`${formatClock(now.minuteOfDay)} · ${townPeriodLabel(now.hour)}`);
    setText('objective-detail',life.recentGreeting?.text||(life.fishing?(life.fishing.bite?'A fish is biting! Press E to reel in.':'Line in the water...'):''));
    setHidden('side-objective',!life.helpedHana);
    setText('side-objective',life.helpedHana?'Willow Lane flowers blooming':'');
    setText('inventory',life.usualOrder?`USUAL: ${life.usualOrder.toUpperCase()}`:'');
    setHidden('flare-control',true);setHidden('flare-timer',true);
    setHidden('read-note',true);setHidden('read-scroll',true);setHidden('read-paper-scroll',true);setHidden('read-priest-note',true);
    setHidden('lens-status',true);setHidden('optics-control',false);
  }else{
    setText('hud-eyebrow','NIGHT WATCH / STILLWATER');
    const [title,detail]=objective(game);setText('objective-text',title);setText('objective-detail',detail);
    const sides=sideObjectives(game);setHidden('side-objective',!sides.length);
    setText('side-objective',sides.map(side=>`${side.title} ${side.detail}`).join('\n'));
    setText('inventory',[game.hasBinoculars?'FIELD GLASS / 2-20x':'PERSONAL TORCH',
      game.workshopKey?'WORKSHOP KEY':game.key?'UTILITY KEY':'',game.noteRead?'LETTER':'',
      game.fuseFound&&!game.powerStable?'FEEDER FUSE':'',game.holyWaterFound&&!game.barrierCleared?'HOLY WATER':'',
      game.hasMoonstone&&!game.moonstonePlaced?'MOONSTONE':'',
      game.pickedFlares.length?`FLARES ${game.flareStock} / 5${trapReserve(game)?' (1 SEALED)':''}`:''].filter(Boolean).join(' / '));
    setHidden('flare-control',!game.pickedFlares.length);
    const armed=game.flares.find(f=>f.state==='armed');
    setHidden('flare-timer',!armed);setText('flare-timer',armed?`FLARE FUSE / ${Math.ceil(armed.detonatesAt-game.elapsed)}s`:'');
    setHidden('read-note',!game.noteRead);setHidden('read-scroll',!game.scrollRead);
    setHidden('read-paper-scroll',!game.paperScrollRead);setHidden('read-priest-note',!game.priestNoteRead);
    setHidden('lens-status',!game.moonstonePlaced||game.banished);
    setText('lens-status',`LUNAR CONTACT / ${Math.min(5,game.beamFocus).toFixed(1)} / 5s${game.operatingLens?' / E: LEAVE WHEEL':''}`);
    setHidden('optics-control',!game.hasBinoculars);
  }
  const bearing=((-game.player.yaw*180/Math.PI)%360+360)%360,dirs=['N','NE','E','SE','S','SW','W','NW'];
  setText('heading',`${dirs[Math.round(bearing/45)%8]} ${Math.round(bearing).toString().padStart(3,'0')}`);
  setText('position',`${Math.round(game.player.x+MAP_SIZE/2)} E / ${Math.round(MAP_SIZE/2-game.player.z)} N`);
  const action=interaction(game,world);
  setHidden('interaction',!action||game.binoculars);
  if(action){const span=$('interaction').querySelector('span');if(span.textContent!==action.label)span.textContent=action.label;}
  const hidden=!!game.hiding,seen=ghostCanSee(game,world);
  setText('stealth',now?(game.life.seatedAt?`SEATED`:game.life.cycling?'RIDING':now.festival?'FESTIVAL':'STILLWATER')
    :game.banished?'THE SHORE IS SAFE':game.darkExposure>0?'LETHAL SMOKE / STEP BACK':game.ghostTrapped?'GEISHA / CAGED':
    game.power?'SHORE LIGHTS ON':hidden?'CONCEALED / KEEP STILL':game.encounter==='search'?'FOOTSTEPS INSIDE':
    game.enemy.mode==='chase'?(seen?'SEEN / BREAK SIGHT':'BREAKING SIGHT'):game.enemy.mode==='search'?'SEARCHING':
      game.encounter==='approach'?'SOMETHING IS COMING':game.hidden?'CONCEALED':game.flashlight?'TORCH EXPOSED':'IN THE DARK');
  const launch=aboard(game),cycling=!!game.life?.cycling;
  setHidden('foot-sprint',!!game.driving);setHidden('foot-crouch',!!game.driving);
  setHidden('transport-brake',!game.driving&&!cycling);setText('lamp-kind',cycling?'BELL':launch?'BOW LAMP':game.driving?'HEADLIGHTS':'TORCH');
  setText('stance',cycling?`${Math.round(Math.abs(game.life.bike.speed)*3.6)} KM/H`:
    game.operatingLens?'LENS CONTROL / A-D, W-S / SHIFT: FINE':game.driving?`${launch?'LAUNCH':'DRIVING'} / ${Math.round(Math.abs(drivenVehicle(game).speed)*3.6)} KM/H / ${game.carView==='first'?(launch?'HELM':'1P'):'3P'} [V / R3]`:
    ['stairs','lantern-stairs'].includes(game.place)?`EXTERIOR STAIRS / ${Math.round(game.climb*LIGHTHOUSE.height)}m`:
    hidden?game.hiding.type==='bed'?'BENEATH THE BED':'IN THE WARDROBE':game.player.crouching?'CROUCHED':game.player.sprinting?'SPRINTING':'STANDING');
  const staminaW=`${game.player.stamina}%`;
  if(domCache.get('staminaW')!==staminaW){domCache.set('staminaW',staminaW);$('stamina').style.width=staminaW;}
  setText('light-status',cycling?'READY':game.flashlight?'ON':'OFF');
  setHidden('binocular-view',!game.binoculars);document.body.classList.toggle('in-optics',game.binoculars);
  setText('zoom-readout',`${game.zoom}x`);
  setText('optics-target',now?'FIELD CAMERA / G OR CLICK TO SNAP PHOTO':game.operatingLens?`LUNAR CONTACT / ${Math.min(5,game.beamFocus).toFixed(1)} / 5s`:
    game.stage==='scout'?(game.clueFocus>0?`FIGURE / HOLD STEADY ${Math.min(5,game.clueFocus).toFixed(1)} / 5s`
    :game.zoom<20?'20x REQUIRED / INCREASE MAGNIFICATION':'SCAN THE FAR TREELINE')
    :game.stage==='signal'?(game.friendFocus?'FIGURE / WAVING FROM GALLERY':'INSPECT THE WATCHTOWER GALLERY')
    :game.survey&&game.elapsed-game.survey.time<.3?'FIGURE / POSITION RECORDED':'SURVEY MODE');
  setHidden('hide-view',!hidden);
  const hideClass=hidden?game.hiding.type:'';
  if(domCache.get('hideClass')!==hideClass){domCache.set('hideClass',hideClass);$('hide-view').className=hideClass;}
  setText('hide-label',hidden?'STAY STILL / LISTEN':'');
  drawMap(forceMap);
}
function frame(ms){
  requestAnimationFrame(frame);const dt=Math.min((ms-lastFrame)/1000||.016,.05);lastFrame=ms;time+=dt;frames++;
  poll(dt);
  if(game){
    if(!paused){updateGame(game,controls(),dt,world);events();sound.update(game);}
    if(game.phase==='dead'&&endingAt&&time>=endingAt){endingAt=0;showEnding(false);}
    const p=game.player,bob=settings.motion&&p.moving&&!game.driving&&!game.life?.cycling&&!paused&&!game.binoculars?Math.sin(game.stepClock*Math.PI*2)*.025:0;
    const rig=drivingCamera(game,world);
    if(rig){
      view.camera.position.set(rig.position.x,rig.position.y,rig.position.z);
      view.camera.lookAt(rig.target.x,rig.target.y,rig.target.z);
    }else{
      const targetY=playerEye(game)+bob;
      view.camera.position.x=p.x;view.camera.position.z=p.z;
      if(Math.abs(view.camera.position.y-targetY)>4||game.hiding||game.driving||game.life?.cycling)view.camera.position.y=targetY;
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
  view.animate(time,game||menuPreview);
}
function zoomedFov(base,zoom){return 2*Math.atan(Math.tan(base*Math.PI/360)/zoom)*180/Math.PI;}
async function boot(){
  applySettings();
  try{
    const clips=sound.preload();world=createWorldData();
    view=await createScene(canvas,world,p=>{$('load-bar').style.width=`${Math.min(100,p*100)}%`;$('load-text').textContent=`Receiving materials / ${Math.round(p*100)}%`;});
    await clips;applySettings();createMap();$('capture-face').src=view.faceURL;
    if(sound.missingClip){$('menu-error').hidden=false;$('menu-error').textContent='The alert recording is missing. Synthesized audio remains available.';}
    $('start').disabled=false;$('start-label').textContent='ENTER STILLWATER';$('loading').hidden=true;$('continue').hidden=!saved&&!townSaved;
    syncMenuPreview();
    if(import.meta.env.DEV&&new URLSearchParams(location.search).has('test'))window.__hollow={
      get game(){return game;},get paused(){return paused;},get frames(){return frames;},get audio(){return sound;},world,view,
    };
    requestAnimationFrame(frame);
  }catch(error){console.error(error);$('menu-error').hidden=false;$('menu-error').textContent='The shore could not load. Check WebGL 2 support and the local town textures.';}
}
canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();pause();$('pause').querySelector('p').textContent='Graphics context lost. Reload to resume from your checkpoint.';});
boot();
