import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Soundscape } from '../src/audio.js';
import { createGame, FLARE } from '../src/core.js';
import { createFireworkShow, FIREWORK_SHELLS, fireworkCuesBetween } from '../src/fireworks.js';

function sampleSound() {
  const sound = new Soundscape(), sources = [], pans = [];
  const parameter = () => ({ value: 0, events: [],
    setValueAtTime(value) { this.events.push(value); },
    linearRampToValueAtTime(value) { this.events.push(value); }, setTargetAtTime() {} });
  const node = () => ({ connect() {}, disconnect() {} });
  sound.ctx = {
    currentTime: 0,
    createBufferSource() {
      const source = { ...node(), started: 0, stopped: 0,
        start() { this.started++; }, stop() { this.stopped++; } };
      sources.push(source); return source;
    },
    createGain: () => ({ ...node(), gain: parameter() }),
    createStereoPanner() {
      const pan = { ...node(), pan: parameter() }; pans.push(pan); return pan;
    },
  };
  sound.master = { gain: parameter() }; sound.active = true;
  sound.clips = { hiss: { duration: 2.4 }, shadow: { duration: 5 } };
  sound.tone = sound.rustle = sound.ghostVoice = sound.growl = () => {};
  return { sound, sources, pans };
}

test('the supplied hiss plays only on actual sighting, beacon and flare alerts, without changing ghost knowledge', () => {
  const { sound, sources } = sampleSound(), game = createGame();
  const before = JSON.stringify(game);
  for (const type of ['spotted', 'beacon', 'flare-pop']) sound.event(type, game);
  assert.equal(sound.clipPlayCounts.hiss, 3);
  assert.ok(sources.every((source) => source.buffer === sound.clips.hiss && source.started === 1));
  assert.equal(sources[0].stopped, 1); assert.equal(sources[1].stopped, 1);
  assert.equal(sound.clipSources.size, 1, 'repeated alerts replace a hiss rather than stacking it');
  for (const type of ['beacon-safe', 'flare-fired', 'flare-landed', 'lost', 'endgame']) sound.event(type, game);
  assert.equal(sound.clipPlayCounts.hiss, 3);
  assert.equal(JSON.stringify(game), before);
  for (const state of [{ active: false }, { scareEnabled: false }, { volume: 0 }]) {
    Object.assign(sound, { active: true, scareEnabled: true, volume: 0.65 }, state);
    sound.event('spotted', game);
    assert.equal(sound.clipPlayCounts.hiss, 3);
  }
  Object.assign(sound, { active: true, scareEnabled: true, volume: 0.65 });
  for (const phase of ['climbing', 'lantern']) {
    game.phase = phase; sound.event('flare-pop', game);
  }
  assert.equal(sound.clipPlayCounts.hiss, 5, 'real flare alerts remain audible from the protected tower');
  game.phase = 'won'; sound.event('flare-pop', game);
  assert.equal(sound.clipPlayCounts.hiss, 5);
});

test('the supplied shadow clip pans with the glide and stops on pause, mute or disabled scares', () => {
  const { sound, sources, pans } = sampleSound(), game = createGame();
  Object.assign(game.player, { x: 0, z: 0, yaw: 0 });
  const event = { from: { x: -30, z: -8 }, to: { x: 30, z: -8 } };
  sound.event('shadow-pass', game, event);
  assert.equal(sound.shadowPassCount, 1); assert.equal(sound.clipPlayCounts.shadow, 1);
  assert.equal(sources[0].buffer, sound.clips.shadow);
  assert.ok(pans[0].pan.events[0] < 0 && pans[0].pan.events[1] > 0);
  sound.pause();
  assert.equal(sound.clipSources.size, 0); assert.equal(sources[0].stopped, 1);
  sound.active = true;
  sound.event('shadow-pass', game, event); sound.setVolume(0);
  assert.equal(sources[1].stopped, 1); assert.equal(sound.clipSources.size, 0);
  sound.setVolume(0.65);
  sound.event('shadow-pass', game, event); sound.scareEnabled = false;
  assert.equal(sources[2].stopped, 1); assert.equal(sound.clipSources.size, 0);
  sound.event('shadow-pass', game, event);
  assert.equal(sound.clipPlayCounts.shadow, 3);
});

test('firework audio follows each launch and aerial burst once, freezes on pause and skips stale cues', () => {
  const sound = new Soundscape(), game = createGame(), heard = [];
  sound.active = true; sound.fireworkSound = (type, game, shell) => heard.push({ type, shell });
  game.flare = { state: 'burning', burstAt: 0 };
  for (let age = 0; age < FLARE.burn; age += 0.05) {
    game.elapsed = age; sound.updateFireworks(game);
    sound.updateFireworks(game);
    sound.active = false; sound.updateFireworks(game); sound.active = true;
  }
  assert.equal(heard.filter((cue) => cue.type === 'launch').length, 6);
  assert.equal(heard.filter((cue) => cue.type === 'burst').length, 6);
  for (const shell of FIREWORK_SHELLS) {
    assert.ok(shell.launch + shell.flight + shell.life <= FLARE.burn);
    assert.equal(heard.filter((cue) => cue.shell === shell).length, 2);
  }
  heard.length = 0; game.flare = { state: 'burning', burstAt: 0 }; game.elapsed = 10;
  sound.updateFireworks(game);
  assert.equal(heard.length, 0, 'unlocking audio late must not replay old explosions');
  assert.equal(fireworkCuesBetween(-0.001, 0)[0].type, 'launch');
  assert.equal(fireworkCuesBetween(0, 0.9).length, 0, 'the first shell must rise before its explosion');
});

test('fireworks rise above the canopy, freeze with simulation time and never move the ground lure', () => {
  const scene = new THREE.Scene(), show = createFireworkShow(scene, new THREE.Texture()), game = createGame();
  game.flare = { state: 'armed', x: 20, y: 1, z: 40, burstAt: 15 };
  show.update(game); assert.equal(show.group.visible, false);
  game.flare.state = 'burning'; game.elapsed = 15.6;
  const original = JSON.stringify(game);
  show.update(game);
  const rocket = show.group.getObjectByName('firework-shell-0').getObjectByName('firework-rocket');
  assert.ok(rocket.visible && rocket.position.y > 15);
  assert.equal(JSON.stringify(game), original);
  game.elapsed = 16.65; show.update(game);
  const stars = show.group.getObjectByName('firework-shell-0').getObjectByName('aerial-firework-stars');
  assert.ok(stars.visible && stars.position.y > 30);
  const matrices = [...stars.instanceMatrix.array]; show.update(game);
  assert.deepEqual([...stars.instanceMatrix.array], matrices);
  assert.deepEqual(show.group.position.toArray(), [20, 1, 40]);
  game.elapsed = 15 + FLARE.burn; show.update(game);
  assert.equal(show.group.visible, false);
  show.update(createGame()); assert.equal(show.group.visible, false);
});
