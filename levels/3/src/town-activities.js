import { BOUNDARY, BUILDINGS, EAST_HIGHLANDS, FIRE, FOREST_PATH, GRID_ROAD, HIDDEN_HOUSE, HILL_ROADS, ISLAND, LANTERN_MARKET,
  LIGHTHOUSE, PINE_SHRINE, RIDGE_CASTLE, RING_ROAD, ROADS, SHRINE, SHRINE_SCROLL, SPAWN, TERRACE_ROADS,
  WATER_LEVEL, YOKOCHO_MARKET, clamp, distance, heightAt, localPoint, roadGrade, shoreDistance, shorePoint } from './geography.js';
import { ALL_DOCKS, aboard, boatPoint, dockFloor } from './boat.js';
import { SHOPS, TOWN_PLACES, residentsAt, shopOpen, townFixtureBlocked } from './residents.js';
import { FESTIVAL_SITE, festivalEvening } from './town-ambience.js';

export const TOWN_BIKE_COUNT = 16;
const BIKE_COLORS = [0x2c6869, 0x8f4038, 0x4b6a48, 0x3b5370, 0x9b7a3d, 0x6b4c63];

export const BOATHOUSE = {
  ...shorePoint(1.703, 18.8),
  yaw: Math.atan2(-shorePoint(1.703, 18.8).x, -shorePoint(1.703, 18.8).z),
  name: 'Lantern Quay Boathouse',
};

export const BIKE_DOCK = shorePoint(1.724, 13.5);
const BIKE_DOCK_AHEAD = shorePoint(1.704, 13.5);
const BIKE_DOCK_YAW = Math.atan2(BIKE_DOCK.x - BIKE_DOCK_AHEAD.x, BIKE_DOCK.z - BIKE_DOCK_AHEAD.z);

export const PIER_BENCH = {
  ...boatPoint(ALL_DOCKS[0], -ALL_DOCKS[0].side * 0.85, -ALL_DOCKS[0].length + 0.15),
  yaw: ALL_DOCKS[0].yaw,
  name: 'Lantern Pier Edge',
};

export const ISLAND_BENCH = {
  x: ISLAND.x + 3.2,
  z: ISLAND.z - 3.0,
  yaw: Math.atan2(ISLAND.x + 3.2, ISLAND.z - 3.0),
  name: 'Heron Isle Overlook',
};

export const NIGHT_STALL = {
  ...shorePoint((LANTERN_MARKET.from + LANTERN_MARKET.to) * 0.5, 13.8),
  name: 'Moonlight Yatai Stall',
};

export const DISCOVERIES = [
  {
    id: 'abandoned',
    title: '17 Willow Lane',
    photoTitle: 'Photograph I — The Sato Porch (1984)',
    point: localPoint(HIDDEN_HOUSE, 0, 0),
    range: 4.5,
    story: 'Dust motes float over a worn tatami parlor. On the low table rests a faded print of two parents and two young children standing beside a wooden skiff on Stillwater Lake.',
  },
  {
    id: 'waterfall',
    title: 'Highmere Cascade',
    photoTitle: 'Photograph II — Summer Below the Arch (1989)',
    point: RIDGE_CASTLE.stream[5],
    range: 14,
    story: 'Cold mountain water tumbles beneath the stone bridge. Tucked in a waterproof tin beside a mossy boulder is a snapshot of the Sato children wading in the spray.',
  },
  {
    id: 'cave',
    title: 'Sea Glass Grotto',
    photoTitle: 'Photograph III — Lanterns in the Tide Cave (1993)',
    point: TOWN_PLACES.cave,
    range: 5.5,
    story: 'Smoothed shards of amber and cobalt sea glass glint beside a blackened brass storm lamp. Handwritten on the back: "Wait here until the squall passes."',
  },
  {
    id: 'tunnel',
    title: 'Porters’ Passage',
    photoTitle: 'Photograph IV — Last Freight Through Stillwater (1998)',
    point: TOWN_PLACES.tunnel,
    range: 5.5,
    story: 'Inside the brick archway rests an old station logbook and a brass ticket punch, along with a black-and-white photo of the single-car shuttle dusted in winter snow.',
  },
  {
    id: 'rooftop',
    title: 'Highmere Roof Gallery',
    photoTitle: 'Photograph V — Lanterns Seen from Above (2002)',
    point: TOWN_PLACES.rooftop,
    range: 6.5,
    story: 'From the high stone gallery, the entire south shore sparkles across the basin. Wedged into a mortar crevice is a festival night postcard addressed simply to "Hana."',
  },
  {
    id: 'observatory',
    title: 'Highmere Lookout Turret',
    photoTitle: 'Photograph VI — Star Chart Over the Ridge (2006)',
    point: RIDGE_CASTLE.lookout,
    range: 5.5,
    story: 'A brass star wheel and penciled meteor notes sit atop the parapet, wrapped around a crisp photograph of the Milky Way mirroring Stillwater Lake.',
  },
  {
    id: 'shrine',
    title: 'Willow Shrine Inscription',
    photoTitle: 'Photograph VII — Carved Torii Dedication (2011)',
    point: SHRINE_SCROLL,
    range: 4.5,
    story: 'Behind the guardian stone, older calligraphy reads: "Built by the Sato and Takahashi families for safe crossings in every season."',
  },
  {
    id: 'camp',
    title: 'Ember Clearing Camp',
    photoTitle: 'Photograph VIII — Sketchbook by Cold Ashes (Present)',
    point: TOWN_PLACES.camp,
    range: 5.5,
    story: 'An easel cloth, charcoal sticks, and a modern travel notebook trace the exact locations of the old Sato family photographs around the lake.',
  },
  {
    id: 'island',
    title: 'Heron Isle',
    photoTitle: 'Photograph IX — Morning Crossing to Heron Isle',
    point: { x: ISLAND.x - 1.6, z: ISLAND.z + 1.8 },
    range: 4.0,
    story: 'Inside the island stone lantern lies the final snapshot: Elder Hana as a young woman waving from the bow of a cedar boat, returning home across calm water.',
  },
  {
    id: 'highland-torii',
    title: 'Sacred Highland River Gate',
    photoTitle: 'Photograph X — Lanterns Beneath the East Torii',
    point: EAST_HIGHLANDS.fishingDecks[2],
    range: 8.5,
    story: 'A crimson Torii stands out in the misty east river basin surrounded by floating paper lanterns and forested peaks.',
  },
  {
    id: 'ancient-cedar',
    title: 'Ancient Goshinboku Shrine',
    photoTitle: 'Photograph XI — Shimenawa in the Deep Woods',
    point: EAST_HIGHLANDS.forestShrines[1],
    range: 7.5,
    story: 'Mossy stone steps lead beneath a towering sacred cedar bound with braided shimenawa straw rope and crisp white shide.',
  },
];

