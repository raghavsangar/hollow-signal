import * as THREE from 'three';
import {
  EAST_HIGHLANDS, heightAt, walkHeightAt, randomGenerator,
} from './geography.js';
import { frame, piece, batch } from './landmark-mesh.js';
import { canvasTexture, instances, signTexture } from './visuals.js';
import { buildEastHighlandScenes } from './east-highlands-scenes.js';

const pi = Math.PI, up = new THREE.Vector3(0, 1, 0), v = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildEastHighlandsWorld(scene, materials, plaster, ribbon, foliageTex, glowMap) {
  const eh = EAST_HIGHLANDS;
  const random = randomGenerator(94821);
  const root = frame(scene);
  root.name = 'east-highlands-world';
  const box = new THREE.BoxGeometry(1, 1, 1), cyl = new THREE.CylinderGeometry(1, 1, 1, 12);
  const sphere = new THREE.SphereGeometry(1, 10, 8), plane = new THREE.PlaneGeometry(1, 1);
  const block = (p, m, x, y, z, w, h, d, c) => piece(p, box, m, x, y, z, w, h, d, c);
  const oval = (p, m, x, y, z, w, h, d, c) => piece(p, sphere, m, x, y, z, w, h, d, c);
  function rod(p, a, b, r, m, c) {
    const dir = v(...b).sub(v(...a)), mid = v(...a).addScaledVector(dir, .5);
    const o = piece(p, cyl, m, mid.x, mid.y, mid.z, r, dir.length(), r, c);
    o.quaternion.setFromUnitVectors(up, dir.normalize());
    return o;
  }

  // ── 1. DEDICATED EAST HIGHLAND TERRAIN MESH (Overlaps Stillwater x=560..620 and eastern ridge x=1175..1220 cleanly!) ──
  const xMin = 560, xMax = 1220, zMin = -260, zMax = 520, segX = 264, segZ = 312;
  const hGeo = new THREE.PlaneGeometry(xMax - xMin, zMax - zMin, segX, segZ).rotateX(-pi / 2);
  hGeo.translate((xMin + xMax) / 2, 0, (zMin + zMax) / 2);
  const hPos = hGeo.attributes.position, hCol = [];
  for (let i = 0; i < hPos.count; i++) {
    const x = hPos.getX(i), z = hPos.getZ(i), y = heightAt(x, z);
    hPos.setY(i, y);
    const inFarm = z > 235 && z < 415 && x > 635 && x < 960;
    const inForest = z < 120 && x > 570 && x < 1060;
    const col = new THREE.Color(inFarm ? 0x76854d : inForest ? 0x526342 : 0x7d8a67);
    col.multiplyScalar(.88 + random() * .12);
    hCol.push(col.r, col.g, col.b);
  }
  hGeo.setAttribute('color', new THREE.Float32BufferAttribute(hCol, 3));
  hGeo.computeVertexNormals();
  const hTerrain = new THREE.Mesh(hGeo, materials.ground);
  hTerrain.name = 'east-highland-terrain';
  hTerrain.receiveShadow = true;
  scene.add(hTerrain);

  // ── 2. SHARED HIGHLAND TEXTURES & MATERIALS ──
  const koushiTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#382920'; ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 12) {
      ctx.fillStyle = x % 24 ? '#4d392c' : '#251a14'; ctx.fillRect(x, 0, 8, s);
    }
    ctx.fillStyle = '#241a14';
    for (let y = 0; y < s; y += 64) ctx.fillRect(0, y, s, 6);
  });
  koushiTex.wrapS = koushiTex.wrapT = THREE.RepeatWrapping;
  const koushiMat = new THREE.MeshStandardMaterial({ map: koushiTex, roughness: .82 });

  const copperRoofMat = new THREE.MeshStandardMaterial({ color: 0x5d7a6e, roughness: .55, metalness: .22 });
  const darkRoofMat = new THREE.MeshStandardMaterial({ color: 0x2c333b, roughness: .58, metalness: .16 });
  const cedar = new THREE.MeshStandardMaterial({ color: 0x6b452a, roughness: .80 });
  const darkTimber = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: .82 });
  const vermilion = new THREE.MeshStandardMaterial({ color: 0xb73226, roughness: .65 });
  const sandstone = new THREE.MeshStandardMaterial({ color: 0xd2c4a6, roughness: .86 });
  const creamWall = plaster.clone(); creamWall.color.set(0xede6d5);
  const shojiTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#ffe3a8'; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#3a2618';
    for (let i = 0; i <= 6; i++) ctx.fillRect(i * (s / 6) - 2, 0, 4, s);
    for (let j = 0; j <= 8; j++) ctx.fillRect(0, j * (s / 8) - 2, s, 4);
  });
  const shojiMat = new THREE.MeshStandardMaterial({
    map: shojiTex, emissive: 0xffb352, emissiveMap: shojiTex, emissiveIntensity: .55, roughness: .65,
  });
  const lampGlow = new THREE.MeshStandardMaterial({ color: 0xffe4a6, emissive: 0xffb44b, emissiveIntensity: .75, roughness: .42 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xdab258, metalness: .72, roughness: .3 });
  const mossStone = materials.stone.clone(); mossStone.color.set(0x636c5b);
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xd4c29a, roughness: .94 });
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xf7f3ea, roughness: .7, side: THREE.DoubleSide });
  const sakuraMat = new THREE.MeshStandardMaterial({ color: 0xf4a5be, emissive: 0x4b1d2b, emissiveIntensity: .12, roughness: .85 });
  const autumnRed = new THREE.MeshStandardMaterial({ color: 0xc94225, roughness: .84 });
  const autumnGold = new THREE.MeshStandardMaterial({ color: 0xdd8c26, roughness: .84 });
  const solid = new THREE.MeshStandardMaterial({ roughness: .85 });

  // ── 3. BROAD HIGHLAND ARTERIAL HIGHWAY, LANE LINES, GREEN DIRECTION BOARDS & RIVER RIBBON ──
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xeae6da, roughness: .82 });
  const steelPost = new THREE.MeshStandardMaterial({ color: 0x8f989e, metalness: .62, roughness: .40 });
  const greenSignTex = (lines) => canvasTexture(512, (ctx, s) => {
    ctx.canvas.height = 256;
    ctx.fillStyle = '#0c5c39'; ctx.fillRect(0, 0, s, 256);
    ctx.strokeStyle = '#f2f7f4'; ctx.lineWidth = 8; ctx.strokeRect(10, 10, s - 20, 236);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 30px sans-serif'; ctx.textAlign = 'left';
    lines.forEach((line, idx) => ctx.fillText(line, 26, 66 + idx * 62, s - 52));
  });
  const signGroup = frame(root); signGroup.name = 'east-town-direction-boards';
  const dirBoard = (x, z, yaw, lines, gantry = false) => {
    const y = heightAt(x, z), sg = frame(signGroup, x, y, z, yaw);
    const w = 5.2, h = 2.4;
    if (gantry) {
      piece(sg, cyl, steelPost, -3.2, 2.95, 0, .14, 6.9, .14);
      rod(sg, [-3.2, 6.1, 0], [3.0, 6.1, 0], .12, steelPost);
      block(sg, steelPost, .6, 5.2, -.06, w + .2, h + .2, .10);
      const m = new THREE.MeshStandardMaterial({ map: greenSignTex(lines), emissiveMap: greenSignTex(lines), roughness: .38, emissive: 0xffffff, emissiveIntensity: .32 });
      piece(sg, plane, m, .6, 5.2, .01, w, h, 1);
      piece(sg, plane, m, .6, 5.2, -.13, w, h, 1).rotation.y = pi;
    } else {
      for (const sx of [-1.7, 1.7]) piece(sg, cyl, steelPost, sx, 1.92, 0, .10, 4.96, .10);
      block(sg, steelPost, 0, 3.8, -.06, w + .18, h + .18, .10);
      const tex = greenSignTex(lines);
      const m = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, roughness: .38, emissive: 0xffffff, emissiveIntensity: .32 });
      piece(sg, plane, m, 0, 3.8, .01, w, h, 1);
      piece(sg, plane, m, 0, 3.8, -.13, w, h, 1).rotation.y = pi;
    }
  };
  // Broaden passRoad highway cleanly past TERRACE_ROADS[2] junction (zero rail crossing or asphalt lip!)
  const p0 = eh.passRoad[0], p1 = eh.passRoad[1], pLen = Math.hypot(p1.x - p0.x, p1.z - p0.z), pT = Math.min(.25, 4.2 / pLen);
  const passStart = { x: p0.x + (p1.x - p0.x) * pT, z: p0.z + (p1.z - p0.z) * pT, y: p0.y + (p1.y - p0.y) * pT };
  ribbon([passStart, ...eh.passRoad.slice(1, 4)], 10.8, materials.asphalt, .095).name = 'east-pass-broad-highway';
  ribbon(eh.passRoad.slice(3), 9.4, materials.asphalt, .045).name = 'east-main-boulevard';
  for (const road of eh.roads) {
    if (road === eh.passRoad) continue;
    const w = road === eh.southStreet ? 7.6 : 6.0;
    const r = ribbon(road, w, materials.asphalt, .04);
    r.name = 'highland-asphalt-road';
  }
  const laneDashes = [];
  for (let i = 1; i < eh.passRoad.length; i++) {
    const a = eh.passRoad[i - 1], b = eh.passRoad[i], len = Math.hypot(b.x - a.x, b.z - a.z);
    for (let d = i === 1 ? 7 : 0; d < len; d += 7) {
      const t0 = d / len, t1 = Math.min(d + 3.0, len) / len;
      const p0 = { x: a.x + (b.x - a.x) * t0, z: a.z + (b.z - a.z) * t0 };
      const p1 = { x: a.x + (b.x - a.x) * t1, z: a.z + (b.z - a.z) * t1 };
      const y0 = heightAt(p0.x, p0.z) + .09, y1 = heightAt(p1.x, p1.z) + .09;
      const vec = v(p1.x - p0.x, y1 - y0, p1.z - p0.z);
      laneDashes.push({ x: (p0.x + p1.x) / 2, y: (y0 + y1) / 2, z: (p0.z + p1.z) / 2, sx: .15, sy: .02, sz: vec.length(),
        q: new THREE.Quaternion().setFromUnitVectors(v(0, 0, 1), vec.normalize()) });
    }
    if (i <= 2) {
      const dx = b.x - a.x, dz = b.z - a.z, nx = dz / len, nz = -dx / len;
      const segs = Math.max(2, Math.ceil(len / 4.5));
      for (const side of [-1, 1]) {
        for (let k = 0; k < segs; k++) {
          const t0 = k / segs, t1 = (k + 1) / segs;
          if (i === 1 && t0 * len < 10.5) continue;
          const x0 = a.x + dx * t0 + nx * side * 5.4, z0 = a.z + dz * t0 + nz * side * 5.4;
          const x1 = a.x + dx * t1 + nx * side * 5.4, z1 = a.z + dz * t1 + nz * side * 5.4;
          const y0 = heightAt(x0, z0), y1 = heightAt(x1, z1);
          piece(signGroup, cyl, steelPost, x0, y0 + .38, z0, .06, .82, .06);
          rod(signGroup, [x0, y0 + .72, z0], [x1, y1 + .72, z1], .07, steelPost);
        }
      }
    }
  }
  instances(root, box, stripeMat, laneDashes, false);
  dirBoard(552, 145.0, pi / 2, ['↑ KIRI HIGHLANDS (霧高原)', '→ KIRI RAILWAY STATION · PADDIES', '← STILLWATER WATERFRONT'], true);
  dirBoard(638.5, 145.4, pi / 2, ['↑ SHOPPING ST · SAKURA BRIDGE', '→ KIRI RAILWAY STATION (霧駅)', '← SACRED FOREST SHRINES']);
  dirBoard(761.0, 145.4, pi / 2, ['↑ SAKURA HORIZON BRIDGE', '← KIRI SHOPPING ST (商店街)', '→ KIRI RAILWAY STATION · FARMLANDS']);
  dirBoard(836.0, 205.8, 0, ['↓ KIRI RAILWAY STATION (霧駅)  150m', '↓ GOLDEN RICE PADDIES', '← KIRI STONE BRIDGE']);
  batch(signGroup);
  for (const fp of eh.forestPaths) {
    const f = ribbon(fp, 3.6, materials.stone, .04);
    f.name = 'highland-forest-path';
  }

  // Variable-width Upper Highland River water surface (flows x=1280 -> x=504 into East Stream)
  const riverTex = canvasTexture(256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, s, 0);
    g.addColorStop(0, '#163f38'); g.addColorStop(.5, '#255c4f'); g.addColorStop(1, '#163f38');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = i % 3 ? '#ffffff22' : '#7ad2be24';
      ctx.fillRect(random() * s, random() * s, 2 + random() * 5, 16 + random() * 32);
    }
  });
  riverTex.wrapS = riverTex.wrapT = THREE.RepeatWrapping; riverTex.repeat.set(1, 24);
  const riverMat = new THREE.MeshStandardMaterial({
    map: riverTex, emissive: 0x0e2a25, emissiveIntensity: .28, roughness: .09, metalness: .38, transparent: true, opacity: .94, side: THREE.DoubleSide,
  });
  {
    const rp = eh.riverPts, pos = [], uv = [], idx = [];
    const sub = [];
    for (let i = 1; i < rp.length; i++) {
      const a = rp[i - 1], b = rp[i], steps = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 8));
      for (let j = i === 1 ? 0 : 1; j <= steps; j++) {
        const t = j / steps;
        sub.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: a.y + (b.y - a.y) * t, w: a.w + (b.w - a.w) * t });
      }
    }
    let acc = 0;
    for (let i = 0; i < sub.length; i++) {
      const a = sub[Math.max(0, i - 1)], b = sub[Math.min(sub.length - 1, i + 1)];
      const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz) || 1;
      if (i) acc += Math.hypot(sub[i].x - sub[i - 1].x, sub[i].z - sub[i - 1].z);
      const nx = dz / len, nz = -dx / len;
      pos.push(sub[i].x - nx * (sub[i].w / 2 + 1.5), sub[i].y, sub[i].z - nz * (sub[i].w / 2 + 1.5));
      pos.push(sub[i].x + nx * (sub[i].w / 2 + 1.5), sub[i].y, sub[i].z + nz * (sub[i].w / 2 + 1.5));
      uv.push(0, acc / 12, 1, acc / 12);
      if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    rGeo.setIndex(idx); rGeo.computeVertexNormals();
    const rMesh = new THREE.Mesh(rGeo, riverMat);
    rMesh.name = 'highland-upper-river'; rMesh.receiveShadow = true;
    root.add(rMesh);
  }

  // ── 4. KYOTO TOWNSHIP, STONE EMBANKMENTS, BRIDGES & FISHING DECKS ──
  const valleyGroup = frame(root);
  valleyGroup.name = 'east-highland-valley';
  const townGroup = frame(valleyGroup);
  townGroup.name = 'kyoto-highland-township';

  // Dressed stone retaining river walls + crimson bank railings running flush to EVERY bridge & deck ramp (2m granularity, zero gaps!)
  for (let x = 598; x <= 938; x += 2) {
    let rz = 180, rw = 16;
    for (let i = 1; i < eh.riverPts.length; i++) {
      const a = eh.riverPts[i - 1], b = eh.riverPts[i];
      if ((a.x >= x && b.x <= x) || (b.x >= x && a.x <= x)) {
        const t = (x - a.x) / ((b.x - a.x) || 1);
        rz = a.z + (b.z - a.z) * t; rw = a.w + (b.w - a.w) * t; break;
      }
    }
    for (const s of [-1, 1]) {
      const bz = rz + s * (rw / 2 + .6);
      if (eh.bridges.some(b => Math.abs(x - b.x) < b.width / 2 - .15)) continue;
      if (eh.fishingDecks.some(dk => Math.abs(x - dk.x) < dk.rampW / 2 + .2 && ((s < 0 && dk.side === 1) || (s > 0 && dk.side === -1)))) continue;
      block(townGroup, materials.stone, x, eh.level - 1.25, bz, 2.2, 2.7, 1.1);
      block(townGroup, vermilion, x, eh.level + .88, bz, 2.2, .12, .12);
      if (x % 6 === 0) block(townGroup, vermilion, x, eh.level + .45, bz, .14, .95, .14);
      if (x % 30 === 0) {
        block(townGroup, materials.stone, x, eh.level + .65, bz - s * .9, .55, 1.3, .55);
        block(townGroup, lampGlow, x, eh.level + 1.48, bz - s * .9, .42, .42, .42);
        piece(townGroup, new THREE.ConeGeometry(.52, .34, 4), materials.stone, x, eh.level + 1.85, bz - s * .9).rotation.y = pi / 4;
      }
    }
  }

  // Four Cross-River Bridges (3 Kyoto bridges + Sakura Horizon Vista Bridge, copilot-image-d6d6f2, 67a7e8, 3b513c)
  for (const b of eh.allBridges) {
    const bg = frame(townGroup, b.x, eh.level, b.z, b.yaw);
    const matDeck = b.style === 'stone' ? materials.asphalt : b.style === 'crimson' ? cedar : darkTimber;
    const matRail = b.style === 'stone' ? sandstone : b.style === 'crimson' ? vermilion : darkTimber;
    const segs = 16;
    for (let i = 0; i < segs; i++) {
      const u0 = -1 + (i / segs) * 2, u1 = -1 + ((i + 1) / segs) * 2;
      const z0 = u0 * (b.len / 2), z1 = u1 * (b.len / 2);
      const y0 = b.arch * (1 - u0 * u0), y1 = b.arch * (1 - u1 * u1);
      const segLen = Math.hypot(z1 - z0, y1 - y0) + .06, pitch = -Math.atan2(y1 - y0, z1 - z0);
      const slab = block(bg, matDeck, 0, (y0 + y1) / 2 - .12, (z0 + z1) / 2, b.width, .28, segLen);
      slab.rotation.x = pitch;
      for (const s of [-1, 1]) {
        const rx = s * (b.width / 2 - .16);
        if (b.style === 'stone') {
          const curb = block(bg, matRail, rx, (y0 + y1) / 2 + .20, (z0 + z1) / 2, .26, .42, segLen);
          curb.rotation.x = pitch;
          const cap = block(bg, matRail, rx, (y0 + y1) / 2 + .92, (z0 + z1) / 2, .30, .18, segLen);
          cap.rotation.x = pitch;
          if (i % 2 === 0) block(bg, matRail, rx, (y0 + y1) / 2 + .54, (z0 + z1) / 2, .18, .68, .22);
        } else {
          if (i % 2 === 0) block(bg, matRail, rx, (y0 + y1) / 2 + .52, (z0 + z1) / 2, .18, 1.04, .18);
          const topBar = block(bg, matRail, rx, (y0 + y1) / 2 + 1.0, (z0 + z1) / 2, .24, .14, segLen);
          topBar.rotation.x = pitch;
          if (b.style === 'crimson' && i % 2 === 0) block(bg, goldMat, rx, (y0 + y1) / 2 + 1.14, (z0 + z1) / 2, .20, .12, .20);
        }
      }
    }
    // Solid stone bank abutments sealing bridge ends flush into riverbanks + tidy support piers
    for (const pz of [-b.len / 2 - .8, b.len / 2 + .8]) {
      block(bg, materials.stone, 0, -1.25, pz, b.width + 1.6, 2.7, 2.2);
    }
    const pierZs = b.style === 'vista' ? [-11.5, -4.2, 4.2, 11.5] : [-4.4, 4.4];
    for (const pz of pierZs) {
      const pyArch = b.arch * (1 - Math.pow(pz / (b.len / 2), 2));
      for (const sx of [-b.width * .34, b.width * .34]) {
        block(bg, darkTimber, sx, (pyArch - 2.6) / 2, pz, b.style === 'vista' ? .52 : .38, pyArch + 2.6, b.style === 'vista' ? .52 : .38);
      }
    }
  }

  // Three Wooden Fishing Decks with Open Post & Bar Railings + Animated Koi (copilot-image-b06db3.png)
  const koiList = [];
  for (const dk of eh.fishingDecks) {
    const dg = frame(townGroup, dk.x, dk.y, dk.z);
    block(dg, cedar, 0, -.08, 0, dk.w, .16, dk.d);
    for (const s of [-1, 1]) {
      const rx = s * (dk.w / 2 - .12);
      for (const ry of [.48, .92]) block(dg, darkTimber, rx, ry, 0, .09, .08, dk.d);
      for (const pz of [-dk.d / 2 + .2, 0, dk.d / 2 - .2]) {
        block(dg, darkTimber, rx, -1.0, pz, .20, 3.2, .20);
        block(dg, darkTimber, rx, .52, pz, .13, 1.05, .13);
        block(dg, goldMat, rx, 1.08, pz, .16, .10, .16);
      }
    }
    const fz = dk.side * (dk.d / 2 - .12);
    for (const ry of [.48, .92]) block(dg, darkTimber, 0, ry, fz, dk.w, .08, .09);
    for (const px of [-dk.w * .25, dk.w * .25]) block(dg, darkTimber, px, .52, fz, .13, 1.05, .13);
    // Access ramp from embankment down onto fishing deck
    const zStart = dk.bankZ - dk.z, zEnd = -dk.side * (dk.d / 2), dy = eh.level - dk.y;
    const ramp = block(dg, cedar, 0, dy / 2 - .08, (zStart + zEnd) / 2, dk.rampW, .18, Math.hypot(zStart - zEnd, dy) + .2);
    ramp.rotation.x = Math.atan2(dy, zStart - zEnd);
    // Mossy boulders & swimming koi off deck edge
    for (let k = 0; k < 5; k++) {
      const kf = frame(root, dk.x + (k - 2) * 1.1, eh.riverY + .06, dk.z + dk.side * (dk.d / 2 + 2.2));
      oval(kf, solid, 0, 0, 0, .15, .10, .44, k % 2 ? 0xe85a26 : 0xf4eee2);
      koiList.push({ g: kf, cx: dk.x + (k - 2) * .6, cz: dk.z + dk.side * (dk.d / 2 + 2.4), r: 1.5 + k * .35, a0: k * 1.2, sp: .38 + k * .06 });
    }
  }

  // Stone-flagged riverfront Kyoto sidewalks & embankment walkways (tiled cleanly via ribbon, never smearing or covering asphalt!)
  const kyotoPaveMat = materials.paving.clone(); kyotoPaveMat.color.set(0xa5998c);
  for (const [sz, sw] of [[146.1, 3.0], [163.5, 13.0], [198.5, 13.0], [216.8, 5.2]]) {
    const p = ribbon([{ x: 595, z: sz }, { x: 938, z: sz }], sw, kyotoPaveMat, .025);
    p.name = 'kyoto-stone-walkway';
  }
  // Stone steps descending river embankment walls every ~60m (copilot-image-67a7e8.png)
  for (const sx of [612, 672, 742, 812, 882]) {
    for (let st = 0; st < 5; st++) {
      block(townGroup, materials.stone, sx, eh.level - .15 - st * .38, 171.2 + st * .42, 2.8, .4, .6);
      block(townGroup, materials.stone, sx, eh.level - .15 - st * .38, 190.2 - st * .42, 2.8, .4, .6);
    }
  }

  // Kyoto-Styled Machiya & Ryokan Townhouses (copilot-image-d6d6f2.png & 67a7e8.png)
  const gable = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-.5, 0), new THREE.Vector2(.5, 0), new THREE.Vector2(0, 1)]),
    { depth: 1, bevelEnabled: false }).translate(0, 0, -.5).rotateY(pi / 2);
  const deciduousTex = (c1, c2) => canvasTexture(256, (ctx, s) => {
    ctx.strokeStyle = '#3b281c'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(s / 2, s * .95); ctx.lineTo(s / 2, s * .35);
    ctx.moveTo(s / 2, s * .56); ctx.lineTo(s * .24, s * .32);
    ctx.moveTo(s / 2, s * .52); ctx.lineTo(s * .76, s * .28); ctx.stroke();
    for (let i = 0; i < 420; i++) {
      const a = random() * pi * 2, r = Math.sqrt(random()) * s * .36;
      const x = s / 2 + Math.cos(a) * r * 1.15, y = s * .40 + Math.sin(a) * r * .85;
      ctx.fillStyle = i % 3 ? c1 : c2;
      ctx.beginPath(); ctx.ellipse(x, y, 4 + random() * 6, 3 + random() * 5, a, 0, pi * 2); ctx.fill();
    }
  });
  const sakuraLeafMat = new THREE.MeshStandardMaterial({ map: deciduousTex('#f5a9c0', '#fce0ea'), alphaTest: .35, side: THREE.DoubleSide, roughness: .9, emissive: 0x3b1824, emissiveIntensity: .14 });
  const redLeafMat = new THREE.MeshStandardMaterial({ map: deciduousTex('#c93d22', '#e8682e'), alphaTest: .35, side: THREE.DoubleSide, roughness: .9, emissive: 0x361108, emissiveIntensity: .14 });
  const goldLeafMat = new THREE.MeshStandardMaterial({ map: deciduousTex('#d98d24', '#f2ba49'), alphaTest: .35, side: THREE.DoubleSide, roughness: .9, emissive: 0x382206, emissiveIntensity: .14 });
  const treeOrn = (p, x, y, z, mat, s = 1) => {
    const g = frame(p, x, y, z); g.scale.setScalar(s);
    piece(g, cyl, materials.bark, 0, 1.4, 0, .20, 2.8, .20);
    for (let i = 0; i < 4; i++) {
      const card = piece(g, plane, mat, 0, 3.6 + (i % 2) * .3, 0, 5.6, 5.6, 1);
      card.rotation.y = i * pi / 4;
    }
  };

  for (const [idx, h] of eh.houses.entries()) {
    const hg = frame(townGroup, h.x, h.y, h.z, h.yaw);
    const roofM = h.copperRoof ? copperRoofMat : darkRoofMat;
    block(hg, materials.stone, 0, .25, 0, h.w + .3, .5, h.d + .3);
    if (!h.open) {
      block(hg, koushiMat, 0, 1.9, 0, h.w, 3.0, h.d);
      block(hg, creamWall, 0, 4.9, 0, h.w - .1, 3.0, h.d - .1);
      block(hg, shojiMat, 0, 4.9, h.d / 2 + .02, h.w * .74, 1.35, .08);
      block(hg, shojiMat, 0, 1.9, h.d / 2 + .02, h.w * .68, 1.75, .08);
    } else {
      for (const [uw, ud, ux, uz] of [
        [.35, h.d, -h.w / 2, 0], [.35, h.d, h.w / 2, 0], [h.w, .35, 0, -h.d / 2],
        [4.8, .35, -3.9, h.d / 2], [4.8, .35, 3.9, h.d / 2],
      ]) {
        block(hg, koushiMat, ux, 1.9, uz, uw, 3.0, ud);
      }
      block(hg, creamWall, 0, 4.9, 0, h.w - .1, 3.0, h.d - .1);
      block(hg, shojiMat, 0, 4.9, h.d / 2 + .02, h.w * .78, 1.35, .08);
      block(hg, cedar, 0, .34, 0, h.w - .6, .08, h.d - .6);
      block(hg, cedar, -2.4, .75, -1.0, 1.4, .4, 1.1);
      for (const nx of [-.65, 0, .65]) block(hg, idx % 2 ? vermilion : copperRoofMat, nx, 2.7, h.d / 2 + .18, .55, .95, .05);
    }
    // 2F Wooden balcony railing + shopfront bench
    block(hg, darkTimber, 0, 3.85, h.d / 2 + .35, h.w * .76, .55, .08);
    block(hg, cedar, 3.4, .46, h.d / 2 + .55, 1.8, .44, .55);
    for (const side of [-1, 1]) {
      const lowerEave = block(hg, roofM, 0, 3.45, side * (h.d / 2 + .65), h.w + 1.0, .16, 1.45);
      lowerEave.rotation.x = side * .28;
      const upperSlope = block(hg, roofM, 0, 7.2, side * (h.d * .27), h.w + 1.2, .22, h.d * .62);
      upperSlope.rotation.x = side * .46;
    }
    piece(hg, gable, creamWall, 0, 6.3, 0, h.w - .2, 1.9, h.d - .2);
    block(hg, roofM, 0, 8.25, 0, h.w + 1.4, .32, .42);
    for (let rx = -h.w / 2; rx <= h.w / 2; rx += 1.1) block(hg, roofM, rx, 8.50, 0, .35, .24, .52);
    const signM = new THREE.MeshStandardMaterial({ map: signTexture(h.name.toUpperCase(), 'KIRI HIGHLANDS', '#2b2019', '#f4deb3', 3.4), roughness: .76 });
    piece(hg, plane, signM, -h.w * .34, 2.55, h.d / 2 + .24, 1.6, .48, 1);
  }
  // Natural alpha-masked autumn maples, ginkgos & pink cherry trees along the Kyoto riverbanks & bridges!
  for (const [tx, tz, m] of [
    [632, 166, sakuraLeafMat], [648, 166, sakuraLeafMat], [648, 196, sakuraLeafMat],
    [755, 166, redLeafMat], [775, 166, goldLeafMat], [755, 196, redLeafMat], [775, 196, redLeafMat],
    [915, 162, sakuraLeafMat], [935, 192, sakuraLeafMat], [848, 166, goldLeafMat], [692, 196, redLeafMat],
  ]) {
    treeOrn(townGroup, tx, eh.level, tz, m, 1.25);
  }

  // ── 5. GIANT SACRED RIVER TORII GATE + FLOATING WATER LANTERNS (copilot-image-f5ca22.png) ──
  const tg = frame(root, eh.riverTorii.x, eh.riverTorii.y, eh.riverTorii.z, eh.riverTorii.yaw);
  tg.name = 'highland-sacred-river-torii';
  const tw = eh.riverTorii.span, th = eh.riverTorii.height;
  for (const s of [-1, 1]) {
    piece(tg, cyl, vermilion, s * tw / 2, th / 2 - .5, 0, .52, th + 2, .52);
    piece(tg, cyl, darkRoofMat, s * tw / 2, .1, 0, .82, 2.2, .82);
  }
  block(tg, vermilion, 0, th - 2.3, 0, tw + 3.2, .58, .58);
  block(tg, vermilion, 0, th - .4, 0, tw + 5.2, .72, .88);
  block(tg, darkRoofMat, 0, th + .12, 0, tw + 5.8, .34, 1.08);
  block(tg, darkRoofMat, 0, th - 1.35, 0, 1.15, 1.45, .68);
  for (const lx of [-2.4, 0, 2.4]) {
    rod(tg, [lx, th - 2.4, 0], [lx, th - 3.6, 0], .03, darkRoofMat);
    piece(tg, cyl, lampGlow, lx, th - 3.9, 0, .28, .55, .28);
  }
  // Floating glowing water lanterns (tōrō nagashi) & fisherman's wooden skiff
  for (let i = 0; i < 24; i++) {
    const fx = 965 + random() * 115, fz = 148 + random() * 44;
    if (Math.hypot(fx - eh.riverTorii.x, fz - eh.riverTorii.z) < 4) continue;
    block(tg, cedar, fz - eh.riverTorii.z, .04, fx - eh.riverTorii.x, .52, .08, .52);
    block(tg, lampGlow, fz - eh.riverTorii.z, .26, fx - eh.riverTorii.x, .36, .36, .36);
  }
  {
    const sk = frame(tg, 6.0, .06, -12.0, .35);
    block(sk, darkTimber, 0, .14, 0, 1.2, .32, 3.8);
    block(sk, lampGlow, 0, .5, 1.7, .24, .32, .24);
  }
  batch(townGroup);
  batch(tg);

  // ── 6. GOLDEN RICE PADDIES & FARMLANDS FOR BIKING (copilot-image-d4c219.png) ──
  const farmGroup = frame(valleyGroup);
  farmGroup.name = 'highland-golden-farmlands';
  const paddyTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#cfac38'; ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 8) {
      ctx.fillStyle = y % 16 ? '#dfbf44' : '#b7942a';
      ctx.fillRect(0, y, s, 6);
    }
    for (let i = 0; i < 1200; i++) {
      ctx.fillStyle = i % 2 ? '#f3dc6b44' : '#85772244';
      ctx.fillRect(random() * s, random() * s, 2, 4);
    }
  });
  paddyTex.wrapS = paddyTex.wrapT = THREE.RepeatWrapping; paddyTex.repeat.set(16, 8);
  const paddyMat = new THREE.MeshStandardMaterial({ map: paddyTex, roughness: .90 });
  const riceTuftGeo = new THREE.PlaneGeometry(.24, .42);
  const riceMat = new THREE.MeshStandardMaterial({ color: 0xdfb93b, roughness: .9, side: THREE.DoubleSide });
  const grassBundMat = new THREE.MeshStandardMaterial({ color: 0x5c7238, roughness: .95 });
  const riceTufts = [];
  for (const fp of eh.farmlands) {
    block(farmGroup, paddyMat, fp.x, eh.level + .05, fp.z, fp.w, .10, fp.d);
    for (const s of [-1, 1]) {
      block(farmGroup, grassBundMat, fp.x, eh.level + .06, fp.z + s * fp.d / 2, fp.w + 1.5, .12, 1.4);
      block(farmGroup, grassBundMat, fp.x + s * fp.w / 2, eh.level + .06, fp.z, 1.4, .12, fp.d + 1.5);
    }
    for (let i = 0; i < 240; i++) {
      riceTufts.push({
        x: fp.x + (random() - .5) * (fp.w - 4),
        y: eh.level + .26,
        z: fp.z + (random() - .5) * (fp.d - 4),
        sx: .9 + random() * .5, sy: .7 + random() * .5, sz: 1, ry: random() * pi,
      });
    }
  }
  for (const sh of eh.farmSheds) {
    const sg = frame(farmGroup, sh.x, sh.y, sh.z, sh.yaw);
    block(sg, cedar, 0, 1.7, 0, sh.w, 3.4, sh.d);
    for (const side of [-1, 1]) {
      const rp = block(sg, darkRoofMat, 0, 3.9, side * sh.d * .28, sh.w + .8, .18, sh.d * .6);
      rp.rotation.x = side * .45;
    }
  }
  batch(farmGroup);
  instances(valleyGroup, riceTuftGeo, riceMat, riceTufts, false);

  const emitters = [];
  buildEastHighlandScenes({
    root: valleyGroup, eh, materials, ribbon, block, rod,
    cedar, darkTimber, darkRoofMat, creamWall, shojiMat, lampGlow, vermilion, goldMat,
    sakuraLeafMat, redLeafMat, treeOrn, emitters,
  });

  // ── 7. DENSE NORTH FOREST & ANCIENT SHIMENAWA CEDAR SHRINES (copilot-image-e9908b.png) ──
  const shrineGroup = frame(valleyGroup);
  shrineGroup.name = 'highland-forest-shrines';
  const treeMat = new THREE.MeshStandardMaterial({ map: foliageTex, alphaTest: .14, side: THREE.DoubleSide, roughness: 1, color: 0x9eb48d, emissive: 0x16261a, emissiveIntensity: .16 });
  const trunkGeo = new THREE.CylinderGeometry(.08, 1, 1, 6), boughGeo = new THREE.PlaneGeometry(1, 1);
  const trunks = [], boughs = [], ferns = [];
  for (const fs of eh.forestShrines) {
    // Colossal moss-textured Goshinboku Sacred Cedar + Shimenawa rope & white zigzag Shide!
    const t = fs.tree, ty = heightAt(t.x, t.z);
    const tg2 = frame(shrineGroup, t.x, ty, t.z);
    piece(tg2, cyl, materials.bark, 0, 12.5, 0, t.r * 1.12, 26, t.r * .82);
    for (let b = 0; b < 5; b++) {
      const a = b * 1.25;
      piece(tg2, cyl, materials.bark, Math.cos(a) * t.r * .62, 1.0, Math.sin(a) * t.r * .62, t.r * .34, 2.4, t.r * .34).rotation.set(Math.sin(a) * .35, 0, -Math.cos(a) * .35);
    }
    for (let tier = 0; tier < 4; tier++) for (let side = 0; side < 4; side++) {
      const a = side * pi / 2 + tier * .8, len = 10.5 - tier * 1.2;
      const bq = piece(tg2, boughGeo, treeMat, Math.cos(a) * len * .45, 13.5 + tier * 2.8, Math.sin(a) * len * .45, len * 1.2, len * 1.35, 1);
      bq.rotation.set(-.35, -a + pi / 2, 0);
    }
    piece(tg2, new THREE.TorusGeometry(t.r * .98, .22, 8, 24), ropeMat, 0, 3.4, 0).rotation.x = pi / 2;
    for (let s = 0; s < 4; s++) {
      const a = s * pi / 2;
      block(tg2, paperMat, Math.cos(a) * (t.r * 1.12), 2.85, Math.sin(a) * (t.r * 1.12), .22, .68, .04).rotation.y = -a + pi / 2;
    }

    // Forest Sanctuary Shrine Hall + mossy steps + paired stone lanterns
    const sg = frame(shrineGroup, fs.x, fs.y, fs.z, fs.yaw);
    block(sg, mossStone, 0, .3, -1.8, 5.2, .6, 4.6);
    for (let st = 0; st < 4; st++) block(sg, mossStone, 0, .08 + st * .15, 1.3 - st * .45, 2.4, .2, .5);
    block(sg, darkTimber, 0, 2.1, -1.8, 3.6, 3.0, 2.8);
    block(sg, shojiMat, 0, 2.0, -.36, 1.3, 1.5, .08);
    for (const s of [-1.4, 1.4]) piece(sg, cyl, cedar, s, 2.1, .15, .14, 3.2, .14);
    for (const s of [-1, 1]) {
      const sr = block(sg, darkRoofMat, 0, 4.1, -1.5 + s * 1.2, 4.8, .18, 2.9);
      sr.rotation.x = s * .42;
      block(sg, mossStone, s * 2.2, .75, 1.8, .58, 1.5, .58);
      block(sg, lampGlow, s * 2.2, 1.68, 1.8, .44, .44, .44);
      piece(sg, new THREE.ConeGeometry(.55, .36, 4), mossStone, s * 2.2, 2.05, 1.8).rotation.y = pi / 4;
    }
    const signM = new THREE.MeshStandardMaterial({ map: signTexture(fs.name.toUpperCase(), 'SACRED FOREST', '#212922', '#e4dcb8', 3.2), roughness: .82 });
    piece(sg, plane, signM, 0, 3.15, .30, 1.9, .58, 1);
  }
  batch(shrineGroup);

  // Dense Instanced North Forest Canopy & Ferns (~540 trees, 3 tiers x 3 boughs for dense look with low alpha overdraw!)
  for (const t of eh.forestTrees) {
    const ty = heightAt(t.x, t.z);
    trunks.push({ x: t.x, y: ty + t.height / 2 - .5, z: t.z, sx: t.radius, sy: t.height + 1, sz: t.radius, ry: t.angle });
    for (const tier of [0, 1.8, 3.6]) for (let side = 0; side < 3; side++) {
      const a = t.angle + side * (pi * 2 / 3) + tier * 2.1, len = (1 - tier * .11) * (8.2 + t.radius * 1.5);
      const dir = v(Math.cos(a), -.18 + tier * .065 + (random() - .5) * .18, Math.sin(a)).normalize();
      const right = v().crossVectors(dir, up).normalize(), norm = v().crossVectors(right, dir).normalize();
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, dir, norm));
      q.multiply(new THREE.Quaternion().setFromAxisAngle(up, (random() - .5) * 1.4));
      const base = ty + t.height * (.24 + tier * .12);
      boughs.push({ x: t.x + dir.x * len / 2, y: base + dir.y * len / 2, z: t.z + dir.z * len / 2, sx: len * 1.42, sy: len * 1.65, sz: len, q });
    }
    if (random() < .60) {
      ferns.push({ x: t.x + (random() - .5) * 4, y: ty + .65, z: t.z + (random() - .5) * 4, sx: 2.0, sy: 1.6, ry: random() * pi });
    }
  }
  instances(valleyGroup, trunkGeo, materials.bark, trunks, false);
  instances(valleyGroup, boughGeo, treeMat, boughs, false);
  instances(valleyGroup, boughGeo, treeMat, ferns, false);

  // Soft forest mist sprites hovering between the ancient cedars
  const mist = [];
  for (let i = 0; i < 14; i++) {
    const mx = 620 + random() * 340, mz = -85 + random() * 175, my = heightAt(mx, mz) + 2.8;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: 0xc2d5cb, transparent: true, opacity: .16, depthWrite: false }));
    sp.position.set(mx, my, mz); sp.scale.set(22, 9, 1);
    valleyGroup.add(sp); mist.push({ sp, x0: mx });
  }

  function animate(t, power, game) {
    riverTex.offset.y = (t * .35) % 1;
    for (const k of koiList) {
      const a = k.a0 + t * k.sp;
      k.g.position.set(k.cx + Math.cos(a) * k.r, eh.riverY + .06, k.cz + Math.sin(a) * k.r);
      k.g.rotation.y = -a;
    }
    for (let i = 0; i < mist.length; i++) mist[i].sp.position.x = mist[i].x0 + Math.sin(t * .08 + i) * 4.5;
    const glow = !game?.life ? .8 : game.life.festival ? 1.1 : .55;
    lampGlow.emissiveIntensity = (.35 + glow * .7) * (power ? 1 : .12);
    shojiMat.emissiveIntensity = (.25 + glow * .5) * (power ? 1 : .08);
  }

  return { root, valleyGroup, hTerrain, emitters, animate };
}
