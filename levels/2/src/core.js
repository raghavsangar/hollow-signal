import { NavigationGrid, SpatialIndex } from './navigation.js';

export const MAP_SIZE = 500;
export const BOUNDARY = MAP_SIZE / 2 - 2;
export const BEACON = { x: 80, z: -206, height: 42, radius: 3.45, turns: 4.5 };
export const SPAWN = { x: 0, z: 184 };
export const BEACON_PERIOD = 120;
export const SIGHT_RANGE = 50;
export const SEARCH_SECONDS = 30;
export const SEARCH_RADIUS = 10;
export const PATROL_PERIOD = 60;
export const PATROL_RADIUS = 50;
export const WATER_LEVEL = -5.5;
export const GHOST_SPEED = { roam: 2.4, chase: 5.8, search: 2.4, guard: 2.4, rush: 18 };
export const OLD_HUT = { x: -112, z: 50, halfWidth: 4.4, halfDepth: 3.8, doorWidth: 3,
  height: 3.2, message: 'The Geisha likes Fireworks' };
export const FLARE = { x: OLD_HUT.x - 2, z: OLD_HUT.z - 1.6, range: 35, fuse: 15, burn: 12, flightSpeed: 24 };
export const ROOFTOP_FLARES = { x: BEACON.x + 3.25, z: BEACON.z + 1.1, count: 5 };
const RIVER_BENDS = [[-280, -110], [-238, -145], [-218, -145], [-188, 35], [-174, 35],
  [-112, -105], [-92, -175], [-72, -175], [-60, -105], [10, 105],
  [58, 168], [76, 168], [128, -80], [164, -80], [190, -150], [206, -150],
  [228, -85], [280, -120]];
const NARROW_CROSSINGS = [198, 68, -82, -224];
export function riverX(z) {
  for (let i = 1; i < RIVER_BENDS.length; i++) {
    const [endZ, endX] = RIVER_BENDS[i], [startZ, startX] = RIVER_BENDS[i - 1];
    if (z <= endZ) {
      const t = Math.max(0, Math.min(1, (z - startZ) / (endZ - startZ)));
      return startX + (endX - startX) * t * t * (3 - 2 * t);
    }
  }
  return RIVER_BENDS.at(-1)[1];
}
export function riverWidth(z) {
  const width = 10.5 + Math.sin(z * 0.022) * 1.1;
  const neck = Math.max(...NARROW_CROSSINGS.map((crossing) => 1 - smooth(Math.abs(z - crossing) / 14)));
  return width + (4.2 - width) * neck;
}
export const BRIDGES = [
  ...[128, 10, -112].map((z, i) => ({
    x: riverX(z), z, length: 44, width: 6.4, rise: 0.6, style: 'timber',
    name: ['Ranger Crossing', 'Widow\'s Bridge', 'Keeper\'s Crossing'][i],
  })),
  ...NARROW_CROSSINGS.map((z, i) => ({
    x: riverX(z), z, length: 22, width: 4.4, rise: 1.7, style: 'arch',
    name: ['Reed Arch', 'Mourner\'s Arch', 'Root Arch', 'North Arch'][i],
  })),
];
export const HUTS = [
  { x: BRIDGES[0].x - 18, z: 110, name: 'Riverside shrine', number: '01' },
  { x: riverX(62) + 38, z: 62, name: 'Woodkeeper shrine', number: '02' },
  { x: -208, z: -58, name: 'Old watch shrine', number: '03' },
  { x: 84, z: -134, name: 'Keeper\'s shrine', number: '04' },
];
export const SHRINE = { halfWidth: 3.8, halfDepth: 4.6, pillarWidth: 0.65, height: 3.9 };
export const RELICS = [
  { x: 18, z: 132, name: 'The First Witness', symbol: 'I' },
  { x: riverX(74) - 19, z: 74, name: 'A Broken Promise', symbol: 'II' },
  { x: riverX(30) + 26, z: 30, name: 'The Hollow Choir', symbol: 'III' },
  { x: -142, z: -46, name: 'A Name Forgotten', symbol: 'IV' },
  { x: riverX(-105) + 21, z: -105, name: 'The Last Watch', symbol: 'V' },
  { x: 142, z: -126, name: 'The Keeper\'s Eye', symbol: 'VI' },
];
export const PATH = [
  { x: 0, z: 245 }, SPAWN, { x: 0, z: 145 }, { x: BRIDGES[0].x + 25, z: 128 },
  { x: BRIDGES[0].x - 25, z: 128 }, { x: -110, z: 100 },
  { x: BRIDGES[1].x - 25, z: 10 }, { x: BRIDGES[1].x + 25, z: 10 },
  { x: BEACON.x, z: BEACON.z + 7.2 },
];
export const DRY_PATH = [SPAWN, { x: 80, z: 225 }, { x: 225, z: 225 },
  { x: 225, z: -235 }, { x: 95, z: -235 }, { x: 95, z: -190 }, { x: 80, z: -190 },
  { x: BEACON.x, z: BEACON.z + 7.2 }];