export const PHOTO_SUBJECTS = [
  { id: 'market', name: 'Lantern Quay Market', point: LANTERN_MARKET, maxDist: 165, check: () => true },
  { id: 'yokocho', name: 'Komorebi Yokocho & Torii', point: YOKOCHO_MARKET.marketEntry, maxDist: 185, check: () => true },
  { id: 'pineshrine', name: 'Pine Cedar Shrine', point: PINE_SHRINE.sanctuary, maxDist: 160, check: () => true },
  { id: 'castle', name: 'Highmere Castle', point: RIDGE_CASTLE, maxDist: 280, check: () => true },
  { id: 'shrine', name: 'Willow Shrine', point: SHRINE, maxDist: 160, check: () => true },
  { id: 'island', name: 'Heron Isle', point: ISLAND, maxDist: 190, check: () => true },
  { id: 'kyotobridges', name: 'Kyoto Highland River & Bridges', point: EAST_HIGHLANDS.bridges[1], maxDist: 240, check: () => true },
  { id: 'farmlands', name: 'Kiri Golden Rice Paddies', point: { x: 795, z: 316 }, maxDist: 260, check: () => true },
  { id: 'rivertorii', name: 'Sacred River Torii', point: EAST_HIGHLANDS.riverTorii, maxDist: 260, check: () => true },
  { id: 'bicycle', name: 'Lakeside Bicycle', point: BIKE_DOCK, maxDist: 140, check: () => true },
  { id: 'ducks', name: 'Lake Duck Family', point: shorePoint(1.81, -13), maxDist: 95, check: () => true },
  { id: 'sunset', name: 'Golden Hour Reflection', point: { x: 0, z: 0 }, maxDist: 650, check: (now) => now.dusk > 0.25 },
  { id: 'fireworks', name: 'Festival Fireworks', point: FESTIVAL_SITE, maxDist: 450, check: (now) => festivalEvening(now) },
];

export const SHOP_MENUS = {
  bakery: {
    name: 'First Light Bakery',
    openHours: [6, 15],
    items: (now) => now.hour < 10
      ? ['Warm Country Loaf', 'Fresh Melonpan', 'Wildflower Seed Roll']
      : ['Cinnamon Twist', 'Apple Jam Bun', 'Wildflower Seed Roll'],
  },
  cafe: {
    name: 'Reed & Saucer Café',
    openHours: [7, 18],
    items: () => ['Pour-Over Coffee', 'Matcha Latte', 'Honey Citron Tea'],
  },
  ramen: {
    name: 'Steam Window Ramen',
    openHours: [11, 22],
    items: (now) => now.hour >= 18
      ? ['Late-Night Yuzu Ramen', 'Charcoal Skewers', 'Rich Miso Bowl']
      : ['Lake Salt Ramen', 'Miso Broth Bowl', 'Pan-Fried Gyoza'],
  },
  bookstore: {
    name: 'Quay Bookshop',
    openHours: [9, 19],
    items: () => ['Stillwater Almanac', 'Old Rail Postcard', 'Shorebird Field Guide'],
  },
};

