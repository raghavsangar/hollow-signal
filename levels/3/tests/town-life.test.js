import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_DOCKS, BOAT_DOCKS, BUILDINGS, ISLAND, ISLAND_DOCK, PINE_SHRINE, YOKOCHO_MARKET, CHAPEL_STAIRS, RURAL_SITES,
  EAST_HIGHLANDS, HIGH_SCHOOL, EAST_STREAM, SAKURA_HOUSE, PROMENADE, RIDGE_CASTLE, RING_ROAD, TERRACE_ROADS, shorePoint,
  aboard, blocked, boatBlocked, boatPoint, carPoint, clamp, createTownGame, createWorldData, distance, drivingCamera,
  enterCar, floorHeight, interact, interaction, isValidSave, lakeBlocked, mooringFor, playerEye, roadGrade, saveGame,
  toggleBinoculars, toggleDrivingView, updateGame, walkHeightAt,
} from '../src/core.js';
import { TOWN_PLACES, residentsAt, shopOpen } from '../src/residents.js';
import { isValidTownSave, setTownPreset, townNow } from '../src/town-life.js';
import {
  BIKE_DOCK, DISCOVERIES, ISLAND_BENCH, NIGHT_STALL, PIER_BENCH,
  catchFish, snapPhoto,
} from '../src/town-activities.js';

const world = createWorldData();

function tick(g, seconds, input = {}) {
  for (let i = 0; i < Math.round(seconds / 0.05); i++) updateGame(g, input, 0.05, world);
}

test('Heron Isle is reachable by Mere Star, dry ashore, and prevents hull beaching', () => {
  const g = createTownGame();
  assert.equal(g.ghostActive, false);
  assert.equal(g.stage, 'town-life');
  assert.ok(!isValidSave(saveGame(g)), 'Town Life save never masquerades as a campaign save');
  assert.ok(isValidTownSave(saveGame(g)));

  // Walk onto Lantern Quay pier, board Mere Star, and sail to Heron Isle berth
  const quay = ALL_DOCKS[0];
  Object.assign(g.player, quay.board);
  assert.equal(interaction(g, world)?.type, 'boat-enter');
  assert.ok(interact(g, world));
  assert.ok(aboard(g));

  // Verify island shore prevents hull beaching
  assert.ok(boatBlocked({ x: ISLAND.x, z: ISLAND.z, yaw: 0 }));

  // Steer from open water onto Heron Isle berth (approaching east into the berth from x=20)
  Object.assign(g.boat, boatPoint(ISLAND_DOCK.berth, 4, -40), { yaw: ISLAND_DOCK.yaw + Math.PI, speed: 0, rudder: 0 });
  for (let i = 0; i < 800 && distance(g.boat, ISLAND_DOCK.berth) > 1.2; i++) {
    const b = g.boat, angle = Math.atan2(b.x - ISLAND_DOCK.berth.x, b.z - ISLAND_DOCK.berth.z) - b.yaw;
    const r = clamp(4 * Math.atan2(Math.sin(angle), Math.cos(angle)), -1, 1);
    tick(g, 0.05, { forward: 0.7, left: Math.max(0, r), right: Math.max(0, -r) });
    assert.ok(!boatBlocked(b));
  }
  assert.equal(mooringFor(g.boat)?.id, 'heron-isle');
  if (Math.abs(g.boat.speed) > 0.45) assert.equal(interact(g, world), false); // brake
  assert.ok(interact(g, world)); // moor and step ashore
  assert.equal(aboard(g), false);
  assert.equal(g.boat.moored, 'heron-isle');

  // Walk from jetty onto Heron Isle dry ground and inspect island discovery
  Object.assign(g.player, { x: ISLAND.x - 1.6, z: ISLAND.z + 1.8 });
  assert.equal(lakeBlocked(g.player), false);
  assert.equal(blocked(g.player, world), false);
  assert.ok(floorHeight(g) > 2.5);
  assert.equal(interaction(g, world)?.type, 'town-discovery');
  assert.ok(interact(g, world));
  assert.ok(g.life.finds.includes('island'));
});

