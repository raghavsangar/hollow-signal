import test from 'node:test';
import assert from 'node:assert/strict';
import { BEACON, ROOFTOP_FLARES, RELICS, HUTS, BRIDGES, FLARE, GHOST_SPEED,
  createGame, createWorldData, saveGame, updateGame, collectRooftopFlares, canCollectRooftopFlares,
  rooftopFlareTarget, placeRooftopFlare, gameFlares, riverX, distance, finishGame } from '../src/core.js';
import { Soundscape } from '../src/audio.js';

const world = createWorldData();
function atReserve() {
  const game = createGame();
  game.found = new Set(RELICS.map((_, i) => i)); game.endgame = true;
  game.phase = 'lantern'; game.climb = 1;
  Object.assign(game.player, { x: ROOFTOP_FLARES.x, z: ROOFTOP_FLARES.z + 1.5, yaw: 0, pitch: -0.4 });
  Object.assign(game.enemy, { x: BEACON.x, z: BEACON.z + 12 });
  return game;
}
const targets = [{ x: 225, z: 225 }, { x: 225, z: -235 }, { x: -208, z: -46 }, BRIDGES[1], RELICS[5]];
function advance(game, seconds, arena = world) {
  for (let i = 0; i < Math.ceil(seconds / 0.05); i++) updateGame(game, {}, 0.05, arena);
}
function takeReserve(game, count = 5) {
  for (let i = 0; i < count; i++) assert.equal(collectRooftopFlares(game), true);
}

test('each reserve pickup takes one flare, leaves the others on the crate, and preserves a partial stack on reload', () => {
  const game = atReserve(), original = { ...game.flare };
  game.phase = 'playing'; assert.equal(collectRooftopFlares(game), false);
  game.phase = 'lantern'; game.player.yaw = Math.PI;
  assert.equal(canCollectRooftopFlares(game), false);
  game.player.yaw = 0;
  for (let i = 0; i < 30; i++) updateGame(game, { forward: 1 }, 0.05, world);
  assert.ok(game.player.z - ROOFTOP_FLARES.z >= 0.69, 'the player must not walk through the reserve crate');
  assert.equal(collectRooftopFlares(game), true);
  assert.equal(game.rooftopFlares.remaining, 1); assert.equal(game.rooftopFlares.stock, 4);
  assert.equal(collectRooftopFlares(game), true);
  assert.equal(game.rooftopFlares.remaining, 2); assert.equal(game.rooftopFlares.stock, 3);
  assert.equal(game.phase, 'lantern'); assert.deepEqual(game.flare, original);
  const restored = createGame(saveGame(game));
  assert.equal(restored.rooftopFlares.remaining, 2); assert.equal(restored.rooftopFlares.stock, 3);
  restored.phase = 'lantern'; Object.assign(restored.player, game.player);
  assert.equal(collectRooftopFlares(restored), true);
  assert.equal(restored.rooftopFlares.remaining, 3); assert.equal(restored.rooftopFlares.stock, 2);
  assert.equal(createGame().rooftopFlares.collected, false);
});

test('a player can pick up, place and return for each flare individually without taking the rest', () => {
  const game = atReserve();
  for (const [i, target] of targets.entries()) {
    assert.equal(collectRooftopFlares(game), true);
    assert.equal(game.rooftopFlares.remaining, 1);
    assert.equal(game.rooftopFlares.stock, 4 - i);
    assert.equal(placeRooftopFlare(game, world, target), true);
    assert.equal(game.rooftopFlares.remaining, 0);
    assert.equal(placeRooftopFlare(game, world, target), false);
  }
  assert.equal(collectRooftopFlares(game), false);
  assert.equal(game.rooftopFlares.placed.length, 5);
});

test('five independent map placements reach distant woods and bridges, reject water and wards, and cannot overspend', () => {
  const game = atReserve();
  assert.equal(placeRooftopFlare(game, world, targets[0]), false);
  takeReserve(game);
  const invalid = [BEACON, HUTS[0], { x: riverX(180), z: 180 }, { x: 260, z: 0 }, { x: NaN, z: 0 }];
  for (const point of invalid) assert.equal(placeRooftopFlare(game, world, point), false);
  assert.equal(game.rooftopFlares.remaining, 5);
  for (const point of targets) assert.equal(placeRooftopFlare(game, world, point), true);
  assert.equal(game.rooftopFlares.remaining, 0);
  assert.equal(game.rooftopFlares.placed.length, 5);
  assert.ok(distance(game.player, game.rooftopFlares.placed[0]) > 400);
  assert.ok(game.rooftopFlares.placed.every((flare) => flare.state === 'armed' && flare.detonatesAt === 15));
  assert.equal(placeRooftopFlare(game, world, targets[0]), false);
  assert.equal(game.flare.state, 'available');
  assert.equal(gameFlares(game).length, 6);
});