export function createTownBike(x = BIKE_DOCK.x, z = BIKE_DOCK.z, yaw = BIKE_DOCK_YAW,
  color = BIKE_COLORS[0], id = 'bike-0') {
  return { id, x, z, yaw, color, speed: 0, steer: 0, wheelSpin: 0 };
}

export function ensureTownBikes(life, world = null, blockedFn = null, random = Math.random) {
  if (!life) return [];
  if (!Array.isArray(life.bikes)) life.bikes = [];
  if (!life.bikes.length) life.bikes.push(createTownBike());
  if (world && blockedFn && !life.bikesSeeded && life.bikes.length < TOWN_BIKE_COUNT) {
    for (const sp of EAST_HIGHLANDS.bikeSpawns) {
      if (life.bikes.length >= TOWN_BIKE_COUNT) break;
      if (!blockedFn(sp, world, 0.72, true)) {
        const idx = life.bikes.length;
        life.bikes.push(createTownBike(sp.x, sp.z, sp.yaw, BIKE_COLORS[idx % BIKE_COLORS.length], `bike-${idx}`));
      }
    }
    const candidates = [];
    for (const path of [RING_ROAD, ...TERRACE_ROADS, ...HILL_ROADS, FOREST_PATH, GRID_ROAD]) {
      for (let i = 1; i < path.length; i += 2) {
        const a = path[i - 1], b = path[i], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
        const side = (random() < 0.5 ? 1 : -1) * (2.6 + random() * 1.4);
        const px = b.x + (dz / len) * side, pz = b.z - (dx / len) * side;
        candidates.push({ x: px, z: pz, yaw: Math.atan2(-dx, -dz) + (random() - 0.5) * 0.5 });
      }
    }
    for (let i = 0; i < 36; i++) {
      const a = (i + random() * 0.85) / 36 * Math.PI * 2;
      const off = 10.0 + random() * 4.2;
      const p = shorePoint(a, off), q = shorePoint(a - 0.02, off);
      candidates.push({ x: p.x, z: p.z, yaw: Math.atan2(p.x - q.x, p.z - q.z) + (random() < 0.5 ? 0 : Math.PI) });
    }
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    for (const minSep of [95, 50]) {
      for (const c of candidates) {
        if (life.bikes.length >= TOWN_BIKE_COUNT) break;
        if (!EAST_HIGHLANDS.inBounds(c.x, c.z, 12)) continue;
        if (shoreDistance(c.x, c.z) <= 6.5 || dockFloor(c.x, c.z) !== null) continue;
        if (distance(c, SPAWN) < 9 || distance(c, BOATHOUSE) < 8) continue;
        if (BUILDINGS.some(b => distance(c, b) < 8.5)) continue;
        if (DISCOVERIES.some(d => distance(c, d.point) < 7)) continue;
        if (life.bikes.some(b => distance(c, b) < minSep)) continue;
        if (Math.abs(heightAt(c.x + 1, c.z) - heightAt(c.x - 1, c.z)) > 0.75) continue;
        if (Math.abs(heightAt(c.x, c.z + 1) - heightAt(c.x, c.z - 1)) > 0.75) continue;
        if (blockedFn(c, world, 0.72, true) || townFixtureBlocked(c, 0.72)) continue;
        const idx = life.bikes.length;
        life.bikes.push(createTownBike(c.x, c.z, c.yaw, BIKE_COLORS[idx % BIKE_COLORS.length], `bike-${idx}`));
      }
    }
    life.bikesSeeded = true;
  }
  if (!life.bike || !life.bikes.includes(life.bike)) life.bike = life.bikes[0];
  return life.bikes;
}

export function ensureTownBike(life, world = null, blockedFn = null, random = Math.random) {
  if (!life) return null;
  ensureTownBikes(life, world, blockedFn, random);
  return life.bike;
}

