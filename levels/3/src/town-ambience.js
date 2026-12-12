import { BUILDINGS, FEEDER_HUT, LAKE_CHAPEL, LAKE_STRETCH, LANTERN_MARKET, WORKSHOP,
  clamp, distance, marineAngle, roadGrade, shoreDistance, shorePoint } from './geography.js';
import { aboard, dockFloor } from './boat.js';
import { insideWatchRoom } from './tower.js';
import { fireworkCuesBetween } from '../../2/src/fireworks.js';
import { TOWN_PLACES, shopOpen, trainAt } from './residents.js';

export const FESTIVAL_PERIOD = 27;
export const FESTIVAL_SITE = shorePoint((LANTERN_MARKET.from + LANTERN_MARKET.to) / 2, -70);
export const festivalEvening = now => now.festival && now.hour >= 15 && (now.dusk > .18 || now.daylight < .24);

const rooms = [...BUILDINGS.filter(b => b.open), WORKSHOP, LAKE_CHAPEL, FEEDER_HUT].map(b => ({
  x: b.x, z: b.z, rx: (b.turn % 2 ? b.d : b.w) / 2, rz: (b.turn % 2 ? b.w : b.d) / 2,
}));
function enclosedStone(p) {
  const { cave, tunnel } = TOWN_PLACES;
  return Math.abs(p.x - cave.x) < 2.45 && Math.abs(p.z - cave.z) < 2.35 ||
    Math.abs(p.x - tunnel.x) < 4.32 && Math.abs(p.z - tunnel.z) < 1.65;
}
export function townIndoors(game) {
  const p = game.player;
  if (game.hiding) return true;
  if (p.towerY != null) return p.towerY >= 39 && insideWatchRoom(p);
  return enclosedStone(p) || rooms.some(b => Math.abs(p.x - b.x) < b.rx && Math.abs(p.z - b.z) < b.rz);
}

export function townFooting(game, now, places) {
  const p = game.player;
  if (enclosedStone(p)) return 'stone';
  if (dockFloor(p.x, p.z) !== null || townIndoors(game)) return 'wood';
  if (now.weather === 'snowy' || now.season === 'winter') return 'snow';
  if (now.weather === 'rainy') return 'wet';
  if (distance(p, places.beach) < 22) return 'sand';
  const shore = shoreDistance(p.x, p.z);
  return roadGrade(p.x, p.z).distance < 5.3 ||
    (shore > 6 && shore < 16 && marineAngle(Math.atan2(p.z / LAKE_STRETCH, p.x))) ? 'stone' : 'earth';
}

const radii = { cafe: 35, bakery: 31, school: 54, station: 67, square: 69, homes: 51, pier: 43, shrine: 52, beach: 50,
  yokocho: 56, temple: 44, pineshrine: 58 };
export function townSoundField(game, now, places) {
  const p = game.player, t = game.elapsed, indoor = townIndoors(game);
  const shelter = indoor ? .25 : game.driving && !aboard(game) ? .56 : 1;
  const weights = {};
  for (const [id, radius] of Object.entries(radii))
    weights[id] = Math.max(0, 1 - distance(p, places[id]) / radius) ** 1.4;
  const shore = shoreDistance(p.x, p.z), shoreGain = 1 - clamp(Math.max(0, shore) / 65, 0, 1);
  const wet = now.weather === 'rainy', gust = now.weather === 'windy';
  const day = now.daylight, evening = now.hour >= 16, open = now.hour >= 7 && now.hour < 21;
  const activity = open ? 1 : .12;
  const crowd = Math.max(weights.square, weights.cafe * (shopOpen('cafe', now) ? .8 : .07),
    weights.bakery * (shopOpen('bakery', now) ? .65 : .07),
    (weights.yokocho || 0) * (now.hour >= 7 && now.hour < 22 ? .95 : .15),
    weights.station * .62, weights.school * (now.hour < 16 && now.hour > 7 ? .95 : .08), weights.homes * .33);
  return { indoor, shelter, weights, shoreGain,
    cutoff: shelter === 1 ? 10500 : indoor ? 760 : 1550,
    wind: (gust ? .20 + .095 * Math.sin(t * .53) ** 2 : wet ? .11 : .045) * (1 + .18 * Math.sin(t * .26)),
    water: shoreGain * (.075 + .070 * (.5 + .5 * Math.sin(t * .93 + Math.sin(t * .31))) ** 2) * (gust ? 1.5 : 1),
    rain: wet ? .048 + .010 * Math.sin(.47 * t) : 0,
    crowd: crowd * activity * (wet ? .45 : 1) * .065,
    cicadas: now.season === 'summer' && !wet && now.weather !== 'snowy' ?
      day * (evening ? .65 : 1) * (.26 + .74 * clamp((shore + 18) / 33, 0, 1)) * .037 : 0,
  };
}

