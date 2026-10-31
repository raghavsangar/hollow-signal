import test from 'node:test';
import assert from 'node:assert/strict';
import { BEACON, HUTS, RELICS, SPAWN, BOUNDARY, createWorldData, createGame,
  updateGame, collectRelic, enterBeacon, climbPosition, blocked, move, lineOfSight, distance,
  ghostCanSee, updateBeacon, beaconAngle, routeEnemy, BRIDGES, riverX, riverWidth, riverBlocked,
  WATER_LEVEL, heightAt, terrainHeightAt, finishGame, canFinish, GHOST_SPEED, randomGenerator, onBridge,
  BEACON_PERIOD, secondsToSweep, SHRINE, insideHut, PATROL_PERIOD, PATROL_RADIUS,
  FLARE, OLD_HUT, collectFlare, deployFlare, flareTarget, saveGame } from '../src/core.js';
import { NavigationGrid } from '../src/navigation.js';

const empty = { obstacles: [], bushes: [] };
function ticks(game, input, seconds, world = empty) {
  for (let i = 0; i < Math.ceil(seconds / 0.025); i++) updateGame(game, input, 0.025, world);
}
function encounter() {
  const game = createGame();
  Object.assign(game.player, { x: 0, z: 0, yaw: Math.PI });
  Object.assign(game.enemy, { x: 0, z: -12, target: { x: 0, z: -10 }, timer: 50 });
  game.grace = 0;
  return game;
}
test('500m reserve has four clear shelters, six accessible relics, and solid cover', () => {
  const world = createWorldData();
  assert.equal(BOUNDARY, 248);
  assert.equal(HUTS.length, 4); assert.equal(RELICS.length, 6);
  assert.ok(world.trees.length > 2000); assert.ok(world.bushes.length > 250);
  for (const p of [...HUTS, ...RELICS, SPAWN, { x: BEACON.x, z: BEACON.z + 7 }]) assert.equal(blocked(p, world.obstacles), false);
  for (const hut of HUTS) assert.equal(blocked(hut, world.obstacles, 0.7, true), true);
});
test('walking, standing and crouching in plain sight all acquire a pursuit', () => {
  for (const input of [{}, { forward: true }, { forward: true, sprint: true, crouch: true }]) {
    const game = encounter(); ticks(game, input, 0.8);
    assert.equal(game.enemy.mode, 'chase');
  }
});
test('sprinting in open sight acquires pursuit, and crouch wins over sprint', () => {
  const game = encounter(); ticks(game, { forward: true, sprint: true }, 0.6);
  assert.equal(game.enemy.mode, 'chase');
  ticks(game, { forward: true, sprint: true, crouch: true }, 0.05);
  assert.equal(game.player.sprinting, false);
  assert.equal(game.player.crouching, true);
});
test('trees and hut walls occlude sight; low logs hide a crouched player near them', () => {
  const a = { x: 0, z: 0 }, b = { x: 0, z: 20 };
  assert.equal(lineOfSight(a, b, [{ x: 0, z: 10, type: 'circle', radius: 1, height: 20 }]), false);
  assert.equal(lineOfSight(a, b, [{ x: 0, z: 10, type: 'box', w: 8, d: 0.4, height: 4 }]), false);
  const log = { type: 'box', x: 0, z: 18.5, w: 7, d: 1, height: 1.4 };
  assert.equal(lineOfSight(a, b, [log], 2.2, 0.95), false);
  assert.equal(lineOfSight(a, b, [log], 2.2, 1.7), true);
});
test('slight peeks around a tree stay concealed until the player steps fully into view', () => {
  const game = createGame();
  Object.assign(game.enemy, { x: 0, z: 0 });
  Object.assign(game.player, { x: 0, z: 20 });
  const tree = { type: 'circle', cover: 'tree', x: 1.25, z: 18, radius: 0.6, height: 20, solid: true };
  const world = { obstacles: [tree], bushes: [] };
  assert.equal(lineOfSight(game.enemy, game.player, world.obstacles), true, 'the old central ray misses the trunk');
  for (const crouching of [false, true]) for (const flashlight of [false, true]) {
    game.player.crouching = crouching; game.flashlight = flashlight;
    assert.equal(ghostCanSee(game, world), false, 'a visible sliver is not enough to acquire the player');
  }
  game.player.x = -1.5;
  assert.equal(ghostCanSee(game, world), true);
  game.player.x = 0;
  Object.assign(game.enemy, { x: 8, z: 20 });
  assert.equal(ghostCanSee(game, world), true, 'cover must actually lie between player and ghost');
  Object.assign(game.enemy, { x: tree.x, z: 0 });
  Object.assign(game.player, { x: tree.x, z: tree.z - tree.radius - 0.34 });
  assert.equal(ghostCanSee(game, world), true, 'hugging the ghost-facing side of a trunk is exposed');
});
test('logs forgive crouched edge peeks but never conceal a standing player', () => {
  const game = createGame();
  Object.assign(game.enemy, { x: 0, z: 0 });
  Object.assign(game.player, { x: 3.5, z: 20 });
  const log = { type: 'box', cover: 'log', x: 0, z: 18.5, w: 6, d: 1.4, height: 1.4, solid: true };
  const world = { obstacles: [log], bushes: [] };
  assert.equal(lineOfSight(game.enemy, game.player, [log], 2.2, 0.95), true);
  game.player.crouching = true;
  assert.equal(ghostCanSee(game, world), false);
  game.player.crouching = false;
  assert.equal(ghostCanSee(game, world), true);
  game.player.x = 0;
  assert.equal(ghostCanSee(game, world), true, 'standing directly behind a log is still exposed');
  game.player.crouching = true;
  assert.equal(ghostCanSee(game, world), false);
  game.player.x = 5.1;
  assert.equal(ghostCanSee(game, world), true, 'crouching without intervening cover is exposed');
  Object.assign(game.player, { x: log.x, z: log.z - log.d / 2 - 0.34 });
  assert.equal(ghostCanSee(game, world), true, 'crouching on the ghost-facing side of a log is exposed');
  assert.equal(blocked({ x: 3.5, z: 18.5 }, [log]), false, 'vision padding must not enlarge movement collisions');
});
test('a descending sight ray is blocked when it crosses the top of a log after its near edge', () => {
  const log = { type: 'box', cover: 'log', x: 0, z: 18.5, w: 7, d: 1, height: 1.4, solid: true };
  const enemy = { x: 0, z: 17.1 }, player = { x: 0, z: 20 };
  assert.equal(lineOfSight(enemy, player, [log], 2.2, 0.95), false);
  assert.equal(lineOfSight(enemy, player, [log], 2.2, 1.65), true);
});
test('forgiving tree cover breaks a chase without leaking a new last-seen position', () => {
  const game = encounter(), known = { x: 0, z: 2 };
  const world = { bushes: [], obstacles: [
    { type: 'circle', cover: 'tree', x: 0.9, z: -1.5, radius: 0.6, height: 20, solid: true },
  ] };
  Object.assign(game.enemy, { mode: 'chase', awareness: 1, lastSeen: { ...known }, target: { ...known } });
  ticks(game, {}, 0.5, world);
  assert.equal(game.enemy.mode, 'search');
  assert.deepEqual(game.enemy.lastSeen, known);
  assert.deepEqual(game.enemy.searchCenter, known);
  game.player.x = -2;
  ticks(game, {}, 0.5, world);
  assert.equal(game.enemy.mode, 'chase');
  assert.deepEqual(game.enemy.lastSeen, { x: game.player.x, z: game.player.z });
});
test('generated forest trunks use the same forgiving cover as the visibility fixtures', () => {
  const forest = createWorldData(), tree = forest.trees[0], game = createGame();
  const obstacle = forest.obstacles.find((o) => o.x === tree.x && o.z === tree.z);
  const x = tree.x - tree.radius - 0.5;
  Object.assign(game.enemy, { x, z: tree.z - 6 });
  Object.assign(game.player, { x, z: tree.z + 2 });
  const world = { obstacles: [obstacle], bushes: [] };
  assert.equal(lineOfSight(game.enemy, game.player, world.obstacles), true);
  assert.equal(ghostCanSee(game, world), false);
  game.player.x -= 1.5;
  assert.equal(ghostCanSee(game, world), true);
});
test('cover blocks acquisition even when sprinting', () => {
  const game = encounter();
  const world = { bushes: [], obstacles: [{ x: 0, z: -7, type: 'box', w: 70, d: 0.6, height: 12, solid: true }] };
  ticks(game, { forward: true, sprint: true }, 2, world);
  assert.equal(game.enemy.mode, 'roam');
});
test('breaking sight preserves last seen location and eventually returns to roaming', () => {
  const game = encounter();
  ticks(game, { forward: true, sprint: true }, 0.6);
  const lastSeen = { ...game.enemy.lastSeen };
  game.player.x = 45;
  const cover = { bushes: [], obstacles: [{ type: 'box', x: 22, z: 0, w: 2, d: 100, height: 20, solid: true }] };
  ticks(game, {}, 1, cover);
  assert.equal(game.enemy.mode, 'search');
  assert.deepEqual(game.enemy.lastSeen, lastSeen);
  assert.notEqual(game.enemy.target.x, game.player.x);
  ticks(game, {}, 32, cover);
  assert.equal(game.enemy.mode, 'roam');
});
test('crouched bush cover is hidden; a safe hut cannot be entered by the monster', () => {
  const game = encounter(); game.flashlight = false;
  ticks(game, { crouch: true }, 0.05, { bushes: [{ x: 0, z: 0, radius: 3 }], obstacles: [] });
  assert.equal(game.hidden, true);
  const h = HUTS[0], e = { x: h.x, z: h.z + 9 };
  move(e, 0, -18, [], 0.7, true);
  assert.ok(e.z > h.z + 4.6);
  Object.assign(game.player, h);
  Object.assign(game.enemy, { x: h.x, z: h.z + 6, mode: 'chase', awareness: 1, lastSeen: { x: h.x, z: h.z + 6 } });
  ticks(game, {}, 3);
  assert.equal(game.safe, true); assert.equal(game.phase, 'playing');
});
test('collision prevents diagonal wall crossing and clamps map boundaries', () => {
  const p = { x: 0, z: 2 };
  move(p, 0.5, -10, [{ type: 'box', x: 0, z: 0, w: 6, d: 0.4, solid: true }]);
  assert.ok(p.z > 0.5);
  move(p, 1000, 0, []);
  assert.ok(p.x <= BOUNDARY);
});
test('sprint exhausts stamina and recovers without an infinite sprint exploit', () => {
  const game = createGame(); game.grace = 100;
  ticks(game, { forward: true, sprint: true }, 9);
  assert.equal(game.player.exhausted, true);
  assert.equal(game.player.sprinting, false);
  ticks(game, { crouch: true }, 2);
  assert.equal(game.player.exhausted, false);
  assert.ok(game.player.stamina > 25);
});
test('relics collect once, require proximity, and all six unlock the actual climb', () => {
  const game = createGame();
  assert.equal(collectRelic(game), null);
  Object.assign(game.player, { x: BEACON.x, z: BEACON.z + 7 });
  assert.equal(enterBeacon(game), false);
  for (let i = 0; i < RELICS.length; i++) {
    Object.assign(game.player, RELICS[i]);
    assert.equal(collectRelic(game), i); assert.equal(collectRelic(game), null);
  }
  assert.equal(game.found.size, 6);
  assert.equal(enterBeacon(game), false);
  Object.assign(game.player, { x: BEACON.x, z: BEACON.z + 7 });
  assert.equal(enterBeacon(game), true);
  ticks(game, { forward: true }, 10);
  assert.equal(game.phase, 'climbing');
  const before = game.climb;
  const heading = game.player.yaw;
  ticks(game, { backward: true }, 2);
  assert.ok(game.climb < before);
  assert.ok(game.player.yaw > heading, 'camera follows the spiral while retaining mouse-look offset');
  ticks(game, { forward: true }, 30);
  assert.equal(game.phase, 'lantern');
  assert.ok(climbPosition(1).y - climbPosition(0).y >= 42);
  ticks(game, {}, 60);
  assert.equal(game.phase, 'lantern', 'reaching the top and waiting never ends the game');
  assert.equal(finishGame(game), false, 'must approach and face the lantern');
  Object.assign(game.player, { x: BEACON.x, z: BEACON.z + 2.6, yaw: Math.PI, pitch: 0.18 });
  assert.equal(canFinish(game), false, 'looking away cannot finish');
  game.player.yaw = 0;
  assert.equal(finishGame(game), true);
  assert.equal(game.phase, 'won');
});
test('saved progress is sanitized and continues from a genuine shelter', () => {
  const game = createGame({ found: [-1, 0, 0, 1, 9, '2'], shelter: 2 });
  assert.deepEqual([...game.found], [0, 1]);
  assert.equal(distance(game.player, HUTS[2]), 0);
  const fallback = createGame({ found: [], shelter: 200 });
  assert.equal(distance(fallback.player, SPAWN), 0);
});
test('a visible chasing face can catch the player, but paused/dead states cannot advance', () => {
  const game = encounter();
  Object.assign(game.enemy, { x: 0, z: -1, mode: 'chase', awareness: 1 });
  ticks(game, {}, 0.05);
  assert.equal(game.phase, 'dead');
  const old = { ...game.player };
  ticks(game, { forward: true }, 2);
  assert.deepEqual(game.player, old);
});