test('staggered detonations redirect the ghost to each ground lure while the lantern remains safe and optional', () => {
  const game = atReserve(); takeReserve(game, 2);
  placeRooftopFlare(game, world, targets[0]);
  advance(game, 2);
  placeRooftopFlare(game, world, targets[4]);
  advance(game, FLARE.fuse - 1.9);
  assert.equal(game.rooftopFlares.placed[0].state, 'burning');
  assert.equal(game.rooftopFlares.placed[1].state, 'armed');
  assert.deepEqual(game.enemy.rushTarget, { x: targets[0].x, z: targets[0].z });
  const previous = { ...game.enemy };
  advance(game, 2);
  assert.ok(distance(previous, game.enemy) > 10);
  assert.deepEqual(game.enemy.rushTarget, { x: targets[4].x, z: targets[4].z });
  assert.equal(game.enemy.rushSource, 'flare'); assert.equal(game.enemy.speed, GHOST_SPEED.rush);
  assert.equal(game.safe, true); assert.equal(game.phase, 'lantern');
  assert.equal(game.events.filter((event) => event.type === 'flare-pop').length, 2);
  assert.ok(game.events.filter((event) => event.type === 'flare-pop').every((event) => event.flare.rooftop));
  Object.assign(game.player, { x: BEACON.x + 2.6, z: BEACON.z, yaw: Math.PI / 2, pitch: 0.18 });
  assert.equal(finishGame(game), true);
});

test('far rooftop lures allow time for bridge detours instead of abandoning the rush after 35 seconds', () => {
  const game = atReserve(); takeReserve(game, 1);
  const point = { x: -230, z: 230 };
  assert.equal(placeRooftopFlare(game, world, point), true);
  const flare = game.rooftopFlares.placed[0];
  Object.assign(game.enemy, { x: 225, z: -235, target: null, patrolUntil: Infinity, patrolSite: RELICS.length });
  game.elapsed = flare.detonatesAt;
  updateGame(game, {}, 0, world);
  const path = [...game.enemy.route];
  let previous = game.enemy, length = 0;
  for (const step of path) { length += distance(previous, step); previous = step; }
  assert.ok(length / GHOST_SPEED.rush > 35);
  assert.ok(game.enemy.timer >= length / GHOST_SPEED.rush + 4.99);
  assert.ok(distance(path.at(-1), flare) < 0.1);
});

test('reloading preserves unused flares and each remaining fuse; burning and invalid data cannot refill the reserve', () => {
  const game = atReserve(); takeReserve(game);
  placeRooftopFlare(game, world, targets[0]);
  advance(game, 3); placeRooftopFlare(game, world, targets[1]);
  const saved = saveGame(game), restored = createGame(saved);
  assert.equal(restored.rooftopFlares.remaining, 3);
  assert.ok(Math.abs(restored.rooftopFlares.placed[0].detonatesAt - 12) < 0.01);
  assert.equal(restored.rooftopFlares.placed[1].detonatesAt, 15);
  game.rooftopFlares.placed[0].state = 'burning';
  assert.equal(createGame(saveGame(game)).rooftopFlares.placed[0].state, 'spent');
  for (const remaining of [-1, 6, 1.2, Infinity]) {
    const bad = createGame({ ...saved, rooftopFlares: { ...saved.rooftopFlares, remaining } });
    assert.equal(bad.rooftopFlares.remaining, 0); assert.equal(bad.rooftopFlares.collected, true);
  }
  for (const stock of [-1, 1, 6]) {
    const bad = createGame({ ...saved, rooftopFlares: { ...saved.rooftopFlares, stock } });
    assert.equal(bad.rooftopFlares.remaining, 0); assert.equal(bad.rooftopFlares.stock, 0);
  }
  const older = { ...saved, rooftopFlares: { ...saved.rooftopFlares } };
  delete older.rooftopFlares.stock;
  assert.equal(createGame(older).rooftopFlares.remaining, 3);
  assert.equal(createGame(older).rooftopFlares.stock, 0);
  const old = createGame({ found: [], flare: { state: 'held' } });
  assert.equal(old.flare.state, 'held'); assert.equal(old.rooftopFlares.collected, false);
  assert.equal(rooftopFlareTarget(old, world, targets[0]), null);
});

test('concurrent rooftop shows each get six launches and bursts, without losing earlier shows or replaying paused cues', () => {
  const game = atReserve(); takeReserve(game);
  for (const point of targets) placeRooftopFlare(game, world, point);
  for (const [i, flare] of game.rooftopFlares.placed.entries()) {
    flare.state = 'burning'; flare.burstAt = i * 0.3;
  }
  const sound = new Soundscape(), heard = [];
  sound.active = true;
  sound.fireworkSound = (type, game, shell, flare) => heard.push({ type, flare });
  for (let time = 0; time < 13.5; time += 0.025) {
    game.elapsed = time; sound.updateFireworks(game); sound.updateFireworks(game);
    sound.active = false; sound.updateFireworks(game); sound.active = true;
  }
  for (const flare of game.rooftopFlares.placed) {
    assert.equal(heard.filter((cue) => cue.flare === flare && cue.type === 'launch').length, 6);
    assert.equal(heard.filter((cue) => cue.flare === flare && cue.type === 'burst').length, 6);
  }
});