export function driveTownBike(game, input, dt, world, blockedFn) {
  const life = game?.life;
  if (!life?.cycling) return;
  const bike = ensureTownBike(life), p = game.player;
  const f = clamp(input.forward || 0, 0, 1) - clamp(input.backward || 0, 0, 1);
  const steerIn = clamp(input.left || 0, 0, 1) - clamp(input.right || 0, 0, 1);
  const roadDist = roadGrade(bike.x, bike.z).distance;
  const shore = shoreDistance(bike.x, bike.z);
  const onPaved = roadDist < 5.2 || (shore > 6.5 && shore < 15.5);
  const topSpeed = input.sprint ? (onPaved ? 12.2 : 8.5) : (onPaved ? 9.2 : 6.4);
  const target = input.brake || game.binoculars ? 0 : f * (f < 0 ? 3.2 : topSpeed);
  const accel = target === 0 ? 6.5 : f * bike.speed < 0 ? 11 : 6.2;
  bike.speed += clamp(target - bike.speed, -accel * dt, accel * dt);
  bike.steer += clamp(steerIn - bike.steer, -5 * dt, 5 * dt);
  const steps = Math.max(1, Math.ceil(Math.abs(bike.speed) * dt / 0.18));
  let travelled = 0;
  for (let i = 0; i < steps && Math.abs(bike.speed) > 0.005; i++) {
    const ds = bike.speed * dt / steps;
    const turn = bike.steer * Math.sign(ds) * Math.min(1, Math.abs(bike.speed) / 2.5) * 1.45 * dt / steps;
    const yaw = bike.yaw + turn;
    const next = { x: bike.x - Math.sin(yaw) * ds, z: bike.z - Math.cos(yaw) * ds, yaw };
    if (blockedFn(next, world, 0.42, true)) {
      bike.speed = 0;
      break;
    }
    travelled += Math.abs(ds);
    Object.assign(bike, next);
    p.yaw += turn;
  }
  bike.wheelSpin = (bike.wheelSpin + travelled / 0.34) % (Math.PI * 2);
  Object.assign(p, { x: bike.x, z: bike.z, towerY: null, crouching: false, sprinting: false, moving: travelled > 0.001 });
  p.stamina = clamp(p.stamina + dt * 15, 0, 100);
  game.driven += travelled;
}

export function catchFish(game, now, atIsland = false) {
  const life = game.life;
  let species = 'Sunny Lake Perch';
  let weight = '0.4 kg';
  let note = 'Bright bronze scales glinting in clear water.';
  if (atIsland) {
    species = 'Heron Isle Koi';
    weight = '2.4 kg';
    note = 'A slow, scarlet-and-cream carp circling the island pilings.';
  } else if (now.season === 'winter' || now.weather === 'snowy') {
    species = now.hour < 10 ? 'Winter Ice Smelt' : 'Frostback Char';
    weight = now.hour < 10 ? '0.2 kg' : '1.3 kg';
    note = 'Cold-water catch rising beneath the drifting ice floes.';
  } else if (now.weather === 'rainy') {
    species = now.hour >= 16 ? 'Silver Whisker Catfish' : 'Rainy Mirror Carp';
    weight = '1.9 kg';
    note = 'Drawn to the surface by raindrops dimpling Stillwater Lake.';
  } else if (now.dusk > 0.32) {
    species = 'Golden Sunset Bream';
    weight = '0.9 kg';
    note = 'Amber flanks catching the late sun along the pier.';
  } else if (now.hour < 9.5) {
    species = 'Dawn Mist Trout';
    weight = '1.1 kg';
    note = 'Sleek silver trout leaping through early morning mist.';
  } else if (now.hour >= 20 || now.hour < 5) {
    species = 'Starlight Lake Eel';
    weight = '1.4 kg';
    note = 'Quiet nocturnal catch sliding through moonlit reeds.';
  }
  life.fishCaught[species] = (life.fishCaught[species] || 0) + 1;
  return { species, weight, note, count: life.fishCaught[species] };
}

