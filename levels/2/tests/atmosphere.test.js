import test from 'node:test';
import assert from 'node:assert/strict';
import { reflectionTarget, shrineDisturbance, sweepVisibility } from '../src/atmosphere.js';
import { BEACON, BRIDGES, HUTS, createGame, createWorldData, saveGame, updateGame } from '../src/core.js';

test('false reflections require looking down at exposed river water, not banks, bridge decks or shrines', () => {
  const bridge = BRIDGES[0];
  const player = { x: bridge.x, z: bridge.z + 2.8, yaw: Math.PI, pitch: -0.65 };
  assert.ok(reflectionTarget(player));
  assert.equal(reflectionTarget({ ...player, pitch: 0.2 }), null);
  assert.equal(reflectionTarget({ ...player, yaw: 0, pitch: -1.2 }), null);
  assert.equal(reflectionTarget({ ...player, x: 180, z: 150 }), null);
  assert.equal(reflectionTarget({ ...player, ...HUTS[0] }), null);
});

test('sweep silhouettes fade with the beam, stay distant and disappear during close danger or non-play phases', () => {
  const game = createGame(), point = { x: BEACON.x + 40, z: BEACON.z + 80 };
  Object.assign(game.player, { x: point.x, z: point.z + 40 });
  Object.assign(game.enemy, { x: -200, z: 200 });
  const bearing = (Math.atan2(BEACON.z - point.z, point.x - BEACON.x) + Math.PI * 2) % (Math.PI * 2);
  game.elapsed = bearing / (Math.PI * 2) * 120;
  assert.ok(sweepVisibility(game, point, 0) > 0.5);
  game.elapsed += 5; assert.equal(sweepVisibility(game, point, 0), 0);
  game.elapsed -= 5; game.player.z = point.z + 10;
  assert.equal(sweepVisibility(game, point, 0), 0);
  game.player.z = point.z + 40; Object.assign(game.enemy, game.player);
  assert.equal(sweepVisibility(game, point, 0), 0);
  game.phase = 'lantern'; assert.equal(sweepVisibility(game, point, 0), 0);
});

test('reactive shrine effects are proximity-only and never alter sanctuary, saves or navigation', () => {
  const world = createWorldData(), game = createGame(), shrine = HUTS[0];
  Object.assign(game.player, shrine);
  Object.assign(game.enemy, { x: shrine.x + 8, z: shrine.z });
  updateGame(game, {}, 0, world);
  const snapshot = JSON.stringify({ obstacles: world.obstacles, save: saveGame(game), enemy: game.enemy });
  assert.equal(shrineDisturbance(game, shrine), 1);
  assert.equal(game.safe, true);
  assert.equal(world.navigation.isBlocked(shrine), true);
  assert.equal(JSON.stringify({ obstacles: world.obstacles, save: saveGame(game), enemy: game.enemy }), snapshot);
  game.enemy.x += 50;
  assert.equal(shrineDisturbance(game, shrine), 0);
  game.phase = 'dead'; assert.equal(shrineDisturbance(game, shrine), 0);
});
