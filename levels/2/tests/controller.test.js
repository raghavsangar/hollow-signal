import test from 'node:test';
import assert from 'node:assert/strict';
import { Controller, lookWithController } from '../src/controller.js';
import { Soundscape } from '../src/audio.js';

function fixture() {
  const pad = { index: 2, id: 'Standard controller', connected: true, mapping: 'standard',
    axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  const pads = [null, null, pad];
  const controller = new Controller(() => pads);
  controller.poll(0);
  return { pad, pads, controller };
}
test('controller dead zones reject drift and preserve partial and diagonal analog input', () => {
  const { pad, controller } = fixture();
  pad.axes = [0.08, -0.07, 0.1, -0.1];
  let state = controller.poll(0.1);
  assert.deepEqual(state.move, { x: 0, y: 0 });
  assert.deepEqual(state.look, { x: 0, y: 0 });
  assert.equal(state.active, false);
  pad.axes = [0, -0.59, 0, 0];
  state = controller.poll(0.2);
  assert.ok(Math.abs(state.move.y + 0.5) < 1e-10);
  pad.axes = [1, -1, 0, 0];
  state = controller.poll(0.3);
  assert.ok(Math.abs(Math.hypot(state.move.x, state.move.y) - 1) < 1e-10);
});
test('actions fire once per press while sprint remains held', () => {
  const { pad, controller } = fixture();
  pad.buttons[2].pressed = true; pad.buttons[4].value = 1;
  assert.equal(controller.poll(0.1).light, true);
  const held = controller.poll(0.5);
  assert.equal(held.light, false); assert.equal(held.sprint, true);
  pad.buttons[2].pressed = false; controller.poll(0.6);
  pad.buttons[2].pressed = true;
  assert.equal(controller.poll(0.7).light, true);
});
test('the right trigger fires the popper only once and stays suppressed across focus loss', () => {
  const { pad, controller } = fixture();
  pad.buttons[7].value = 0.35;
  assert.equal(controller.poll(0.1).flare, false);
  pad.buttons[7].value = 0.8;
  assert.equal(controller.poll(0.2).flare, true);
  assert.equal(controller.poll(0.3).flare, false);
  controller.poll(0.4, false);
  assert.equal(controller.poll(0.5, true).flare, false);
  pad.buttons[7].value = 0; controller.poll(0.6);
  pad.buttons[7].value = 1;
  assert.equal(controller.poll(0.7).flare, true);
});
test('menu navigation repeats deliberately without repeating confirm', () => {
  const { pad, controller } = fixture();
  pad.buttons[13].pressed = true; pad.buttons[0].pressed = true;
  let state = controller.poll(0.1);
  assert.equal(state.menuY, 1); assert.equal(state.confirm, true);
  state = controller.poll(0.3);
  assert.equal(state.menuY, 0); assert.equal(state.confirm, false);
  assert.equal(controller.poll(0.51).menuY, 1);
  assert.equal(controller.poll(0.6).menuY, 0);
  assert.equal(controller.poll(0.67).menuY, 1);
});
test('disconnect clears input and reconnect requires neutral controls before any action', () => {
  const { pad, pads, controller } = fixture();
  pad.axes[1] = -1;
  assert.equal(controller.poll(0.1).move.y, -1);
  pads[2] = null;
  let state = controller.poll(0.2);
  assert.equal(state.disconnected, true);
  assert.equal(state.connected, false);
  assert.deepEqual(state.move, { x: 0, y: 0 });
  pads[2] = pad; pad.buttons[9].pressed = true;
  state = controller.poll(0.3);
  assert.equal(state.pause, false); assert.equal(state.active, false);
  pad.axes[1] = 0; pad.buttons[9].pressed = false; controller.poll(0.4);
  pad.buttons[9].pressed = true;
  assert.equal(controller.poll(0.5).pause, true);
});
test('buttons held while unfocused cannot resume or act when focus returns', () => {
  const { pad, controller } = fixture();
  pad.buttons[9].pressed = true;
  assert.equal(controller.poll(0.1, false).pause, false);
  assert.equal(controller.poll(0.2, true).pause, false);
  pad.buttons[9].pressed = false; controller.poll(0.3);
  pad.buttons[9].pressed = true;
  assert.equal(controller.poll(0.4).pause, true);
});
test('unsupported layouts and unavailable APIs fail safely without fabricated mappings', () => {
  const { pad, controller } = fixture();
  pad.mapping = ''; pad.buttons[0].pressed = true;
  const state = controller.poll(0.1);
  assert.equal(state.connected, false); assert.equal(state.status, 'unmapped');
  assert.equal(state.confirm, false);
  const denied = new Controller(() => { throw new Error('Permission denied'); });
  assert.equal(denied.poll(0).status, 'unavailable');
});
test('controller look is frame-rate independent, invertible and pitch-limited', () => {
  const a = { yaw: 0, pitch: 0 }, b = { ...a }, inverted = { ...a };
  const look = { x: 0.6, y: -0.3 };
  for (let i = 0; i < 30; i++) lookWithController(a, look, 1 / 30);
  for (let i = 0; i < 60; i++) lookWithController(b, look, 1 / 60);
  assert.ok(Math.abs(a.yaw - b.yaw) < 1e-10);
  assert.ok(Math.abs(a.pitch - b.pitch) < 1e-10);
  for (let i = 0; i < 30; i++) lookWithController(inverted, look, 1 / 30, 50, true);
  assert.ok(Math.abs(inverted.pitch + a.pitch) < 1e-10);
  for (let i = 0; i < 100; i++) lookWithController(a, { x: 0, y: -1 }, 0.05);
  assert.equal(a.pitch, 1.42);
});
test('a pending controller audio unlock cannot unmute a paused run', async () => {
  const sound = new Soundscape();
  let unlock;
  sound.ctx = { currentTime: 0, resume: () => new Promise((resolve) => { unlock = resolve; }) };
  const gains = [];
  sound.master = { gain: { setTargetAtTime: (value) => gains.push(value) } };
  const starting = sound.start();
  sound.pause(); unlock(); await starting;
  assert.equal(sound.active, false);
  assert.deepEqual(gains, [0]);
});
test('flare pops are positional, add a growl, and do not replace movement rustles', () => {
  const sound = new Soundscape(), noises = [], tones = [];
  sound.ctx = {}; sound.active = true;
  sound.rustle = (...args) => noises.push(args);
  sound.tone = (...args) => tones.push(args);
  let growls = 0; sound.growl = () => growls++;
  const game = { player: { x: 0, z: 0, yaw: 0 }, flare: { x: -10, z: 0 } };
  sound.event('flare-pop', game);
  assert.equal(sound.flarePopCount, 1); assert.equal(growls, 1);
  assert.ok(noises.every((noise) => noise[3] < 0));
  const count = noises.length;
  sound.event('step', game);
  assert.equal(noises.length, count + 1);
  assert.ok(tones.length >= 2);
  sound.active = false; sound.event('flare-pop', game);
  assert.equal(sound.flarePopCount, 1);
});

test('a missing shadow clip falls back to a quiet whisper only during enabled, unmuted play', () => {
  const sound = new Soundscape(), noises = [];
  sound.ctx = {}; sound.active = true; sound.rustle = (...args) => noises.push(args);
  const game = { phase: 'playing', player: { x: 0, z: 0, yaw: 0 }, enemy: { mode: 'roam' } };
  const event = { from: { x: -30, z: -8 }, to: { x: 30, z: -8 } }, before = JSON.stringify(game);
  sound.event('shadow-pass', game, event);
  assert.equal(sound.shadowPassCount, 1); assert.equal(noises.length, 2);
  assert.ok(noises[0][3] < 0 && noises[1][3] > 0);
  assert.ok(noises.every(([gain, duration]) => gain > 0 && gain < 0.08 && duration < 1.2));
  assert.equal(JSON.stringify(game), before);
  for (const setting of [{ active: false }, { scareEnabled: false }, { volume: 0 }]) {
    Object.assign(sound, { active: true, scareEnabled: true, volume: 0.65 }, setting);
    sound.event('shadow-pass', game, event);
    assert.equal(sound.shadowPassCount, 1);
  }
  sound.volume = 0.65; game.phase = 'dead'; sound.event('shadow-pass', game, event);
  assert.equal(sound.shadowPassCount, 1); assert.equal(noises.length, 2);
});