test('town bicycles spawn across the map, pedal smoothly in strict 1P without 3P, and park cleanly', () => {
  const g = createTownGame();
  Object.assign(g.player, BIKE_DOCK);
  assert.equal(interaction(g, world)?.type, 'bike-enter');
  assert.ok(g.life.bikes.length >= 8, `expected bikes spread across map, got ${g.life.bikes.length}`);
  assert.ok(g.life.bikes.every(b => !blocked(b, world, 0.5, true)));
  assert.ok(interact(g, world));
  assert.ok(g.life.cycling);
  assert.ok(playerEye(g) > floorHeight(g) + 1.4);

  const start = { x: g.player.x, z: g.player.z };
  tick(g, 2.0, { forward: 1, sprint: true });
  assert.ok(distance(g.player, start) > 10);
  assert.ok(g.life.bike.speed > 5);

  assert.equal(drivingCamera(g, world), null);
  assert.equal(toggleDrivingView(g), false);
  assert.equal(drivingCamera(g, world), null);

  assert.equal(interaction(g, world)?.type, 'bike-exit');
  assert.ok(interact(g, world));
  assert.equal(g.life.cycling, false);
  assert.equal(blocked(g.player, world), false);
});

test('time-gated shops, cafe memory, Hana favor, pier sitting/fishing, discoveries, and photography work', () => {
  const g = createTownGame();
  setTownPreset(g, { hour: 8.2, season: 'summer', weather: 'sunny' });

  // Bakery open at 08:12 -> collect Warm Country Loaf
  Object.assign(g.player, TOWN_PLACES.bakery);
  assert.equal(shopOpen('bakery', townNow(g.life)), true);
  assert.equal(interaction(g, world)?.type, 'town-shop');
  assert.ok(interact(g, world));
  assert.ok(g.life.inventory.includes('Warm Country Loaf'));

  // Bakery closed at 15:10
  setTownPreset(g, { hour: 15.16 });
  assert.equal(shopOpen('bakery', townNow(g.life)), false);

  // Cafe remembers usual order on repeat visits
  setTownPreset(g, { hour: 10 });
  Object.assign(g.player, TOWN_PLACES.cafe);
  assert.ok(interact(g, world));
  assert.ok(g.life.usualOrder);
  const firstOrder = g.life.usualOrder;
  assert.ok(interact(g, world));
  assert.equal(g.life.usualOrder, firstOrder);
  assert.equal(g.life.visits.cafe, 2);

  // Deliver bread to Elder Hana -> flowers bloom outside Willow Lane
  const hana = residentsAt(townNow(g.life)).find(r => r.id === 'hana');
  assert.ok(hana);
  Object.assign(g.player, { x: hana.x, z: hana.z });
  const talkAct = interaction(g, world);
  assert.equal(talkAct?.type, 'town-talk');
  assert.ok(interact(g, world));
  assert.equal(g.life.helpedHana, true);
  assert.equal(g.life.helpedDay, g.life.day);

  // Pier sitting & fishing variants by time/weather
  Object.assign(g.player, PIER_BENCH);
  g.player.crouching = false;
  assert.equal(interaction(g, world)?.type, 'town-sit');
  assert.ok(interact(g, world));
  assert.ok(g.life.seatedAt);
  assert.ok(interact(g, world)); // stand
  assert.equal(g.life.seatedAt, null);

  Object.assign(g.player, ISLAND_BENCH);
  g.player.crouching = true;
  assert.equal(interaction(g, world)?.type, 'town-fish');
  assert.ok(interact(g, world));
  tick(g, 2.6);
  assert.equal(interaction(g, world)?.type, 'fish-reel');
  assert.ok(interact(g, world));
  assert.ok(g.life.fishCaught['Heron Isle Koi'] === 1);
  assert.equal(catchFish(g, { ...townNow(g.life), weather: 'rainy', hour: 12 }).species, 'Rainy Mirror Carp');
  assert.equal(catchFish(g, { ...townNow(g.life), season: 'winter', hour: 8 }).species, 'Winter Ice Smelt');

  // Night food stall opens after sunset
  setTownPreset(g, { hour: 19.5, festival: true });
  Object.assign(g.player, NIGHT_STALL);
  assert.equal(interaction(g, world)?.type, 'town-night-stall');
  assert.ok(interact(g, world));

  // Collect camp discovery -> Orin visits Ember Clearing Camp in late afternoon
  const campDisc = DISCOVERIES.find(d => d.id === 'camp');
  Object.assign(g.player, campDisc.point);
  assert.equal(interaction(g, world)?.type, 'town-discovery');
  assert.ok(interact(g, world));
  assert.ok(residentsAt(townNow({ ...g.life, minuteOfDay: 18 * 60 })).some(r => r.id === 'orin'));

  // Camera snapshot saves scenic photo
  toggleBinoculars(g);
  Object.assign(g.player, { x: 0, z: 310, yaw: 0, pitch: 0.04 });
  const shot = snapPhoto(g, townNow(g.life), world, () => true, () => true);
  assert.ok(shot.total >= 1 && g.life.photos.length >= 1);

  // Round-trip save restores Town Life progress
  const savedTown = saveGame(g);
  const restored = createTownGame(JSON.parse(JSON.stringify(savedTown)));
  assert.equal(restored.life.helpedHana, true);
  assert.equal(restored.life.usualOrder, firstOrder);
  assert.ok(restored.life.finds.includes('camp'));
});