test('torch defeats bush concealment but never reveals a player through solid walls', () => {
  const game = encounter();
  const bush = { type: 'bush', x: 0, z: 0, radius: 3, height: 2.4, solid: false };
  const world = { bushes: [bush], obstacles: [bush] };
  game.flashlight = false;
  ticks(game, { crouch: true }, 0.1, world);
  assert.equal(game.hidden, true); assert.equal(ghostCanSee(game, world), false);
  game.flashlight = true;
  ticks(game, { crouch: true }, 0.6, world);
  assert.equal(game.hidden, false); assert.equal(game.enemy.mode, 'chase');
  world.obstacles.push({ type: 'box', x: 0, z: -5, w: 30, d: 1, height: 30, solid: true });
  assert.equal(ghostCanSee(game, world), false);
});

test('visual range ends at 50m regardless of torch or movement', () => {
  const game = createGame(); game.grace = 0;
  Object.assign(game.enemy, { x: 210, z: 180 });
  for (const flashlight of [false, true]) {
    game.flashlight = flashlight;
    Object.assign(game.player, { x: 210, z: 129.9, sprinting: true });
    assert.equal(ghostCanSee(game, empty), false);
    game.player.z = 130;
    assert.equal(ghostCanSee(game, empty), true);
    game.player.z = 130.1;
    assert.equal(ghostCanSee(game, empty), true);
  }
});