export function talkToResident(game, resident, now) {
  const life = game.life;
  life.visits[resident.id] = (life.visits[resident.id] || 0) + 1;
  const count = life.visits[resident.id];
  const familiar = count >= 2;
  const wet = now.weather === 'rainy';
  const snowy = now.weather === 'snowy' || now.season === 'winter';
  const festivalSoon = now.festival && now.hour >= 15;

  if (resident.id === 'hana') {
    const hasGift = life.inventory.some(i => i === 'Warm Country Loaf' || i === 'Wildflower Seed Roll');
    if (!life.helpedHana && hasGift) {
      const idx = life.inventory.findIndex(i => i === 'Warm Country Loaf' || i === 'Wildflower Seed Roll');
      life.inventory.splice(idx, 1);
      life.helpedHana = true;
      life.helpedDay = now.day;
      return `Hana smiles warmly: "You brought fresh bread all the way from First Light Bakery? Bless you — watch Willow Lane bloom tomorrow."`;
    }
    if (!life.helpedHana) {
      return wet
        ? `Hana rubs her knees: "Ugh, this lake rain goes straight to my bones! If you're passing First Light Bakery before 3 PM, could you bring me a warm loaf or seed roll?"`
        : `Hana waves slowly: "Good ${now.hour < 12 ? 'morning' : 'day'}! My legs are stiff today — if you visit First Light Bakery, a Warm Country Loaf would mean the world."`;
    }
    return `Hana beams beside the window boxes: "See how the flowers took to the soil since you helped? Stillwater remembers kindness."`;
  }

  if (resident.id === 'ines') {
    if (life.usualOrder && shopOpen('cafe', now)) {
      return `Ines grins: "Good to see our regular! Want another ${life.usualOrder}?"`;
    }
    return shopOpen('cafe', now)
      ? `Ines wipes a porcelain cup: "Welcome to Reed & Saucer! Come to the counter anytime for coffee, matcha, or citron tea."`
      : `Ines pulls her scarf tight: "Shop's closed for the evening — heading toward the ${now.festival ? 'lanterns' : 'lakefront'} before dark."`;
  }

  if (resident.id === 'emi') {
    return shopOpen('bakery', now)
      ? `Emi dusts flour off her apron: "${now.hour < 10 ? 'Fresh loaves just left the oven!' : 'Afternoon buns are still warm.'} Say hello at the counter!"`
      : `Emi stretches her shoulders: "Bakery ovens cool at 3 PM sharp. Come back at sunrise for the first batch!"`;
  }

  if (resident.id === 'jun') {
    return shopOpen('ramen', now)
      ? `Jun stirs a steaming pot: "${familiar ? 'Back for another bowl? ' : ''}Broth's simmering strong—especially good in ${wet ? 'this rain' : snowy ? 'the cold' : 'the evening breeze'}."`
      : `Jun checks crates outside: "Steam Window opens at 11 AM and stays lit till 10 PM!"`;
  }

  if (resident.id === 'nell') {
    return shopOpen('bookstore', now)
      ? `Nell adjusts her glasses: "${familiar ? 'Spot any old town photographs yet? ' : ''}Quay Bookshop carries almanacs, postcards, and shorebird guides."`
      : `Nell clasps a satchel: "The bookshop closes at seven, but the lakefront always reads like a story at dusk."`;
  }

  if (resident.id === 'sol') {
    if (wet) return `Sol grumbles cheerfully under the eaves: "Rain again! Mark my words, the sparrows know before the barometer does."`;
    if (snowy) return `Sol watches his breath curl: "Quiet winter air turns the lake to a mirror. Mind the shoreline ice!"`;
    return `${familiar ? 'Sol nods like an old neighbor: ' : 'Sol tips his brim: '}"${festivalSoon ? 'Best view of the fireworks is right from the waterfront!' : 'Take a seat by the pier or square if you want to watch the light shift.'}"`;
  }

  if (resident.id === 'ivo' || resident.id === 'mae') {
    return resident.pose === 'fish'
      ? `${resident.name} keeps one eye on the float: "${wet ? 'Carp love a rainy ripple.' : now.dusk > 0.3 ? 'Golden bream bite right at sunset!' : 'Try casting your own rod from the wooden pier edge.'}"`
      : `${resident.name} coils hemp line: "Headed out ${now.hour < 11 ? 'from dawn mist' : 'before dusk'}—the lake gives back whatever pace you bring it."`;
  }

  if (resident.role === 'child') {
    return `${resident.name} waves with both hands: "${snowy ? 'Look, footprints stay in the snow!' : festivalSoon ? 'Are you staying for the fireworks tonight?!' : resident.pose === 'football' ? 'We’re playing until dusk!' : 'We ride bikes along the shore after school!'}"`;
  }

  if (resident.id === 'mira') {
    return `Mira smiles neatly: "${now.hour < 16 ? 'Lessons keep the schoolhouse lively until mid-afternoon.' : 'Students always linger along South Quay after the bell.'}"`;
  }

  if (resident.id === 'ash') {
    return `Ash tips his cap by the quay: "We set bicycles out along all the shore roads and terraces—grab any one you find and ring the bell!"`;
  }

  if (resident.role === 'commuter') {
    return `${resident.name} glances toward the water: "${now.festival ? 'Watching the festival lanterns reflect on the lake—nothing beats this evening.' : 'Stillwater looks peaceful from the square at golden hour.'}"`;
  }

  if (resident.id === 'orin') {
    return `Orin holds up a charcoal sketchbook: "You found this spot too? Seeing those old Sato photographs led me all around the shore."`;
  }

  return `${resident.name} nods warmly: "Enjoy your time in Stillwater."`;
}

