import './style.css';
import { createScene } from './world.js';
import { Soundscape } from './audio.js';
import { Controller, lookWithController } from './controller.js';
import { BEACON, RELICS, HUTS, OLD_HUT, TRAILS, BRIDGES, FLARE, ROOFTOP_FLARES, BOUNDARY, riverX, riverWidth, beaconAngle, secondsToSweep,
  clamp, heightAt, distance, createWorldData, createGame, updateGame, collectRelic,
  enterBeacon, climbPosition, canFinish, finishGame, ghostCanSee,
  canCollectFlare, collectFlare, deployFlare, flareTarget, saveGame,
  canCollectRooftopFlares, collectRooftopFlares, rooftopFlareTarget, placeRooftopFlare, gameFlares } from './core.js';

const $ = (id) => document.getElementById(id);
const canvas = $('scene');
const sound = new Soundscape();
const controller = new Controller();
const keys = new Set();
const SAVE_KEY = 'hollow-signal-save-v1';
const SETTINGS_KEY = 'hollow-signal-settings-v1';
const defaults = { volume: 65, sensitivity: 50, controllerSensitivity: 50, invertControllerY: false,
  brightness: 100, quality: 'balanced', motion: true, scares: true };
let settings = { ...defaults }, saved = null, game = null, view, paused = false, modalReturn = null;
let world, subtitleUntil = 0, chapterUntil = 0, captureUntil = 0, endingTimer = null;
let lastFrame = 0, worldTime = 0, uiTime = 0, mapExpanded = false, frames = 0;
let controllerState = null, inputMode = 'keyboard', controllerCrouch = false, controllerMenu = null;
let flareMapCursor = null, mapBeforeTargeting = false;
try {
  const parsed = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
  for (const key of ['volume', 'sensitivity', 'controllerSensitivity', 'brightness']) {
    if (Number.isFinite(parsed[key])) settings[key] = clamp(parsed[key],
      key === 'brightness' ? 65 : key === 'controllerSensitivity' ? 10 : 0, key === 'brightness' ? 160 : 100);
  }
  if (['high', 'balanced', 'low'].includes(parsed.quality)) settings.quality = parsed.quality;
  for (const key of ['motion', 'scares', 'invertControllerY']) if (typeof parsed[key] === 'boolean') settings[key] = parsed[key];
  const candidate = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
  if (Array.isArray(candidate?.found)) saved = candidate;
} catch { /* Storage restrictions should not prevent a new game. */ }
if (matchMedia('(prefers-reduced-motion: reduce)').matches) settings.motion = false;

const dots = RELICS.map(() => {
  const dot = document.createElement('i'); $('relic-dots').appendChild(dot); return dot;
});