// All Town voices, including scheduled notes, belong to these buses. Nothing connects to the
// destination directly; leaving town or pausing can stop the whole mix without touching campaign cues.
function makeMixer(sound) {
  const ctx = sound.ctx, nodes = [], sources = [], voices = new Set();
  const own = node => { nodes.push(node); return node; };
  const outdoor = own(ctx.createBiquadFilter()), outsideGain = own(ctx.createGain());
  outdoor.type = 'lowpass'; outdoor.frequency.value = 10000; outdoor.Q.value = .55;
  outdoor.connect(outsideGain); outsideGain.connect(sound.master);
  const layers = {};
  function layer(key, buffer, type, hz, q, rate) {
    const source = own(ctx.createBufferSource()), filter = own(ctx.createBiquadFilter()), level = own(ctx.createGain());
    source.buffer = buffer; source.loop = true; source.playbackRate.value = rate;
    filter.type = type; filter.frequency.value = hz; filter.Q.value = q; level.gain.value = 0;
    source.connect(filter); filter.connect(level); level.connect(outdoor); source.start();
    sources.push(source); layers[key] = level.gain;
  }
  layer('wind', sound.noise, 'lowpass', 920, .65, .71);
  layer('water', sound.noise, 'bandpass', 710, .65, 1.12);
  layer('rain', sound.crackle, 'highpass', 1550, .6, .84);
  layer('crowd', sound.noise, 'bandpass', 460, 2.8, 1.47);
  layer('cicadas', sound.crackle, 'bandpass', 4100, 4.8, 1.23);
  const rasp = own(ctx.createOscillator()), modulation = own(ctx.createGain());
  rasp.type = 'triangle'; rasp.frequency.value = 36; modulation.gain.value = 0;
  rasp.connect(modulation); modulation.connect(layers.cicadas); rasp.start(); sources.push(rasp);

  function note({ hz, end = hz, type = 'sine', gain, duration, delay = 0, attack = .018, pan = 0, room = false, noise, formant }) {
    if (gain < .00025 || voices.size >= 36) return;
    const at = ctx.currentTime + delay, until = at + duration;
    const source = noise ? ctx.createBufferSource() : ctx.createOscillator();
    const filter = ctx.createBiquadFilter(), env = ctx.createGain(), stereo = ctx.createStereoPanner();
    if (noise) {
      source.buffer = noise === 'white' ? sound.crackle : sound.noise;
      filter.type = 'bandpass'; filter.frequency.value = hz; filter.Q.value = .9;
      filter.frequency.exponentialRampToValueAtTime(end, until);
    } else {
      source.type = type; source.frequency.value = hz;
      source.frequency.exponentialRampToValueAtTime(end, until);
      filter.type = formant ? 'bandpass' : 'lowpass'; filter.frequency.value = formant || 6500; filter.Q.value = formant ? 2.2 : .7;
    }
    stereo.pan.value = clamp(pan, -1, 1);
    env.gain.setValueAtTime(.0001, at);
    env.gain.exponentialRampToValueAtTime(gain, at + Math.min(duration * .35, attack));
    env.gain.exponentialRampToValueAtTime(.0001, until);
    source.connect(filter); filter.connect(env); env.connect(stereo); stereo.connect(room ? sound.master : outdoor);
    const clean = () => { for (const n of [source, filter, env, stereo]) n.disconnect(); voices.delete(source); };
    source.onended = clean; voices.add(source); source.start(at); source.stop(until);
  }
  return { note,
    mix(field) {
      const t = ctx.currentTime;
      outdoor.frequency.setTargetAtTime(field.cutoff, t, .19);
      outsideGain.gain.setTargetAtTime(field.shelter, t, .18);
      for (const [key, gain] of Object.entries(layers)) gain.setTargetAtTime(field[key], t, .28);
      modulation.gain.setTargetAtTime(field.cicadas * .68, t, .28);
    },
    stop() {
      for (const s of voices) { s.stop(); s.onended(); s.onended = null; }
      for (const s of sources) s.stop();
      for (const n of nodes) n.disconnect();
    },
  };
}

