import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ALL_DOCKS, BOAT_DOCKS } from '../src/boat.js';
import { BUILDINGS, ISLAND, distance, segmentDistance, shoreDistance, shorePoint } from '../src/geography.js';
import { TOWN_PLACES } from '../src/residents.js';
import { buildTownAtmosphere } from '../src/town-atmosphere.js';
import { townFooting, townSoundField } from '../src/town-ambience.js';

const summer = { day: 1, season: 'summer', hour: 12, minuteOfDay: 720, daylight: 1, dusk: 0, weather: 'sunny', festival: false };
function fixture(motion = true) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), sky = new THREE.Mesh();
  scene.background = new THREE.Color(0x101d29); scene.fog = new THREE.FogExp2(0x18272c, .00065);
  const moon = new THREE.Sprite(), moonGlow = new THREE.Sprite(), moonlight = new THREE.DirectionalLight(0xabc8e0, 1.7);
  moonlight.position.set(300, 390, -1800);
  const hemisphere = new THREE.HemisphereLight(0x829fb9, 0x3e4638, 1.3);
  const materials = { asphalt: new THREE.MeshStandardMaterial({ roughness: .92 }),
    flowers: new THREE.MeshStandardMaterial({ map: new THREE.Texture() }),
    shrub: new THREE.MeshStandardMaterial({ map: new THREE.Texture() }),
    paving: new THREE.MeshStandardMaterial({ color: 0xb77b61, roughness: .89 }) };
  const road = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), materials.asphalt); road.name = 'town-road';
  const uniforms = { sunDirection: { value: moonlight.position.clone().normalize() }, waterColor: { value: new THREE.Color(0x174340) },
    sunColor: { value: new THREE.Color(0xcee2ee) }, distortionScale: { value: .45 } };
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms }));
  scene.add(sky, moon, moonGlow, moonlight, hemisphere, road, lake);
  const game = { elapsed: 0, player: { ...shorePoint(1.81, 11), yaw: 0, towerY: null, moving: false } };
  camera.position.set(game.player.x, 9.7, game.player.z);
  const update = buildTownAtmosphere({ scene, camera, sky, moon, moonGlow, moonlight, hemisphere, materials, lake, glowMap: null,
    motionEnabled: () => motion });
  return { scene, sky, moon, moonlight, hemisphere, road, materials, uniforms, game, update, find: id => scene.getObjectByName(id) };
}
function positions(batch) {
  return Array.from({ length: batch.count }, (_, i) => {
    const m = new THREE.Matrix4(); batch.getMatrixAt(i, m); return new THREE.Vector3().setFromMatrixPosition(m);
  });
}

test('the town sky drives the water reflection; fog, wet streets, lighting and the campaign sky are reversible', () => {
  const { scene, sky, moon, moonlight, hemisphere, materials, uniforms: w, game, update, find } = fixture();
  const fog = scene.fog, background = scene.background, originalSky = sky.material, key = moonlight.position.clone();
  const originalWater = w.sunDirection.value.clone(), originalPaving = materials.paving.color.clone();
  update(0, null, null); assert.equal(find('town-atmosphere'), undefined);
  update(1, game, summer); const noon = w.sunDirection.value.clone();
  assert.ok(noon.y > .5 && noon.dot(sky.material.uniforms.sun.value) > .999); assert.equal(moon.visible, false);
  update(2, game, { ...summer, hour: 17.5, dusk: .95, daylight: .6 });
  assert.ok(w.sunDirection.value.x < noon.x - .5 && w.sunDirection.value.y < noon.y);
  assert.ok(moonlight.color.r > moonlight.color.b * 1.4);
  update(3, game, { ...summer, hour: 23, daylight: 0, festival: true });
  assert.ok(find('town-moon').visible && sky.material.uniforms.stars.value > .6 && find('town-festival-fireworks').visible);
  update(4, game, { ...summer, hour: 6.4, weather: 'foggy' });
  assert.ok(find('town-morning-mist').visible && scene.fog.density > fog.density * 4);
  update(5, game, { ...summer, weather: 'rainy' });
  assert.ok(find('town-airborne-weather').visible && find('town-rain-ripples').count > 0);
  assert.ok(materials.paving.roughness < .3 && materials.paving.color.r < originalPaving.r);
  update(6, null, null);
  assert.equal(scene.fog, fog); assert.equal(scene.background, background); assert.equal(sky.material, originalSky);
  assert.ok(moon.visible && moonlight.position.equals(key) && w.sunDirection.value.equals(originalWater));
  assert.equal(moonlight.intensity, 1.7); assert.equal(hemisphere.intensity, 1.3);
  assert.equal(w.distortionScale.value, .45); assert.equal(materials.paving.roughness, .89);
  assert.ok(originalPaving.equals(materials.paving.color)); assert.equal(find('town-atmosphere'), undefined);
});