function subtitle(text, duration = 6) {
  $('subtitle').textContent = text; $('subtitle').style.opacity = '1';
  subtitleUntil = worldTime + duration;
}
function save() {
  if (!game) return;
  saved = saveGame(game);
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(saved)); } catch {
    subtitle('Progress cannot be saved in this browser session.', 5);
  }
}
function input() {
  const stick = controllerState?.move || { x: 0, y: 0 };
  return {
    forward: Math.max(Number(keys.has('KeyW') || keys.has('ArrowUp')), -stick.y, 0),
    backward: Math.max(Number(keys.has('KeyS') || keys.has('ArrowDown')), stick.y, 0),
    left: Math.max(Number(keys.has('KeyA') || keys.has('ArrowLeft')), -stick.x, 0),
    right: Math.max(Number(keys.has('KeyD') || keys.has('ArrowRight')), stick.x, 0),
    sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || !!controllerState?.sprint,
    crouch: keys.has('ControlLeft') || keys.has('ControlRight') || keys.has('KeyC') || controllerCrouch,
  };
}
function setInputMode(mode) {
  if (inputMode === mode) return;
  inputMode = mode;
  document.body.classList.toggle('controller-mode', mode === 'controller');
  for (const element of document.querySelectorAll('[data-controller]')) {
    element.textContent = mode === 'controller' ? element.dataset.controller : element.dataset.keyboard;
  }
  if (mode === 'keyboard') {
    controllerCrouch = false;
    for (const element of document.querySelectorAll('.controller-focus')) element.classList.remove('controller-focus');
  }
}
function toggleLight() { game.flashlight = !game.flashlight; sound.event('flashlight', game); }
function toggleMap() {
  if (flareMapCursor) { closeFlareMap(); return; }
  mapExpanded = !mapExpanded; $('map-panel').classList.toggle('expanded', mapExpanded);
}
function openFlareMap() {
  if (game.phase !== 'lantern' || !game.rooftopFlares.collected || game.rooftopFlares.remaining <= 0) return;
  if (flareMapCursor) return;
  mapBeforeTargeting = mapExpanded;
  flareMapCursor = { x: BEACON.x, z: BEACON.z + 25 };
  mapExpanded = true; keys.clear(); controller.suppress();
  $('map-panel').classList.add('expanded', 'targeting');
  $('flare-map-controls').hidden = false;
  $('close-flare-map').focus({ preventScroll: true });
  if (document.pointerLockElement) document.exitPointerLock();
  refreshHUD();
}
function clearFlareMap() {
  if (!flareMapCursor) return;
  flareMapCursor = null; keys.clear(); controller.suppress();
  mapExpanded = mapBeforeTargeting;
  $('map-panel').classList.remove('targeting'); $('map-panel').classList.toggle('expanded', mapExpanded);
  $('flare-map-controls').hidden = true; document.activeElement?.blur();
}
async function closeFlareMap() {
  clearFlareMap();
  if (game && !paused && inputMode !== 'controller' && !await lockPointer()) pause();
}
function placeMapFlare() {
  if (!flareMapCursor || paused) return;
  if (!placeRooftopFlare(game, world, flareMapCursor)) {
    subtitle(game.rooftopFlares.remaining ? 'Choose reachable ground or a bridge, outside water, walls and shrine wards.'
      : game.rooftopFlares.stock ? 'No flare carried. Return to the crate to pick up another.'
        : 'All five flares are placed. Return to the lookout and enjoy the show.', 5);
  } else save();
  refreshHUD();
}
function moveFlareCursor(dt) {
  const controls = input();
  flareMapCursor.x = clamp(flareMapCursor.x + (controls.right - controls.left) * dt * 120, -BOUNDARY + 0.1, BOUNDARY - 0.1);
  flareMapCursor.z = clamp(flareMapCursor.z + (controls.backward - controls.forward) * dt * 120, -BOUNDARY + 0.1, BOUNDARY - 0.1);
}
function fireFlare() {
  if (game.phase === 'lantern') {
    if (game.rooftopFlares.remaining > 0) openFlareMap();
    else subtitle(game.rooftopFlares.stock ? 'Pick up a flare from the keeper\'s crate beside the lantern-room railing.'
      : 'Your five rooftop flares have all been placed.', 6);
    return;
  }
  if (game.phase !== 'playing') return;
  if (deployFlare(game, world)) { save(); refreshHUD(); }
  else subtitle(game.flare.state === 'held'
    ? 'Aim down at clear ground 3-35 metres away, outside shrine wards.'
    : 'Find the single-use flare popper inside the old store hut in the western woods.', 5);
}
function activeMenu() {
  return ['settings', 'guide', 'pause', 'ending', 'menu'].map($).find((element) => !element.hidden);
}
function controllerFocus(element) {
  for (const previous of document.querySelectorAll('.controller-focus')) previous.classList.remove('controller-focus');
  element.classList.add('controller-focus');
  element.focus({ preventScroll: true });
  element.scrollIntoView({ block: 'nearest' });
}
function adjustControl(element, direction) {
  if (element instanceof HTMLSelectElement) {
    element.selectedIndex = clamp(element.selectedIndex + direction, 0, element.options.length - 1);
  } else if (element instanceof HTMLInputElement && element.type === 'range') {
    element.value = clamp(Number(element.value) + direction * 5, Number(element.min), Number(element.max));
  } else return;
  element.dispatchEvent(new Event('input', { bubbles: true }));
}
function navigateControllerMenu(menu, dt) {
  if (inputMode !== 'controller' || !controllerState.connected) return;
  const controls = [...menu.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled)')]
    .filter((element) => element.getClientRects().length);
  if (!controls.length) return;
  let index = controls.indexOf(document.activeElement);
  if (controllerMenu !== menu || index < 0) { index = 0; controllerFocus(controls[index]); }
  controllerMenu = menu;
  if (controllerState.menuY) {
    index = (index + controllerState.menuY + controls.length) % controls.length;
    controllerFocus(controls[index]);
  }
  if (controllerState.menuX) adjustControl(controls[index], controllerState.menuX);
  const panel = menu.querySelector('.modal-panel');
  if (panel) panel.scrollTop += controllerState.look.y * dt * 450;
  if (controllerState.back || controllerState.pause) {
    if (menu === $('settings') || menu === $('guide')) closeModals();
    else if (menu === $('pause')) resume();
    else if (controllerState.back && menu === $('ending')) title();
    else if (controllerState.pause && menu === $('menu')) controls[index].click();
    return;
  }
  if (controllerState.confirm) {
    if (controls[index] instanceof HTMLSelectElement) adjustControl(controls[index], 1);
    else controls[index].click();
  }
}
function pollController(dt, time) {
  const focused = document.hasFocus() && !document.hidden;
  controllerState = controller.poll(time, focused);
  const messages = {
    connected: 'CONTROLLER CONNECTED / A or Cross selects / Menu or Options pauses',
    waiting: 'CONTROLLER READY / Connect a controller, then press and release a button.',
    unmapped: 'Controller detected without a standard layout. Use its standard / XInput mode.',
    unavailable: 'Controller access is unavailable in this browser. Try a supported browser or HTTPS; localhost also works.',
  };
  const status = messages[controllerState.status];
  if ($('controller-status').textContent !== status) $('controller-status').textContent = status;
  if (controllerState.disconnected && inputMode === 'controller') {
    pause(); setInputMode('keyboard');
    $('pause').querySelector('p').textContent = 'Controller disconnected. Reconnect and press Menu / Options, or click Resume.';
    return;
  }
  if (!focused) return;
  if (controllerState.active) setInputMode('controller');
  const menu = activeMenu();
  if (menu) { navigateControllerMenu(menu, dt); return; }
  controllerMenu = null;
  if (!game || paused || !['playing', 'climbing', 'lantern'].includes(game.phase)) return;
  if (controllerState.pause) { pause(); return; }
  if (flareMapCursor) {
    if (controllerState.back || controllerState.map || controllerState.flare) closeFlareMap();
    else if (controllerState.confirm) placeMapFlare();
    return;
  }
  if (controllerState.back) controllerCrouch = !controllerCrouch;
  if (controllerState.light) toggleLight();
  if (controllerState.map) toggleMap();
  lookWithController(game.player, controllerState.look, dt, settings.controllerSensitivity, settings.invertControllerY);
  if (controllerState.confirm) interact();
  if (controllerState.flare) fireFlare();
}
async function lockPointer() {
  try {
    await canvas.requestPointerLock();
    return document.pointerLockElement === canvas;
  } catch {
    subtitle('Mouse capture was blocked. Click Resume to try again.', 6);
    return false;
  }
}
async function start(continueGame = false) {
  clearTimeout(endingTimer);
  clearFlareMap();
  sound.stopClips(); sound.stopFireworks();
  game = createGame(continueGame ? saved : null);
  if (!continueGame) save();
  paused = false; keys.clear(); controllerCrouch = false; controller.suppress();
  document.activeElement?.blur();
  $('menu').hidden = true; $('ending').hidden = true; $('pause').hidden = true;
  $('capture').hidden = true; $('hud').hidden = false;
  $('chapter').style.opacity = '1'; chapterUntil = worldTime + 7;
  $('map-panel').classList.remove('expanded'); mapExpanded = false;
  sound.start().catch(() => subtitle('Audio unavailable. The visual stealth indicators still work.', 7));
  if (!(inputMode === 'controller' && controllerState?.connected) && !await lockPointer()) pause();
  subtitle('She sees anyone in the open. Hide your light. Watch the sweep.', 7);
  refreshHUD();
}
function pause() {
  if (!game || !['playing', 'climbing', 'lantern'].includes(game.phase) || paused) return;
  paused = true; keys.clear(); controllerCrouch = false; controller.suppress(); sound.pause(); save();
  clearFlareMap();
  $('pause').querySelector('p').textContent = 'The forest waits while you are paused.';
  $('pause').hidden = false;
  if (document.pointerLockElement) document.exitPointerLock();
}
async function resume() {
  if (!game) return;
  if (!(inputMode === 'controller' && controllerState?.connected) && !await lockPointer()) return;
  paused = false; keys.clear(); controller.suppress(); $('pause').hidden = true;
  document.activeElement?.blur();
  sound.start().catch(() => {});
}
function title() {
  clearTimeout(endingTimer);
  clearFlareMap();
  if (game && game.phase !== 'won') save();
  game = null; paused = false; keys.clear(); controllerCrouch = false; controller.suppress(); sound.pause();
  if (document.pointerLockElement) document.exitPointerLock();
  for (const id of ['hud', 'ending', 'pause', 'capture']) $(id).hidden = true;
  $('menu').hidden = false; $('continue').hidden = !saved;
  $('danger').style.opacity = '0'; $('flash').style.opacity = '0';
}
function openModal(id) {
  modalReturn = game ? 'pause' : 'menu';
  if (game && !paused) pause();
  $(modalReturn).hidden = true; $(id).hidden = false;
}
function closeModals() {
  $('guide').hidden = true; $('settings').hidden = true;
  $(modalReturn || 'menu').hidden = false;
}
function applySettings() {
  for (const key of ['volume', 'sensitivity', 'controllerSensitivity', 'brightness']) {
    $(key).value = settings[key]; $(`${key}-value`).textContent = `${settings[key]}%`;
  }
  $('quality').value = settings.quality;
  $('motion').checked = settings.motion; $('scares').checked = settings.scares;
  $('invertControllerY').checked = settings.invertControllerY;
  $('grain').style.display = settings.motion ? '' : 'none';
  sound.setVolume(settings.volume / 100); sound.scareEnabled = settings.scares;
  view?.configure(settings);
}
for (const key of ['volume', 'sensitivity', 'controllerSensitivity', 'brightness', 'quality', 'motion', 'scares', 'invertControllerY']) {
  $(key).addEventListener('input', () => {
    settings[key] = ['motion', 'scares', 'invertControllerY'].includes(key) ? $(key).checked : key === 'quality' ? $(key).value : Number($(key).value);
    applySettings();
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* Keep in-memory settings. */ }
  });
}
$('start').addEventListener('click', () => start());
$('continue').addEventListener('click', () => start(true));
$('guide-toggle').addEventListener('click', () => openModal('guide'));
$('settings-toggle').addEventListener('click', () => openModal('settings'));
$('pause-settings').addEventListener('click', () => openModal('settings'));
document.querySelectorAll('.close-modal').forEach((button) => button.addEventListener('click', closeModals));
$('resume').addEventListener('click', resume);
$('quit').addEventListener('click', title);
$('retry').addEventListener('click', () => start(game?.phase === 'dead'));
$('ending-menu').addEventListener('click', title);
canvas.addEventListener('click', () => {
  if (flareMapCursor) return;
  if (game && paused && !$('pause').hidden) resume();
  else if (game && !paused && ['playing', 'climbing', 'lantern'].includes(game.phase)) {
    lockPointer(); sound.start().catch(() => {});
  }
});
$('enable-audio').addEventListener('click', () => sound.start().catch(() => subtitle('Audio is unavailable in this browser.', 5)));
$('close-flare-map').addEventListener('click', closeFlareMap);
function pointFlareCursor(event) {
  const rect = $('map').getBoundingClientRect();
  flareMapCursor = { x: ((event.clientX - rect.left) / rect.width * 420 - 12) / 396 * 500 - 250,
    z: ((event.clientY - rect.top) / rect.height * 420 - 12) / 396 * 500 - 250 };
}
$('map').addEventListener('pointermove', (event) => {
  if (!flareMapCursor) return;
  setInputMode('keyboard'); pointFlareCursor(event);
});
$('map').addEventListener('click', (event) => {
  if (!flareMapCursor) return;
  pointFlareCursor(event); placeMapFlare();
});
document.addEventListener('pointerdown', (event) => {
  if (event.target !== $('enable-audio')) setInputMode('keyboard');
});