test('moving beyond 50m stops visual tracking and searches the previous known position', () => {
  const game = createGame(); game.grace = 0;
  const known = { x: 210, z: 155 };
  Object.assign(game.enemy, { x: 210, z: 180, mode: 'chase', awareness: 1,
    lastSeen: { ...known }, target: { ...known } });
  Object.assign(game.player, { x: 210, z: 120 });
  ticks(game, {}, 0.5);
  assert.equal(game.enemy.visible, false);
  assert.equal(game.enemy.mode, 'search');
  assert.deepEqual(game.enemy.lastSeen, known);
  assert.deepEqual(game.enemy.searchCenter, known);
});

test('lost-sight search stays within 10m for 30 seconds at normal roaming speed', () => {
  const game = encounter(); ticks(game, {}, 0.6);
  const last = { ...game.enemy.lastSeen };
  Object.assign(game.player, { x: -220, z: 220 });
  ticks(game, {}, 0.4);
  assert.equal(game.enemy.mode, 'search');
  const points = new Set();
  for (let i = 0; i < 1100; i++) {
    const before = { ...game.enemy };
    updateGame(game, {}, 0.025, empty);
    assert.equal(game.enemy.mode, 'search');
    assert.deepEqual(game.enemy.lastSeen, last);
    if (game.enemy.target) {
      assert.ok(distance(last, game.enemy.target) <= 10);
      points.add(`${game.enemy.target.x},${game.enemy.target.z}`);
    }
    assert.equal(game.enemy.speed, GHOST_SPEED.roam);
    assert.ok(distance(game.enemy, before) <= GHOST_SPEED.roam * 0.025 + 1e-8);
  }
  assert.ok(points.size > 4);
  ticks(game, {}, 3);
  assert.equal(game.enemy.mode, 'roam');
});

test('the two-minute sweep snapshots both positions and grants only snapshot-based extraordinary speed', () => {
  const game = createGame(); game.grace = 0; game.elapsed = 120;
  Object.assign(game.player, { x: 220, z: BEACON.z });
  Object.assign(game.enemy, { x: -180, z: 150 });
  const ghost = { x: game.enemy.x, z: game.enemy.z };
  updateBeacon(game);
  assert.equal(game.enemy.mode, 'rush');
  assert.deepEqual(game.ghostEcho, { ...ghost, time: 120 });
  const snapshot = { ...game.enemy.rushTarget };
  Object.assign(game.player, { x: 140, z: BEACON.z });
  ticks(game, {}, 0.1);
  assert.deepEqual(game.enemy.rushTarget, snapshot);
  assert.deepEqual(game.enemy.lastSeen, snapshot);
  assert.equal(game.enemy.speed, 18);
  assert.deepEqual(game.ghostEcho, { ...ghost, time: 120 });
  assert.ok(Math.abs(beaconAngle(60) - Math.PI) < 1e-10);
  assert.ok(Math.abs(beaconAngle(120) - Math.PI * 2) < 1e-10);
  assert.equal(game.events.filter((e) => e.type === 'beacon').length, 1);
});