test('winter footsteps follow travel, not driving or teleports, and shore ice leaves docks and the crossing open', () => {
  const { game, update, road, materials, find } = fixture(false);
  const winter = { ...summer, season: 'winter', weather: 'snowy' }, p = game.player;
  const blooms = materials.flowers.map;
  update(0, game, winter); assert.notEqual(road.material, materials.asphalt);
  assert.equal(materials.flowers.map, materials.shrub.map);
  p.moving = true; p.x += .90; update(1, game, winter);
  const tracks = find('town-snow-footprints'); assert.equal(tracks.count, 1);
  p.z += 52; update(2, game, winter); game.driving = 'car'; p.x += 1.2; update(3, game, winter);
  assert.equal(tracks.count, 1);
  const ice = find('town-shore-ice').geometry.attributes.position;
  assert.ok(ice.count > 30 && find('town-snowy-rooflines').count >= BUILDINGS.length);
  for (let i = 0; i < ice.count; i++) {
    const q = { x: ice.getX(i), z: ice.getZ(i) }, depth = shoreDistance(q.x, q.z);
    assert.ok(depth < -1 && depth > -26);
    for (const [j, d] of ALL_DOCKS.entries()) {
      assert.ok(distance(q, d.berth) > 35.9);
      assert.ok(ALL_DOCKS.slice(j + 1).every(next => segmentDistance(q, d.berth, next.berth) >= 30.9));
    }
  }
  update(4, game, { ...summer, season: 'spring' });
  assert.equal(materials.flowers.map, blooms);
  assert.equal(tracks.count, 0); assert.equal(road.material, materials.asphalt);
  assert.ok(!find('town-shore-ice').visible && find('town-spring-blossoms').visible);
  update(5, game, { ...summer, daylight: 0, hour: 23, festival: true });
  assert.equal(find('town-festival-fireworks'), undefined, 'no flashing display in reduced motion');
});

test('ducklings follow their flock, fish breach, and autonomous boats stay afloat and clear of the island', () => {
  const { game, update, find } = fixture();
  update(0, game, summer);
  const drakes = find('town-duck-flocks'), chicks = find('town-ducklings'), boats = find('town-sailboats');
  const start = positions(boats)[0], ducks = positions(drakes), ducklings = positions(chicks);
  assert.ok(ducklings.length > ducks.length && ducklings.every(p => ducks.some(q => distance(p, q) < 4.1)));
  let breached = false;
  for (let t = .25; t < 235; t += 1.61) {
    update(t, game, summer);
    breached ||= positions(find('town-jumping-fish')).some(p => p.y > .54);
    for (const p of [...positions(boats), ...positions(find('town-rowboats'))]) {
      assert.ok(shoreDistance(p.x, p.z) < -35 && distance(p, ISLAND) > ISLAND.radius + 7);
    }
  }
  assert.ok(breached && start.distanceTo(positions(boats)[0]) > 2);
  assert.ok(ducks[0].distanceTo(positions(drakes)[0]) > .8);
});

test('district mix, indoor shelter and footsteps respond to location, weather and business hours', () => {
  const game = { elapsed: 8, player: { ...TOWN_PLACES.cafe, yaw: 0 } };
  const field = (now = summer) => townSoundField(game, now, TOWN_PLACES);
  const cafe = field(); assert.equal(cafe.weights.cafe, 1);
  assert.ok(cafe.cicadas > 0 && cafe.crowd > field({ ...summer, hour: 2, daylight: 0 }).crowd * 4);
  const openHouse = BUILDINGS.find(b => b.open); Object.assign(game.player, { x: openHouse.x, z: openHouse.z });
  assert.ok(field().cutoff < cafe.cutoff && field().shelter < cafe.shelter);
  assert.equal(townFooting(game, { ...summer, weather: 'snowy' }, TOWN_PLACES), 'wood');
  Object.assign(game.player, TOWN_PLACES.beach);
  assert.equal(townFooting(game, summer, TOWN_PLACES), 'sand');
  assert.equal(townFooting(game, { ...summer, weather: 'rainy' }, TOWN_PLACES), 'wet');
  assert.equal(townFooting(game, { ...summer, season: 'winter' }, TOWN_PLACES), 'snow');
  Object.assign(game.player, BOAT_DOCKS[0].board);
  assert.equal(townFooting(game, summer, TOWN_PLACES), 'wood');
  const rain = field({ ...summer, weather: 'rainy' });
  assert.ok(rain.rain > 0 && rain.cicadas === 0 && rain.water > 0 && rain.weights.cafe < cafe.weights.cafe);
});