export function snapPhoto(game, now, world, lineOfSightFn, aimsAtFn) {
  const life = game?.life;
  if (!life) return null;
  for (const subject of PHOTO_SUBJECTS) {
    const target = subject.check(now);
    if (!target) continue;
    const p = typeof target === 'object' && Number.isFinite(target.x) ? target : subject.point;
    if (!p) continue;
    const d = distance(game.player, p);
    if (d > subject.maxDist) continue;
    const ty = (subject.id === 'fireworks' ? 28 : subject.id === 'sunset' ? 18 : heightAt(p.x, p.z) + 4);
    if (aimsAtFn(game, p, ty, 0.24)) {
      const fresh = !life.photos.includes(subject.id);
      if (fresh) life.photos.push(subject.id);
      return { id: subject.id, name: subject.name, fresh, total: life.photos.length };
    }
  }
  return { id: 'snapshot', name: 'Stillwater View', fresh: false, total: life.photos.length };
}

export function townInteraction(game, now, world, blockedFn = null) {
  const life = game?.life;
  if (!life || game.phase !== 'playing') return null;
  if (life.seatedAt) return { type: 'town-stand', label: 'Stand up from the overlook' };
  if (life.cycling) return { type: 'bike-exit', label: 'Park and step off the bicycle' };
  if (life.fishing) {
    return life.fishing.bite
      ? { type: 'fish-reel', label: 'Reel in the catch!' }
      : { type: 'fish-cancel', label: 'Pull in fishing line' };
  }
  if (game.driving || game.hiding || game.player.towerY != null) return null;

  const p = game.player;

  // 1. Nearby scheduled residents (within 3.4m)
  const nearNpc = residentsAt(now)
    .filter(r => r.visible !== false && distance(p, r) < 3.4)
    .sort((a, b) => distance(p, a) - distance(p, b))[0];

  // 2. Discoveries & family photographs (within range)
  const discovery = DISCOVERIES.find(d => !life.finds.includes(d.id) && distance(p, d.point) <= d.range);
  if (discovery) {
    return { type: 'town-discovery', discovery, label: `Inspect ${discovery.title} / Collect Photograph` };
  }

  // 3. Nearest town bicycle anywhere around the map / Boathouse
  const bikes = ensureTownBikes(life, world, blockedFn);
  const nearBike = dockFloor(p.x, p.z) === null
    ? bikes.filter(b => distance(p, b) < 2.6).sort((a, b) => distance(p, a) - distance(p, b))[0]
    : null;
  if (nearBike) {
    return { type: 'bike-enter', bike: nearBike, label: 'Ride town bicycle (F: bell)' };
  }
  if (distance(p, BOATHOUSE) < 3.6) {
    return { type: 'boathouse', label: 'Lantern Quay Boathouse / Boat & Bike Guide' };
  }

  // 4. Night festival food stall (evenings >= 18:00 or festival)
  if ((now.hour >= 18 || now.hour < 2 || now.festival) && distance(p, NIGHT_STALL) < 3.5) {
    return { type: 'town-night-stall', label: 'Visit Moonlight Yatai Food Stall' };
  }

  // 5. Shops (time-gated)
  for (const s of SHOPS) {
    if (distance(p, TOWN_PLACES[s.key]) < 3.3) {
      const open = shopOpen(s.key, now);
      return {
        type: 'town-shop',
        shop: s,
        open,
        label: open
          ? (s.key === 'cafe' && life.usualOrder ? `${s.name} / Order usual (${life.usualOrder})` : `Order at ${s.name}`)
          : `${s.name} / Closed (Opens ${String(SHOP_MENUS[s.key].openHours[0]).padStart(2, '0')}:00)`,
      };
    }
  }

  // 6. Arcade
  if (distance(p, TOWN_PLACES.arcade) < 3.4) {
    return { type: 'town-arcade', label: `Play Retro Lake Runner (Best: ${life.arcadeBest})` };
  }

  // 7. Shrine bells & Komorebi Yokocho stalls
  if (distance(p, { x: SHRINE.x - 9, z: SHRINE.z + 11 }) < 4.2 || distance(p, PINE_SHRINE.sanctuary) < 4.5) {
    return { type: 'town-shrine-bell', label: 'Ring Shrine Bell & Leave Prayer Plaque' };
  }
  if (distance(p, YOKOCHO_MARKET.templeTop) < 4.5) {
    return { type: 'town-shrine-bell', label: 'Take in the Komorebi Temple Lake View' };
  }
  const yStall = YOKOCHO_MARKET.stalls.find(s => distance(p, s) < 4.2);
  if (yStall) {
    return { type: 'town-yokocho-stall', stall: yStall, label: `Browse ${yStall.name} (Komorebi Yokocho)` };
  }
  if (distance(p, YOKOCHO_MARKET.center) < 12 && YOKOCHO_MARKET.shops.some(s => distance(p, s) < 5.5)) {
    const sh = YOKOCHO_MARKET.shops.find(s => distance(p, s) < 5.5);
    return { type: 'town-yokocho-stall', stall: sh, label: `Visit ${sh.name}` };
  }

  // 8. Pier edge sitting & fishing + Island jetty fishing/sitting
  if (distance(p, PIER_BENCH) < 1.6 || distance(p, ISLAND_BENCH) < 2.6) {
    const atIsland = distance(p, ISLAND_BENCH) < 2.6;
    if (p.crouching) return { type: 'town-fish', atIsland, label: 'Cast fishing line into the lake' };
    return { type: 'town-sit', seat: atIsland ? ISLAND_BENCH : PIER_BENCH, label: 'Sit at the edge & watch the lake (Crouch+E to fish)' };
  }
  if (dockFloor(p.x, p.z) !== null && distance(p, TOWN_PLACES.pier) < 2.5) {
    return { type: 'town-fish', atIsland: false, label: 'Cast fishing line from the wooden pier' };
  }
  const highlandDeck = EAST_HIGHLANDS.fishingDecks.find(dk => Math.abs(p.x - dk.x) <= dk.w / 2 + .6 && Math.abs(p.z - dk.z) <= dk.d / 2 + .6);
  if (highlandDeck) {
    return { type: 'town-fish', atIsland: true, label: `Cast fishing line from ${highlandDeck.name}` };
  }

  // 9. Talk to nearby resident
  if (nearNpc) {
    return { type: 'town-talk', resident: nearNpc, label: `Talk to ${nearNpc.name} (${nearNpc.role})` };
  }

  // 10. Festival evening lantern float at Market waterfront
  if (festivalEvening(now) && distance(p, LANTERN_MARKET) < 18 && shoreDistance(p.x, p.z) < 9) {
    return { type: 'town-festival-lantern', label: 'Celebrate Summer Festival / Float Wish' };
  }

  // 12. Sit on any waterfront or square bench
  if (distance(p, TOWN_PLACES.square) < 3.5) {
    return { type: 'town-sit', seat: { x: -91.5, z: 327.0, yaw: 1.5, name: 'Clockwater Square Bench' }, label: 'Rest on the square bench' };
  }

  return null;
}