test('a fresh sighting immediately interrupts either rush and replans toward the player at chase speed', () => {
  for (const rushSource of ['beacon', 'flare']) for (const flashlight of [false, true]) {
    const game = encounter(), snapshot = { x: -80, z: -12 }, e = game.enemy;
    game.flashlight = flashlight;
    Object.assign(e, { mode: 'rush', rushSource, rushTarget: { ...snapshot }, target: { ...snapshot },
      lastSeen: { ...snapshot }, route: [{ ...snapshot }], routeGoal: { ...snapshot },
      replan: 0.6, awareness: 0, lostTime: 2, timer: 35 });
    assert.equal(ghostCanSee(game, empty), true);
    const before = { x: e.x, z: e.z };
    updateGame(game, {}, 0.025, empty);
    const seen = { x: game.player.x, z: game.player.z };
    assert.equal(e.mode, 'chase', `${rushSource} must yield to direct sight without waiting for arrival`);
    assert.deepEqual(e.lastSeen, seen); assert.deepEqual(e.target, seen);
    assert.deepEqual(e.routeGoal, seen, 'discard the cached route and its replan delay immediately');
    assert.equal(e.rushSource, null); assert.equal(e.rushTarget, null);
    assert.equal(e.lostTime, 0); assert.equal(e.speed, GHOST_SPEED.chase);
    assert.ok(distance(e, game.player) < distance(before, game.player));
    assert.ok(distance(e, before) <= GHOST_SPEED.chase * 0.025 + 1e-8);
    updateGame(game, {}, 0.025, empty);
    assert.equal(game.events.filter((event) => event.type === 'spotted').length, 1);
    Object.assign(game.player, { x: 220, z: 220 });
    ticks(game, {}, 0.4);
    assert.equal(e.mode, 'search');
    assert.deepEqual(e.searchCenter, seen, 'search the latest visual fix, not the abandoned rush destination');
    assert.equal(e.speed, GHOST_SPEED.search);
  }
});

test('rushes keep their snapshot when cover, range, sanctuary or grace prevent acquisition', () => {
  for (const rushSource of ['beacon', 'flare']) for (const reason of ['cover', 'range', 'sanctuary', 'hidden', 'grace']) {
    const game = encounter(), e = game.enemy;
    const world = { obstacles: [], bushes: [] };
    if (reason === 'cover') world.obstacles.push({ x: 0, z: -7, type: 'box', w: 70, d: 0.6, height: 12, solid: true });
    if (reason === 'range') {
      Object.assign(e, { x: 210, z: 180 }); Object.assign(game.player, { x: 210, z: 120 });
    }
    if (reason === 'sanctuary') {
      Object.assign(game.player, HUTS[0]); Object.assign(e, { x: HUTS[0].x, z: HUTS[0].z + 10 });
    }
    if (reason === 'hidden') {
      game.flashlight = false; world.bushes.push({ x: 0, z: 0, radius: 3 });
    }
    if (reason === 'grace') game.grace = 1;
    const snapshot = { x: e.x - 80, z: e.z };
    Object.assign(e, { mode: 'rush', rushSource, rushTarget: { ...snapshot }, target: { ...snapshot },
      lastSeen: { ...snapshot }, awareness: 1, timer: 35 });
    updateGame(game, { crouch: reason === 'hidden' }, 0, world);
    assert.equal(e.visible, reason === 'grace');
    assert.equal(e.mode, 'rush', reason);
    assert.deepEqual(e.target, snapshot); assert.deepEqual(e.rushTarget, snapshot);
    assert.equal(e.rushSource, rushSource); assert.equal(e.speed, GHOST_SPEED.rush);
    if (reason !== 'grace') assert.deepEqual(e.lastSeen, snapshot);
    assert.equal(game.events.some((event) => event.type === 'spotted'), false);
  }
});

test('the sweep cannot double-trigger at the 120-second phase boundary', () => {
  const game = createGame(); Object.assign(game.player, { x: 220, z: BEACON.z });
  game.elapsed = 119.9; updateBeacon(game);
  game.elapsed = 120.1; updateBeacon(game);
  assert.equal(game.events.filter((e) => e.type === 'beacon').length, 1);
  game.elapsed = 239.9; updateBeacon(game);
  assert.equal(game.events.filter((e) => e.type === 'beacon').length, 2);
});

test('a stationary player receives a new sweep every two minutes, not after one minute', () => {
  const game = createGame(); Object.assign(game.player, { x: 220, z: BEACON.z });
  updateBeacon(game);
  assert.equal(secondsToSweep(game), 120);
  game.elapsed = 60; updateBeacon(game);
  assert.equal(secondsToSweep(game), 60);
  assert.equal(game.events.filter((e) => e.type === 'beacon').length, 1);
  game.elapsed = 120; updateBeacon(game);
  assert.equal(game.events.filter((e) => e.type === 'beacon').length, 2);
  assert.equal(secondsToSweep(game), 120);
  const approaching = createGame(); Object.assign(approaching.player, game.player);
  approaching.elapsed = 119.2; updateBeacon(approaching);
  assert.ok(secondsToSweep(approaching) > 119, 'a received fix counts down to the next rotation');
});

test('all safehouses suppress player broadcasts without changing ghost knowledge or pursuit', () => {
  for (const hut of HUTS) for (const mode of ['roam', 'search', 'rush', 'guard']) {
    const game = createGame();
    Object.assign(game.player, hut);
    game.safe = false; game.flashlight = true;
    Object.assign(game.enemy, { mode, lastSeen: { x: 180, z: 80 }, target: { x: 180, z: 80 },
      rushTarget: mode === 'rush' ? { x: 180, z: 80 } : null, timer: 12 });
    const before = structuredClone(game.enemy);
    game.elapsed = ((Math.atan2(BEACON.z - hut.z, hut.x - BEACON.x) + 2 * Math.PI) % (2 * Math.PI))
      * BEACON_PERIOD / (2 * Math.PI);
    updateBeacon(game);
    assert.deepEqual(game.enemy, before);
    assert.deepEqual(game.ghostEcho, { x: before.x, z: before.z, time: game.elapsed });
    assert.deepEqual(game.events.map((event) => event.type), ['beacon-safe']);
  }
});

test('leaving a safehouse makes the player eligible for the next sweep broadcast', () => {
  const game = createGame(), hut = HUTS[0];
  Object.assign(game.player, hut);
  const sweepTime = () => ((Math.atan2(BEACON.z - game.player.z, game.player.x - BEACON.x) + 2 * Math.PI)
    % (2 * Math.PI)) * BEACON_PERIOD / (2 * Math.PI);
  game.elapsed = sweepTime(); updateBeacon(game);
  assert.equal(game.enemy.lastSeen, null);
  game.player.z += 8; game.safe = true;
  game.elapsed = sweepTime() + BEACON_PERIOD; updateBeacon(game);
  assert.equal(game.enemy.mode, 'rush');
  assert.deepEqual(game.enemy.rushTarget, { x: game.player.x, z: game.player.z });
});