export const HUT_PATH = [{ x: -55, z: 74 }, { x: OLD_HUT.x, z: OLD_HUT.z + 10 },
  { x: OLD_HUT.x - 14, z: OLD_HUT.z + 10 }, { x: -158, z: -46 },
  { x: -208, z: -46 }, { x: -208, z: -112 },
  { x: BRIDGES[2].x - 25, z: BRIDGES[2].z }, { x: BRIDGES[2].x + 25, z: BRIDGES[2].z },
  { x: 104, z: BRIDGES[2].z }];
export const ARCH_PATHS = BRIDGES.filter((b) => b.style === 'arch').map((b) => [
  { x: b.x - b.length / 2 - 7, z: b.z }, { x: b.x + b.length / 2 + 7, z: b.z },
]);
export const TRAILS = [PATH, DRY_PATH, HUT_PATH, ...ARCH_PATHS];
const trailSegments = TRAILS.flatMap((trail) => trail.slice(1).map((b, i) => [trail[i], b]));
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const lerp = (a, b, t) => a + (b - a) * t;
export function randomGenerator(seed = 192104) {
  return () => {
    seed |= 0; seed = seed + 0x6d2b79f5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const smooth = (n) => { const t = clamp(n, 0, 1); return t * t * (3 - 2 * t); };
function rawHeight(x, z) {
  const d = Math.abs(x - riverX(z));
  const hills = Math.sin(x * 0.023) * Math.cos(z * 0.019) * 5.5
    + Math.sin(z * 0.047 + x * 0.013) * 1.4 + 3;
  const bank = WATER_LEVEL + 0.9 + (hills - WATER_LEVEL - 0.9) * smooth((d - 13) / 47);
  return lerp(WATER_LEVEL - 2.2, bank, smooth((d - riverWidth(z) + 1.6) / 5));
}
export function terrainHeightAt(x, z) {
  let height = rawHeight(x, z);
  for (const landmark of [...HUTS, BEACON, OLD_HUT]) {
    const d = Math.hypot(x - landmark.x, z - landmark.z);
    const t = clamp((d - 9) / 8, 0, 1);
    height = lerp(rawHeight(landmark.x, landmark.z), height, t * t * (3 - 2 * t));
  }
  for (const b of BRIDGES) {
    const approach = smooth((Math.abs(x - b.x) - b.length / 2 + 4) / 3)
      * (1 - smooth((Math.abs(x - b.x) - b.length / 2 - 1) / 8))
      * (1 - smooth((Math.abs(z - b.z) - b.width / 2) / 3));
    height = lerp(height, WATER_LEVEL + 1.6, approach);
  }
  return height;
}
export function onBridge(p, margin = 0) {
  return BRIDGES.find((b) => Math.abs(p.x - b.x) <= b.length / 2 + 0.3
    && Math.abs(p.z - b.z) <= b.width / 2 - margin);
}
export function bridgeHeight(b, x) {
  const t = clamp((x - b.x) / (b.length / 2), -1, 1);
  return WATER_LEVEL + 1.6 + Math.cos(t * Math.PI / 2) * b.rise;
}
export function heightAt(x, z) {
  const b = onBridge({ x, z });
  return b ? bridgeHeight(b, x) : terrainHeightAt(x, z);
}
export function riverBlocked(p, radius = 0.34) {
  return Math.abs(p.x - riverX(p.z)) < riverWidth(p.z) + 2.1 + radius && !onBridge(p, radius);
}
export function segmentDistance(p, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}
export function pathDistance(x, z) {
  return Math.min(...trailSegments.map(([a, b]) => segmentDistance({ x, z }, a, b)));
}
export function insideHut(position, margin = 0) {
  return HUTS.find((hut) => Math.abs(position.x - hut.x) < SHRINE.halfWidth + margin
    && Math.abs(position.z - hut.z) < SHRINE.halfDepth + margin);
}
export function insideOldHut(position) {
  return Math.abs(position.x - OLD_HUT.x) < OLD_HUT.halfWidth - 0.18
    && Math.abs(position.z - OLD_HUT.z) < OLD_HUT.halfDepth - 0.18;
}
function wall(x, z, w, d, height = 4) {
  return { type: 'box', x, z, w, d, height, solid: true };
}
export function createWorldData() {
  const random = randomGenerator();
  const trees = [], bushes = [], rocks = [], logs = [], obstacles = [];
  const cleared = (x, z, margin = 0) =>
    distance({ x, z }, SPAWN) < 8 + margin
    || distance({ x, z }, BEACON) < 15 + margin
    || distance({ x, z }, OLD_HUT) < 12 + margin
    || HUTS.some((h) => distance({ x, z }, h) < 11 + margin)
    || RELICS.some((r) => distance({ x, z }, r) < 5 + margin)
    || Math.abs(x - riverX(z)) < riverWidth(z) + 5 + margin
    || BRIDGES.some((b) => Math.abs(x - b.x) < b.length / 2 + 8 + margin
      && Math.abs(z - b.z) < b.width / 2 + 3.8 + margin);
  for (let i = 0; i < 2500; i++) {
    const x = (random() - 0.5) * 496, z = (random() - 0.5) * 496;
    if (cleared(x, z) || pathDistance(x, z) < 3.3) continue;
    const tree = { x, z, radius: 0.43 + random() * 0.6, height: 14 + random() * 13,
      angle: random() * Math.PI * 2, seed: random(), dead: random() < 0.15 };
    trees.push(tree);
    obstacles.push({ ...tree, type: 'circle', cover: 'tree', solid: true });
  }
  for (let i = 0; i < 430; i++) {
    const x = (random() - 0.5) * 485, z = (random() - 0.5) * 485;
    if (cleared(x, z, 1) || pathDistance(x, z) < 2) continue;
    const bush = { x, z, radius: 1.8 + random() * 1.4, height: 1.9 + random() * 0.7 };
    bushes.push(bush);
    obstacles.push({ ...bush, type: 'bush', solid: false });
  }
  for (let i = 0; i < 170; i++) {
    const x = (random() - 0.5) * 485, z = (random() - 0.5) * 485;
    if (cleared(x, z) || pathDistance(x, z) < 4) continue;
    const rock = { x, z, radius: 0.8 + random() * 1.8, height: 0.8 + random() * 1.7,
      angle: random() * 6.28 };
    rocks.push(rock);
    obstacles.push({ ...rock, type: 'circle', solid: true });
  }
  for (let i = 0; i < 90; i++) {
    const x = (random() - 0.5) * 470, z = (random() - 0.5) * 470;
    if (cleared(x, z, 3) || pathDistance(x, z) < 6) continue;
    const log = { x, z, w: 4.8 + random() * 3, d: 1.4, height: 1.4 };
    logs.push(log);
    obstacles.push({ ...wall(x, z, log.w, log.d, log.height), cover: 'log' });
  }
  for (const h of HUTS) for (const x of [-SHRINE.halfWidth, SHRINE.halfWidth]) {
    for (const z of [-SHRINE.halfDepth, SHRINE.halfDepth]) {
      obstacles.push(wall(h.x + x, h.z + z, SHRINE.pillarWidth, SHRINE.pillarWidth, SHRINE.height));
    }
  }
  obstacles.push({ type: 'circle', x: BEACON.x, z: BEACON.z, radius: 5.2, height: 42, solid: true });
  const { x, z, halfWidth: hw, halfDepth: hd, doorWidth: dw, height } = OLD_HUT;
  obstacles.push(wall(x, z - hd, hw * 2, 0.28, height));
  for (const side of [-1, 1]) {
    obstacles.push(wall(x + side * hw, z, 0.28, hd * 2, height));
    obstacles.push(wall(x + side * (hw + dw / 2) / 2, z + hd, hw - dw / 2, 0.28, height));
  }
  obstacles.push(wall(FLARE.x, FLARE.z, 1, 0.8, 0.7));
  for (const b of BRIDGES) for (const side of [-1, 1]) {
    obstacles.push(wall(b.x, b.z + side * b.width / 2, b.length,
      b.style === 'arch' ? 0.32 : 0.18, b.style === 'arch' ? 0.85 : 1.2));
  }
  const world = { trees, bushes, rocks, logs, obstacles, river: true };
  world.navigation = new NavigationGrid((p) => blocked(p, obstacles, 0.82, true) || riverBlocked(p, 0.82));
  return world;
}
const obstacleIndexes = new WeakMap();
export function blocked(position, obstacles, radius = 0.34, enemy = false) {
  if (Math.abs(position.x) > BOUNDARY || Math.abs(position.z) > BOUNDARY) return true;
  if (enemy && insideHut(position, radius + 0.6)) return true;
  let index = obstacleIndexes.get(obstacles);
  if (!index || index.length !== obstacles.length) {
    index = { length: obstacles.length, spatial: new SpatialIndex(obstacles) }; obstacleIndexes.set(obstacles, index);
  }
  for (const o of index.spatial.query(position.x, position.z, radius)) {
    if (!o.solid) continue;
    if (o.type === 'box') {
      const dx = Math.max(Math.abs(position.x - o.x) - o.w / 2, 0);
      const dz = Math.max(Math.abs(position.z - o.z) - o.d / 2, 0);
      if (dx * dx + dz * dz < radius * radius) return true;
    } else if (distance(position, o) < o.radius + radius) {
      return true;
    }
  }
  return false;
}
export function move(position, dx, dz, obstacles, radius = 0.34, enemy = false, river = false) {
  // Substeps prevent crossing thin obstacles during a slow frame.
  const count = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.22));
  for (let i = 0; i < count; i++) {
    const nextX = { x: position.x + dx / count, z: position.z };
    if (!blocked(nextX, obstacles, radius, enemy) && !(river && riverBlocked(nextX, radius))) position.x = nextX.x;
    const nextZ = { x: position.x, z: position.z + dz / count };
    if (!blocked(nextZ, obstacles, radius, enemy) && !(river && riverBlocked(nextZ, radius))) position.z = nextZ.z;
  }
}
function rayBox(a, b, o, margin = 0) {
  let lo = 0, hi = 1;
  for (const [axis, half] of [['x', o.w / 2 + margin], ['z', o.d / 2 + margin]]) {
    const direction = b[axis] - a[axis];
    if (Math.abs(direction) < 1e-8) {
      if (a[axis] < o[axis] - half || a[axis] > o[axis] + half) return null;
    } else {
      const t0 = (o[axis] - half - a[axis]) / direction;
      const t1 = (o[axis] + half - a[axis]) / direction;
      lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1));
      if (hi < lo) return null;
    }
  }
  return [lo, hi];
}
export function lineOfSight(a, b, obstacles, eyeA = 2.2, eyeB = 1.65, torch = false,
  { crouching, coverMargin = 0 } = {}) {
  const y0 = heightAt(a.x, a.z) + eyeA, y1 = heightAt(b.x, b.z) + eyeB;
  const dx = b.x - a.x, dz = b.z - a.z, len = dx * dx + dz * dz;
  for (const o of obstacles) {
    if (torch && o.type === 'bush') continue;
    if (o.cover === 'log' && crouching === false) continue;
    // Cover behind the player must not grant a proximity-based hiding bonus.
    const inFront = (o.x - b.x) * dx + (o.z - b.z) * dz <= 0;
    const margin = inFront && (o.cover === 'tree' || o.cover === 'log') ? coverMargin : 0;
    let t;
    if (o.type === 'box') {
      const interval = rayBox(a, b, o, margin);
      if (interval === null) continue;
      // The ray may cross the top after clearing the obstacle's near edge.
      t = y1 < y0 ? interval[1] : interval[0];
    } else {
      t = clamp(((o.x - a.x) * dx + (o.z - a.z) * dz) / (len || 1), 0, 1);
      const r = o.radius * (o.type === 'bush' ? 0.88 : 1) + margin;
      if (Math.hypot(a.x + dx * t - o.x, a.z + dz * t - o.z) > r) continue;
    }
    const heightMargin = o.cover === 'log' && crouching ? margin * 0.5 : 0;
    if (t > 0.015 && heightAt(o.x, o.z) + o.height + heightMargin >= lerp(y0, y1, t)) return false;
  }
  const samples = Math.max(12, Math.ceil(Math.sqrt(len) / 4));
  for (let i = 1; i < samples; i++) {
    const t = i / samples;
    if (heightAt(lerp(a.x, b.x, t), lerp(a.z, b.z, t)) + 0.15 > lerp(y0, y1, t)) return false;
  }
  return true;
}
function restoreFlare(saved) {
  if (!saved) return { state: 'available' };
  if (['available', 'held', 'spent'].includes(saved.state)) return { state: saved.state };
  if (saved.state === 'armed' && Number.isFinite(saved.x) && Number.isFinite(saved.z)
    && Math.abs(saved.x) < BOUNDARY && Math.abs(saved.z) < BOUNDARY
    && Number.isFinite(saved.remaining) && saved.remaining >= 0 && saved.remaining <= FLARE.fuse
    && !insideHut(saved, 1.5) && !riverBlocked(saved, 0.82) && distance(saved, BEACON) > 6.1) {
    return { state: 'armed', x: saved.x, z: saved.z, y: heightAt(saved.x, saved.z) + 0.2,
      landsAt: 0, detonatesAt: saved.remaining, restored: true };
  }
  return { state: 'spent' };
}
function saveFlare(f, elapsed) {
  return ['flying', 'armed'].includes(f.state)
    ? { state: 'armed', x: f.x, z: f.z, remaining: clamp(f.detonatesAt - Math.max(elapsed, f.landsAt), 0, FLARE.fuse) }
    : { state: f.state === 'burning' ? 'spent' : f.state };
}
function restoreRooftopFlares(saved) {
  if (saved?.collected !== true) return { collected: false, remaining: 0, stock: ROOFTOP_FLARES.count, placed: [] };
  const stock = saved.stock ?? 0;
  if (!Number.isInteger(saved.remaining) || saved.remaining < 0 || saved.remaining > ROOFTOP_FLARES.count
    || !Number.isInteger(stock) || stock < 0 || stock > ROOFTOP_FLARES.count
    || !Array.isArray(saved.placed) || stock + saved.remaining + saved.placed.length !== ROOFTOP_FLARES.count) {
    return { collected: true, remaining: 0, stock: 0, placed: [] };
  }
  return { collected: true, remaining: saved.remaining, stock, placed: saved.placed.map((flare) => ({
    ...restoreFlare(flare?.state === 'armed' ? flare : { state: 'spent' }), rooftop: true,
  })) };
}
export function gameFlares(game) {
  return game ? [game.flare, ...(game.rooftopFlares?.placed || [])] : [];
}
export function saveGame(game) {
  const saved = { found: [...game.found], shelter: game.shelter, flare: saveFlare(game.flare, game.elapsed) };
  if (game.rooftopFlares.collected) saved.rooftopFlares = { collected: true, remaining: game.rooftopFlares.remaining,
    stock: game.rooftopFlares.stock,
    placed: game.rooftopFlares.placed.map((flare) => saveFlare(flare, game.elapsed)) };
  return saved;
}
export function createGame(saved = null) {
  const found = new Set((saved?.found || []).filter((id) => Number.isInteger(id) && id >= 0 && id < RELICS.length));
  let spawn = SPAWN;
  if (Number.isInteger(saved?.shelter) && HUTS[saved.shelter]) spawn = HUTS[saved.shelter];
  return {
    phase: 'playing', player: { ...spawn, yaw: -0.15, pitch: 0, stamina: 100,
      crouching: false, sprinting: false, moving: false, exhausted: false },
    enemy: { x: -28, z: 78, mode: 'roam', lastSeen: null, target: null,
      timer: 0, lostTime: 0, awareness: 0, visible: false, heading: 0,
      route: [], routeGoal: null, replan: 0, stuck: 0, speed: 0, searchCenter: null,
      patrolSite: null, patrolUntil: 0, rushTarget: null, rushSource: null },
    found, elapsed: 0, grace: 14, climb: 0, shelter: saved?.shelter ?? null,
    footsteps: 0, hidden: false, safe: false, flashlight: true, threat: 0,
    endgame: found.size === RELICS.length, lastPingCycle: -1, ghostEcho: null, lastPingAt: -Infinity,
    events: [], random: randomGenerator(), stepClock: 0, flare: restoreFlare(saved?.flare), flareAim: null,
    rooftopFlares: restoreRooftopFlares(saved?.rooftopFlares),
  };
}
export function canCollectRooftopFlares(game) {
  if (game.phase !== 'lantern' || game.found.size !== RELICS.length || game.rooftopFlares.stock <= 0) return false;
  const dx = ROOFTOP_FLARES.x - game.player.x, dz = ROOFTOP_FLARES.z - game.player.z, d = Math.hypot(dx, dz);
  return d <= 2 && (d < 0.1 || (-Math.sin(game.player.yaw) * dx - Math.cos(game.player.yaw) * dz) / d > 0.6);
}
export function collectRooftopFlares(game) {
  if (!canCollectRooftopFlares(game)) return false;
  game.rooftopFlares.collected = true; game.rooftopFlares.remaining++; game.rooftopFlares.stock--;
  game.events.push({ type: 'rooftop-flare-pickup' }); return true;
}
export function rooftopFlareTarget(game, world, point) {
  if (game.phase !== 'lantern' || !game.rooftopFlares.collected || game.rooftopFlares.remaining <= 0
    || !point || !Number.isFinite(point.x) || !Number.isFinite(point.z)
    || Math.abs(point.x) >= BOUNDARY || Math.abs(point.z) >= BOUNDARY
    || insideHut(point, 1.5) || riverBlocked(point, 0.82) || distance(point, BEACON) <= 6.1) return null;
  const nav = navigation(world);
  let target = { x: point.x, z: point.z };
  if (nav.isBlocked(target)) {
    const closest = nav.closest(target);
    if (closest < 0 || distance(point, nav.point(closest)) > 3) return null;
    target = nav.point(closest);
  }
  if (insideHut(target, 1.5) || riverBlocked(target, 0.82) || distance(target, BEACON) <= 6.1) return null;
  return { ...target, y: heightAt(target.x, target.z) + 0.2 };
}
export function placeRooftopFlare(game, world, point) {
  const target = rooftopFlareTarget(game, world, point);
  if (!target) return false;
  const route = navigation(world).find(game.enemy, target);
  if (!route.length || distance(route.at(-1), target) > 2) return false;
  const flare = { ...target, state: 'armed', rooftop: true,
    landsAt: game.elapsed, detonatesAt: game.elapsed + FLARE.fuse };
  game.rooftopFlares.remaining--; game.rooftopFlares.placed.push(flare);
  game.events.push({ type: 'rooftop-flare-placed', flare }); return true;
}
export function canCollectFlare(game) {
  return game.phase === 'playing' && game.flare.state === 'available'
    && insideOldHut(game.player) && distance(game.player, FLARE) <= 2.5;
}
export function collectFlare(game) {
  if (!canCollectFlare(game)) return false;
  game.flare = { state: 'held' }; game.events.push({ type: 'flare-pickup' }); return true;
}
export function flareTarget(game, world) {
  if (game.phase !== 'playing' || game.flare.state !== 'held' || game.player.pitch >= 0) return null;
  const p = game.player, eye = p.crouching ? 0.95 : 1.65;
  const origin = { x: p.x, y: heightAt(p.x, p.z) + eye, z: p.z };
  const horizontal = Math.cos(p.pitch), dx = -Math.sin(p.yaw) * horizontal;
  const dy = Math.sin(p.pitch), dz = -Math.cos(p.yaw) * horizontal;
  for (let d = 0.2; d <= FLARE.range; d += 0.2) {
    const point = { x: p.x + dx * d, z: p.z + dz * d };
    const ground = heightAt(point.x, point.z) + 0.2;
    if (origin.y + dy * d > ground) continue;
    if (distance(p, point) < 2.5 || navigation(world).isBlocked(point)
      || !lineOfSight(p, point, world.obstacles, eye, 0.2, true)) return null;
    return { ...point, y: ground, origin, flight: d / FLARE.flightSpeed };
  }
  return null;
}
export function deployFlare(game, world) {
  const target = flareTarget(game, world);
  if (!target) return false;
  game.flare = { state: 'flying', x: target.x, y: target.y, z: target.z, origin: target.origin,
    launchedAt: game.elapsed, landsAt: game.elapsed + target.flight,
    detonatesAt: game.elapsed + target.flight + FLARE.fuse };
  game.flareAim = null; game.events.push({ type: 'flare-fired' }); return true;
}
function updateFlare(game, world) {
  for (const flare of gameFlares(game)) updateFlareDevice(game, world, flare);
}
function updateFlareDevice(game, world, f) {
  if (f.restored) {
    delete f.restored;
    if (navigation(world).isBlocked(f)) { f.state = 'spent'; return; }
  }
  if (f.state === 'flying' && game.elapsed >= f.landsAt) {
    f.state = 'armed'; game.events.push({ type: 'flare-landed', flare: f });
  }
  if (f.state === 'armed' && game.elapsed >= f.detonatesAt) {
    f.state = 'burning'; f.burstAt = game.elapsed;
    const e = game.enemy;
    e.mode = 'rush'; e.rushSource = 'flare';
    e.rushTarget = { x: f.x, z: f.z }; e.target = { ...e.rushTarget };
    e.timer = 35; e.route = []; e.replan = 0;
    if (f.rooftop) {
      e.route = navigation(world).find(e, f); e.routeGoal = { ...e.rushTarget };
      let length = 0, previous = e;
      for (const point of e.route) { length += distance(previous, point); previous = point; }
      e.timer = Math.max(35, length / GHOST_SPEED.rush + 5);
    }
    game.events.push({ type: 'flare-pop', flare: f });
  }
  if (f.state === 'burning' && game.elapsed >= f.burstAt + FLARE.burn) f.state = 'spent';
}
export function collectRelic(game) {
  if (game.phase !== 'playing') return null;
  const id = RELICS.findIndex((r, i) => !game.found.has(i) && distance(game.player, r) < 3.2);
  if (id < 0) return null;
  game.found.add(id);
  game.events.push({ type: 'relic', id });
  if (game.found.size === RELICS.length) {
    game.endgame = true;
    const e = game.enemy;
    e.patrolSite = null; e.patrolUntil = 0;
    if (e.mode === 'roam' || e.mode === 'guard') {
      e.mode = 'guard'; e.target = null; e.route = []; e.replan = 0;
    }
    game.events.push({ type: 'endgame' });
  }
  return id;
}
export function enterBeacon(game) {
  if (game.phase !== 'playing' || game.found.size !== RELICS.length
    || distance(game.player, { x: BEACON.x, z: BEACON.z + 6.7 }) > 2.3) return false;
  if (distance(game.player, game.enemy) < 4.5) {
    game.events.push({ type: 'door-danger' }); return false;
  }
  game.phase = 'climbing';
  game.climb = 0;
  game.player.yaw = Math.PI / 2;
  game.player.pitch = 0.03;
  game.events.push({ type: 'climb' });
  return true;
}
export function canFinish(game) {
  if (game.phase !== 'lantern') return false;
  const dx = BEACON.x - game.player.x, dz = BEACON.z - game.player.z;
  const d = Math.hypot(dx, dz);
  return d < 3.15 && (-Math.sin(game.player.yaw) * dx - Math.cos(game.player.yaw) * dz) / d > 0.78
    && Math.abs(game.player.pitch - 0.18) < 0.65;
}
export function finishGame(game) {
  if (!canFinish(game)) return false;
  game.phase = 'won'; game.events.push({ type: 'win' }); return true;
}
export function climbPosition(progress) {
  const angle = Math.PI / 2 + progress * Math.PI * 2 * BEACON.turns;
  return { x: BEACON.x + Math.cos(angle) * BEACON.radius,
    z: BEACON.z + Math.sin(angle) * BEACON.radius,
    y: heightAt(BEACON.x, BEACON.z) + progress * BEACON.height + 0.2, angle };
}
export const beaconAngle = (elapsed) => elapsed / BEACON_PERIOD * Math.PI * 2;
const wrapAngle = (angle) => ((angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
export function secondsToSweep(game) {
  const bearing = wrapAngle(Math.atan2(BEACON.z - game.player.z, game.player.x - BEACON.x));
  let seconds = wrapAngle(bearing - beaconAngle(game.elapsed)) / (Math.PI * 2) * BEACON_PERIOD;
  if (seconds < 2 && game.elapsed - game.lastPingAt < 2) seconds += BEACON_PERIOD;
  return seconds;
}
export function updateBeacon(game) {
  if (game.phase !== 'playing') return;
  const angle = beaconAngle(game.elapsed), cycle = Math.floor(game.elapsed / BEACON_PERIOD);
  const bearing = Math.atan2(BEACON.z - game.player.z, game.player.x - BEACON.x);
  const difference = Math.atan2(Math.sin(angle - bearing), Math.cos(angle - bearing));
  if (cycle === game.lastPingCycle || game.elapsed - game.lastPingAt < 2 || Math.abs(difference) > 0.045) return;
  game.lastPingCycle = cycle; game.lastPingAt = game.elapsed;
  game.ghostEcho = { x: game.enemy.x, z: game.enemy.z, time: game.elapsed };
  if (insideHut(game.player)) {
    game.events.push({ type: 'beacon-safe' }); return;
  }
  const e = game.enemy;
  e.lastSeen = { x: game.player.x, z: game.player.z };
  e.rushTarget = { ...e.lastSeen }; e.target = { ...e.rushTarget };
  e.rushSource = 'beacon';
  e.mode = 'rush'; e.timer = 35; e.route = []; e.replan = 0;
  game.events.push({ type: 'beacon' });
}
export function ghostCanSee(game, world) {
  const e = game.enemy, p = game.player;
  const d = distance(e, p);
  if (game.phase !== 'playing' || game.safe || game.hidden || d > SIGHT_RANGE) return false;
  const sideX = (p.z - e.z) / (d || 1) * 0.34, sideZ = -(p.x - e.x) / (d || 1) * 0.34;
  const eye = heightAt(p.x, p.z) + (p.crouching ? 0.95 : 1.65);
  // Require a clear view of the head and both shoulders, not one exposed pixel.
  for (const side of [0, -1, 1]) {
    const sample = { x: p.x + sideX * side, z: p.z + sideZ * side };
    const sampleEye = eye - (side ? 0.25 : 0) - heightAt(sample.x, sample.z);
    if (!lineOfSight(e, sample, world.obstacles, 2.2, sampleEye, game.flashlight,
      { crouching: p.crouching, coverMargin: 0.35 })) return false;
  }
  return true;
}
function navigation(world) {
  if (!world.navigation) world.navigation = new NavigationGrid((p) =>
    blocked(p, world.obstacles, 0.82, true) || (!!world.river && riverBlocked(p, 0.82)));
  return world.navigation;
}
export function routeEnemy(enemy, target, speed, dt, world) {
  const nav = navigation(world);
  enemy.replan -= dt;
  if ((!enemy.route.length || !enemy.routeGoal || distance(enemy.routeGoal, target) > 3 || enemy.stuck > 0.6)
    && enemy.replan <= 0) {
    enemy.route = nav.find(enemy, target);
    enemy.routeGoal = { ...target }; enemy.replan = 0.65; enemy.stuck = 0;
  }
  let remaining = speed * dt;
  while (enemy.route.length && remaining > 0.0001) {
    const next = enemy.route[0], d = distance(enemy, next);
    if (d < 0.0001) { enemy.route.shift(); continue; }
    const amount = Math.min(d, remaining), x = enemy.x, z = enemy.z;
    move(enemy, (next.x - x) / d * amount, (next.z - z) / d * amount,
      world.obstacles, 0.65, true, !!world.river);
    const moved = distance(enemy, { x, z });
    remaining -= amount;
    enemy.stuck = moved < amount * 0.25 ? enemy.stuck + dt : 0;
    if (moved > 0.001) enemy.heading = Math.atan2(enemy.z - z, enemy.x - x);
    // Reach each corner before turning, even when a rush crosses several waypoints.
    if (distance(enemy, next) < 0.0001) enemy.route.shift();
    else break;
  }
}
function randomSpot(game, center, min, max, world) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const a = game.random() * Math.PI * 2, r = min + game.random() * (max - min);
    const point = { x: center.x + Math.cos(a) * r, z: center.z + Math.sin(a) * r };
    if (!navigation(world).isBlocked(point)) return point;
  }
  return null;
}
function beginSearch(game, center = game.enemy.lastSeen || game.enemy, decoy = false) {
  const e = game.enemy;
  e.mode = 'search'; e.timer = SEARCH_SECONDS;
  e.searchCenter = { x: center.x, z: center.z }; e.rushSource = null;
  e.target = null; e.route = []; e.replan = 0;
  game.events.push({ type: decoy ? 'flare-search' : 'lost' });
}
function patrolArea(game, world) {
  const e = game.enemy;
  if (e.patrolSite === null || game.elapsed >= e.patrolUntil || game.found.has(e.patrolSite)) {
    const sites = RELICS.map((_, i) => i).filter((i) => !game.found.has(i));
    sites.push(RELICS.length);
    e.patrolSite = sites[Math.floor(game.random() * sites.length)];
    e.patrolUntil = game.elapsed + PATROL_PERIOD;
    e.target = null; e.route = []; e.replan = 0;
  }
  if (!e.target || distance(e, e.target) < 2 || (!e.route.length && e.replan > 0)) {
    const center = RELICS[e.patrolSite] || BEACON;
    e.target = randomSpot(game, center, 0, PATROL_RADIUS, world);
    e.route = []; e.replan = 0;
  }
}
function enemyStep(game, dt, world) {
  const e = game.enemy, p = game.player;
  const d = distance(e, p);
  const view = ghostCanSee(game, world);
  e.visible = view;
  if (game.grace <= 0 && view) {
    e.awareness = clamp(e.awareness + dt * (game.flashlight || p.sprinting ? 2.5 : 1.5), 0, 1);
  } else {
    e.awareness = Math.max(0, e.awareness - dt * 0.8);
  }
  if (e.mode !== 'chase' && view && game.grace <= 0 && (e.awareness >= 1 || e.mode === 'rush')) {
    e.mode = 'chase'; e.awareness = 1; e.lostTime = 0;
    e.rushSource = null; e.rushTarget = null;
    e.route = []; e.replan = 0;
    game.events.push({ type: 'spotted' });
  }
  if (e.mode === 'chase') {
    if (view) {
      e.lastSeen = { x: p.x, z: p.z }; e.target = { ...e.lastSeen }; e.lostTime = 0;
    } else {
      e.lostTime += dt;
      if (e.lostTime > 0.35) beginSearch(game);
    }
  } else if (e.mode === 'rush') {
    e.timer -= dt;
    if (view) e.lastSeen = { x: p.x, z: p.z };
    if (!e.target || distance(e, e.target) < 2 || e.timer <= 0
      || (e.rushSource !== 'flare' && game.safe && distance(e, e.target) < 8)) {
      if (e.rushSource === 'flare') beginSearch(game, e.rushTarget, true);
      else beginSearch(game);
    }
  } else if (e.mode === 'search') {
    e.timer -= dt;
    if (e.timer <= 0) {
      e.mode = game.endgame ? 'guard' : 'roam'; e.target = null; e.route = [];
      game.events.push({ type: 'clear' });
    } else if (!e.target || distance(e, e.target) < 2) {
      e.target = randomSpot(game, e.searchCenter || e.lastSeen || e, 2, SEARCH_RADIUS, world);
      e.route = []; e.replan = 0;
    }
  } else {
    e.mode = game.endgame ? 'guard' : 'roam';
    patrolArea(game, world);
  }
  e.speed = GHOST_SPEED[e.mode] || GHOST_SPEED.roam;
  if (e.target) routeEnemy(e, e.target, e.speed, dt, world);
  const pursuing = e.mode === 'chase' || (e.mode === 'rush' && e.rushSource !== 'flare');
  game.threat = Math.max(e.awareness * 0.55,
    pursuing ? clamp(1 - d / 110, 0.3, 1) : clamp(1 - d / 28, 0, 0.6));
  if (view && distance(e, p) < 1.9 && game.grace <= 0) {
    game.phase = 'dead'; game.events.push({ type: 'death' });
  }
}
export function updateGame(game, input, dt, world) {
  dt = clamp(dt, 0, 0.05);
  if (!['playing', 'climbing', 'lantern'].includes(game.phase)) return;
  game.elapsed += dt;
  const p = game.player;
  let forward = clamp(Number(input.forward) || 0, 0, 1) - clamp(Number(input.backward) || 0, 0, 1);
  let right = clamp(Number(input.right) || 0, 0, 1) - clamp(Number(input.left) || 0, 0, 1);
  const magnitude = Math.hypot(forward, right);
  if (magnitude > 1) { forward /= magnitude; right /= magnitude; }
  if (game.phase === 'climbing') {
    const speed = forward;
    const oldClimb = game.climb;
    game.climb = clamp(game.climb + speed * dt / 32, 0, 1);
    p.yaw -= (game.climb - oldClimb) * Math.PI * 2 * BEACON.turns;
    const pos = climbPosition(game.climb);
    p.x = pos.x; p.z = pos.z; p.moving = speed !== 0; p.sprinting = false; p.crouching = false;
    p.stamina = Math.min(100, p.stamina + dt * 15); game.safe = true; game.threat = 0;
    if (game.climb >= 1) {
      game.phase = 'lantern'; game.events.push({ type: 'summit' });
    }
    updateFlare(game, world); enemyStep(game, dt, world); game.threat = 0;
    return;
  }
  if (game.phase === 'lantern') {
    const next = { x: p.x + (Math.cos(p.yaw) * right - Math.sin(p.yaw) * forward) * 2.4 * dt,
      z: p.z + (-Math.cos(p.yaw) * forward - Math.sin(p.yaw) * right) * 2.4 * dt };
    const r = distance(next, BEACON);
    const crate = Math.abs(next.x - ROOFTOP_FLARES.x) < 0.89 && Math.abs(next.z - ROOFTOP_FLARES.z) < 0.69;
    p.moving = (forward !== 0 || right !== 0) && r >= 1.8 && r <= 4.45 && !crate;
    if (p.moving) { p.x = next.x; p.z = next.z; }
    game.safe = true; game.hidden = true; game.threat = 0; p.sprinting = false; p.crouching = false;
    updateFlare(game, world); enemyStep(game, dt, world); game.threat = 0;
    return;
  }
  game.grace -= dt;
  p.crouching = !!input.crouch;
  p.moving = magnitude > 0;
  if (p.stamina < 1) p.exhausted = true;
  if (p.stamina > 25) p.exhausted = false;
  p.sprinting = !!input.sprint && p.moving && !p.crouching && !p.exhausted;
  const speed = p.sprinting ? 6.4 : p.crouching ? 1.65 : 3.2;
  p.stamina = clamp(p.stamina + dt * (p.sprinting ? -12 : p.crouching ? 18 : 13), 0, 100);
  const x = p.x, z = p.z;
  move(p, (Math.cos(p.yaw) * right - Math.sin(p.yaw) * forward) * speed * dt,
    (-Math.cos(p.yaw) * forward - Math.sin(p.yaw) * right) * speed * dt, world.obstacles, 0.34, false, !!world.river);
  p.moving = Math.hypot(p.x - x, p.z - z) > 0.001;
  const hut = insideHut(p);
  game.safe = !!hut;
  if (hut) {
    const index = HUTS.indexOf(hut);
    if (game.shelter !== index) { game.shelter = index; game.events.push({ type: 'shelter', index }); }
  }
  game.hidden = !game.flashlight && p.crouching && world.bushes.some((b) => distance(p, b) < b.radius);
  game.stepClock += p.moving ? dt * (p.sprinting ? 2.9 : p.crouching ? 1.3 : 1.9) * Math.min(magnitude, 1) : 0;
  if (game.stepClock > 1) {
    game.stepClock %= 1; game.footsteps++; game.events.push({ type: 'step' });
  }
  updateBeacon(game);
  updateFlare(game, world);
  enemyStep(game, dt, world);
}