document.addEventListener('pointerlockchange', () => {
  if (document.pointerLockElement !== canvas && game && !paused && !flareMapCursor
    && ['playing', 'climbing', 'lantern'].includes(game.phase)) pause();
});
document.addEventListener('mousemove', (event) => {
  if (!game || paused || document.pointerLockElement !== canvas || !['playing', 'climbing', 'lantern'].includes(game.phase)) return;
  if (!event.movementX && !event.movementY) return;
  setInputMode('keyboard');
  const multiplier = settings.sensitivity / 50 * 0.0017;
  game.player.yaw -= event.movementX * multiplier;
  game.player.pitch = clamp(game.player.pitch - event.movementY * multiplier, -1.42, 1.42);
});
document.addEventListener('keydown', (event) => {
  setInputMode('keyboard');
  if (!game || paused || !['playing', 'climbing', 'lantern'].includes(game.phase)) return;
  if (flareMapCursor && ['Enter', 'Space', 'KeyE', 'KeyG', 'KeyM', 'Escape'].includes(event.code)) {
    event.preventDefault();
    if (event.repeat) return;
    if (['Escape', 'KeyG', 'KeyM'].includes(event.code)) closeFlareMap();
    else placeMapFlare();
    return;
  }
  if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyC', 'KeyE', 'KeyF', 'KeyG', 'KeyM', 'ShiftLeft', 'ShiftRight',
    'ControlLeft', 'ControlRight', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  keys.add(event.code);
  if (event.repeat) return;
  if (sound.ctx?.state === 'suspended') sound.start().catch(() => {});
  if (event.code === 'KeyF') toggleLight();
  if (event.code === 'KeyM') toggleMap();
  if (event.code === 'KeyE') interact();
  if (event.code === 'KeyG') fireFlare();
  if (event.code === 'Escape') pause();
});
document.addEventListener('keyup', (event) => keys.delete(event.code));
addEventListener('blur', () => { keys.clear(); controller.suppress(); pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { controller.suppress(); pause(); } });
addEventListener('beforeunload', () => { if (game && game.phase !== 'won') save(); });