test('roaming never reads an unseen distant player location', () => {
  const a = createGame(), b = createGame();
  Object.assign(a.player, { x: 220, z: 220 });
  Object.assign(b.player, { x: -220, z: -220 });
  ticks(a, {}, 0.1); ticks(b, {}, 0.1);
  assert.deepEqual(a.enemy.target, b.enemy.target);
  assert.equal(a.enemy.lastSeen, null); assert.equal(b.enemy.lastSeen, null);
});

test('patrols select only remaining relics or the lighthouse once a minute at normal speed', () => {
  const game = createGame({ found: [0, 2, 3, 5], shelter: 0 });
  game.random = () => 0.1;
  updateGame(game, {}, 0.025, empty);
  assert.equal(game.enemy.patrolSite, 1);
  const deadline = game.enemy.patrolUntil;
  assert.equal(deadline - game.elapsed, PATROL_PERIOD);
  const target = { ...game.enemy.target };
  game.elapsed = deadline - 0.1;
  updateGame(game, {}, 0.05, empty);
  assert.equal(game.enemy.patrolUntil, deadline);
  assert.deepEqual(game.enemy.target, target);
  for (const [draw, site] of [[0.5, 4], [0.99, RELICS.length], [0.1, 1]]) {
    game.random = () => draw;
    game.elapsed = game.enemy.patrolUntil;
    const before = { ...game.enemy };
    updateGame(game, {}, 0.05, empty);
    assert.equal(game.enemy.patrolSite, site);
    assert.ok(distance(game.enemy.target, RELICS[site] || BEACON) <= PATROL_RADIUS);
    assert.equal(game.enemy.speed, GHOST_SPEED.roam);
    assert.ok(distance(game.enemy, before) > 0);
    assert.ok(distance(game.enemy, before) <= GHOST_SPEED.roam * 0.05 + 1e-8, 'no teleport or transfer speed boost');
  }
});

test('collecting the selected relic retires its patrol area before the next minute', () => {
  const game = createGame();
  game.grace = 200; game.random = () => 0.1;
  updateGame(game, {}, 0.025, empty);
  assert.equal(game.enemy.patrolSite, 0);
  const deadline = game.enemy.patrolUntil;
  Object.assign(game.player, RELICS[0]); collectRelic(game);
  updateGame(game, {}, 0.025, empty);
  assert.equal(game.enemy.patrolSite, 1);
  assert.ok(game.elapsed < deadline);
  assert.ok(distance(game.enemy.target, RELICS[1]) <= PATROL_RADIUS);
});

test('patrol deadlines and the final relic never interrupt chase, search or beacon rushes', () => {
  for (const mode of ['chase', 'search', 'rush']) {
    const game = createGame({ found: [0, 1, 2, 3, 4] }), target = { x: 180, z: 80 };
    Object.assign(game.enemy, { mode, patrolSite: 5, patrolUntil: 0, target: { ...target },
      lastSeen: { ...target }, searchCenter: { ...target }, rushTarget: { ...target }, timer: 10 });
    Object.assign(game.player, RELICS[5]); collectRelic(game);
    updateGame(game, {}, 0.025, empty);
    assert.equal(game.enemy.mode, mode);
    assert.deepEqual(game.enemy.target, target);
    assert.equal(game.enemy.speed, GHOST_SPEED[mode]);
    assert.equal(game.enemy.patrolUntil, 0);
    assert.equal(game.endgame, true);
    Object.assign(game.enemy, { mode: 'search', timer: 0 });
    ticks(game, {}, 0.05);
    assert.equal(game.enemy.mode, 'guard');
    assert.equal(game.enemy.patrolSite, RELICS.length);
    assert.ok(distance(game.enemy.target, BEACON) <= PATROL_RADIUS);
    assert.equal(game.enemy.speed, GHOST_SPEED.roam);
  }
});

test('all artifact patrol areas have collision-clear A* approaches in the real forest', () => {
  const world = createWorldData();
  for (let site = 0; site <= RELICS.length; site++) {
    const game = createGame({ shelter: 0 }), random = randomGenerator(90 + site);
    let first = true;
    game.random = () => { if (first) { first = false; return (site + 0.5) / (RELICS.length + 1); } return random(); };
    const start = { ...game.enemy };
    updateGame(game, {}, 0.025, world);
    assert.equal(game.enemy.patrolSite, site);
    assert.ok(game.enemy.target);
    assert.ok(distance(game.enemy.target, RELICS[site] || BEACON) <= PATROL_RADIUS);
    assert.equal(world.navigation.isBlocked(game.enemy.target), false);
    assert.ok(game.enemy.route.length);
    assert.ok(distance(game.enemy.route.at(-1), game.enemy.target) < 0.01);
    assert.ok(distance(start, game.enemy) <= GHOST_SPEED.roam * 0.025 + 1e-8);
    let previous = game.enemy;
    for (const waypoint of game.enemy.route) {
      assert.equal(world.navigation.clear(previous, waypoint), true);
      previous = waypoint;
    }
  }
});

test('all four shrine entrances are open but the wards still block ghosts and save checkpoints', () => {
  const world = createWorldData();
  for (const [index, hut] of HUTS.entries()) {
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const outside = { x: hut.x + dx * 8, z: hut.z + dz * 8 };
      const player = { ...outside }, enemy = { ...outside };
      move(player, -dx * 8, -dz * 8, world.obstacles);
      assert.ok(distance(player, hut) < 0.01, 'no invisible walls at any entrance');
      move(enemy, -dx * 8, -dz * 8, world.obstacles, 0.65, true);
      assert.equal(insideHut(enemy), undefined, 'an open side does not remove its ward');
      assert.equal(lineOfSight(outside, hut, world.obstacles), true, 'the shrine is visually open');
      const game = createGame();
      Object.assign(game.player, player); Object.assign(game.enemy, enemy);
      updateGame(game, {}, 0.025, world);
      assert.equal(game.safe, true); assert.equal(game.shelter, index);
      assert.equal(ghostCanSee(game, world), false);
      assert.ok(game.events.some((event) => event.type === 'shelter' && event.index === index));
    }
    for (const x of [-SHRINE.halfWidth, SHRINE.halfWidth]) for (const z of [-SHRINE.halfDepth, SHRINE.halfDepth]) {
      assert.equal(blocked({ x: hut.x + x, z: hut.z + z }, world.obstacles), true, 'visible pillars remain solid');
    }
  }
});

