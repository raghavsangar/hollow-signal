import test from 'node:test';
import assert from 'node:assert/strict';
import { SPAWN, PATH, DRY_PATH, HUT_PATH, ARCH_PATHS, BRIDGES, OLD_HUT, FLARE, HUTS, RELICS, BEACON,
  createWorldData, createGame, collectFlare, insideOldHut, insideHut, heightAt, terrainHeightAt,
  riverX, riverWidth, riverBlocked, onBridge, blocked, move, distance, routeEnemy, updateGame, randomGenerator } from '../src/core.js';
import { findDistantRun, distantRunPosition } from '../src/atmosphere.js';

const world = createWorldData();

test('broad meanders have two physical bridge crossings and a longer fully dry lighthouse trail', () => {
  const river = Array.from({ length: 501 }, (_, i) => riverX(i - 250));
  assert.ok(Math.max(...river) - Math.min(...river) > 330);
  const lengths = [];
  for (const [index, path] of [PATH.slice(1), DRY_PATH, HUT_PATH, ...ARCH_PATHS].entries()) {
    const player = { ...path[0] }, bridges = new Set();
    let length = 0;
    for (let i = 1; i < path.length; i++) {
      const start = { ...player }, target = path[i], lengthHere = distance(start, target);
      length += lengthHere;
      const steps = Math.ceil(lengthHere / 0.18), dx = (target.x - start.x) / steps, dz = (target.z - start.z) / steps;
      for (let n = 0; n < steps; n++) {
        move(player, dx, dz, world.obstacles, 0.34, false, true);
        assert.equal(riverBlocked(player), false);
        assert.equal(blocked(player, world.obstacles), false);
        const bridge = onBridge(player);
        if (bridge) bridges.add(bridge.name);
      }
      assert.ok(distance(player, target) < 0.01, `trail ${index} must physically reach waypoint ${i}`);
    }
    lengths.push(length);
    assert.equal(bridges.size, index === 0 ? 2 : index === 1 ? 0 : 1);
    if (index < 2) assert.ok(distance(player, { x: BEACON.x, z: BEACON.z + 7.2 }) < 0.01);
  }
  assert.ok(lengths[1] > lengths[0] * 1.3, 'the no-river route is a genuinely longer detour');
  assert.ok(world.navigation.find(SPAWN, PATH.at(-1)).length);
});

test('small arch crossings span narrow water and join the same traversable height field', () => {
  const arches = BRIDGES.filter((b) => b.style === 'arch');
  assert.equal(arches.length, 4);
  for (const bridge of arches) {
    assert.ok(bridge.length < BRIDGES[0].length);
    assert.ok(riverWidth(bridge.z) < riverWidth(bridge.z + 20));
    for (const side of [-1, 1]) {
      const edge = bridge.x + side * (bridge.length / 2 + 0.3);
      assert.ok(Math.abs(heightAt(edge, bridge.z) - heightAt(edge + side * 0.01, bridge.z)) < 0.02);
      assert.equal(riverBlocked({ x: edge + side, z: bridge.z }), false);
    }
    assert.ok(heightAt(bridge.x, bridge.z) > heightAt(bridge.x + bridge.length / 2, bridge.z) + 1);
    const route = world.navigation.find(SPAWN, { x: bridge.x + bridge.length / 2 + 5, z: bridge.z });
    assert.ok(route.length);
  }
});

test('relocated shrines, relics and the old hut are dry, level where needed and reachable', () => {
  for (const landmark of [...HUTS, ...RELICS, OLD_HUT]) {
    assert.equal(riverBlocked(landmark), false);
    assert.equal(blocked(landmark, world.obstacles), false);
    if (!HUTS.includes(landmark)) {
      const path = world.navigation.find(SPAWN, landmark);
      assert.ok(path.length && distance(path.at(-1), landmark) < 0.01);
    }
  }
  const base = heightAt(OLD_HUT.x, OLD_HUT.z);
  for (let x = -5; x <= 5; x++) for (let z = -5; z <= 6; z++) {
    assert.ok(Math.abs(terrainHeightAt(OLD_HUT.x + x, OLD_HUT.z + z) - base) < 0.001);
  }
  for (const shrine of HUTS) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const player = { x: shrine.x + dx * 10, z: shrine.z + dz * 10 };
    assert.equal(riverBlocked(player), false, `${shrine.name}: approach must start on dry land`);
    move(player, -dx * 10, -dz * 10, world.obstacles, 0.34, false, true);
    assert.ok(distance(player, shrine) < 0.01, `${shrine.name}: every entrance must stay walkable`);
  }
});