function interact() {
  if (game.phase === 'lantern') {
    if (collectRooftopFlares(game)) { save(); return; }
    if (!finishGame(game)) subtitle(`Take your time. Stand near the lantern, face its light, and press ${inputMode === 'controller' ? 'A / Cross' : 'E'} when ready.`, 6);
    return;
  }
  if (game.phase !== 'playing') return;
  if (collectRelic(game) !== null) { save(); return; }
  if (collectFlare(game)) { save(); return; }
  if (distance(game.player, { x: BEACON.x, z: BEACON.z + 6.7 }) < 2.3) {
    if (game.found.size < 6) subtitle(`The lock has six empty places. ${RELICS.length - game.found.size} relics still missing.`);
    else enterBeacon(game);
  }
}
function showEnding(won) {
  clearFlareMap();
  $('capture').hidden = true; $('hud').hidden = true; $('pause').hidden = true;
  $('ending').hidden = false; $('danger').style.opacity = '0';
  $('ending-eyebrow').textContent = won ? 'TRANSMISSION RECEIVED' : 'SIGNAL LOST';
  $('ending-title').textContent = won ? 'You became the light.' : 'It remembered you.';
  $('ending-description').textContent = won
    ? 'Below the lantern, the woods fall silent. Six names return to the sea. For the first time tonight, nothing follows.'
    : 'She saw you in the open. Break her sight, switch off your torch in foliage, and leave the last place the lighthouse revealed.';
  const minutes = Math.floor(game.elapsed / 60), seconds = Math.floor(game.elapsed % 60).toString().padStart(2, '0');
  $('ending-stats').textContent = `${game.found.size} / 6 RELICS RECOVERED  ·  ${minutes}:${seconds} IN THE WOODS`;
  $('retry').innerHTML = won ? 'WALK THE WOODS AGAIN <span>→</span>' : 'CONTINUE FROM SHELTER <span>→</span>';
}
function eventQueue() {
  for (const event of game.events.splice(0)) {
    sound.event(event.type, game, event);
    switch (event.type) {
      case 'relic':
        subtitle(game.found.size === 6 ? 'Six names. She will roam the woods around the lighthouse now.'
          : `${RELICS[event.id].name}. ${6 - game.found.size} still waiting.`, 6);
        save(); break;
      case 'spotted': subtitle('It saw you. Break its line of sight.', 4); break;
      case 'lost': subtitle('She will search within ten metres for thirty seconds. Leave quietly.', 6); break;
      case 'flare-pickup':
        subtitle(`Flare popper acquired. Aim at clear ground, then press ${inputMode === 'controller' ? 'RT / R2' : 'G'}. Fifteen seconds after landing, she follows the flare.`, 9);
        save(); break;
      case 'rooftop-flare-pickup':
        subtitle(`Flare collected. ${game.rooftopFlares.remaining} carried, ${game.rooftopFlares.stock} still on the crate. Press ${inputMode === 'controller' ? 'RT / R2' : 'G'} to choose a map target, or pick up another.`, 10);
        save(); break;
      case 'rooftop-flare-placed':
        subtitle(`Flare placed. Fifteen seconds until detonation. ${game.rooftopFlares.remaining} carried, ${game.rooftopFlares.stock} still on the crate.`, 6);
        save(); break;
      case 'flare-fired': subtitle('Popper launched. The 15-second fuse starts when it lands.', 4); break;
      case 'flare-landed': subtitle('Flare armed. Fifteen seconds. Move away quietly.', 5); save(); break;
      case 'flare-pop': subtitle('She heard the flare. It draws her to the popper, not to you.', 6); save(); break;
      case 'flare-search': subtitle('She is searching around the spent flare. Keep moving under cover.', 5); break;
      case 'beacon': subtitle('The light found you. Her last position is on your map. She is coming fast.', 6); break;
      case 'beacon-safe': subtitle('The ward hid your position. Her last location is on your map.', 6); break;
      case 'door-danger': subtitle('She is too close to the door. Draw her away, then return.', 5); break;
      case 'endgame': subtitle('Listen to the growl. She roams within fifty metres of the lighthouse.', 6); break;
      case 'clear': subtitle('The footsteps have faded. For now.', 5); break;
      case 'shelter': subtitle('The shrine is open, but the ward holds. She cannot enter.', 5); save(); break;
      case 'climb':
        chapterUntil = 0;
        subtitle(inputMode === 'controller' ? 'The ward holds behind you. Left stick forward climbs; backward descends.'
          : 'The ward holds behind you. Hold W to climb. S to descend.', 9); break;
      case 'summit': {
        const stock = game.rooftopFlares.stock;
        const reserve = stock ? `${stock} ${stock === 1 ? 'flare remains' : 'flares remain'} on the keeper's crate. Take them one at a time.`
          : 'The keeper\'s flare crate is empty.';
        subtitle(`You are safe. ${reserve} Face the lantern and press ${inputMode === 'controller' ? 'A / Cross' : 'E'} only when ready to leave.`, 12); break;
      }
      case 'death':
        keys.clear(); save();
        if (document.pointerLockElement) document.exitPointerLock();
        if (settings.scares) { $('capture').hidden = false; captureUntil = worldTime + 0.85; }
        endingTimer = setTimeout(() => showEnding(false), settings.scares ? 1100 : 100);
        break;
      case 'win':
        keys.clear(); saved = null;
        try { localStorage.removeItem(SAVE_KEY); } catch { /* The ending still works without storage. */ }
        if (document.pointerLockElement) document.exitPointerLock();
        $('flash').style.opacity = '0.55';
        setTimeout(() => { $('flash').style.opacity = '0'; }, 100);
        endingTimer = setTimeout(() => showEnding(true), 1700);
        break;
    }
  }
}