test('A* escapes a concave obstacle without crossing walls or freezing', () => {
  const world = { bushes: [], obstacles: [
    { type: 'box', x: 0, z: 20, w: 18, d: 1, height: 5, solid: true },
    { type: 'box', x: -9, z: 30, w: 1, d: 21, height: 5, solid: true },
    { type: 'box', x: 9, z: 30, w: 1, d: 21, height: 5, solid: true },
  ] };
  const enemy = createGame().enemy;
  Object.assign(enemy, { x: 0, z: 30 });
  const target = { x: 0, z: -20 };
  let maxZ = enemy.z;
  for (let i = 0; i < 1000 && distance(enemy, target) > 0.3; i++) {
    routeEnemy(enemy, target, 6, 0.05, world);
    assert.equal(blocked(enemy, world.obstacles, 0.65, true), false);
    maxZ = Math.max(maxZ, enemy.z);
  }
  assert.ok(maxZ > 41, 'must initially move away from its goal to escape the U');
  assert.ok(distance(enemy, target) < 0.5);
});

test('real forest routes cross every timber and arch bridge without entering water or hut footprints', () => {
  const world = createWorldData();
  for (const bridge of BRIDGES) {
    const enemy = createGame().enemy;
    Object.assign(enemy, { x: bridge.x + bridge.length / 2 + 5, z: bridge.z });
    const target = { x: bridge.x - bridge.length / 2 - 5, z: bridge.z + 2 };
    for (let i = 0; i < 800 && distance(enemy, target) > 1; i++) {
      routeEnemy(enemy, target, GHOST_SPEED.search, 0.05, world);
      assert.equal(riverBlocked(enemy, 0.65), false);
      assert.equal(blocked(enemy, world.obstacles, 0.65, true), false);
    }
    assert.ok(distance(enemy, target) < 3, `${bridge.name}: route must reach the opposite bank`);
  }
  assert.ok(terrainHeightAt(riverX(40), 40) < WATER_LEVEL);
  assert.ok(heightAt(BRIDGES[1].x, BRIDGES[1].z) > WATER_LEVEL + 1);
  for (const landmark of [...HUTS, ...RELICS]) assert.equal(riverBlocked(landmark), false);
});

test('final relic triggers varied 50m lighthouse roaming, not orbiting, while a nearby ghost blocks entry', () => {
  const game = createGame({ found: [0, 1, 2, 3, 4] });
  Object.assign(game.player, RELICS[5]); collectRelic(game);
  assert.equal(game.endgame, true); assert.equal(game.enemy.mode, 'guard');
  ticks(game, {}, 0.05);
  const radii = [];
  for (let i = 0; i < 24; i++) {
    assert.ok(distance(game.enemy.target, BEACON) <= PATROL_RADIUS);
    assert.equal(game.enemy.speed, GHOST_SPEED.roam);
    radii.push(distance(game.enemy.target, BEACON));
    Object.assign(game.enemy, game.enemy.target);
    updateGame(game, {}, 0.025, empty);
  }
  assert.ok(Math.max(...radii) > 35 && Math.min(...radii) < 20, 'waypoints explore the area instead of a tight circular track');
  Object.assign(game.player, { x: BEACON.x, z: BEACON.z + 7 });
  Object.assign(game.enemy, { x: BEACON.x, z: BEACON.z + 10 });
  assert.equal(enterBeacon(game), false);
  game.enemy.x += 20;
  assert.equal(enterBeacon(game), true);
});

test('riverside shelter and doorway sit on one level clearing clear of bridge approaches', () => {
  const hut = HUTS[0], base = terrainHeightAt(hut.x, hut.z);
  for (let x = -5; x <= 5; x += 0.5) for (let z = -6; z <= 7; z += 0.5) {
    assert.ok(Math.abs(terrainHeightAt(hut.x + x, hut.z + z) - base) < 0.001,
      `uneven shelter ground at ${x}, ${z}`);
    assert.equal(onBridge({ x: hut.x + x, z: hut.z + z }), undefined);
  }
});

test('A* validates edges as well as nodes and finds the detour around intervening obstacles', () => {
  const nav = new NavigationGrid((p) => Math.abs(p.x + 0.75) < 0.7 && Math.abs(p.z) < 4, 9);
  const start = { x: -3, z: 0 }, goal = { x: 3, z: 0 };
  const path = nav.find(start, goal);
  assert.ok(path.length > 1, 'a clear route exists around either end of the wall');
  let previous = start;
  for (const point of path) {
    assert.equal(nav.clear(previous, point), true);
    previous = point;
  }
  assert.ok(distance(path.at(-1), goal) < 0.01);
});

test('A* joins an off-grid start through a clear connector rather than snapping through a tree', () => {
  const nav = new NavigationGrid((p) => Math.hypot(p.x + 0.7, p.z) < 0.65, 9);
  const start = { x: -0.75, z: 0.7 }, goal = { x: 0, z: -4 };
  const path = nav.find(start, goal);
  assert.ok(path.length);
  let previous = start;
  for (const point of path) {
    assert.equal(nav.clear(previous, point), true);
    previous = point;
  }
  assert.ok(distance(path.at(-1), goal) < 0.01);
});

test('an enclosed goal gives a reachable approach instead of an invalid route through cover', () => {
  const nav = new NavigationGrid((p) => {
    const r = Math.hypot(p.x, p.z);
    return r > 1.8 && r < 2.8;
  }, 12);
  const start = { x: -8, z: 0 }, goal = { x: 0, z: 0 };
  const path = nav.find(start, goal);
  assert.ok(path.length);
  let previous = start;
  for (const point of path) {
    assert.equal(nav.clear(previous, point), true);
    previous = point;
  }
  assert.ok(distance(path.at(-1), goal) >= 2.8);
  assert.ok(distance(path.at(-1), goal) < 3.5);
});