const mixers = new WeakMap(), timetables = new WeakMap();
export function stopTownAmbience(sound) {
  mixers.get(sound)?.mixer.stop();
  mixers.delete(sound);
}
function enter(sound, game) {
  let state = mixers.get(sound);
  if (state?.game === game) return state;
  stopTownAmbience(sound);
  for (const gain of [sound.wind.gain, sound.water.gain, sound.electric.gain, ...sound.drones.map(d => d.level.gain)]) {
    gain.cancelScheduledValues(sound.ctx.currentTime); gain.setValueAtTime(0, sound.ctx.currentTime);
  }
  state = { game, mixer: makeMixer(sound), tick: -Infinity, nextLocal: game.elapsed + 1,
    nextWild: game.elapsed + 2.7, nextWeather: game.elapsed + .32, cadence: 0, lastShow: null };
  mixers.set(sound, state); return state;
}

function districtCue(note, game, now, field, places, sound, beat) {
  const weights = field.weights;
  const id = Object.keys(weights).reduce((a, b) => weights[b] > weights[a] ? b : a);
  const gain = weights[id] * .105, pan = sound.pan(game, places[id]);
  if (gain < .004) return;
  const open = now.hour >= 6 && now.hour < 21;
  const inside = field.indoor && rooms.find(b => Math.abs(game.player.x - b.x) < b.rx && Math.abs(game.player.z - b.z) < b.rz);
  const common = { pan, room: inside && Math.abs(places[id].x - inside.x) < inside.rx + 3.4 &&
    Math.abs(places[id].z - inside.z) < inside.rz + 3.4 };
  const hit = (hz, strength, duration, delay = 0, end = hz, type = 'sine') =>
    note({ ...common, hz, end, gain: gain * strength, duration, delay, type });
  if (id === 'shrine' || id === 'pineshrine' || id === 'temple') {
    hit(id === 'temple' ? 392 : 522, .5, 1.9); hit(1049, .16, 1.5); hit(1481, .10, 1.2);
  } else if (id === 'yokocho') {
    note({ ...common, hz: 1120, end: 620, gain: gain * .65, duration: .42, noise: 'brown' });
    hit(660, .28, .28, .08); hit(880, .22, .24, .22);
  } else if (id === 'pier' || id === 'beach') {
    note({ pan, hz: id === 'pier' ? 510 : 1350, end: 260, gain, duration: 1.05, noise: 'brown', attack: .25 });
    if (id === 'pier') hit(349, .24, .65, .25, 318, 'triangle');
  } else if ((id === 'cafe' || id === 'bakery') ? shopOpen(id, now) : id === 'homes' || open) {
    if (id === 'cafe') {
      hit(1780, .46, .22); hit(2320, .20, .14, .035); hit(1410, .27, .23, .36);
    } else if (id === 'bakery') {
      note({ ...common, hz: 1350, end: 680, gain: gain * .8, duration: .6, noise: 'brown' });
      hit(1150, .37, .43, .23); hit(1701, .16, .32, .23);
    } else if (id === 'school' && now.hour >= 7 && now.hour < 16) {
      hit(831, .4, .55); hit(659, .35, .9, .42);
    } else if (id === 'station') {
      hit(659, .33, .6); hit(880, .37, .8, .42);
    } else if (id !== 'school') {
      const base = (id === 'homes' ? 197 : 145) + (beat % 4) * 11;
      for (const [i, step] of [1, 1.16, .95].entries())
        note({ ...common, hz: base * step, end: base * step * .89, formant: [695, 960, 540][i], type: 'sawtooth',
          gain: gain * (open ? .52 : .19), duration: .22 + i * .04, delay: i * .24, attack: .04 });
    }
  }
}

function wildCue(note, now, field, beat) {
  if (now.weather === 'rainy' || now.weather === 'snowy' || now.season === 'winter') return;
  const pan = Math.sin(beat * 2.4) * .74;
  if (now.daylight > .3) {
    const morning = now.hour < 10, gull = !morning && field.shoreGain > .65;
    const gain = morning ? .045 : gull ? .042 : .019;
    for (let i = 0; i < (gull ? 2 : 3); i++)
      note({ hz: gull ? 1540 : 2100 + i * 230, end: gull ? 760 : 3400 - i * 70,
        type: gull ? 'triangle' : 'sine', gain, duration: gull ? .58 : .10, delay: i * (gull ? .72 : .17), pan });
  } else if (now.season === 'summer' || now.season === 'autumn') {
    for (let i = 0; i < 4; i++) note({ hz: 3150, end: 3330, gain: .021, duration: .08, delay: .13 * i, pan });
  }
}