const map = $('map').getContext('2d');
const mapBackground = document.createElement('canvas');
mapBackground.width = mapBackground.height = 420;
function mapPoint(p) { return { x: (p.x + 250) / 500 * 396 + 12, y: (p.z + 250) / 500 * 396 + 12 }; }
function createMap() {
  const ctx = mapBackground.getContext('2d');
  ctx.fillStyle = '#0a1719'; ctx.fillRect(0, 0, 420, 420);
  ctx.strokeStyle = '#78927a15'; ctx.lineWidth = 1;
  for (let i = 12; i <= 408; i += 39.6) {
    ctx.beginPath(); ctx.moveTo(i, 12); ctx.lineTo(i, 408); ctx.moveTo(12, i); ctx.lineTo(408, i); ctx.stroke();
  }
  for (let ring = 0; ring < 10; ring++) {
    ctx.strokeStyle = '#83977713'; ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const a = i / 100 * Math.PI * 2, r = 30 + ring * 23 + Math.sin(a * 3 + ring * 0.2) * 15;
      const x = 170 + Math.cos(a) * r * 1.1, y = 180 + Math.sin(a) * r * 0.85;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = '#78947920';
  for (const t of world.trees) { const p = mapPoint(t); ctx.fillRect(p.x, p.y, 1.5, 1.5); }
  ctx.fillStyle = '#426b79aa'; ctx.beginPath();
  for (let z = -250; z <= 250; z += 2) {
    const p = mapPoint({ x: riverX(z) - riverWidth(z) - 2, z });
    if (z === -250) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  }
  for (let z = 250; z >= -250; z -= 2) {
    const p = mapPoint({ x: riverX(z) + riverWidth(z) + 2, z }); ctx.lineTo(p.x, p.y);
  }
  ctx.closePath(); ctx.fill();
  for (const [index, trail] of TRAILS.entries()) {
    ctx.strokeStyle = ['#d3bf877d', '#87b39b8f', '#b6a58c64'][index] || '#9babb47d';
    ctx.lineWidth = index === 1 ? 2 : 1.6; ctx.setLineDash(index === 1 ? [6, 3] : [3, 4]); ctx.beginPath();
    trail.forEach((p, i) => { const m = mapPoint(p); if (i === 0) ctx.moveTo(m.x, m.y); else ctx.lineTo(m.x, m.y); });
    ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const b of BRIDGES) {
    const a = mapPoint({ x: b.x - b.length / 2, z: b.z }), end = mapPoint({ x: b.x + b.length / 2, z: b.z });
    ctx.strokeStyle = b.style === 'arch' ? '#b1c1ba' : '#c9bb90'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(a.x, a.y);
    if (b.style === 'arch') ctx.quadraticCurveTo((a.x + end.x) / 2, a.y - 4, end.x, end.y);
    else ctx.lineTo(end.x, end.y);
    ctx.stroke();
  }
  ctx.strokeStyle = '#a0b29240'; ctx.strokeRect(12, 12, 396, 396);
  ctx.fillStyle = '#c9d1b3'; ctx.font = '12px monospace'; ctx.textAlign = 'center'; ctx.fillText('N', 210, 26);
  ctx.font = '9px monospace'; ctx.fillStyle = '#7a917a'; ctx.fillText('500 m', 210, 405);
}
function drawMap() {
  map.clearRect(0, 0, 420, 420); map.drawImage(mapBackground, 0, 0);
  for (const hut of HUTS) {
    const p = mapPoint(hut);
    map.strokeStyle = '#b4c29b'; map.lineWidth = 1.4; map.strokeRect(p.x - 4, p.y - 3, 8, 8);
    map.beginPath(); map.moveTo(p.x - 6, p.y - 3); map.lineTo(p.x, p.y - 8); map.lineTo(p.x + 6, p.y - 3); map.stroke();
  }
  const oldHut = mapPoint(OLD_HUT);
  map.strokeStyle = '#cc946e'; map.lineWidth = 1.4; map.strokeRect(oldHut.x - 4, oldHut.y - 3, 8, 8);
  map.beginPath(); map.moveTo(oldHut.x - 5, oldHut.y - 3); map.lineTo(oldHut.x, oldHut.y - 7);
  map.lineTo(oldHut.x + 5, oldHut.y - 3); map.stroke();
  RELICS.forEach((r, i) => {
    const p = mapPoint(r); map.save(); map.translate(p.x, p.y); map.rotate(Math.PI / 4);
    map.strokeStyle = game.found.has(i) ? '#596c58' : '#ddbd70'; map.lineWidth = 1.5; map.strokeRect(-3, -3, 6, 6);
    if (game.found.has(i)) { map.fillStyle = '#596c58'; map.fillRect(-2, -2, 4, 4); }
    map.restore();
  });
  const b = mapPoint(BEACON);
  map.strokeStyle = '#d7e4c9'; map.lineWidth = 1.5; map.beginPath();
  map.moveTo(b.x, b.y - 9); map.lineTo(b.x - 5, b.y + 5); map.lineTo(b.x + 5, b.y + 5); map.closePath(); map.stroke();
  const sweep = -beaconAngle(game.elapsed);
  map.strokeStyle = '#d6dca665'; map.beginPath(); map.moveTo(b.x, b.y);
  map.lineTo(b.x + Math.cos(sweep) * 70, b.y + Math.sin(sweep) * 70); map.stroke();
  const ghostFix = game.phase === 'lantern' && game.rooftopFlares.collected
    ? { ...game.enemy, time: game.elapsed } : game.ghostEcho;
  if (ghostFix) {
    const echo = mapPoint(ghostFix), age = game.elapsed - ghostFix.time;
    map.strokeStyle = age < 4 ? '#ffb19b' : '#c9877b'; map.lineWidth = 2;
    map.beginPath(); map.arc(echo.x, echo.y, 5, 0, Math.PI * 2); map.stroke();
    map.beginPath(); map.moveTo(echo.x - 3, echo.y - 3); map.lineTo(echo.x + 3, echo.y + 3);
    map.moveTo(echo.x + 3, echo.y - 3); map.lineTo(echo.x - 3, echo.y + 3); map.stroke();
    if (age < 4) { map.strokeStyle = '#dba08c55'; map.beginPath(); map.arc(echo.x, echo.y, 7 + age * 5, 0, Math.PI * 2); map.stroke(); }
  }
  for (const flare of gameFlares(game)) {
    if (['available', 'flying', 'armed', 'burning'].includes(flare.state)) {
      const point = mapPoint(flare.state === 'available' ? FLARE : flare);
      map.strokeStyle = '#eda77a'; map.lineWidth = 1.5;
      map.beginPath(); map.arc(point.x, point.y, flare.state === 'burning' ? 7 : 3.5, 0, Math.PI * 2); map.stroke();
      map.fillStyle = '#eda77a'; map.fillRect(point.x - 1, point.y - 1, 2, 2);
    }
  }
  if (flareMapCursor) {
    const target = rooftopFlareTarget(game, world, flareMapCursor), point = mapPoint(target || flareMapCursor);
    map.strokeStyle = target ? '#ffe1a0' : '#df7164'; map.lineWidth = 1.5;
    map.beginPath(); map.arc(point.x, point.y, 7, 0, Math.PI * 2); map.stroke();
    map.beginPath(); map.moveTo(point.x - 11, point.y); map.lineTo(point.x + 11, point.y);
    map.moveTo(point.x, point.y - 11); map.lineTo(point.x, point.y + 11); map.stroke();
    $('flare-target-status').textContent = game.rooftopFlares.remaining <= 0
      ? game.rooftopFlares.stock ? `NO FLARE CARRIED / ${game.rooftopFlares.stock} STILL ON THE CRATE`
        : 'ALL FIVE FLARES PLACED / RETURN TO THE LOOKOUT'
      : target ? `CLEAR TARGET / ${Math.round(target.x + 250)} E / ${Math.round(250 - target.z)} N / 15s FUSE`
        : 'BLOCKED TARGET / CHOOSE CLEAR GROUND OR A BRIDGE';
  }
  const p = mapPoint(game.player);
  map.save(); map.translate(p.x, p.y); map.rotate(-game.player.yaw);
  map.fillStyle = '#dcebc21c'; map.beginPath(); map.moveTo(0, 0); map.arc(0, 0, 26, -Math.PI * 0.71, -Math.PI * 0.29); map.fill();
  map.fillStyle = '#e6f0cb'; map.shadowColor = '#f2ffbd'; map.shadowBlur = 7;
  map.beginPath(); map.moveTo(0, -6); map.lineTo(-4, 5); map.lineTo(0, 3); map.lineTo(4, 5); map.closePath(); map.fill();
  map.restore();
}
function refreshHUD() {
  if (!game) return;
  const p = game.player, e = game.enemy;
  dots.forEach((dot, i) => dot.classList.toggle('found', game.found.has(i)));
  $('relic-count').textContent = `${game.found.size} / 6 RECOVERED`;
  $('objective-text').textContent = game.phase === 'lantern' ? `Look out. Face the light + ${inputMode === 'controller' ? 'A / Cross' : 'E'} to leave.`
    : game.phase === 'climbing' ? `Climb to the lantern · ${Math.floor(game.climb * 42)} / 42 m`
    : game.found.size === 6 ? 'Reach the lighthouse' : 'Recover the six relics';
  $('stamina').style.width = `${p.stamina}%`;
  $('stamina').style.background = p.stamina < 25 ? '#b7986d' : '#c3ccb3';
  $('stance').textContent = game.phase === 'climbing' ? 'ASCENDING' : p.crouching ? 'CROUCHED' : p.sprinting ? 'SPRINTING' : p.moving ? 'WALKING' : 'STANDING';
  const covered = game.hidden || !ghostCanSee(game, world);
  const state = game.safe ? 'SANCTUARY' : e.mode === 'rush' ? e.rushSource === 'flare' ? 'FLARE / DISTRACTED' : 'BEACON / INCOMING'
    : e.mode === 'chase' ? covered ? 'BREAKING SIGHT' : 'YOU ARE SEEN'
    : e.mode === 'search' ? `SEARCHING / ${Math.ceil(e.timer)}s` : covered ? 'CONCEALED' : game.flashlight ? 'LIGHT EXPOSED' : 'IN PLAIN SIGHT';
  $('stealth').textContent = state; $('stealth').style.color = e.mode === 'chase' && !game.safe && !covered ? '#e4a494' : '#c2cbb8';
  $('stealth-icon').textContent = game.safe ? '⌂' : covered ? '◈' : '◇';
  $('light-status').textContent = game.flashlight ? 'ON' : 'OFF';
  $('position').textContent = `${Math.round(p.x + 250)} E / ${Math.round(250 - p.z)} N`;
  const bearing = ((-p.yaw * 180 / Math.PI) % 360 + 360) % 360;
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  $('heading').textContent = `${directions[Math.round(bearing / 45) % 8]} ${Math.round(bearing).toString().padStart(3, '0')}°`;
  $('compass').querySelectorAll('span').forEach((tick, i) => {
    tick.textContent = directions[(Math.round(bearing / 45) + [-2, -1, 1, 2][i] + 8) % 8];
  });
  const relic = RELICS.find((r, i) => !game.found.has(i) && distance(p, r) < 3.2);
  const popper = canCollectFlare(game);
  const door = distance(p, { x: BEACON.x, z: BEACON.z + 6.7 }) < 2.3;
  const lantern = canFinish(game);
  const reserve = canCollectRooftopFlares(game);
  $('interaction').hidden = !!flareMapCursor || (!reserve && !lantern && (game.phase !== 'playing' || (!relic && !popper && !door)));
  if (reserve) $('interaction').querySelector('span').textContent = `Take one rooftop flare / ${game.rooftopFlares.stock} on the crate`;
  else if (lantern) $('interaction').querySelector('span').textContent = 'Become the light · finish your escape';
  else if (relic || popper || door) $('interaction').querySelector('span').textContent = relic ? `Recover ${relic.name}`
    : popper ? 'Take flare popper / single use'
    : game.found.size === 6 ? 'Open the lighthouse' : `Sealed · ${6 - game.found.size} relics missing`;
  const flare = game.flare;
  game.flareAim = flareTarget(game, world);
  $('flare-control').hidden = flare.state !== 'held' || game.phase !== 'playing';
  $('flare-status').hidden = ['available', 'spent'].includes(flare.state);
  $('flare-status').textContent = flare.state === 'held'
    ? game.flareAim ? `FLARE READY / ${Math.round(distance(p, game.flareAim))}m` : 'FLARE CARRIED / AIM DOWN AT CLEAR GROUND'
    : flare.state === 'flying' ? 'FLARE IN FLIGHT / FUSE ARMS ON LANDING'
    : flare.state === 'armed' ? `FLARE / DETONATES IN ${Math.max(0, Math.ceil(flare.detonatesAt - game.elapsed))}s`
    : 'FLARE / BURNING';
  const rooftop = game.rooftopFlares, armed = rooftop.placed.filter((f) => f.state === 'armed');
  const burning = rooftop.placed.filter((f) => f.state === 'burning').length;
  $('rooftop-flare-control').hidden = game.phase !== 'lantern' || !rooftop.remaining;
  $('rooftop-flare-status').hidden = game.phase !== 'lantern' && !rooftop.collected;
  $('rooftop-flare-status').textContent = !rooftop.collected ? 'KEEPER\'S RESERVE / FIND FIVE FLARES BY THE RAILING'
    : `ROOFTOP FLARES / ${rooftop.remaining} CARRIED / ${rooftop.stock} IN CRATE / ${armed.length} ARMED / ${burning} BURNING`
      + (armed.length ? ` / NEXT BURST IN ${Math.max(0, Math.ceil(Math.min(...armed.map((f) => f.detonatesAt)) - game.elapsed))}s` : '');
  $('beacon-countdown').textContent = game.phase === 'playing' ? `SWEEP IN ${Math.ceil(secondsToSweep(game))}s` : 'LANTERN WARD ACTIVE';
  $('echo-age').textContent = game.phase === 'lantern' && rooftop.collected ? 'LIVE GHOST / LANTERN VIEW'
    : game.ghostEcho ? `LAST SEEN ${Math.floor(game.elapsed - game.ghostEcho.time)}s AGO` : 'NO GHOST FIX';
  drawMap();
}
function frame(ms) {
  requestAnimationFrame(frame);
  const dt = Math.min((ms - lastFrame) / 1000 || 0.016, 0.05); lastFrame = ms;
  pollController(dt, ms / 1000);
  worldTime += dt; frames++;
  if (game) {
    if (!paused) {
      if (flareMapCursor) moveFlareCursor(dt);
      updateGame(game, flareMapCursor ? {} : input(), dt, world); eventQueue(); sound.update(game, worldTime);
    }
    const p = game.player;
    const climbing = ['climbing', 'lantern', 'won'].includes(game.phase);
    const head = p.crouching ? 1.0 : 1.7;
    const base = climbing ? climbPosition(game.climb).y : heightAt(p.x, p.z);
    const bob = settings.motion && p.moving && !paused ? Math.sin(game.stepClock * Math.PI * 2) * (p.sprinting ? 0.065 : 0.025) : 0;
    view.camera.position.x = p.x; view.camera.position.z = p.z;
    const targetY = base + head + bob;
    view.camera.position.y += (targetY - view.camera.position.y) * Math.min(1, dt * 13);
    if (Math.abs(view.camera.position.y - targetY) > 5) view.camera.position.y = targetY;
    view.camera.rotation.set(p.pitch, p.yaw, settings.motion && p.sprinting && !paused ? Math.sin(worldTime * 11) * 0.005 : 0, 'YXZ');
    const fov = p.sprinting && !paused ? 78 : 73;
    view.camera.fov += (fov - view.camera.fov) * dt * 5; view.camera.updateProjectionMatrix();
    $('danger').style.opacity = String(game.phase === 'dead' ? 0.5 : game.threat * 0.32);
    if (worldTime > subtitleUntil) $('subtitle').style.opacity = '0';
    if (worldTime > chapterUntil) $('chapter').style.opacity = '0';
    if (worldTime > captureUntil) $('capture').hidden = true;
    if (worldTime > uiTime) { refreshHUD(); uiTime = worldTime + 0.1; }
  } else {
    view.camera.position.set(84, heightAt(84, -134) + 9, -134);
    view.camera.lookAt(45 + Math.sin(worldTime * 0.04) * 2, 23, -206);
  }
  $('enable-audio').hidden = !game || paused || !['playing', 'climbing', 'lantern'].includes(game.phase)
    || !sound.ctx || sound.ctx.state === 'running';
  view.animate(worldTime, game);
}

async function boot() {
  applySettings();
  try {
    const clipsReady = sound.preload();
    world = createWorldData();
    view = await createScene(canvas, world, (progress) => {
      $('load-bar').style.width = `${progress * 100}%`;
      $('load-text').textContent = `Receiving textures · ${Math.floor(progress * 100)}%`;
    });
    await clipsReady;
    if (sound.clipErrors.length) {
      $('menu-error').hidden = false;
      $('menu-error').textContent = 'Some sound clips could not load. Check public/audio; synthesized audio is still available.';
    }
    applySettings(); createMap();
    $('capture-face').src = view.faceURL;
    $('start').disabled = false; $('start-label').textContent = 'ENTER THE WOODS';
    $('loading').hidden = true; $('continue').hidden = !saved;
    requestAnimationFrame(frame);
    // Test instrumentation is only available in a local Vite development session.
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('test')) {
      window.__hollow = {
        get game() { return game; }, world, view,
        get frames() { return frames; }, get paused() { return paused; },
        get audio() { return sound; }, get keys() { return [...keys]; },
      };
    }
  } catch (error) {
    console.error(error);
    $('menu-error').hidden = false;
    $('menu-error').textContent = 'The forest could not load. Use a desktop browser with WebGL 2 and hardware acceleration, then reload. If a texture is missing, run npm run assets.';
    $('load-text').textContent = 'Signal interrupted'; $('start-label').textContent = 'UNABLE TO CONNECT';
  }
}
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault(); pause();
  $('menu-error').hidden = false;
  $('menu-error').textContent = 'The graphics context was lost. Reload the page; collected relics have been saved.';
  $('pause').querySelector('p').textContent = 'Graphics context lost. Reload this page to recover your saved progress.';
});
boot();
