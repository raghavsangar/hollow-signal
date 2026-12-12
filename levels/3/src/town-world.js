import * as THREE from 'three';
import { ISLAND, LANTERN_MARKET, WATER_LEVEL, heightAt, randomGenerator, shorePoint, walkHeightAt } from './geography.js';
import { BOATHOUSE, DISCOVERIES, ISLAND_BENCH, NIGHT_STALL, createTownBike } from './town-activities.js';
import { frame, piece, batch } from './landmark-mesh.js';
import { canvasTexture, signTexture } from './visuals.js';

export function buildTownWorld(scene, camera, materials, glowMap) {
  const random = randomGenerator(52119);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 12);
  const sphere = new THREE.SphereGeometry(1, 12, 8);
  const plane = new THREE.PlaneGeometry(1, 1);
  const up = new THREE.Vector3(0, 1, 0);

  const wood = materials.wood.clone(); wood.color.set(0x9a7858);
  const darkWood = materials.wood.clone(); darkWood.color.set(0x4b352a);
  const slate = materials.roof.clone(); slate.color.set(0x3f4e59);
  const stone = materials.stone.clone(); stone.color.set(0x97968a);
  const brass = new THREE.MeshStandardMaterial({ color: 0xc49c54, metalness: 0.65, roughness: 0.35 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x3b484d, metalness: 0.55, roughness: 0.45 });
  const paintRed = new THREE.MeshStandardMaterial({ color: 0x9c453a, roughness: 0.6 });
  const paintTeal = new THREE.MeshStandardMaterial({ color: 0x2c6869, roughness: 0.55 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xe6dac1, roughness: 0.75 });

  // Slightly dim, color-saturated lantern paper so colors express richly instead of clipping to white.
  const dimLanternColors = [0xd93026, 0xe87b1e, 0xd9387a, 0xe5ad2a, 0x22a89c];
  const dimLanternMats = dimLanternColors.map(hex => new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: 0,
    roughness: 0.85,
  }));

  function sign(parent, title, sub, x, y, z, w, h, ry = 0, bg = '#233b3d') {
    const mat = new THREE.MeshStandardMaterial({ map: signTexture(title, sub, bg, '#f0deb2', w / h), roughness: 0.72 });
    const s = piece(parent, plane, mat, x, y, z, w, h, 1);
    s.rotation.y = ry;
    return s;
  }

  function rod(parent, a, b, r, mat) {
    const start = new THREE.Vector3(...a), dir = new THREE.Vector3(...b).sub(start);
    const mid = start.addScaledVector(dir, 0.5);
    const o = piece(parent, cyl, mat, mid.x, mid.y, mid.z, r, dir.length(), r);
    o.quaternion.setFromUnitVectors(up, dir.normalize());
    return o;
  }

  // 1. Heron Isle permanent natural scenery (visible in both modes, matching ISLAND terrain + ISLAND_DOCK)
  const islandGroup = frame(scene, ISLAND.x, 0, ISLAND.z);
  islandGroup.name = 'heron-isle-scenery';
  const isleTop = heightAt(ISLAND.x, ISLAND.z);
  const pineLeaf = new THREE.MeshStandardMaterial({ color: 0x455f44, roughness: 0.95 });
  const sakuraLeaf = new THREE.MeshStandardMaterial({ color: 0xd98fa6, roughness: 0.85 });
  // Central gnarled pine and spring sakura accents
  rod(islandGroup, [0.4, isleTop - 0.3, -0.5], [1.1, isleTop + 4.8, 0.3], 0.28, darkWood);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.15;
    piece(islandGroup, new THREE.IcosahedronGeometry(1.5 - i * 0.12, 1), pineLeaf,
      1.1 + Math.cos(a) * 1.2, isleTop + 3.4 + i * 0.48, 0.3 + Math.sin(a) * 1.2, 1.5, 0.75, 1.5);
  }
  const sakuraBranches = [];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26;
    sakuraBranches.push(piece(islandGroup, new THREE.IcosahedronGeometry(0.95, 1), sakuraLeaf,
      -2.2 + Math.cos(a) * 1.1, isleTop + 2.5 + (i % 2) * 0.6, -2.0 + Math.sin(a) * 1.1, 1.2, 0.7, 1.2));
  }
  rod(islandGroup, [-2.2, isleTop - 0.2, -2.0], [-2.2, isleTop + 2.4, -2.0], 0.16, darkWood);
  // Overlook bench at ISLAND_BENCH
  const bx = ISLAND_BENCH.x - ISLAND.x, bz = ISLAND_BENCH.z - ISLAND.z, by = heightAt(ISLAND_BENCH.x, ISLAND_BENCH.z);
  const bench = frame(islandGroup, bx, by, bz, ISLAND_BENCH.yaw);
  piece(bench, box, wood, 0, 0.45, 0, 2.2, 0.08, 0.65);
  piece(bench, box, wood, 0, 0.82, -0.28, 2.2, 0.38, 0.07);
  for (const sx of [-0.85, 0.85]) piece(bench, box, steel, sx, 0.22, 0, 0.08, 0.44, 0.58);
  // Stone lantern on the island peak
  const isleLampMat = new THREE.MeshStandardMaterial({ color: 0xf4c87a, emissive: 0xffa73d, emissiveIntensity: 0 });
  piece(islandGroup, box, stone, -1.6, isleTop + 0.25, 1.8, 0.75, 0.5, 0.75);
  piece(islandGroup, cyl, stone, -1.6, isleTop + 0.9, 1.8, 0.18, 0.9, 0.18);
  piece(islandGroup, box, isleLampMat, -1.6, isleTop + 1.52, 1.8, 0.36, 0.38, 0.36);
  piece(islandGroup, new THREE.ConeGeometry(0.62, 0.42, 4), stone, -1.6, isleTop + 1.9, 1.8).rotation.y = Math.PI / 4;
  // Shoreline rocks around the islet
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2;
    if (Math.abs(Math.sin(a)) < 0.28 && Math.cos(a) < -0.5) continue; // Keep dock clear
    const rx = Math.cos(a) * (ISLAND.radius - 0.6), rz = Math.sin(a) * (ISLAND.radius - 0.6);
    piece(islandGroup, new THREE.IcosahedronGeometry(0.85 + random() * 0.7, 1), stone,
      rx, heightAt(ISLAND.x + rx, ISLAND.z + rz) - 0.1, rz, 1.1, 0.65, 1.1);
  }
  batch(islandGroup);

  // 2. Town Life exclusive container
  const townGroup = frame(scene);
  townGroup.name = 'town-life-props';
  townGroup.visible = false;

  // 2a. Lantern Quay Boathouse (permanent landmark on the town map)
  const bhY = heightAt(BOATHOUSE.x, BOATHOUSE.z);
  const boathouse = frame(scene, BOATHOUSE.x, bhY, BOATHOUSE.z, BOATHOUSE.yaw);
  boathouse.name = 'lantern-quay-boathouse';
  piece(boathouse, box, stone, 0, 0.15, 0, 6.6, 0.3, 5.2);
  piece(boathouse, box, wood, 0, 1.65, -2.2, 6.2, 2.8, 0.22);
  for (const sx of [-3.0, 3.0]) piece(boathouse, box, wood, sx, 1.65, 0, 0.22, 2.8, 4.6);
  for (const sx of [-1.85, 1.85]) piece(boathouse, box, wood, sx, 1.65, 2.2, 2.3, 2.8, 0.22);
  piece(boathouse, box, wood, 0, 2.75, 2.2, 1.6, 0.6, 0.22);
  for (const sx of [-1, 1]) {
    const r = piece(boathouse, box, slate, sx * 1.75, 3.45, 0, 3.85, 0.16, 5.4);
    r.rotation.z = -sx * 0.42;
  }
  // Boathouse rental counter & oars
  piece(boathouse, box, darkWood, 0, 0.72, 1.1, 2.4, 0.9, 0.7);
  for (const sx of [-0.9, 0.9]) {
    piece(boathouse, new THREE.TorusGeometry(0.32, 0.08, 8, 18), paintRed, sx * 2.2, 1.65, 2.36);
    rod(boathouse, [sx * 1.4, 0.35, 2.34], [sx * 1.4, 2.25, 2.34], 0.035, wood);
  }
  sign(boathouse, 'LAKE BOATHOUSE', 'MERE STAR / RENTALS', 0, 2.75, 2.35, 2.8, 0.65);
  const bhLampMat = new THREE.MeshStandardMaterial({ color: 0xe87b1e, emissive: 0xe87b1e, emissiveIntensity: 0, roughness: 0.85 });
  batch(boathouse);
  const bhLamp = piece(boathouse, sphere, bhLampMat, 0, 2.25, 2.45, 0.18, 0.22, 0.18);
  bhLamp.userData.dimLamp = true;

  // 2b. Rideable Town Bicycles (world-space; strictly 1P, handlebars locked to driving direction)
  const bikeRigs = [];
  const wheelGeo = new THREE.TorusGeometry(0.34, 0.035, 8, 24);
  function makeBikeRig(i, hex = 0x2c6869) {
    const paint = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55 });
    const bikeGroup = frame(townGroup);
    bikeGroup.name = i === 0 ? 'town-rental-bicycle' : `town-rental-bicycle-${i}`;
    bikeGroup.rotation.order = 'YXZ';
    const rearWheel = piece(bikeGroup, wheelGeo, steel, 0, 0.34, 0.56);
    rearWheel.rotation.y = Math.PI / 2;
    const fork = frame(bikeGroup, 0, 0.34, -0.56);
    const frontWheel = piece(fork, wheelGeo, steel, 0, 0, 0);
    frontWheel.rotation.y = Math.PI / 2;
    rod(fork, [0, 0, 0], [0, 0.78, 0.06], 0.024, paint);
    rod(fork, [-0.30, 0.78, 0.06], [0.30, 0.78, 0.06], 0.018, steel);
    for (const s of [-1, 1]) {
      const grip = piece(fork, cyl, darkWood, s * 0.25, 0.78, 0.06, 0.024, 0.11, 0.024);
      grip.rotation.z = Math.PI / 2;
    }
    piece(fork, box, wood, 0, 0.60, -0.10, 0.30, 0.18, 0.22); // front wicker basket
    piece(fork, cyl, brass, 0.17, 0.81, 0.06, 0.03, 0.032, 0.03); // brass bell
    rod(bikeGroup, [0, 0.34, 0.56], [0, 0.78, 0.16], 0.024, paint);
    rod(bikeGroup, [0, 0.78, 0.16], [0, 1.02, -0.49], 0.025, paint);
    rod(bikeGroup, [0, 0.34, 0.10], [0, 0.78, 0.16], 0.024, paint);
    rod(bikeGroup, [0, 0.34, 0.10], [0, 1.02, -0.49], 0.024, paint);
    piece(bikeGroup, box, darkWood, 0, 0.86, 0.18, 0.18, 0.08, 0.26); // saddle
    bikeGroup.remove(fork);
    batch(bikeGroup);
    batch(fork);
    bikeGroup.add(fork);
    return { bikeGroup, fork, frontWheel, rearWheel, paint, color: hex };
  }
  const bikeInit = createTownBike();
  const baseRig = makeBikeRig(0, bikeInit.color);
  baseRig.bikeGroup.position.set(bikeInit.x, heightAt(bikeInit.x, bikeInit.z), bikeInit.z);
  baseRig.bikeGroup.rotation.y = bikeInit.yaw;
  bikeRigs.push(baseRig);

  // 2c. Moonlight Yatai Night Stall (visible after dusk or during festival)
  const yataiPos = NIGHT_STALL;
  const yatai = frame(townGroup, yataiPos.x, walkHeightAt(yataiPos.x, yataiPos.z), yataiPos.z, 0.25);
  yatai.name = 'moonlight-yatai-stall';
  piece(yatai, box, darkWood, 0, 0.48, 0, 3.2, 0.92, 1.4);
  for (const sx of [-1.45, 1.45]) for (const sz of [-0.6, 0.6]) rod(yatai, [sx, 0.9, sz], [sx, 2.45, sz], 0.04, wood);
  piece(yatai, box, paintRed, 0, 2.52, 0, 3.5, 0.18, 1.9);
  piece(yatai, cyl, steel, -0.7, 1.05, 0, 0.28, 0.26, 0.28);
  sign(yatai, 'YATAI', 'EVENING STALL', 0, 2.1, 0.88, 2.2, 0.55, 0, '#4f2822');
  for (let i = 0; i < 4; i++) {
    piece(yatai, sphere, dimLanternMats[i % dimLanternMats.length], -1.05 + i * 0.7, 2.22, 0.85, 0.19, 0.26, 0.19);
  }
  batch(yatai);

  // 2d. Fishing rod & water bobber
  const fishingGroup = frame(townGroup);
  fishingGroup.name = 'town-fishing-rig';
  fishingGroup.visible = false;
  const bobber = frame(fishingGroup);
  piece(bobber, sphere, paintRed, 0, 0.05, 0, 0.09, 0.12, 0.09);
  piece(bobber, sphere, cream, 0, -0.02, 0, 0.09, 0.09, 0.09);
  const fpRod = frame(camera, 0.34, -0.22, -0.45);
  fpRod.visible = false;
  rod(fpRod, [0, 0, 0], [-0.15, 0.38, -2.6], 0.015, wood);

  // 2e. Discovery markers (vintage photograph brass tins + soft lantern halo)
  const tinMat = new THREE.MeshStandardMaterial({ color: 0xb89652, emissive: 0xd9a84e, emissiveIntensity: 0.25, metalness: 0.55, roughness: 0.4 });
  const discoveryMarkers = DISCOVERIES.map(d => {
    const y = d.id === 'rooftop' || d.id === 'observatory' ? d.point.y : walkHeightAt(d.point.x, d.point.z);
    const g = frame(townGroup, d.point.x, y + 0.18, d.point.z);
    g.name = `discovery-${d.id}`;
    piece(g, box, tinMat, 0, 0.25, 0, 0.36, 0.14, 0.28);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowMap,
      color: 0xffd28a,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    halo.position.y = 0.55;
    halo.scale.set(1.4, 1.4, 1);
    g.add(halo);
    return { id: d.id, group: g, halo };
  });

  // 2f. Festival Aftermath colored lantern garlands (stays lit gently for 3 days after festival)
  const aftermathGroup = frame(townGroup);
  aftermathGroup.name = 'festival-aftermath-garlands';
  for (let i = 0; i < 16; i++) {
    const a = LANTERN_MARKET.from + (LANTERN_MARKET.to - LANTERN_MARKET.from) * (i / 15);
    const p = shorePoint(a, 5.2);
    const y = walkHeightAt(p.x, p.z) + 3.1;
    rod(aftermathGroup, [p.x, y - 3.1, p.z], [p.x, y + 0.15, p.z], 0.04, darkWood);
    piece(aftermathGroup, sphere, dimLanternMats[i % dimLanternMats.length], p.x, y - 0.12, p.z, 0.21, 0.29, 0.21);
  }
  batch(aftermathGroup);

  function animate(t, game, now) {
    const inTown = !!now;
    townGroup.visible = inTown;
    const duskPower = inTown ? (now.hour >= 17.5 || now.hour < 6.0 ? 0.85 : 0.0) : (game?.power ? 0.7 : 0);
    isleLampMat.emissiveIntensity = duskPower * 0.42;
    bhLampMat.emissiveIntensity = inTown ? (now.hour >= 17.5 || now.hour < 6.0 || now.festival ? 0.34 : 0.06) : (game?.power ? 0.34 : 0);

    if (!inTown) {
      fpRod.visible = false;
      return;
    }

    // Dim colored lanterns express hue richly without blowing out to white
    const evening = now.hour >= 17.5 || now.hour < 6.0 || now.festival;
    const dimGlow = evening ? 0.34 : 0.06;
    for (const m of dimLanternMats) m.emissiveIntensity = dimGlow;

    for (const b of sakuraBranches) b.visible = now.season === 'spring' || now.season === 'summer';

    // World-space bicycles (handlebar & fork always align with bike.yaw + steer, never camera)
    const life = game.life;
    const bikes = Array.isArray(life.bikes) && life.bikes.length ? life.bikes : (life.bike ? [life.bike] : []);
    while (bikeRigs.length < bikes.length) {
      const idx = bikeRigs.length;
      bikeRigs.push(makeBikeRig(idx, bikes[idx].color));
    }
    const riding = !!life.cycling;
    for (let i = 0; i < bikeRigs.length; i++) {
      const rig = bikeRigs[i], b = bikes[i];
      if (!b) { rig.bikeGroup.visible = false; continue; }
      const isActive = riding && b === life.bike;
      rig.bikeGroup.visible = !(isActive && game.binoculars);
      if (rig.bikeGroup.visible) {
        if (b.color && rig.color !== b.color) { rig.paint.color.setHex(b.color); rig.color = b.color; }
        const sx = Math.sin(b.yaw) * 0.56, cz = Math.cos(b.yaw) * 0.56;
        const fy = walkHeightAt(b.x - sx, b.z - cz), ry = walkHeightAt(b.x + sx, b.z + cz);
        rig.bikeGroup.position.set(b.x, (fy + ry) * 0.5, b.z);
        rig.bikeGroup.rotation.set(Math.atan2(fy - ry, 1.12), b.yaw, b.steer * Math.min(1, Math.abs(b.speed) / 4) * 0.06, 'YXZ');
        rig.fork.rotation.y = b.steer * 0.45;
        if (rig.frontWheel) rig.frontWheel.rotation.x = -b.wheelSpin;
        if (rig.rearWheel) rig.rearWheel.rotation.x = -b.wheelSpin;
      }
    }

    // Night stall during evenings or festivals
    yatai.visible = now.hour >= 18 || now.hour < 2 || now.festival;

    // Fishing rig & bobber
    const fish = life.fishing;
    fishingGroup.visible = !!fish;
    fpRod.visible = !!fish && !game.binoculars;
    if (fish) {
      const p = game.player;
      const bx2 = p.x - Math.sin(p.yaw) * 4.5, bz2 = p.z - Math.cos(p.yaw) * 4.5;
      const dip = fish.bite ? -0.11 + Math.sin(t * 14) * 0.05 : Math.sin(t * 2.5) * 0.025;
      bobber.position.set(bx2, WATER_LEVEL + dip, bz2);
    }

    // Discovery tins hide once collected
    for (const m of discoveryMarkers) {
      m.group.visible = !life.finds.includes(m.id);
      if (m.group.visible) m.halo.material.opacity = 0.28 + 0.14 * Math.sin(t * 2.6);
    }

    // Festival aftermath garlands remain for 3 days after attending a festival
    aftermathGroup.visible = !!now.festivalAftermath || !!now.festival;
  }

  return { animate, islandGroup, boathouse, bikeGroup: bikeRigs[0].bikeGroup };
}
