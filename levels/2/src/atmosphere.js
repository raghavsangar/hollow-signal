import * as THREE from 'three';
import { BEACON, BRIDGES, HUTS, RELICS, BOUNDARY, WATER_LEVEL, beaconAngle, clamp, distance,
  heightAt, terrainHeightAt, riverX, riverWidth, onBridge, insideHut, pathDistance, randomGenerator,
  segmentDistance, lineOfSight } from './core.js';

export function shrineDisturbance(game, shrine) {
  return game?.phase === 'playing' ? clamp((36 - distance(game.enemy, shrine)) / 28, 0, 1) : 0;
}

export function reflectionTarget(player) {
  if (player.pitch > -0.2 || player.pitch < -1.3 || insideHut(player)) return null;
  const eye = heightAt(player.x, player.z) + (player.crouching ? 1 : 1.7);
  const travel = (WATER_LEVEL - eye) / Math.sin(player.pitch);
  if (travel < 2 || travel > 28) return null;
  const reach = travel * Math.cos(player.pitch);
  const x = player.x - Math.sin(player.yaw) * reach, z = player.z - Math.cos(player.yaw) * reach;
  if (Math.abs(x - riverX(z)) > riverWidth(z) - 1 || onBridge({ x, z })) return null;
  const scale = 1 + 1.8 / (eye - WATER_LEVEL);
  return { x: player.x + (x - player.x) * scale, y: WATER_LEVEL + 1.8,
    z: player.z + (z - player.z) * scale, surfaceX: x, surfaceZ: z };
}

export function sweepVisibility(game, point, index) {
  if (!game || game.phase !== 'playing') return 0;
  const range = distance(game.player, point);
  if (range < 24 || range > 92 || distance(game.enemy, game.player) < 20) return 0;
  const cycle = Math.floor(game.elapsed / 120);
  if ((cycle + index) % 3 === 2) return 0;
  const bearing = Math.atan2(BEACON.z - point.z, point.x - BEACON.x);
  const angle = beaconAngle(game.elapsed) - bearing;
  const delta = Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle)));
  return clamp(1 - delta / 0.085, 0, 1) * clamp((92 - range) / 30, 0, 1) * 0.65;
}

const RUNNER_MIN_DISTANCE = 25;

export function findDistantRun(player, world, random, visible = () => true) {
  for (let attempt = 0; attempt < 64; attempt++) {
    const angle = player.yaw + (random() - 0.5) * 1.15, range = RUNNER_MIN_DISTANCE + 3 + random() * 8;
    const center = { x: player.x - Math.sin(angle) * range, z: player.z - Math.cos(angle) * range };
    const right = { x: Math.cos(angle) * 16, z: -Math.sin(angle) * 16 };
    const start = { x: center.x - right.x, z: center.z - right.z };
    const end = { x: center.x + right.x, z: center.z + right.z };
    if ([start, end].some((p) => Math.abs(p.x) > BOUNDARY - 3 || Math.abs(p.z) > BOUNDARY - 3)
      || segmentDistance(player, start, end) < RUNNER_MIN_DISTANCE + 2
      || !world.navigation.clear(start, end)
      || !world.trees.some((t) => distance(t, center) < 12)
      || !lineOfSight(player, center, world.obstacles, player.crouching ? 1 : 1.7, 1.4, true)
      || !visible(center)) continue;
    return random() < 0.5 ? { start, end, duration: 1.2 } : { start: end, end: start, duration: 1.2 };
  }
  return null;
}

export function distantRunPosition(run, elapsed, player) {
  if (!run || elapsed < run.startedAt || elapsed >= run.startedAt + run.duration) return null;
  const progress = (elapsed - run.startedAt) / run.duration;
  const x = run.start.x + (run.end.x - run.start.x) * progress;
  const z = run.start.z + (run.end.z - run.start.z) * progress;
  // Keep a two-metre buffer so the figure's limbs also stay outside the minimum radius.
  if (distance(player, { x, z }) < RUNNER_MIN_DISTANCE + 2) return null;
  return { x, z, progress };
}

function texture(size, draw) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; return map;
}