test('six boat docks, Komorebi Yokocho market alley, Torii stall steps, and rural stairways are all walkable and clear', () => {
  assert.ok(BOAT_DOCKS.length >= 5 && ALL_DOCKS.length >= 6);
  const g = createTownGame();
  for (const dock of ALL_DOCKS) {
    assert.equal(blocked(dock.board, world), false, `${dock.id} board blocked`);
    assert.equal(boatBlocked(dock.berth), false, `${dock.id} berth blocked`);
    Object.assign(g.boat, dock.berth);
    assert.equal(mooringFor(g.boat)?.id, dock.id, `${dock.id} mooring failed`);
    Object.assign(g.player, dock.board);
    g.boat.moored = dock.id;
    g.driving = null;
    assert.equal(interaction(g, world)?.type, 'boat-enter', `${dock.id} board prompt`);
    assert.ok(interact(g, world), `${dock.id} board`);
    assert.ok(interact(g, world), `${dock.id} disembark`);
    assert.equal(blocked(boatPoint(dock, 0, 2.2), world), false, `${dock.id} shore exit blocked`);
  }

  // Walk Komorebi Yokocho alley -> Torii stalls -> Temple crest & Pine Cove -> Pine Cedar Shrine (including top-road descent)
  for (const path of [YOKOCHO_MARKET.paths.flat(), PINE_SHRINE.paths.flat(), PINE_SHRINE.topPath, CHAPEL_STAIRS]) {
    const walker = createTownGame();
    Object.assign(walker.player, path[0]);
    for (const p of path.slice(1)) {
      let n = 0;
      while (distance(walker.player, p) > 0.04 && n++ < 2200) {
        walker.player.yaw = Math.atan2(walker.player.x - p.x, walker.player.z - p.z);
        tick(walker, 0.05, { forward: Math.min(1, distance(walker.player, p) / 0.16) });
      }
      assert.ok(n < 2200, `stair walk blocked at ${JSON.stringify(p)}`);
    }
  }
  for (const s of YOKOCHO_MARKET.shops) assert.equal(blocked(s, world), true, `${s.name} shop must be solid`);
  for (const st of YOKOCHO_MARKET.stalls) assert.equal(blocked(st, world), true, `${st.name} stall must be solid`);
  assert.ok(walkHeightAt(YOKOCHO_MARKET.templeTop.x, YOKOCHO_MARKET.templeTop.z) > 50);
  assert.ok(walkHeightAt(PINE_SHRINE.sanctuary.x, PINE_SHRINE.sanctuary.z) > 30);
  assert.ok(RURAL_SITES.length >= 25);
});