test('the old hut admits players and A* through its door, blocks walls, and is not a sanctuary', () => {
  const player = { x: OLD_HUT.x, z: OLD_HUT.z + 10 };
  move(player, 0, -10, world.obstacles, 0.34, false, true);
  assert.ok(distance(player, OLD_HUT) < 0.01);
  assert.equal(insideOldHut(player), true);
  assert.equal(insideHut(player), undefined);
  const outside = { x: OLD_HUT.x + OLD_HUT.halfWidth + 2, z: OLD_HUT.z };
  move(outside, -8, 0, world.obstacles);
  assert.ok(outside.x > OLD_HUT.x + OLD_HUT.halfWidth);
  const enemy = createGame().enemy;
  Object.assign(enemy, { x: OLD_HUT.x, z: OLD_HUT.z + 10 });
  for (let i = 0; i < 250 && distance(enemy, OLD_HUT) > 0.2; i++) {
    routeEnemy(enemy, OLD_HUT, 2.4, 0.05, world);
    assert.equal(blocked(enemy, world.obstacles, 0.65, true), false);
  }
  assert.ok(distance(enemy, OLD_HUT) < 0.3);
  const game = createGame(); Object.assign(game.player, player); game.grace = 200;
  updateGame(game, {}, 0, world);
  assert.equal(game.safe, false); assert.equal(game.shelter, null);
});

test('flare pickup requires entering the old hut rather than reaching through its back wall', () => {
  const game = createGame();
  Object.assign(game.player, { x: FLARE.x, z: OLD_HUT.z - OLD_HUT.halfDepth - 0.2 });
  assert.ok(distance(game.player, FLARE) < 2.5);
  assert.equal(collectFlare(game), false);
  Object.assign(game.player, { x: FLARE.x, z: FLARE.z + 2 });
  assert.equal(collectFlare(game), true);
  assert.equal(collectFlare(game), false);
});

test('quick shadow passes follow clear nearby paths and remain at least 25m from a moving player', () => {
  const player = { ...SPAWN, yaw: 0, crouching: false };
  const path = findDistantRun(player, world, randomGenerator(93421));
  assert.ok(path, 'a visible distant run is available from the starting woods');
  assert.equal(world.navigation.clear(path.start, path.end), true);
  const run = { ...path, startedAt: 30 };
  assert.ok(path.duration < 1.5, 'the shadow darts across rather than taking several seconds to run');
  for (let time = 30; time < 30 + path.duration; time += 0.05) {
    const position = distantRunPosition(run, time, player);
    assert.ok(position && distance(position, player) >= 27);
    assert.ok(distance(position, player) < 40, 'runs must appear nearby, not at the former 100m distance');
    assert.equal(riverBlocked(position), false);
    assert.equal(blocked(position, world.obstacles, 0.65, true), false);
  }
  assert.equal(distantRunPosition(run, 30 + path.duration, player), null);
  assert.equal(distantRunPosition(run, 29, player), null);
  assert.equal(distantRunPosition(run, 30.1, path.start), null);
  const midTime = 30 + path.duration / 2, midpoint = distantRunPosition(run, midTime, player);
  assert.ok(distantRunPosition(run, midTime, { x: midpoint.x, z: midpoint.z + 27.1 }));
  assert.equal(distantRunPosition(run, midTime, { x: midpoint.x, z: midpoint.z + 26.9 }), null);
  assert.equal(findDistantRun(player, world, randomGenerator(93421), () => false), null,
    'skip otherwise clear runs when rendered foliage blocks the view');
});