export function createAtmosphere({ scene, camera, data, materials, faceTexture, shrines, tower, towerMaterial, forestRocks }) {
  const random = randomGenerator(730129), root = new THREE.Group();
  root.name = 'forest-atmosphere'; scene.add(root);
  const box = new THREE.BoxGeometry(1, 1, 1), sphere = new THREE.SphereGeometry(1, 16, 12);
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 12);
  const direction = new THREE.Vector3(), offset = new THREE.Vector3();
  const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.93, ...extra });
  const stone = materials.rock.clone(); stone.color.set(0x828b77);
  const wood = materials.wood.clone(); wood.color.set(0x605547); wood.roughness = 0.73;
  const black = material(0x202622), wax = material(0x9f9275), thread = material(0x6c2925);
  function mesh(geometry, mat, parent, x, y, z, sx = 1, sy = 1, sz = 1) {
    const object = new THREE.Mesh(geometry, mat);
    object.position.set(x, y, z); object.scale.set(sx, sy, sz);
    object.receiveShadow = true; parent.add(object); return object;
  }
  function group(name, parent = root) { const g = new THREE.Group(); g.name = name; parent.add(g); return g; }
  function cord(points, parent, radius = 0.012) {
    return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
      18, radius, 4, false), thread, parent, 0, 0, 0);
  }
  const paperMap = texture(128, (ctx, size) => {
    ctx.fillStyle = '#b5a586'; ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#61332c'; ctx.lineWidth = 3; ctx.strokeRect(16, 7, 96, 112);
    ctx.strokeStyle = '#30312a';
    for (let y = 25; y < 113; y += 20) {
      ctx.beginPath(); ctx.moveTo(43, y); ctx.lineTo(82, y + 3);
      ctx.moveTo(64, y - 8); ctx.lineTo(59, y + 9); ctx.stroke();
    }
  });
  const paper = material(0xffffff, { map: paperMap, side: THREE.DoubleSide });
  const maskMap = texture(256, (ctx) => {
    ctx.fillStyle = '#b4b09a'; ctx.beginPath(); ctx.ellipse(128, 126, 90, 119, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#292d28';
    for (const x of [89, 167]) { ctx.beginPath(); ctx.ellipse(x, 104, 23, 7, -0.12, 0, Math.PI * 2); ctx.fill(); }
    ctx.beginPath(); ctx.ellipse(128, 190, 14, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#626254'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(145, 12); ctx.lineTo(121, 55); ctx.lineTo(146, 77);
    ctx.lineTo(129, 142); ctx.lineTo(155, 177); ctx.lineTo(145, 223); ctx.stroke();
    for (let i = 0; i < 450; i++) {
      ctx.fillStyle = '#323d2c30'; ctx.fillRect(random() * 256, random() * 256, 1 + random() * 5, 2);
    }
  });
  const maskMaterial = material(0xb8bbac, { map: maskMap, transparent: true, alphaTest: 0.1, side: THREE.DoubleSide });
  const flameMap = texture(64, (ctx) => {
    const glow = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    glow.addColorStop(0, '#fff3bc'); glow.addColorStop(0.18, '#e4a44b'); glow.addColorStop(1, '#b2531200');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, 64, 64);
  });
  const flameMaterial = new THREE.SpriteMaterial({ map: flameMap, color: 0xffc277,
    blending: THREE.AdditiveBlending, depthWrite: false });

  const usedRocks = new Set();
  const carvedFace = maskMaterial.clone(); carvedFace.color.set(0x667060);
  const rituals = RELICS.map((relic, index) => {
    const candidates = data.rocks.filter((r) => r.height > 1.5 && r.radius > 1.1 && !usedRocks.has(r));
    const rock = candidates.sort((a, b) => distance(a, relic) - distance(b, relic))[0];
    usedRocks.add(rock);
    const site = group(`ritual-site-${index + 1}`);
    site.position.set(rock.x, heightAt(rock.x, rock.z), rock.z);
    const statue = group('stone-witness', site);
    statue.rotation.y = rock.angle;
    const h = rock.height, r = rock.radius;
    // Reuse an existing boulder's footprint; its navigation and cover data stay unchanged.
    forestRocks.setMatrixAt(data.rocks.indexOf(rock), new THREE.Matrix4().makeScale(0, 0, 0));
    forestRocks.instanceMatrix.needsUpdate = true;
    mesh(sphere, stone, site, 0, h * 0.28, 0, r, h * 0.3, r * 0.86);
    mesh(sphere, stone, statue, 0, h * 0.67, 0, r * 0.68, h * 0.48, r * 0.62);
    mesh(sphere, stone, statue, 0, h * 1.03, r * 0.12, r * 0.33, h * 0.3, r * 0.3);
    mesh(new THREE.PlaneGeometry(r * 0.52, h * 0.43), carvedFace, statue, 0, h * 1.05, r * 0.43);
    mesh(sphere, stone, statue, 0, h * 1.06, r * 0.455, r * 0.035, h * 0.07, r * 0.045);
    for (const sign of [-1, 1]) {
      const arm = mesh(sphere, stone, statue, sign * r * 0.34, h * 0.61, r * 0.47, r * 0.23, h * 0.12, r * 0.15);
      arm.rotation.z = sign * 0.2;
    }
    cord([[-r * 0.6, h * 0.65, r * 0.4], [0, h * 0.45, r * 0.68], [r * 0.6, h * 0.65, r * 0.4]], statue, 0.025);
    const extras = group('unwelcome-offerings', site);
    for (let n = 0; n < 6; n++) {
      const charm = mesh(new THREE.PlaneGeometry(0.14, 0.42), paper, extras,
        Math.sin(n * 2.4) * r * 0.65, h * 0.65, Math.cos(n * 2.4) * r * 0.65);
      charm.rotation.y = n * 2.4; charm.rotation.z = (n - 2.5) * 0.1;
    }
    const candles = group('offering-candles', site), flames = [];
    for (let n = 0; n < 3; n++) {
      const x = (n - 1) * r * 0.38, z = r * 0.55, y = h * 0.65;
      mesh(cylinder, wax, candles, x, y, z, 0.07, 0.28 + n * 0.04, 0.07);
      mesh(sphere, wax, candles, x + 0.04, y - 0.13, z, 0.12, 0.015, 0.1);
      const flame = new THREE.Sprite(flameMaterial); flame.position.set(x, y + 0.2, z);
      flame.scale.set(0.22, 0.45, 1); candles.add(flame); flames.push(flame);
    }
    mesh(sphere, material(0x494328), site, r * 0.35, h * 0.53, r * 0.65, 0.23, 0.09, 0.18);
    const trees = [...data.trees].sort((a, b) => distance(a, rock) - distance(b, rock)).slice(0, 3);
    for (let n = 0; n < trees.length; n++) {
      const t = trees[n], next = trees[(n + 1) % trees.length];
      const a = [t.x, heightAt(t.x, t.z) + 3.2, t.z], b = [next.x, heightAt(next.x, next.z) + 3.2, next.z];
      cord([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.35, (a[2] + b[2]) / 2], b], root);
      const angle = Math.atan2(rock.x - t.x, rock.z - t.z);
      const face = mesh(new THREE.PlaneGeometry(0.46, 0.65), maskMaterial, root,
        t.x + Math.sin(angle) * t.radius * 0.87, heightAt(t.x, t.z) + 1.75, t.z + Math.cos(angle) * t.radius * 0.87);
      face.name = 'nailed-mask'; face.rotation.y = angle;
      mesh(sphere, black, face, 0, 0.26, 0.02, 0.025, 0.025, 0.012);
    }
    const path = [...BRIDGES, ...HUTS].sort((a, b) => distance(a, rock) - distance(b, rock))[0];
    return { site, statue, extras, flames, initialAngle: rock.angle,
      pathAngle: Math.atan2(path.x - rock.x, path.z - rock.z), index, stage: -1 };
  });

  const footprintMap = texture(128, (ctx) => {
    ctx.fillStyle = '#191e19';
    ctx.beginPath(); ctx.ellipse(60, 82, 18, 35, -0.12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(63, 45, 24, 22, 0.1, 0, Math.PI * 2); ctx.fill();
    for (let n = 0; n < 5; n++) {
      ctx.beginPath(); ctx.ellipse(39 + n * 11, 21 + Math.abs(n - 1) * 3, 6 - n * 0.5, 9 - n * 0.8, 0, 0, Math.PI * 2); ctx.fill();
    }
  });
  const wetPrint = material(0x707d73, { map: footprintMap, transparent: true, alphaTest: 0.12,
    roughness: 0.52, metalness: 0.08, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const trails = group('impossible-footprints');
  const usedTrees = new Set();
  for (const landmark of [BRIDGES[0], HUTS[1], BRIDGES[2]]) {
    const t = [...data.trees].filter((tree) => !usedTrees.has(tree) && tree.radius > 0.7)
      .sort((a, b) => distance(a, landmark) - distance(b, landmark))[0];
    usedTrees.add(t);
    const angle = Math.atan2(landmark.x - t.x, landmark.z - t.z), trail = group('footprint-trail', trails);
    trail.userData.tree = { x: t.x, z: t.z, angle };
    for (let n = 0; n < 14; n++) {
      const ground = n < 8, reach = ground ? t.radius + (8 - n) * 0.45 : t.radius * (1 - (n - 8) * 0.022);
      const side = n % 2 ? 0.11 : -0.11;
      const x = t.x + Math.sin(angle) * reach + Math.cos(angle) * side;
      const z = t.z + Math.cos(angle) * reach - Math.sin(angle) * side;
      const geometry = new THREE.PlaneGeometry(0.26, 0.48, 3, 6);
      if (ground) {
        geometry.rotateX(-Math.PI / 2); geometry.rotateY(angle);
        const positions = geometry.attributes.position;
        for (let i = 0; i < positions.count; i++) positions.setY(i,
          heightAt(x + positions.getX(i), z + positions.getZ(i)) - heightAt(x, z) + 0.055);
        geometry.computeVertexNormals();
      }
      const mark = mesh(geometry, wetPrint, trail, x,
        ground ? heightAt(x, z) : heightAt(t.x, t.z) + 0.32 + (n - 8) * 0.43, z);
      mark.name = ground ? 'wet-footprint' : 'ascending-footprint';
      if (!ground) mark.rotation.y = angle;
    }
  }

  const grime = texture(512, (ctx, size) => {
    for (let i = 0; i < 1600; i++) {
      const y = random() * size;
      ctx.fillStyle = y > 300 ? '#37452c50' : '#4b44362d';
      ctx.fillRect(random() * size, y, 1 + random() * 14, 3 + random() * 65);
    }
    ctx.strokeStyle = '#353a3260'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      let x = random() * size, y = random() * size;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let n = 0; n < 6; n++) { x += random() * 18 - 9; y += random() * 22; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    for (let i = 0; i < 130; i++) {
      ctx.fillStyle = '#c6c1ad75'; ctx.beginPath();
      const x = random() * size, y = random() * size;
      ctx.moveTo(x, y); ctx.lineTo(x + random() * 14, y + 3); ctx.lineTo(x + 3, y + random() * 20); ctx.fill();
    }
  });
  const damp = material(0xffffff, { map: grime, transparent: true, depthWrite: false,
    roughness: 0.66, polygonOffset: true, polygonOffsetFactor: -1 });
  const stains = group('weathering');
  const towerStain = mesh(new THREE.CylinderGeometry(4.32, 5.22, 38, 48, 1, true, 0.28, Math.PI * 2 - 0.56),
    damp, tower, 0, 19, 0); towerStain.name = 'peeling-lighthouse';
  towerMaterial.roughness = 0.8;
  for (const { group: shrine } of shrines) {
    for (const x of [-3.8, 3.8]) for (const z of [-4.6, 4.6]) {
      const skin = mesh(box, damp, stains, shrine.position.x + x, shrine.position.y + 1.1,
        shrine.position.z + z, 0.51, 1.8, 0.51);
      skin.name = 'damp-pillar';
    }
    const floor = mesh(new THREE.PlaneGeometry(8.3, 9.9), damp, stains,
      shrine.position.x, shrine.position.y + 0.066, shrine.position.z); floor.rotation.x = -Math.PI / 2;
  }
  const skyFaces = Array.from({ length: 6 }, (_, side) => {
    const map = texture(64, (ctx) => {
      const sky = ctx.createLinearGradient(0, 0, 0, 64);
      sky.addColorStop(0, '#71898a'); sky.addColorStop(0.6, '#263c3e'); sky.addColorStop(1, '#101e1b');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = '#a9bfb0'; if (side === 2) ctx.fillRect(39, 18, 5, 5);
      ctx.strokeStyle = '#12231c'; ctx.lineWidth = 2;
      for (let n = 0; n < 9; n++) {
        const x = n * 8, top = 6 + random() * 24;
        ctx.beginPath(); ctx.moveTo(x, 64); ctx.lineTo(x + 3, top);
        for (let y = top + 6; y < 60; y += 8) { ctx.moveTo(x - 7, y + 5); ctx.lineTo(x + 3, y); ctx.lineTo(x + 9, y + 5); }
        ctx.stroke();
      }
    });
    const image = map.image; map.dispose(); return image;
  });
  const wetSky = new THREE.CubeTexture(skyFaces); wetSky.colorSpace = THREE.SRGBColorSpace; wetSky.needsUpdate = true;
  const puddleMap = texture(128, (ctx) => {
    ctx.fillStyle = '#ffffff'; ctx.beginPath();
    for (let n = 0; n <= 48; n++) {
      const angle = n / 48 * Math.PI * 2, r = 46 + Math.sin(angle * 7) * 6 + Math.cos(angle * 11) * 3;
      const x = 64 + Math.cos(angle) * r, y = 64 + Math.sin(angle) * r * 0.8;
      if (!n) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.fill();
  });
  const puddleMaterial = material(0x586c68, { map: puddleMap, envMap: wetSky, envMapIntensity: 0.85,
    roughness: 0.12, metalness: 0.45, transparent: true, opacity: 0.68, alphaTest: 0.15, depthWrite: false });
  const puddles = group('rain-puddles');
  for (const landmark of [...HUTS, ...BRIDGES, { x: BEACON.x, z: BEACON.z + 10 }]) {
    for (let n = 0; n < 3; n++) {
      const x = landmark.x + (n - 1) * 1.4, z = landmark.z + (HUTS.includes(landmark) ? 6 : 0.2);
      if (Math.abs(x - riverX(z)) < riverWidth(z) + 3) continue;
      const geometry = new THREE.PlaneGeometry(1.5, 1, 6, 4).rotateX(-Math.PI / 2);
      const positions = geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) positions.setY(i, heightAt(x + positions.getX(i), z + positions.getZ(i)) + 0.055);
      geometry.computeVertexNormals();
      mesh(geometry, puddleMaterial, puddles, x, 0, z);
    }
  }

  const keeper = group('keepers-abandoned-life', tower);
  const desk = group('keepers-table', keeper); desk.position.set(0.8, 0.25, -0.65);
  mesh(box, wood, desk, 0, 0.78, 0, 1.35, 0.09, 0.75);
  for (const x of [-0.53, 0.53]) for (const z of [-0.27, 0.27]) mesh(box, wood, desk, x, 0.38, z, 0.08, 0.76, 0.08);
  const plate = mesh(cylinder, material(0x989b84), desk, -0.25, 0.85, 0.04, 0.22, 0.025, 0.22);
  plate.name = 'cold-meal';
  mesh(sphere, material(0x514d30), desk, -0.23, 0.885, 0.04, 0.14, 0.026, 0.11);
  mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.16, 14, 1, true), material(0x72796b), desk, 0.36, 0.92, -0.1);
  mesh(cylinder, black, desk, 0.36, 0.98, -0.1, 0.065, 0.006, 0.065);
  const chair = group('chair-facing-door', keeper); chair.position.set(0.75, 0.2, -1.5);
  mesh(box, wood, chair, 0, 0.5, 0, 0.55, 0.09, 0.5);
  mesh(box, wood, chair, 0, 0.93, -0.2, 0.53, 0.65, 0.06);
  for (const x of [-0.22, 0.22]) for (const z of [-0.19, 0.19]) mesh(box, wood, chair, x, 0.25, z, 0.055, 0.5, 0.055);
  const boots = group('muddy-boots', keeper);
  for (const x of [-0.95, -0.62]) {
    mesh(sphere, black, boots, x, 0.31, -0.45, 0.11, 0.1, 0.25);
    mesh(cylinder, wood, boots, x, 0.51, -0.54, 0.105, 0.4, 0.105);
  }
  const portraitMap = texture(256, (ctx) => {
    ctx.fillStyle = '#807159'; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = '#373b34'; ctx.beginPath(); ctx.ellipse(58 + i * 70, 180, 42, 75, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a99d82'; ctx.beginPath(); ctx.ellipse(58 + i * 70, 83, 23, 31, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#34352f'; ctx.lineWidth = 2;
      for (let n = 0; n < 15; n++) {
        ctx.beginPath(); ctx.moveTo(36 + i * 70, 58 + random() * 50); ctx.lineTo(80 + i * 70, 58 + random() * 50); ctx.stroke();
      }
    }
  });
  const portrait = group('scratched-out-portrait', keeper); portrait.position.set(-1.35, 0.76, -0.55); portrait.rotation.x = -0.12;
  mesh(box, wood, portrait, 0, 0, 0, 0.67, 0.9, 0.07);
  mesh(new THREE.PlaneGeometry(0.56, 0.77), material(0xffffff, { map: portraitMap }), portrait, 0, 0, 0.04);
  const note = texture(256, (ctx) => {
    ctx.fillStyle = '#ac9e7c'; ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#393c32'; ctx.font = '17px monospace'; ctx.textAlign = 'center';
    ['KEEP THE LIGHT', 'TURNING.', '', 'THE WARD HOLDS.', '', 'DO NOT TRUST', 'THE WATER.'].forEach((line, i) => ctx.fillText(line, 128, 42 + i * 26));
  });
  const letter = mesh(new THREE.PlaneGeometry(0.4, 0.48), material(0xffffff, { map: note }), desk, 0.12, 0.835, 0.05);
  letter.rotation.x = -Math.PI / 2;

  const mistMap = texture(128, (ctx) => {
    const gradient = ctx.createRadialGradient(64, 64, 8, 64, 64, 63);
    gradient.addColorStop(0, '#bccdc35c'); gradient.addColorStop(0.5, '#9bb5ae35'); gradient.addColorStop(1, '#9bb5ae00');
    ctx.fillStyle = gradient; ctx.fillRect(0, 0, 128, 128);
  });
  const lowMist = [];
  for (let i = 0; i < 48; i++) {
    const river = i < 26, z = river ? -235 + i * 18 : data.rocks[(i * 37) % data.rocks.length].z;
    const x = river ? riverX(z) + Math.sin(i * 2.4) * 8 : data.rocks[(i * 37) % data.rocks.length].x;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistMap, color: 0xb2c4bc,
      depthWrite: false, transparent: true, opacity: river ? 0.55 : 0.4 }));
    sprite.name = 'ground-mist'; sprite.scale.set(river ? 19 : 11, river ? 1.4 : 0.7, 1); root.add(sprite);
    lowMist.push({ sprite, x, z, river, index: i });
  }
  const figureMap = texture(128, (ctx) => {
    ctx.fillStyle = '#687572';
    ctx.beginPath(); ctx.ellipse(64, 21, 9, 13, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(56, 31); ctx.lineTo(46, 40); ctx.lineTo(36, 87); ctx.lineTo(43, 91);
    ctx.lineTo(53, 57); ctx.lineTo(51, 119); ctx.lineTo(60, 119); ctx.lineTo(65, 81);
    ctx.lineTo(68, 120); ctx.lineTo(77, 120); ctx.lineTo(74, 56); ctx.lineTo(84, 88);
    ctx.lineTo(89, 85); ctx.lineTo(80, 39); ctx.lineTo(70, 32); ctx.fill();
    ctx.clearRect(52, 86, 3, 17); ctx.clearRect(73, 53, 4, 13);
  });
  const silhouettePoints = data.trees.filter((t) => t.dead && pathDistance(t.x, t.z) < 24).slice(0, 16);
  const silhouettes = silhouettePoints.map((t, i) => {
    const mat = new THREE.MeshBasicMaterial({ map: figureMap, transparent: true, opacity: 0,
      depthWrite: false, side: THREE.DoubleSide, color: 0x96a69f });
    const figure = mesh(new THREE.PlaneGeometry(1.35, 2.9), mat, root,
      t.x + Math.sin(t.angle) * 1.1, heightAt(t.x, t.z) + 1.45, t.z + Math.cos(t.angle) * 1.1);
    figure.name = `sweep-silhouette-${i}`; return figure;
  });
  const runner = group('gliding-shadow');
  const runnerMaterial = new THREE.MeshBasicMaterial({ color: 0x121c19, transparent: true,
    opacity: 0, depthWrite: false, fog: false });
  const runnerBody = group('standing-shadow', runner);
  mesh(sphere, runnerMaterial, runnerBody, 0, 2.43, 0.06, 0.19, 0.25, 0.2);
  mesh(new THREE.CylinderGeometry(0.23, 0.34, 0.95, 7), runnerMaterial, runnerBody, 0, 1.8, 0);
  mesh(new THREE.ConeGeometry(0.39, 0.65, 7), runnerMaterial, runnerBody, 0, 1.24, 0);
  for (const sign of [-1, 1]) {
    const leg = group('runner-leg', runnerBody); leg.position.set(sign * 0.16, 1.28, 0);
    mesh(cylinder, runnerMaterial, leg, 0, -0.57, 0, 0.095, 1.14, 0.085);
    mesh(box, runnerMaterial, leg, 0, -1.12, 0.08, 0.16, 0.11, 0.32);
    const arm = group('runner-arm', runnerBody); arm.position.set(sign * 0.29, 2.1, 0);
    mesh(cylinder, runnerMaterial, arm, 0, -0.36, 0, 0.065, 0.72, 0.065);
    mesh(cylinder, runnerMaterial, arm, 0, -0.8, 0, 0.055, 0.45, 0.055);
  }
  runner.visible = false;
  const runOccluders = scene.children.filter((o) =>
    (o.isInstancedMesh && o.material.alphaTest > 0) || o.name === 'trail-signs');
  const runRay = new THREE.Raycaster(), sightTarget = new THREE.Vector3(), uv = new THREE.Vector2();
  const foliageMasks = new Map();
  function clearRunView(point) {
    // Physics LOS omits pine boughs and trail signs; use their rendered geometry too.
    return [1.4, 2.3].every((height) => {
      sightTarget.set(point.x, heightAt(point.x, point.z) + height, point.z).sub(camera.position);
      runRay.far = sightTarget.length() - 0.5;
      runRay.set(camera.position, sightTarget.normalize());
      for (const hit of runRay.intersectObjects(runOccluders, true)) {
        const mat = hit.object.material, map = mat.map;
        if (!mat.alphaTest || !map || !hit.uv) return false;
        let mask = foliageMasks.get(map);
        if (!mask) {
          const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(map.image, 0, 0, 256, 256);
          mask = ctx.getImageData(0, 0, 256, 256).data; foliageMasks.set(map, mask);
        }
        map.transformUv(uv.copy(hit.uv));
        const x = clamp(Math.floor(uv.x * 256), 0, 255), y = clamp(Math.floor(uv.y * 256), 0, 255);
        if (mask[(y * 256 + x) * 4 + 3] * mat.opacity / 255 >= mat.alphaTest) return false;
      }
      return true;
    });
  }
  const reflection = mesh(new THREE.PlaneGeometry(2.3, 3.45), new THREE.MeshBasicMaterial({
    map: faceTexture, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, color: 0xa5b3a5 }),
  scene, 0, 0, 0);
  reflection.name = 'water-only-face'; reflection.visible = false;
  const reflectionSurface = new THREE.Vector2();
  let currentGame = null, nextReflection = 18, reflectionUntil = 0, reflectionStart = 0, reflectionYaw = 0;
  let run = null, nextRun = 28, runRandom = randomGenerator(93421);
  let activeReflection = false;
  function update(game, time, quality, scares) {
    const now = game?.elapsed ?? time, found = game?.found.size ?? 0;
    if (currentGame !== game) {
      currentGame = game; nextReflection = now + 18; reflectionUntil = 0;
      run = null; nextRun = now + 28; runRandom = randomGenerator(93421);
      for (const r of rituals) { r.stage = -1; r.statue.rotation.y = r.initialAngle; }
    }
    camera.getWorldDirection(direction);
    for (const r of rituals) {
      const near = r.site.position.distanceTo(camera.position) < 80;
      r.site.visible = near;
      offset.copy(r.site.position).sub(camera.position).normalize();
      const watched = near && offset.dot(direction) > 0.25;
      if (r.stage < 0 || !watched) {
        r.stage = found;
        r.statue.rotation.y = found > r.index ? r.pathAngle : r.initialAngle;
        r.extras.visible = found > r.index;
      }
      for (const flame of r.flames) {
        flame.visible = found <= r.index;
        flame.scale.y = 0.42 + Math.sin(now * 3 + r.index) * 0.025;
      }
    }
    for (const { sprite, x, z, river, index } of lowMist) {
      const px = x + Math.sin(now * 0.045 + index) * 2.5, pz = z + Math.cos(now * 0.035 + index) * 1.5;
      sprite.position.set(px, (river ? WATER_LEVEL : terrainHeightAt(px, pz)) + 0.5, pz);
      sprite.visible = sprite.position.distanceTo(camera.position) < 85 && (quality !== 'low' || index % 2 === 0);
    }
    for (const shrine of shrines) {
      const pressure = shrineDisturbance(game, shrine.group.position);
      shrine.light.intensity = 22 * (1 - pressure * (0.32 + Math.sin(now * 1.7) * 0.09));
      shrine.lantern.color.setRGB(1.7 * (1 - pressure * 0.4), 0.85 * (1 - pressure * 0.35), 0.35);
      shrine.bell.rotation.z = Math.sin(now * 2.6) * 0.13 * pressure;
      for (let i = 0; i < shrine.papers.length; i++) {
        const p = shrine.papers[i];
        p.rotation.x = -pressure * (0.55 + Math.sin(now * 2.1 + i) * 0.07);
        p.rotation.z = p.userData.restAngle + pressure * Math.sin(now * 1.3 + i) * 0.035;
      }
    }
    silhouettes.forEach((figure, i) => {
      const opacity = scares ? sweepVisibility(game, figure.position, i) : 0;
      figure.material.opacity = opacity; figure.visible = opacity > 0.005;
      if (figure.visible) figure.rotation.y = Math.atan2(camera.position.x - figure.position.x, camera.position.z - figure.position.z);
    });
    const canRun = scares && game?.phase === 'playing' && game.grace <= 0
      && !['chase', 'rush'].includes(game.enemy.mode);
    if (!canRun) run = null;
    if (canRun && !run && now >= nextRun) {
      const path = findDistantRun(game.player, data, runRandom, clearRunView);
      if (path) {
        run = { ...path, startedAt: now, facing: Math.atan2(
          game.player.x - (path.start.x + path.end.x) / 2, game.player.z - (path.start.z + path.end.z) / 2) };
        game.events.push({ type: 'shadow-pass', from: { ...path.start }, to: { ...path.end } });
      }
      nextRun = now + (path ? 60 + runRandom() * 35 : 8);
    }
    const running = run && distantRunPosition(run, now, game.player);
    runner.visible = !!running;
    if (running) {
      runner.position.set(running.x, heightAt(running.x, running.z) + 0.08, running.z);
      runner.rotation.y = run.facing;
      runnerMaterial.opacity = Math.min(1, running.progress * 12, (1 - running.progress) * 12) * 0.9;
    } else run = null;
    const eligible = scares && game?.phase === 'playing' && !insideHut(game.player)
      && game.grace <= 0 && !['chase', 'rush'].includes(game.enemy.mode);
    const target = eligible ? reflectionTarget(game.player) : null;
    if (target && now >= nextReflection) {
      reflectionStart = now; reflectionUntil = now + 2.8; reflectionYaw = game.player.yaw;
      nextReflection = now + 65 + found * 3;
      reflection.position.set(target.x, target.y, target.z);
      reflectionSurface.set(target.surfaceX, target.surfaceZ);
      reflection.lookAt(camera.position.x, WATER_LEVEL * 2 - camera.position.y, camera.position.z);
    }
    const turn = game ? Math.abs(Math.atan2(Math.sin(game.player.yaw - reflectionYaw), Math.cos(game.player.yaw - reflectionYaw))) : 0;
    if (!target || turn > 0.3) reflectionUntil = 0;
    activeReflection = !!target && now < reflectionUntil;
    const age = now - reflectionStart;
    reflection.material.opacity = activeReflection
      ? Math.sin(clamp(age / 2.8, 0, 1) * Math.PI) * 0.75 : 0;
    reflection.visible = false;
  }
  return { update, root, reflection, reflectionSurface, rituals, silhouettes, lowMist, runner,
    get runningSilhouette() { return run; },
    get reflectionActive() { return activeReflection; } };
}