test('forest A* connects distant clear positions on both banks instead of returning empty routes', () => {
  const world = createWorldData(), random = randomGenerator(81), points = [];
  while (points.length < 80) {
    const point = { x: random() * 470 - 235, z: random() * 470 - 235 };
    if (!world.navigation.isBlocked(point)) points.push(point);
  }
  for (let i = 0; i < points.length - 1; i++) {
    const path = world.navigation.find(points[i], points[i + 1]);
    assert.ok(path.length, `missing route ${i}: ${JSON.stringify([points[i], points[i + 1]])}`);
    let previous = points[i];
    for (const point of path) {
      assert.equal(world.navigation.clear(previous, point), true);
      previous = point;
    }
    assert.ok(distance(path.at(-1), points[i + 1]) < 0.01);
  }
});

test('ghost follows long cross-forest routes without clipping or stopping at a waypoint', () => {
  const world = createWorldData();
  const routes = [
    [{ x: -214.58610333502293, z: -152.4313047225587 }, { x: 34.17085195425898, z: 206.37804739410058 }],
    [{ x: 79.73457851214334, z: 52.66248322557658 }, { x: -166.68527353089303, z: -100.27049532858655 }],
    [{ x: 147.10484498674285, z: 80.90509826471923 }, { x: -18.115666380617768, z: -178.95738071063533 }],
  ];
  for (const [start, goal] of routes) for (const speed of [GHOST_SPEED.chase, GHOST_SPEED.search, GHOST_SPEED.rush]) {
    const enemy = createGame().enemy;
    Object.assign(enemy, start);
    const planned = world.navigation.find(start, goal);
    let length = 0, previousPoint = start;
    for (const point of planned) { length += distance(previousPoint, point); previousPoint = point; }
    const steps = Math.ceil(length / (speed * 0.05)) + 200;
    let crossedBridge = false, stationary = 0;
    for (let i = 0; i < steps && distance(enemy, goal) > 0.1; i++) {
      const previous = { x: enemy.x, z: enemy.z };
      routeEnemy(enemy, goal, speed, 0.05, world);
      stationary = distance(previous, enemy) < 0.001 ? stationary + 1 : 0;
      assert.ok(stationary < 30, 'ghost must not keep retrying the same unusable path');
      assert.equal(blocked(enemy, world.obstacles, 0.65, true), false);
      assert.equal(riverBlocked(enemy, 0.65), false);
      crossedBridge ||= !!onBridge(enemy, 0.65);
    }
    assert.ok(distance(enemy, goal) < 0.1);
    if ((start.x - riverX(start.z)) * (goal.x - riverX(goal.z)) < 0) assert.equal(crossedBridge, true);
  }
});

test('a beacon pursuit routes along the bank to a bridge and reaches the opposite bank', () => {
  const world = createWorldData(), game = createGame();
  const x = riverX(40);
  Object.assign(game.enemy, { x: x - 16, z: 40 });
  Object.assign(game.player, { x: x + 16, z: 40 });
  game.grace = 200;
  game.elapsed = ((Math.atan2(BEACON.z - game.player.z, game.player.x - BEACON.x) + 2 * Math.PI) % (2 * Math.PI))
    * BEACON_PERIOD / (2 * Math.PI);
  updateBeacon(game);
  assert.equal(game.enemy.mode, 'rush');
  let crossedBridge = false;
  for (let i = 0; i < 800 && distance(game.enemy, game.player) > 2.1; i++) {
    updateGame(game, {}, 0.025, world);
    crossedBridge ||= !!onBridge(game.enemy, 0.65);
    assert.equal(riverBlocked(game.enemy, 0.65), false);
  }
  assert.equal(crossedBridge, true);
  assert.ok(distance(game.enemy, game.player) < 2.1);
});

test('analog walking preserves slow movement and caps diagonal speed', () => {
  const full = createGame(), half = createGame(), diagonal = createGame();
  for (const game of [full, half, diagonal]) { game.grace = 200; game.player.yaw = 0; }
  ticks(full, { forward: 1 }, 1); ticks(half, { forward: 0.5 }, 1);
  ticks(diagonal, { forward: 1, right: 1 }, 1);
  assert.ok(Math.abs(distance(half.player, SPAWN) * 2 - distance(full.player, SPAWN)) < 1e-8);
  assert.ok(Math.abs(distance(diagonal.player, SPAWN) - distance(full.player, SPAWN)) < 1e-8);
  assert.ok(half.footsteps < full.footsteps);
});

test('partial stick movement also scales lighthouse climbing and safe-overlook movement', () => {
  const full = createGame(), half = createGame();
  for (const game of [full, half]) { game.phase = 'climbing'; game.climb = 0.1; }
  ticks(full, { forward: 1 }, 1); ticks(half, { forward: 0.5 }, 1);
  assert.ok(Math.abs((half.climb - 0.1) * 2 - (full.climb - 0.1)) < 1e-8);
  const start = { x: BEACON.x, z: BEACON.z + 3, yaw: 0 };
  for (const game of [full, half]) { game.phase = 'lantern'; Object.assign(game.player, start); }
  ticks(full, { right: 1 }, 0.5); ticks(half, { right: 0.5 }, 0.5);
  assert.ok(Math.abs(distance(half.player, start) * 2 - distance(full.player, start)) < 1e-8);
  assert.equal(half.phase, 'lantern');
});

test('the old hut popper can be collected once before the relics and deployed to reachable ground', () => {
  const world = createWorldData(), game = createGame();
  assert.equal(collectFlare(game), false);
  Object.assign(game.player, { x: FLARE.x, z: FLARE.z + 2, yaw: Math.PI, pitch: -0.4 });
  assert.equal(blocked(game.player, world.obstacles), false);
  assert.equal(game.found.size, 0);
  assert.equal(collectFlare(game), true);
  assert.equal(collectFlare(game), false);
  Object.assign(game.player, { x: OLD_HUT.x, z: OLD_HUT.z + 7, yaw: Math.PI, pitch: -0.4 });
  const target = flareTarget(game, world);
  assert.ok(target && distance(target, game.player) <= FLARE.range);
  assert.equal(world.navigation.isBlocked(target), false);
  assert.equal(deployFlare(game, world), true);
  assert.deepEqual({ x: game.flare.x, z: game.flare.z }, { x: target.x, z: target.z });
  assert.equal(game.flare.state, 'flying');
  assert.equal(game.flare.detonatesAt - game.flare.landsAt, 15);
  assert.equal(deployFlare(game, world), false);
});