export function useTownInteraction(game, action, now, world, blockedFn) {
  const life = game?.life;
  if (!life || !action) return false;
  const p = game.player;

  if (action.type === 'town-stand') {
    life.seatedAt = null;
    p.crouching = false;
    game.events.push({ type: 'town-ui', text: 'You rise to your feet and stretch.' });
    return true;
  }

  if (action.type === 'bike-enter') {
    const bike = action.bike || ensureTownBike(life, world, blockedFn);
    life.bike = bike;
    life.cycling = true;
    life.seatedAt = null;
    p.crouching = false;
    Object.assign(p, { x: bike.x, z: bike.z, yaw: bike.yaw, towerY: null });
    game.events.push({ type: 'bike-enter', text: 'Mounted bicycle. W/S: pedal, A/D: steer, Shift: sprint, F: ring bell, E: park.' });
    return true;
  }

  if (action.type === 'bike-exit') {
    const bike = ensureTownBike(life);
    bike.speed = 0;
    const offsets = [[1.1, 0], [-1.1, 0], [0, 1.1], [0, -1.1]];
    const clear = offsets.map(([dx, dz]) => ({ x: bike.x + dx, z: bike.z + dz }))
      .find(q => !blockedFn(q, world, 0.34, true));
    if (!clear) {
      game.events.push({ type: 'town-ui', text: 'Find a clearer strip of path to dismount.' });
      return false;
    }
    life.cycling = false;
    Object.assign(p, clear, { moving: false });
    game.events.push({ type: 'bike-exit', text: 'Bicycle parked by the path.' });
    return true;
  }

  if (action.type === 'town-discovery') {
    const d = action.discovery;
    if (!life.finds.includes(d.id)) life.finds.push(d.id);
    game.events.push({
      type: 'town-discovery',
      discovery: d,
      text: `Discovered ${d.title}! Collected ${d.photoTitle} (${life.finds.length}/${DISCOVERIES.length}).`,
    });
    return true;
  }

  if (action.type === 'town-talk') {
    const line = talkToResident(game, action.resident, now);
    life.recentGreeting = { id: action.resident.id, name: action.resident.name, text: line, until: game.elapsed + 8 };
    game.events.push({ type: 'town-talk', text: line });
    return true;
  }

  if (action.type === 'town-shop') {
    const key = action.shop.key;
    const menu = SHOP_MENUS[key];
    if (!action.open) {
      game.events.push({ type: 'town-ui', text: `${menu.name} is closed right now (open ${menu.openHours[0]}:00–${menu.openHours[1]}:00).` });
      return true;
    }
    life.visits[key] = (life.visits[key] || 0) + 1;
    const items = menu.items(now);
    const chosen = key === 'cafe' && life.usualOrder
      ? life.usualOrder
      : items[(life.visits[key] - 1) % items.length];
    if (key === 'cafe') {
      if (!life.usualOrder && life.visits[key] >= 2) life.usualOrder = items[0];
      else if (!life.usualOrder) life.usualOrder = chosen;
    }
    if (!life.inventory.includes(chosen)) life.inventory.push(chosen);
    const msg = key === 'cafe' && life.visits[key] >= 2
      ? `Ines beams: "Your usual ${chosen}, freshly brewed!" (Added to pack)`
      : `Picked up ${chosen} at ${menu.name}.${chosen.includes('Loaf') || chosen.includes('Seed') ? ' Elder Hana might appreciate this!' : ''}`;
    game.events.push({ type: 'town-shop', text: msg });
    return true;
  }

  if (action.type === 'town-night-stall') {
    const treats = ['Roasted Sweet Potato', 'Festival Candy Apple', 'Hot Ginger Cider'];
    life.visits.nightStall = (life.visits.nightStall || 0) + 1;
    const item = treats[(life.visits.nightStall - 1) % treats.length];
    if (!life.inventory.includes(item)) life.inventory.push(item);
    game.events.push({ type: 'town-shop', text: `Lantern steam curls around the stall — picked up ${item}!` });
    return true;
  }

  if (action.type === 'town-yokocho-stall') {
    const wares = {
      ramen: 'Yokocho Tonkotsu Bowl', masks: 'Painted Kitsune Mask', dango: 'Sanshoku Dango',
      yakisoba: 'Charcoal Yakisoba', tea: 'Roasted Hojicha', festival: 'Paper Goldfish Charm',
      noodles: 'Handmade Zaru Soba', lanterns: 'Mini Chochin Charm', flowers: 'Hydrangea Sprig',
      craft: 'Carved Cedar Keychain', sake: 'Amazake Cup', sweets: 'Matcha Dorayaki',
    };
    const item = wares[action.stall?.kind] || 'Komorebi Snack';
    if (!life.inventory.includes(item)) life.inventory.push(item);
    game.events.push({ type: 'town-shop', text: `Lantern light warms ${action.stall?.name} — picked up ${item}!` });
    return true;
  }

  if (action.type === 'town-shrine-bell') {
    game.events.push({ type: 'shrine-bell', text: 'The bronze shrine bell tolls softly over Stillwater. You hang a fresh wooden wish plaque.' });
    return true;
  }

  if (action.type === 'town-sit') {
    const s = action.seat;
    life.seatedAt = s.name;
    Object.assign(p, { x: s.x, z: s.z, yaw: s.yaw, pitch: -0.04, crouching: true, moving: false });
    game.events.push({ type: 'town-ui', text: `Seated at ${s.name}. Watch the lake reflections shift (Press E to stand, Crouch+E at the pier to fish).` });
    return true;
  }

  if (action.type === 'town-fish') {
    life.fishing = {
      atIsland: !!action.atIsland,
      startedAt: game.elapsed,
      biteAt: game.elapsed + 2.4,
      bite: false,
    };
    game.events.push({ type: 'fish-cast', text: 'You cast your line into Stillwater Lake... wait for a tug!' });
    return true;
  }

  if (action.type === 'fish-reel') {
    const res = catchFish(game, now, life.fishing.atIsland);
    life.fishing = null;
    game.events.push({ type: 'fish-catch', text: `Caught ${res.species} (${res.weight})! ${res.note}` });
    return true;
  }

  if (action.type === 'fish-cancel') {
    life.fishing = null;
    game.events.push({ type: 'town-ui', text: 'You reel in the empty line.' });
    return true;
  }

  if (action.type === 'boathouse') {
    game.events.push({ type: 'town-ui', text: 'Boathouse Desk: Mere Star docks at Lantern Quay, Cedar Bay, West Esplanade, Pine Cove, Stream Landing & Heron Isle; bicycles are placed around town!' });
    return true;
  }

  if (action.type === 'town-festival-lantern') {
    life.festivalDay = now.day;
    game.events.push({ type: 'town-ui', text: 'You set a glowing paper wish afloat across Stillwater Lake under the festival fireworks.' });
    return true;
  }

  if (action.type === 'town-arcade') {
    game.events.push({ type: 'town-arcade' });
    return true;
  }

  return false;
}

export function updateTownActivities(game, now, world = null, blockedFn = null) {
  const life = game?.life;
  if (!life) return;
  if (world && blockedFn && !life.bikesSeeded) ensureTownBikes(life, world, blockedFn);
  if (life.fishing && !life.fishing.bite && game.elapsed >= life.fishing.biteAt) {
    life.fishing.bite = true;
    game.events.push({ type: 'fish-bite', text: 'The float dips under! Press E to reel in!' });
  }
}