export function updateTownAmbience(sound, game, now, places = TOWN_PLACES) {
  if (!now) { stopTownAmbience(sound); return false; }
  if (!sound.active || !sound.volume) { stopTownAmbience(sound); return true; }
  const state = enter(sound, game), t = game.elapsed;
  if (t >= state.tick && t - state.tick < .12) return true;
  const field = townSoundField(game, now, places), { note } = state.mixer;
  state.mixer.mix(field); state.tick = t;
  if (t >= state.nextLocal) {
    districtCue(note, game, now, field, places, sound, state.cadence++);
    state.nextLocal = t + 4.8 + (state.cadence % 4) * .73;
  }
  if (t >= state.nextWild) {
    wildCue(note, now, field, state.cadence);
    state.nextWild = t + (now.hour < 10 ? 3.8 : 7.3) + Math.abs(Math.sin(t)) * 2;
  }
  if (t >= state.nextWeather) {
    const pan = Math.sin(t * 3.13) * .79;
    if (now.weather === 'rainy') {
      note({ hz: field.indoor ? 1100 : 2400, end: 620, noise: 'white', gain: field.indoor ? .036 : .026,
        duration: .09, pan, room: field.indoor });
      if (field.indoor) note({ hz: 670, end: 520, gain: .014, duration: .13, delay: .026, pan, room: true });
    } else if (now.weather === 'windy')
      note({ hz: 1340, end: 480, gain: .056, noise: 'brown', duration: .86, attack: .19, pan });
    state.nextWeather = t + (now.weather === 'rainy' ? .26 : 2.5) + Math.abs(Math.sin(t * 2.9)) * .78;
  }
  const calendar = game.life || game;
  if (now.hour >= 15 && now.hour < 22 && now.dusk > .25 && timetables.get(calendar) !== now.day) {
    timetables.set(calendar, now.day);
    const train = trainAt(now), gain = .095 * Math.exp(-distance(game.player, train) / 530), pan = sound.pan(game, train);
    for (const delay of [0, 1.55]) for (const [i, hz] of [221, 277, 332].entries())
      note({ hz, end: hz * .92, type: 'triangle', gain: gain / (i + 1), duration: delay ? 2.15 : 1.16, delay, attack: .23, pan });
    note({ hz: 350, end: 116, gain, duration: 1.9, noise: 'brown', attack: .46, pan });
  }
  const age = t % FESTIVAL_PERIOD;
  if (festivalEvening(now)) {
    if (state.lastShow !== null && age >= state.lastShow && age - state.lastShow < .5) {
      const gain = (sound.scares === false ? .063 : .14) * Math.exp(-distance(game.player, FESTIVAL_SITE) / 280);
      const pan = sound.pan(game, FESTIVAL_SITE);
      for (const cue of fireworkCuesBetween(state.lastShow, age)) if (cue.type === 'burst') {
        note({ hz: 126, end: 43, gain, duration: .9, pan });
        note({ hz: 1550, end: 440, gain: gain * .6, noise: 'white', duration: .64, pan });
      }
    }
    state.lastShow = age;
  } else state.lastShow = null;
  return true;
}

const footfalls = { snow: [2350, 620, .25, 'white'], wet: [1750, 390, .20, 'white'],
  sand: [960, 450, .22, 'brown'], earth: [680, 280, .16, 'brown'],
  stone: [2050, 660, .082, 'white'], wood: [530, 190, .12, 'brown'] };
export function townStep(sound, game, now, places = TOWN_PLACES) {
  if (!sound.active || !sound.volume || game.driving || game.life?.cycling) return;
  const surface = townFooting(game, now, places), [hz, end, duration, noise] = footfalls[surface];
  const { note } = enter(sound, game).mixer;
  const gain = game.player.crouching ? .068 : game.player.sprinting ? .19 : .115;
  note({ hz, end, duration, noise, gain, room: true });
  note({ hz: surface === 'wood' ? 158 : 86, end: surface === 'wood' ? 104 : 49,
    type: 'triangle', gain: gain * (surface === 'snow' ? .13 : .34), duration: surface === 'wood' ? .17 : .09, room: true });
  if (surface === 'wet') note({ hz: 1180, end: 1640, noise: 'white', gain: gain * .38, delay: .063, duration: .12, room: true });
}