test('invalid flare shots preserve the popper and cannot target walls, water or sanctuary', () => {
  const game = createGame(); game.flare = { state: 'held' };
  Object.assign(game.player, { x: 0, z: 0, yaw: 0, pitch: 0.4 });
  assert.equal(deployFlare(game, empty), false);
  game.player.pitch = -0.25;
  assert.ok(flareTarget(game, empty));
  const wall = { bushes: [], obstacles: [{ type: 'box', x: 0, z: -1.6, w: 8, d: 0.3, height: 6, solid: true }] };
  assert.equal(deployFlare(game, wall), false);
  Object.assign(game.player, HUTS[0], { pitch: -0.4 });
  assert.equal(deployFlare(game, empty), false);
  Object.assign(game.player, { x: riverX(40) + 14, z: 40, yaw: Math.PI / 2, pitch: -0.5 });
  assert.equal(deployFlare(game, { obstacles: [], bushes: [], river: true }), false);
  game.phase = 'climbing';
  assert.equal(deployFlare(game, empty), false);
  assert.equal(game.flare.state, 'held');
});

test('the popper waits 15 seconds after landing, detonates once and redirects pursuit without revealing the player', () => {
  const game = createGame({ shelter: 0 }); game.flare = { state: 'held' };
  Object.assign(game.player, { x: 0, z: 0, yaw: 0, pitch: -0.25 });
  assert.equal(deployFlare(game, empty), true);
  const f = game.flare, known = { x: 180, z: 60 };
  Object.assign(game.player, HUTS[0]);
  Object.assign(game.enemy, { x: 190, z: 170, mode: 'chase', lastSeen: { ...known }, target: { ...known } });
  game.elapsed = f.landsAt - 0.001; updateGame(game, {}, 0, empty);
  assert.equal(f.state, 'flying');
  game.elapsed = f.landsAt; updateGame(game, {}, 0, empty);
  assert.equal(f.state, 'armed');
  game.elapsed = f.detonatesAt - 0.001; updateGame(game, {}, 0, empty);
  assert.equal(f.state, 'armed');
  assert.equal(game.enemy.mode, 'chase');
  game.elapsed = f.detonatesAt; updateGame(game, {}, 0, empty);
  assert.equal(f.state, 'burning');
  assert.equal(game.enemy.mode, 'rush'); assert.equal(game.enemy.rushSource, 'flare');
  assert.equal(game.enemy.speed, GHOST_SPEED.rush);
  assert.deepEqual(game.enemy.rushTarget, { x: f.x, z: f.z });
  assert.deepEqual(game.enemy.lastSeen, known);
  assert.equal(game.ghostEcho, null);
  const before = { ...game.enemy };
  ticks(game, {}, 0.1);
  assert.ok(distance(before, game.enemy) > GHOST_SPEED.roam * 0.1);
  assert.equal(game.events.filter((event) => event.type === 'flare-pop').length, 1);
  Object.assign(game.enemy, { x: f.x + 1, z: f.z });
  ticks(game, {}, 0.1);
  assert.equal(game.enemy.mode, 'search');
  assert.deepEqual(game.enemy.searchCenter, { x: f.x, z: f.z });
  assert.deepEqual(game.enemy.lastSeen, known);
  assert.equal(game.enemy.speed, GHOST_SPEED.roam);
  Object.assign(game.player, HUTS[2]);
  ticks(game, {}, 2);
  assert.ok(distance(game.enemy.target, f) <= 10);
  assert.deepEqual(game.enemy.searchCenter, { x: f.x, z: f.z });
});

test('a later lighthouse sweep can replace a flare lure while protected sweeps cannot', () => {
  const game = createGame(), lure = { x: 25, z: 100 };
  Object.assign(game.enemy, { mode: 'rush', rushSource: 'flare', rushTarget: { ...lure }, target: { ...lure } });
  Object.assign(game.player, HUTS[0]);
  game.elapsed = ((Math.atan2(BEACON.z - game.player.z, game.player.x - BEACON.x) + 2 * Math.PI)
    % (2 * Math.PI)) * BEACON_PERIOD / (2 * Math.PI);
  updateBeacon(game);
  assert.equal(game.enemy.rushSource, 'flare');
  assert.deepEqual(game.enemy.rushTarget, lure);
  Object.assign(game.player, { x: 220, z: BEACON.z });
  game.elapsed = 120; updateBeacon(game);
  assert.equal(game.enemy.rushSource, 'beacon');
  assert.deepEqual(game.enemy.rushTarget, { x: 220, z: BEACON.z });
});

test('flare ownership, in-flight landings and remaining fuses survive saves without duplication', () => {
  const game = createGame(); game.flare = { state: 'held' };
  assert.equal(createGame(saveGame(game)).flare.state, 'held');
  Object.assign(game.player, { x: 0, z: 0, yaw: 0, pitch: -0.25 });
  deployFlare(game, empty);
  let continued = createGame(saveGame(game));
  assert.equal(continued.flare.state, 'armed');
  assert.equal(continued.flare.detonatesAt, 15);
  assert.equal(collectFlare(continued), false);
  Object.assign(game.player, HUTS[0]);
  game.elapsed = game.flare.landsAt + 6; updateGame(game, {}, 0, empty);
  continued = createGame(saveGame(game));
  assert.ok(Math.abs(continued.flare.detonatesAt - 9) < 1e-10);
  game.elapsed = game.flare.detonatesAt; updateGame(game, {}, 0, empty);
  assert.equal(createGame(saveGame(game)).flare.state, 'spent');
  game.elapsed += FLARE.burn; updateGame(game, {}, 0, empty);
  assert.equal(game.flare.state, 'spent');
  for (const invalid of [{ x: NaN, z: 0, remaining: 10 }, { ...HUTS[0], remaining: 10 },
    { x: 600, z: 0, remaining: 10 }, { x: 0, z: 0, remaining: -1 }]) {
    assert.equal(createGame({ flare: { state: 'armed', ...invalid } }).flare.state, 'spent');
  }
  assert.equal(createGame({ found: [0], shelter: 1 }).flare.state, 'available', 'old saves still receive the new pickup');
});