test('High School, East Waterfall, Sakura House, and lakeside promenade are traversable without glitches', () => {
  const walkSeg = (walker, pts) => {
    for (const p of pts) {
      let n = 0;
      while (distance(walker.player, p) > 0.08 && n++ < 2200) {
        walker.player.yaw = Math.atan2(walker.player.x - p.x, walker.player.z - p.z);
        tick(walker, 0.05, { forward: Math.min(1, distance(walker.player, p) / 0.16) });
      }
      assert.ok(n < 2200, `walk blocked near (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
    }
  };
  // 1) Stillwater High School: coastal road walkways across yellow sand -> Grand Steps -> Genkan -> classrooms -> rooftop -> gym
  const walker = createTownGame();
  const hs = HIGH_SCHOOL;
  const frontBuildings = BUILDINGS.filter(b => {
    const a = Math.atan2(b.z / 0.95, b.x);
    return a > -1.52 && a < -0.96 && b.tier === 0;
  });
  assert.equal(frontBuildings.length, 0, 'no houses should block the lake view in front of High School');
  for (const wk of hs.roadWalkways) {
    const wWalker = createTownGame();
    Object.assign(wWalker.player, wk[0]);
    walkSeg(wWalker, [...wk.slice(1), ...hs.entryPath.slice(2)]);
  }
  // Lateral passage along the coastal beach walkway right past High School must remain completely unobstructed
  const passWalker = createTownGame();
  Object.assign(passWalker.player, hs.roadWalkways[0][4]);
  walkSeg(passWalker, [hs.world(0, 32.0), hs.roadWalkways[1][4]]);
  Object.assign(walker.player, hs.entryPath[0]);
  walkSeg(walker, [
    ...hs.entryPath.slice(1),
    hs.world(0, -2.2), hs.world(0, -7.6),
    hs.world(-16, -7.6), hs.world(-16, -15.8), hs.world(-16, -7.6),
    hs.world(0, -7.6), hs.world(0, -15.8), hs.world(0, -7.6),
    hs.world(16, -7.6), hs.world(16, -15.8), hs.world(16, -7.6),
    hs.world(0, -7.6), hs.world(0, 3.0),
    hs.world(25.4, -1.0), hs.stair.a, hs.stair.b, hs.world(25.4, -25.0), hs.world(16.0, -25.4),
  ]);
  assert.equal(blocked(hs.world(-5.6, -2.2), world), true, 'getabako shoe rack must be solid');
  assert.ok(Math.abs(floorHeight(walker) - hs.rooftopDeck.y) < 0.05, 'school rooftop height mismatch');
  walkSeg(walker, [hs.world(25.4, -25.0), hs.stair.b, hs.stair.a, hs.world(25.4, -2.0), hs.world(31.0, -2.0), hs.world(36.0, -7.0)]);
  // 2) East Stream + dry road culverts + promenade bridge + 2-tier stepped waterfall + Sakura House + curved stream bridge
  assert.ok(EAST_STREAM.points.every((p, i) => !i || p.y < EAST_STREAM.points[i - 1].y), 'east stream must fall monotonically');
  for (const s of [150, 90, 32]) {
    const roadPt = EAST_STREAM.points.find(p => p.s === s);
    assert.ok(roadPt && walkHeightAt(roadPt.x, roadPt.z) - roadPt.y > 2.4, `east stream water at s=${s} must stay >2.4m under road surface`);
  }
  const pb = EAST_STREAM.promBridge, pbc = Math.cos(pb.yaw), pbs = Math.sin(pb.yaw);
  const pbWalk = createTownGame();
  Object.assign(pbWalk.player, { x: pb.x - pbs * 5.0, z: pb.z - pbc * 5.0 });
  walkSeg(pbWalk, [{ x: pb.x, z: pb.z }, { x: pb.x + pbs * 5.0, z: pb.z + pbc * 5.0 }]);
  assert.ok(walkHeightAt(pb.x, pb.z) > 8.75, 'promenade footbridge must arch cleanly over stream mouth');
  const wWalker = createTownGame();
  const fl = EAST_STREAM.waterfall.flights;
  Object.assign(wWalker.player, fl[0].a);
  walkSeg(wWalker, [fl[0].b, fl[1].b]);
  assert.ok(walkHeightAt(fl[1].b.x, fl[1].b.z) > 55);
  const sWalker = createTownGame();
  const sh = SAKURA_HOUSE;
  const eb = sh.bridge, ebc = Math.cos(eb.yaw), ebs = Math.sin(eb.yaw);
  Object.assign(sWalker.player, sh.stepPath[0]);
  walkSeg(sWalker, [
    sh.stepPath[1], sh.stepPath[2], sh.world(0, 3.6), sh.world(0, 0),
    sh.world(0, 3.6), sh.world(0, 6.2), sh.world(0, 3.6), sh.stepPath[3],
    { x: eb.x + ebs * 5.2, z: eb.z + ebc * 5.2 },
    { x: eb.x, z: eb.z },
    { x: eb.x - ebs * 5.2, z: eb.z - ebc * 5.2 },
    sh.stepPath[5],
  ]);
  // 3) Promenade remains level around Stillwater Lake (outside Lantern Quay dock basin, with smooth arched bridge over East Stream)
  for (let i = 0; i < PROMENADE.length; i++) {
    const p = PROMENADE[i], a = Math.atan2(p.z / 0.95, p.x);
    if (a >= 1.44 && a <= 1.74) continue;
    const h = walkHeightAt(p.x, p.z);
    const maxH = (a >= 0.39 && a <= 0.43) ? 9.0 : 8.4;
    assert.ok(h > 7.4 && h < maxH, `unexpected promenade drop/slant at idx ${i} (a=${a.toFixed(2)}): ${h}`);
  }
});

test('East Town canal stairs descend to the water without opening a crossing, and the shrine gate is walkable', () => {
  const { bankSteps, level, riverY, shrineGate } = EAST_HIGHLANDS;
  for (const { x, z, side, run } of bankSteps) {
    let last = level;
    for (let i = 9; i >= 0; i--) {
      const p = { x, z: z + side * (i + .5) * run / 9 };
      const y = walkHeightAt(p.x, p.z);
      assert.equal(blocked(p, world), false, `stair access at ${x}`);
      assert.ok(y <= last && last - y < .22, `uneven stair at ${x}`);
      last = y;
    }
    assert.ok(last > riverY && last < riverY + .35);
    assert.equal(blocked({ x, z: z - side * .5 }, world), true);
  }
  for (let dz = -6; dz <= 6; dz += .25) {
    assert.equal(blocked({ x: shrineGate.x, z: shrineGate.z + dz }, world), false);
  }
  assert.ok(walkHeightAt(shrineGate.x, shrineGate.z) > level);
  assert.equal(blocked({ x: shrineGate.x + 5, z: shrineGate.z }, world), true);
});

test('East Highlands township, Kyoto houses, 4 river bridges, fishing decks, farmland biking, and sacred forest shrines work cleanly', () => {
  const eh = EAST_HIGHLANDS;
  const walkSeg = (walker, pts) => {
    for (const p of pts) {
      let n = 0;
      while (distance(walker.player, p) > 0.10 && n++ < 2600) {
        walker.player.yaw = Math.atan2(walker.player.x - p.x, walker.player.z - p.z);
        tick(walker, 0.05, { forward: Math.min(1, distance(walker.player, p) / 0.16) });
      }
      assert.ok(n < 2600, `highland walk blocked near (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
    }
  };
  // 1) Climb East Highland Pass into Kyoto and cross all four spans.
  const walker = createTownGame();
  Object.assign(walker.player, eh.passRoad[0]);
  walkSeg(walker, eh.passRoad.slice(1));
  for(const side of [-1,1])for(let x=530;x<590;x+=4){
    const z=152+side*4;
    assert.ok(Math.abs(walkHeightAt(x,z)-walkHeightAt(x,152))<.1,'both lanes stay level across the climb');
    assert.equal(blocked({x,z},world),false);
    assert.equal(blocked({x,z:152+side*eh.verge},world),true);
  }
  for (const b of eh.allBridges) {
    if (b === eh.vistaBridge) {
      walkSeg(walker, [{ x: 985, z: 148 }, { x: b.x, z: 130 }]);
    }
    const near = b === eh.vistaBridge ? 130 : 152, far = b === eh.vistaBridge ? 192 : 212;
    walkSeg(walker, [
      { x: b.x, z: near }, { x: b.x, z: b.z - b.len / 2 }, { x: b.x, z: b.z },
      { x: b.x, z: b.z + b.len / 2 }, { x: b.x, z: far }, { x: b.x, z: b.z }, { x: b.x, z: near },
    ]);
    assert.ok(walkHeightAt(b.x, b.z) > eh.level + 1.0, `${b.name} center must arch above street level`);
    assert.equal(blocked({ x: b.x + b.width / 2 - 0.14, z: b.z }, world), true, `${b.name} rail must block edge`);
  }
  assert.equal(blocked({ x: 730, z: 181 }, world), true, 'highland river water must be blocked on foot');

  // 2) Walk onto all 3 fishing decks and verify fish prompt works (collecting highland discovery if present)
  for (const dk of eh.fishingDecks) {
    Object.assign(walker.player, { x: dk.x, z: dk.bankZ });
    walkSeg(walker, [{ x: dk.x, z: dk.z }]);
    let act = interaction(walker, world);
    if (act?.type === 'town-discovery') {
      assert.ok(interact(walker, world));
      act = interaction(walker, world);
    }
    assert.equal(act?.type, 'town-fish', `${dk.name} should allow fishing`);
  }

  // 3) Farmland biking road stays smoothly paved & clear for cycling across golden rice paddies
  const cyclist = createTownGame();
  Object.assign(cyclist.player, { x: 640, z: 316, yaw: -Math.PI / 2 });
  cyclist.life.cycling = true;
  Object.assign(cyclist.life.bike, { x: 640, z: 316, yaw: -Math.PI / 2, speed: 0 });
  tick(cyclist, 22, { forward: 1, sprint: 1 });
  assert.ok(cyclist.player.x > 840, `highland farmland bike stalled at x=${cyclist.player.x.toFixed(1)}`);
  assert.ok(roadGrade(795, 316).distance < 1.0);

  // 4) Dense North Forest paths reach all 3 Ancient Shimenawa Shrines
  assert.ok(eh.forestTrees.length >= 400);
  const fWalker = createTownGame();
  Object.assign(fWalker.player, eh.forestPaths[0][0]);
  for (const fp of eh.forestPaths) walkSeg(fWalker, fp.slice(1));
});

test('streams and courtyard pond block player foot and bike entry while keeping bridges and road culverts passable', () => {
  // 1) East Stream gorge/cascade & Highmere Castle stream/pond are blocked on foot and bike
  for (const s of [180, 136, 72, 20, 3]) {
    const p = shorePoint(0.410, s);
    assert.equal(blocked(p, world), true, `east stream water at s=${s} must block player`);
  }
  for (const idx of [5, 10, 15, 21, 25]) {
    assert.equal(blocked(RIDGE_CASTLE.stream[idx], world), true, `west castle stream[${idx}] must block player`);
  }
  assert.equal(blocked({ x: RIDGE_CASTLE.pond.x, z: RIDGE_CASTLE.pond.z - 4.2 }, world), true, 'castle pond north basin must block player');
  assert.equal(blocked({ x: RIDGE_CASTLE.pond.x, z: RIDGE_CASTLE.pond.z + 4.2 }, world), true, 'castle pond south basin must block player');

  // Cycling toward East Stream at s=20 stops cleanly on bank without entering water
  const bankStart = shorePoint(0.360, 20);
  const waterTarget = shorePoint(0.410, 20);
  const biker = createTownGame();
  const yaw = Math.atan2(bankStart.x - waterTarget.x, bankStart.z - waterTarget.z);
  Object.assign(biker.player, { ...bankStart, yaw });
  biker.life.cycling = true;
  Object.assign(biker.life.bike, { ...bankStart, yaw, speed: 0 });
  tick(biker, 4, { forward: 1, sprint: 1 });
  assert.equal(lakeBlocked(biker.player, 0.34), false, 'bike must stop cleanly outside east stream water');
  assert.ok(distance(biker.player, waterTarget) > 3.5, 'bike must not enter east stream channel');

  // 2) Bridges, road culverts, promenade culverts, and underground courtyard culvert remain passable
  for (const b of EAST_STREAM.gorgeBridges) assert.equal(blocked(b, world), false, `gorge bridge s=${b.s} must stay passable`);
  assert.equal(blocked(EAST_STREAM.bridge, world), false, 'east footbridge must stay passable');
  assert.equal(blocked(EAST_STREAM.promBridge, world), false, 'promenade bridge must stay passable');
  assert.equal(blocked(RIDGE_CASTLE.streamBridge, world), false, 'west stream bridge must stay passable');
  assert.equal(blocked(RIDGE_CASTLE.pond, world), false, 'castle courtyard arched pond bridge must stay passable');
  assert.equal(blocked({ x: RIDGE_CASTLE.x - 12.6, z: RIDGE_CASTLE.z + 18.0 }, world), false, 'courtyard ground over underground culvert must stay passable');
  for (const idx of [14, 19, 24, 27]) {
    assert.equal(blocked(RIDGE_CASTLE.stream[idx], world), false, `west stream culvert[${idx}] must stay passable`);
  }
  for (const pt of SAKURA_HOUSE.courtyardSteps) {
    assert.equal(blocked(pt, world), false, 'Sakura House courtyard steps must stay dry and passable');
  }
});

test('High School valley bypass, waterfall gorge stairways without lamps, and Miyanoshita Kiri Station stairs work cleanly', () => {
  const walkSeg = (walker, pts) => {
    for (const p of pts) {
      let n = 0;
      while (distance(walker.player, p) > 0.1 && n++ < 2200) {
        walker.player.yaw = Math.atan2(walker.player.x - p.x, walker.player.z - p.z);
        tick(walker, 0.05, { forward: Math.min(1, distance(walker.player, p) / 0.16) });
      }
      assert.ok(n < 2200, `walk blocked near (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
    }
  };
  // 1) RING_ROAD bypasses High School valley via upper road cleanly (no road blocking park entrance)
  assert.ok(roadGrade(HIGH_SCHOOL.entryPath[0].x, HIGH_SCHOOL.entryPath[0].z).distance > 12, 'valley below High School has no road');
  assert.ok(RING_ROAD.some(p => Math.atan2(p.z / 0.95, p.x) > -1.24 && Math.atan2(p.z / 0.95, p.x) < -1.12 && walkHeightAt(p.x, p.z) > 20), 'RING_ROAD routes onto upper road');

  // 2) Gorge waterfall stairs stay clear of streetlamps and are walkable end-to-end
  for (const fl of [...EAST_STREAM.waterfall.flights, ...EAST_STREAM.gorgeFlights]) {
    assert.ok(world.streetLamps.every(l => distance(l, fl.a) > 4 && distance(l, fl.b) > 4), 'no streetlamp inside waterfall stairs');
    const w = createTownGame();
    Object.assign(w.player, fl.a);
    walkSeg(w, [fl.b]);
  }

  // 3) Kiri Station crossing -> entrance stairs -> raised platform -> walk-through concourse -> town street works cleanly
  const st = EAST_HIGHLANDS.station;
  const stWalk = createTownGame();
  Object.assign(stWalk.player, { x: 845, z: 244 });
  walkSeg(stWalk, [{ x: 845, z: 237 }, { x: 845, z: st.stairs.z1 }, { x: 845, z: st.northPlat.z }, { x: 828, z: st.northPlat.z }]);
  assert.ok(Math.abs(floorHeight(stWalk) - st.northPlat.y) < 0.06, 'station platform elevation matches deck');
  walkSeg(stWalk, [{ x: 845, z: st.northPlat.z }, { x: 845, z: st.northStairs.z0 }, { x: 845, z: 215 }]);

  // Cars must physically drive across all gorge bridges, passRoad climb, Kiri River bridges, and farmCrossRoad
  const driveTest = createTownGame();
  const car = driveTest.cars[0];
  const driveRoute = (wps) => {
    Object.assign(car, { x: wps[0].x, z: wps[0].z, speed: 0, yaw: Math.atan2(-(wps[1].x - wps[0].x), -(wps[1].z - wps[0].z)) });
    Object.assign(driveTest.player, carPoint(car, -1.85, 0));
    if (!driveTest.driving) assert.ok(enterCar(driveTest, car, world));
    for (let i = 1; i < wps.length; i++) {
      for (let s = 0; s < 360; s++) {
        if (Math.hypot(wps[i].x - car.x, wps[i].z - car.z) < 2.2) break;
        car.yaw = Math.atan2(-(wps[i].x - car.x), -(wps[i].z - car.z));
        updateGame(driveTest, { forward: 1 }, 1 / 60, world);
      }
    }
    assert.ok(Math.hypot(car.x - wps.at(-1).x, car.z - wps.at(-1).z) < 3, `failed to reach end of bridge route at (${wps.at(-1).x},${wps.at(-1).z})`);
  };
  driveRoute(TERRACE_ROADS[0].slice(12, 23).reverse());
  driveRoute(TERRACE_ROADS[1].slice(12, 22).reverse());
  driveRoute([...TERRACE_ROADS[2].slice(14, 22).reverse(), ...EAST_HIGHLANDS.passRoad.slice(0, 4)]);
  driveRoute([{ x: 640, z: 152 }, { x: 640, z: 212 }]);
  driveRoute([{ x: 765, z: 152 }, { x: 765, z: 212 }]);
  driveRoute([{ x: 925, z: 148 }, { x: 925, z: 210 }]);
  driveRoute([{ x: 795, z: 212 }, { x: 795, z: 316 }]);
});
