import * as THREE from 'three';
import {
  EAST_CAMPUS, EAST_STREAM, HIGH_SCHOOL, SAKURA_HOUSE,
  LANTERN_MARKET, YOKOCHO_MARKET, WATER_LEVEL, heightAt, walkHeightAt,
  shorePoint, marketArc, randomGenerator, distance,
} from './geography.js';
import { frame, piece, batch } from './landmark-mesh.js';
import { canvasTexture, instances, signTexture } from './visuals.js';

const pi = Math.PI, up = new THREE.Vector3(0, 1, 0), v = (x, y, z) => new THREE.Vector3(x, y, z);

function stairMesh(parent, a, b, width, steps, riserMat, treadMat, railMat) {
  const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz);
  const g = frame(parent, a.x, a.y, a.z, yaw);
  const run = len / steps, rise = (b.y - a.y) / steps, box = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < steps; i++) {
    const zc = (i + .5) * run, yc = (i + .5) * rise;
    piece(g, box, riserMat, 0, yc / 2, zc, width - .14, Math.max(.2, yc), run + .02);
    piece(g, box, treadMat, 0, (i + 1) * rise - .03, zc, width, .08, run + .04);
  }
  if (railMat) {
    const slope = Math.hypot(len, b.y - a.y), pitch = -Math.atan2(b.y - a.y, len);
    for (const sx of [-width / 2 + .12, width / 2 - .12]) {
      for (let t = 0; t <= 1.001; t += .25) {
        piece(g, box, railMat, sx, t * (b.y - a.y) + .52, t * len, .07, 1.04, .07);
      }
      const bar = piece(g, box, railMat, sx, (b.y - a.y) / 2 + 1.04, len / 2, .07, .07, slope);
      bar.rotation.x = pitch;
    }
  }
}

export function buildEastCampusWorld(scene, materials, plaster, ribbon) {
  const random = randomGenerator(62917);
  const root = frame(scene);
  root.name = 'stillwater-east-and-campus';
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

  // ── TEXTURES & MATERIALS ──
  const schoolTileTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#ddd6c7'; ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 16) for (let x = 0; x < s; x += 32) {
      const n = 208 + ((x * 7 + y * 13) % 18);
      ctx.fillStyle = `rgb(${n},${n - 4},${n - 12})`;
      ctx.fillRect(x + (y % 32 ? 16 : 0) + 1, y + 1, 30, 14);
    }
  });
  schoolTileTex.wrapS = schoolTileTex.wrapT = THREE.RepeatWrapping; schoolTileTex.repeat.set(6, 3);
  const schoolWallMat = new THREE.MeshStandardMaterial({ map: schoolTileTex, roughness: .84 });

  const dirtTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#c89b63'; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = i % 3 ? '#b5864f44' : '#e0b78044';
      ctx.fillRect(random() * s, random() * s, 2 + random() * 2, 2);
    }
  });
  dirtTex.wrapS = dirtTex.wrapT = THREE.RepeatWrapping; dirtTex.repeat.set(8, 5);
  const dirtMat = new THREE.MeshStandardMaterial({ map: dirtTex, roughness: .95 });

  const courtTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#c99357'; ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 8) {
      ctx.fillStyle = y % 16 ? '#be864b' : '#d29c60'; ctx.fillRect(0, y, s, 7);
    }
    ctx.strokeStyle = '#f4f1e6'; ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, s - 28, s - 28);
    ctx.beginPath(); ctx.moveTo(14, s / 2); ctx.lineTo(s - 14, s / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(s / 2, s / 2, 28, 0, pi * 2); ctx.stroke();
    ctx.strokeRect(s / 2 - 30, 14, 60, 48); ctx.strokeRect(s / 2 - 30, s - 62, 60, 48);
  });
  const courtMat = new THREE.MeshStandardMaterial({ map: courtTex, roughness: .38 });

  const winTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#334d5a'; ctx.fillRect(0, 0, s, s);
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, '#4f6e7c'); g.addColorStop(.55, '#2b434f'); g.addColorStop(1, '#ffe4a6');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#e7eaeb';
    for (let x = 0; x <= s; x += 64) ctx.fillRect(x - 3, 0, 6, s);
    for (let y = 0; y <= s; y += 64) ctx.fillRect(0, y - 3, s, 6);
  });
  winTex.wrapS = winTex.wrapT = THREE.RepeatWrapping;
  const schoolWinMat = new THREE.MeshStandardMaterial({ map: winTex, emissive: 0xffcf82, emissiveIntensity: .26, roughness: .22, metalness: .25 });

  const netTex = canvasTexture(128, (ctx, s) => {
    ctx.strokeStyle = '#4e774c'; ctx.lineWidth = 2;
    for (let i = -s; i < s * 2; i += 16) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + s, s);
      ctx.moveTo(i, s); ctx.lineTo(i + s, 0); ctx.stroke();
    }
  });
  netTex.wrapS = netTex.wrapT = THREE.RepeatWrapping; netTex.repeat.set(6, 2);
  const netMat = new THREE.MeshStandardMaterial({ map: netTex, alphaTest: .28, side: THREE.DoubleSide, roughness: .75 });

  const kawaraTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#29313a'; ctx.fillRect(0, 0, s, s);
    for (let x = 0; x < s; x += 16) { ctx.fillStyle = '#3c4652'; ctx.fillRect(x + 2, 0, 10, s); }
    for (let y = 0; y < s; y += 32) { ctx.fillStyle = '#181e24'; ctx.fillRect(0, y, s, 2); }
  });
  kawaraTex.wrapS = kawaraTex.wrapT = THREE.RepeatWrapping; kawaraTex.repeat.set(4, 2);
  const kawaraMat = new THREE.MeshStandardMaterial({ map: kawaraTex, roughness: .58, metalness: .15 });

  const shojiTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#ffe2a6'; ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = '#362315';
    for (let i = 0; i <= 6; i++) ctx.fillRect(i * (s / 6) - 2, 0, 4, s);
    for (let j = 0; j <= 8; j++) ctx.fillRect(0, j * (s / 8) - 2, s, 4);
  });
  const shojiMat = new THREE.MeshStandardMaterial({ map: shojiTex, emissive: 0xffb14d, emissiveMap: shojiTex, emissiveIntensity: .68, roughness: .65 });

  const waterTex = canvasTexture(256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, s, 0);
    g.addColorStop(0, '#1f6473'); g.addColorStop(.5, '#3aa2b2'); g.addColorStop(1, '#1f6473');
    ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = i % 3 ? '#ffffff48' : '#7ae2ea38';
      ctx.fillRect(random() * s, random() * s, 3 + random() * 6, 14 + random() * 28);
    }
  });
  waterTex.wrapS = waterTex.wrapT = THREE.RepeatWrapping; waterTex.repeat.set(1, 10);
  const waterMat = new THREE.MeshStandardMaterial({ map: waterTex, emissive: 0x164a56, emissiveIntensity: .35, roughness: .16, metalness: .18, transparent: true, opacity: .88 });
  const foamMat = new THREE.MeshStandardMaterial({ map: waterTex, color: 0xe6f8fc, emissive: 0x72c2d1, emissiveIntensity: .38, roughness: .22, transparent: true, opacity: .90 });

  const solid = new THREE.MeshStandardMaterial({ roughness: .84 });
  const slate = new THREE.MeshStandardMaterial({ color: 0x3b444c, roughness: .65, metalness: .2 });
  const concrete = materials.concrete;
  const cedar = new THREE.MeshStandardMaterial({ color: 0x6f492c, roughness: .78 });
  const warmWood = materials.wood.clone(); warmWood.color.set(0xaa7f55);
  const darkIron = new THREE.MeshStandardMaterial({ color: 0x262a2e, roughness: .62, metalness: .5 });
  const chalkMat = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: .9 });
  const sakuraMat = new THREE.MeshStandardMaterial({ color: 0xf5a9c0, emissive: 0x4b1d2b, emissiveIntensity: .14, roughness: .85 });
  const bambooMat = new THREE.MeshStandardMaterial({ color: 0x628043, roughness: .76 });
  const mossyMat = materials.rock.clone(); mossyMat.color.set(0x636b5c);

  // ── 1. STILLWATER HIGH SCHOOL ──
  const hs = HIGH_SCHOOL;
  const schoolGroup = frame(root, hs.x, hs.level, hs.z, hs.yaw);
  schoolGroup.name = 'stillwater-high-school';

  // Campus courtyard apron & dirt sports baseball field
  block(schoolGroup, concrete, 0, .02, -5.0, 48.0, .14, 42.0);
  block(schoolGroup, dirtMat, -6.5, .09, 4.6, 31.0, .06, 19.2);
  // Crisp chalk baseball diamond & home plate
  for (const [bx, bz] of [[-19.5, 11.8], [-12.5, 11.8], [-12.5, 4.8], [-19.5, 4.8]]) {
    block(schoolGroup, chalkMat, bx, .15, bz, .56, .04, .56);
  }
  rod(schoolGroup, [-19.5, .14, 11.8], [-12.5, .14, 11.8], .08, chalkMat);
  rod(schoolGroup, [-19.5, .14, 11.8], [-19.5, .14, 4.8], .08, chalkMat);
  rod(schoolGroup, [-12.5, .14, 11.8], [-12.5, .14, 4.8], .08, chalkMat);
  rod(schoolGroup, [-19.5, .14, 4.8], [-12.5, .14, 4.8], .08, chalkMat);
  block(schoolGroup, chalkMat, -16.0, .15, 8.3, 1.5, .04, 1.5);

  // Backstop net fences (corner u=-22.2 & v=14.2 keeping front walkway u=-12..+12 open!)
  const f1 = piece(schoolGroup, plane, netMat, -22.2, 1.9, 7.5, 13.0, 3.6, 1); f1.rotation.y = pi / 2;
  const f2 = piece(schoolGroup, plane, netMat, -17.4, 1.9, 14.2, 9.8, 3.6, 1);
  for (const [px, pz] of [[-22.2, 1.0], [-22.2, 7.5], [-22.2, 14.2], [-17.4, 14.2], [-12.5, 14.2]]) {
    piece(schoolGroup, cyl, darkIron, px, 1.9, pz, .07, 3.8, .07);
  }
  // Floodlight towers
  for (const [fx, fz] of [[-21.2, 13.6], [11.5, 13.6]]) {
    piece(schoolGroup, cyl, darkIron, fx, 5.5, fz, .14, 11.0, .14);
    block(schoolGroup, darkIron, fx, 10.9, fz, 1.8, .7, .4);
    block(schoolGroup, shojiMat, fx, 10.9, fz - .22, 1.5, .5, .08);
  }

  // Main 2-Story School Classroom Building (u: -20..+8, v: -15.5..-6.5, height 7.1m flush below 7.4m walkable rooftop!)
  block(schoolGroup, schoolWallMat, -20.0, 3.55, -11.0, .4, 7.1, 9.2);
  block(schoolGroup, schoolWallMat, 8.0, 3.55, -11.0, .4, 7.1, 9.2);
  block(schoolGroup, schoolWallMat, -6.0, 3.55, -15.5, 28.4, 7.1, .4);
  // 1F pierced front walls (openings at u = -12 and u = +1)
  block(schoolGroup, schoolWallMat, -16.8, 1.8, -6.5, 6.4, 3.6, .4);
  block(schoolGroup, schoolWallMat, -5.5, 1.8, -6.5, 9.8, 3.6, .4);
  block(schoolGroup, schoolWallMat, 5.3, 1.8, -6.5, 5.4, 3.6, .4);
  // Upper 2F front facade & full window ribbons
  block(schoolGroup, schoolWallMat, -6.0, 5.35, -6.5, 28.4, 3.5, .4);
  block(schoolGroup, schoolWinMat, -6.0, 5.2, -6.28, 26.4, 1.65, .08);
  block(schoolGroup, schoolWinMat, -6.0, 5.2, -15.72, 26.4, 1.65, .08);
  block(schoolGroup, schoolWinMat, -16.8, 1.9, -6.28, 4.4, 1.6, .08);
  block(schoolGroup, schoolWinMat, -5.5, 1.9, -6.28, 7.6, 1.6, .08);
  block(schoolGroup, schoolWinMat, 5.3, 1.9, -6.28, 3.4, 1.6, .08);
  // Concrete entrance porticos + school signboard
  for (const ex of [-12.0, 1.0]) {
    block(schoolGroup, concrete, ex, 3.15, -5.6, 4.0, .25, 1.8);
    for (const sx of [-1.7, 1.7]) piece(schoolGroup, cyl, concrete, ex + sx, 1.6, -4.9, .14, 3.2, .14);
  }
  const hsSign = new THREE.MeshStandardMaterial({ map: signTexture('STILLWATER HIGH', 'LAKESIDE CAMPUS', '#203b39', '#f6e7c2', 4.5), roughness: .72 });
  piece(schoolGroup, plane, hsSign, -5.5, 3.45, -6.22, 4.6, 1.0, 1);
  // School roof slab + 1F ceiling (at y=7.1m cleanly beneath 7.4m rooftop overlook terrace!)
  block(schoolGroup, concrete, -6.0, 7.1, -11.0, 28.8, .30, 9.6);
  block(schoolGroup, concrete, -6.0, 3.6, -11.0, 27.8, .22, 8.8);
  // 1F Tiled floor, interior corridor divider & 2 furnished classrooms!
  block(schoolGroup, concrete, -6.0, .12, -11.0, 27.6, .12, 8.8, 0xd4ccb8);
  block(schoolGroup, schoolWallMat, -16.8, 1.75, -10.8, 6.4, 3.4, .3);
  block(schoolGroup, schoolWallMat, -5.5, 1.75, -10.8, 9.8, 3.4, .3);
  block(schoolGroup, schoolWallMat, 5.3, 1.75, -10.8, 5.4, 3.4, .3);
  block(schoolGroup, schoolWallMat, -4.0, 1.75, -13.15, .3, 3.4, 4.7);
  // Classroom chalkboards & desk clusters
  for (const bx of [-12.0, 1.5]) block(schoolGroup, solid, bx, 1.9, -15.25, 4.2, 1.35, .12, 0x244734);
  for (const [cx, cz] of [[-16.5, -13.6], [-8.5, -13.6], [3.5, -13.6]]) {
    for (const dx of [-.6, .6]) {
      block(schoolGroup, warmWood, cx + dx, .72, cz, .72, .06, .52);
      block(schoolGroup, darkIron, cx + dx, .36, cz, .62, .7, .44);
    }
  }
  // School lockers along corridor
  for (let lx = -18.5; lx <= -14.5; lx += .85) block(schoolGroup, slate, lx, .95, -7.0, .75, 1.85, .5, 0x7a8a92);

  // Walkable School Rooftop Terrace Wing behind 1F hall (u: -14..+12.4, v: -21.5..-16.0, y = +7.4)
  const rY = 7.4;
  block(schoolGroup, concrete, -.8, rY - .22, -18.75, 26.8, .44, 5.8);
  block(schoolGroup, concrete, -.8, rY / 2 - .2, -18.75, 26.2, rY, 5.4);
  // Parapets, penthouse & rooftop beige water tanks (matching reference)
  block(schoolGroup, concrete, -14.0, rY + .62, -18.75, .28, 1.25, 5.6);
  block(schoolGroup, concrete, -.8, rY + .62, -21.4, 26.6, 1.25, .28);
  block(schoolGroup, concrete, 12.35, rY + .62, -18.75, .28, 1.25, 5.6);
  block(schoolGroup, concrete, -4.0, rY + .62, -16.1, 20.0, 1.25, .28);
  block(schoolGroup, schoolWallMat, 2.5, rY + 1.25, -19.2, 4.2, 2.5, 2.2);
  block(schoolGroup, slate, 2.5, rY + 2.55, -19.2, 4.5, .22, 2.5);
  for (const tx of [-9.3, -7.7]) {
    block(schoolGroup, concrete, tx, rY + .35, -19.0, 1.3, .7, 2.0);
    block(schoolGroup, solid, tx, rY + 1.45, -19.0, 1.35, 1.6, 1.9, 0xd4ba8a);
  }
  // School Exterior Staircase & Front Road Staircase
  stairMesh(root, hs.stair.a, hs.stair.b, hs.stair.width, hs.stair.steps, concrete, concrete, darkIron);
  stairMesh(root, hs.steps.a, hs.steps.b, hs.steps.width, hs.steps.steps, concrete, concrete, darkIron);

  // Curved-Roof Basketball Gymnasium (u: +13.2..+23.8, v: -14.5..+1.5)
  block(schoolGroup, courtMat, 18.5, .10, -6.5, 10.4, .08, 15.8);
  block(schoolGroup, schoolWallMat, 23.8, 3.4, -6.5, .4, 6.8, 16.2);
  block(schoolGroup, schoolWallMat, 18.5, 3.4, -14.5, 10.8, 6.8, .4);
  block(schoolGroup, schoolWallMat, 18.5, 3.4, 1.5, 10.8, 6.8, .4);
  block(schoolGroup, schoolWallMat, 13.2, 3.4, -10.1, .4, 6.8, 8.8);
  block(schoolGroup, schoolWallMat, 13.2, 3.4, .2, .4, 6.8, 2.8);
  block(schoolGroup, schoolWallMat, 13.2, 5.2, -3.5, .4, 3.2, 4.6); // lintel over wide gym door
  // Clerestory windows & arched barrel vault roof
  for (const gx of [12.95, 24.05]) block(schoolGroup, schoolWinMat, gx, 5.4, -6.5, .08, 1.4, 14.0);
  const archShape = new THREE.Shape();
  archShape.absarc(0, 0, 5.6, 0, pi, false);
  archShape.absarc(0, 0, 5.25, pi, 0, true);
  const vaultGeo = new THREE.ExtrudeGeometry(archShape, { depth: 16.8, bevelEnabled: false, curveSegments: 16 });
  vaultGeo.translate(0, 0, -8.4);
  const vault = new THREE.Mesh(vaultGeo, kawaraMat);
  vault.position.set(18.5, 6.7, -6.5);
  vault.scale.set(1.04, .48, 1);
  schoolGroup.add(vault);
  const gableFill = new THREE.Shape();
  gableFill.absarc(0, 0, 5.35, 0, pi, false);
  gableFill.closePath();
  const gableCap = new THREE.ExtrudeGeometry(gableFill, { depth: .36, bevelEnabled: false, curveSegments: 16 });
  gableCap.translate(0, 0, -.18);
  for (const gz of [-14.5, 1.5]) {
    const cap = new THREE.Mesh(gableCap, schoolWallMat);
    cap.position.set(18.5, 6.7, gz);
    cap.scale.set(1.0, .48, 1);
    schoolGroup.add(cap);
  }
  // Basketball hoops inside gym
  for (const hz of [-13.4, .4]) {
    const dir = hz < 0 ? 1 : -1;
    piece(schoolGroup, cyl, darkIron, 18.5, 1.8, hz, .11, 3.6, .11);
    block(schoolGroup, chalkMat, 18.5, 3.25, hz + dir * .45, 1.6, 1.0, .08);
    piece(schoolGroup, new THREE.TorusGeometry(.26, .035, 6, 14), solid, 18.5, 2.95, hz + dir * .85, 1, 1, 1, 0xc84c28).rotation.x = pi / 2;
  }
  // Campus perimeter cypress trees (just outside south walkway)
  for (const cx of [-21.0, -14.0, -6.0, 6.0, 14.0, 21.0]) {
    piece(schoolGroup, cyl, materials.bark, cx, 2.2, 15.6, .18, 4.4, .18);
    piece(schoolGroup, new THREE.ConeGeometry(1.1, 5.8, 8), solid, cx, 5.8, 15.6, 1, 1, 1, 0x3b5834);
  }
  batch(schoolGroup);

  // ── 2. EAST STREAM + 2-TIER STEPPED WATERFALL + TRADITIONAL JAPANESE SAKURA HOUSE ──
  const eastGroup = frame(root);
  eastGroup.name = 'east-stream-and-sakura-house';
  const esPts = EAST_STREAM.points;
  // Build East Stream water ribbon & animated waterfall plunge sheets
  const wFlow = ribbon(esPts, 4.4, waterMat, .06);
  wFlow.name = 'east-stream-water';
  eastGroup.add(wFlow);

  // Tier 1 & Tier 2 stepped waterfall rock cliff drops, frothy cascade curtains & mist basins
  const wfTiers = [
    { top: esPts[2], bot: esPts[3] },
    { top: esPts[4], bot: esPts[5] },
  ];
  const rockGeo = new THREE.IcosahedronGeometry(1, 1);
  const darkRockMat = materials.rock.clone(); darkRockMat.color.set(0x3a4044);
  for (const { top, bot } of wfTiers) {
    const mx = (top.x + bot.x) / 2, mz = (top.z + bot.z) / 2, yaw = Math.atan2(bot.x - top.x, bot.z - top.z);
    const dy = top.y - bot.y, dz = distance(top, bot);
    const fg = frame(eastGroup, mx, (top.y + bot.y) / 2, mz, yaw);
    // Dark wet rock step cliff + continuous luminous cascading foam sheet spilling forward across all 3 ledges
    for (let step = 0; step < 3; step++) {
      const sy = (1 - step) * (dy * .31), sz = (step - 1) * (dz * .31);
      block(fg, darkRockMat, 0, sy - .8, sz - .35, 5.8, dy * .42, dz * .42);
      const sheet = block(fg, foamMat, 0, sy + .25, sz + .65, 4.6, .32, dz * .54 + 1.3);
      sheet.rotation.x = Math.atan2(dy, dz) + .05;
    }
    oval(fg, foamMat, 0, -dy / 2 + .22, dz / 2 + .8, 4.8, .48, 3.4);
    // Natural mossy granite boulders anchored directly onto the actual ground slope (never floating!)
    const sinY = Math.sin(yaw), cosY = Math.cos(yaw);
    for (const s of [-1, 1]) {
      for (let r = 0; r < 5; r++) {
        const lx = s * (2.9 + (r % 2) * .75), lz = (r - 2) * (dz * .25);
        const wx = mx + lx * cosY + lz * sinY, wz = mz - lx * sinY + lz * cosY;
        const wy = heightAt(wx, wz);
        const rb = piece(eastGroup, rockGeo, mossyMat, wx, wy + .15, wz, 1.45 + random() * .65, .85 + random() * .4, 1.55 + random() * .65);
        rb.rotation.set((random() - .5) * .25, random() * pi, (random() - .5) * .25);
      }
    }
  }
  // Waterfall flanking walkable bamboo-railed mossy stone stairs
  for (const fl of EAST_STREAM.waterfall.flights) {
    stairMesh(eastGroup, fl.a, fl.b, fl.width, fl.steps, mossyMat, materials.stone, bambooMat);
  }
  // Slender olive-bamboo grove clear of the staircase (east bank + west outer margin beyond stairs)
  const bambooCaneMat = new THREE.MeshStandardMaterial({ color: 0x4d6833, roughness: .78 });
  const bambooLeafMat = new THREE.MeshStandardMaterial({ color: 0x3b582d, roughness: .88 });
  for (let i = 0; i < 34; i++) {
    const t = i / 34, side = i % 2 ? 1 : -1;
    const da = side > 0 ? (.022 + random() * .016) : -(.034 + random() * .016);
    const bp = shorePoint(0.41 + da, 153 + t * 32);
    const by = heightAt(bp.x, bp.z);
    const bh = 6.2 + random() * 4.2;
    piece(eastGroup, cyl, bambooCaneMat, bp.x, by + bh / 2, bp.z, .08, bh, .08);
    piece(eastGroup, new THREE.ConeGeometry(.95, 2.2, 7), bambooLeafMat, bp.x, by + bh + .3, bp.z, 1, 1, 1);
  }
  // East Stream stone culvert arches where TERRACE_ROADS[2], TERRACE_ROADS[1], RING_ROAD cross
  for (const crossS of [150, 90, 32]) {
    const cp = shorePoint(0.41, crossS), cp2 = shorePoint(0.41, crossS - 4);
    const cyaw = Math.atan2(cp2.x - cp.x, cp2.z - cp.z);
    const cg = frame(eastGroup, cp.x, heightAt(cp.x, cp.z) - 2.3, cp.z, cyaw);
    for (const s of [-3.2, 3.2]) block(cg, mossyMat, s, 1.2, 0, 1.2, 2.6, 11.4);
  }
  // Level stone bridge deck carrying the lakeside Promenade smoothly over East Stream mouth
  {
    const pb = EAST_STREAM.promBridge, pg = frame(eastGroup, pb.x, pb.y, pb.z, pb.yaw);
    block(pg, materials.paving, 0, -.12, 0, pb.width + .4, .28, pb.len);
    for (const s of [-pb.width / 2 - .1, pb.width / 2 + .1]) {
      block(pg, materials.stone, s, .08, 0, .24, .22, pb.len);
    }
  }
  // Wavy stream shoreline boulders & arched cedar footbridge (`eastStream.bridge`)
  for (let i = 6; i < esPts.length - 1; i++) for (const s of [-1, 1]) {
    if (random() > .62) continue;
    const bx = esPts[i].x + s * (2.8 + random() * 1.4), bz = esPts[i].z + (random() - .5) * 1.8;
    oval(eastGroup, mossyMat, bx, heightAt(bx, bz) + .1, bz, .9 + random() * .8, .65, .9 + random() * .8);
  }
  const eb = EAST_STREAM.bridge, bg = frame(eastGroup, eb.x, eb.y, eb.z, eb.yaw);
  for (let i = 0; i < 20; i++) {
    const u0 = -1 + i / 10, u1 = u0 + .10, z0 = u0 * (eb.len / 2), z1 = u1 * (eb.len / 2);
    const y0 = eb.arch * (1 - u0 * u0), y1 = eb.arch * (1 - u1 * u1);
    const deck = block(bg, warmWood, 0, (y0 + y1) / 2, (z0 + z1) / 2, eb.width, .18, Math.hypot(z1 - z0, y1 - y0) + .04);
    deck.rotation.x = -Math.atan2(y1 - y0, z1 - z0);
  }
  for (const s of [-1, 1]) {
    const rx = s * (eb.width / 2 - .14);
    for (let i = 0; i <= 6; i++) {
      const u = -1 + i / 3, z = u * (eb.len / 2), y = eb.arch * (1 - u * u);
      block(bg, cedar, rx, y + .55, z, .14, 1.1, .14);
      if (i < 6) {
        const uN = -1 + (i + 1) / 3, zN = uN * (eb.len / 2), yN = eb.arch * (1 - uN * uN);
        rod(bg, [rx, y + 1.0, z], [rx, yN + 1.0, zN], .06, cedar);
      }
    }
  }
  // Koi Pond wider water basin + swimming orange/white koi fish
  const kp = EAST_STREAM.pond;
  const pondDisk = piece(eastGroup, cyl, waterMat, kp.x, EAST_STREAM.pondY + .06, kp.z, 7.6, .08, 7.6);
  pondDisk.name = 'sakura-house-koi-pond';
  const koiFish = [];
  for (let k = 0; k < 7; k++) {
    const kf = frame(eastGroup, kp.x, EAST_STREAM.pondY + .08, kp.z);
    oval(kf, solid, 0, 0, 0, .14, .10, .42, k % 2 ? 0xe8612b : 0xf2ece1);
    koiFish.push({ g: kf, r: 1.8 + (k % 3) * 1.4, a0: k * .9, sp: .42 + (k % 3) * .12 });
  }

  // ── 3. TRADITIONAL TWO-STORY JAPANESE SAKURA HOUSE (`SAKURA_HOUSE`) ──
  const sh = SAKURA_HOUSE;
  const houseGroup = frame(eastGroup, sh.x, sh.level, sh.z, sh.yaw);
  houseGroup.name = 'traditional-sakura-house';
  // Granite foundation plinth, raised cedar engawa veranda & lakeside pond jetty
  block(houseGroup, materials.stone, 0, .13, -.2, 10.6, .26, 9.4);
  block(houseGroup, warmWood, 0, .27, .2, 10.4, .08, 9.2);
  block(houseGroup, warmWood, 0, sh.jetty.y - sh.level, 6.3, 3.6, .16, 3.1);
  // Corner timber posts & walls (open 2.8m front shoji entrance at u=0, v=+2.8!)
  block(houseGroup, plaster, -4.4, 3.6, -.8, .35, 6.8, 7.4, 0xf2ead9);
  block(houseGroup, plaster, 4.4, 3.6, -.8, .35, 6.8, 7.4, 0xf2ead9);
  block(houseGroup, plaster, 0, 3.6, -4.4, 9.0, 6.8, .35, 0xf2ead9);
  block(houseGroup, plaster, -2.9, 3.6, 2.8, 3.2, 6.8, .35, 0xf2ead9);
  block(houseGroup, plaster, 2.9, 3.6, 2.8, 3.2, 6.8, .35, 0xf2ead9);
  block(houseGroup, plaster, 0, 4.8, 2.8, 2.8, 4.4, .35, 0xf2ead9);
  // Glowing shoji sliding window panels on 1F & 2F
  for (const x of [-2.9, 2.9]) {
    block(houseGroup, shojiMat, x, 1.55, 2.98, 2.1, 1.9, .08);
    block(houseGroup, shojiMat, x, 5.1, 2.98, 2.2, 1.6, .08);
  }
  block(houseGroup, shojiMat, 0, 5.1, 2.98, 2.1, 1.6, .08);
  // 1F warm tatami interior + low chabudai tea table & cushions
  block(houseGroup, solid, 0, .30, -.8, 8.4, .06, 6.8, 0xb2aa7e);
  block(houseGroup, cedar, -2.4, .58, -.5, 1.15, .42, 1.15);
  for (const [cx, cz] of [[-2.4, .4], [-2.4, -1.4]]) block(houseGroup, solid, cx, .38, cz, .55, .08, .55, 0x9b3135);
  // Swept double-tier traditional curved kawara tiled roofs + crisp upturned eaves
  const gable = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-.5, 0), new THREE.Vector2(.5, 0), new THREE.Vector2(0, 1)]),
    { depth: 1, bevelEnabled: false }).translate(0, 0, -.5).rotateY(pi / 2);
  for (const [ry, rw, rd, rh] of [[3.5, 12.2, 11.4, 1.2], [7.0, 11.4, 10.6, 2.4]]) {
    piece(houseGroup, gable, plaster, 0, ry, -.8, rw - 1.2, rh * .88, rd - 1.2, 0xf2ead9);
    for (const side of [-1, 1]) {
      const rp = block(houseGroup, kawaraMat, 0, ry + rh * .48, -.8 + side * rd * .25, rw, .24, rd * .58);
      rp.rotation.x = side * .42;
      const eave = block(houseGroup, kawaraMat, 0, ry + .04, -.8 + side * rd * .54, rw + .6, .16, .95);
      eave.rotation.x = side * .12;
    }
    block(houseGroup, kawaraMat, 0, ry + rh * .96, -.8, rw + .4, .30, .42);
  }
  const shSign = new THREE.MeshStandardMaterial({ map: signTexture('SAKURA VILLA', 'EAST GARDEN', '#3a2a1d', '#f5dfb3', 3.6), roughness: .75 });
  piece(houseGroup, plane, shSign, 0, 3.05, 3.05, 2.2, .62, 1);

  // Irregular stone garden stepping path connecting Sakura House -> East Bridge -> roads (never sitting on bridge deck)
  for (let i = 1; i < sh.stepPath.length; i++) {
    const a = sh.stepPath[i - 1], b = sh.stepPath[i], n = Math.ceil(distance(a, b) / 1.6);
    for (let j = 0; j < n; j++) {
      const t = j / n, sx = a.x + (b.x - a.x) * t + Math.sin(j * 1.7) * .25, sz = a.z + (b.z - a.z) * t;
      if (Math.hypot(sx - eb.x, sz - eb.z) < eb.len / 2 + 1.0) continue;
      const sy = walkHeightAt(sx, sz);
      piece(eastGroup, cyl, materials.stone, sx, sy + .03, sz, .58 + (j % 2) * .16, .10, .48);
    }
  }
  // Delicate airy blossoming Pink Sakura Trees framing the Sakura House & Pond!
  const puffGeo = new THREE.IcosahedronGeometry(1, 0);
  for (const [tu, tv, sc] of [[-7.2, 2.5, 1.15], [6.8, -1.5, 1.25], [-6.5, -5.8, 1.05], [5.8, 5.4, .95]]) {
    const trunk = piece(houseGroup, cyl, materials.bark, tu, 1.8 * sc, tv, .24 * sc, 3.6 * sc, .24 * sc);
    trunk.rotation.z = tu < 0 ? -.10 : .10;
    for (const [bx, by, bz, rx, rz] of [[.9, 3.3, .4, .28, -.45], [-.85, 3.5, -.3, -.22, .42], [.1, 3.7, -.8, -.45, -.12], [-.3, 3.2, .8, .35, .22]]) {
      const br = piece(houseGroup, cyl, materials.bark, tu + bx * sc, by * sc, tv + bz * sc, .10 * sc, 2.2 * sc, .10 * sc);
      br.rotation.set(rx, 0, rz);
    }
    for (let k = 0; k < 12; k++) {
      const a = k * 2.39, r = 1.1 + (k % 3) * .85;
      piece(houseGroup, puffGeo, sakuraMat, tu + Math.cos(a) * r * sc, (4.2 + (k % 4) * .45) * sc, tv + Math.sin(a) * r * sc,
        (1.45 + (k % 3) * .35) * sc, (.78 + (k % 2) * .25) * sc, (1.45 + (k % 2) * .35) * sc);
    }
  }
  batch(eastGroup);

  // ── 4. CATENARY HANGING LANTERN STRINGS ACROSS BANKS & MARKETS (1+1+1 = 3 draw calls!) ──
  const festoonGroup = frame(root);
  festoonGroup.name = 'waterfront-market-lantern-strings';
  const festoonBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffe4a0, emissive: 0xffb347, emissiveIntensity: .65, roughness: .35,
  });
  const festoonCableMat = new THREE.LineBasicMaterial({ color: 0x1a1d20 });
  const poleInstances = [], bulbInstances = [], wireVerts = [];
  const addString = (p0, p1, sag = .75, nBulbs = 9, withPoles = true) => {
    const a = v(p0.x, p0.y, p0.z), b = v(p1.x, p1.y, p1.z);
    if (withPoles) {
      for (const p of [a, b]) {
        const gy = heightAt(p.x, p.z);
        poleInstances.push({ x: p.x, y: (p.y + gy) / 2, z: p.z, sx: .065, sy: Math.max(.5, p.y - gy), sz: .065 });
      }
    }
    let prev = a;
    for (let i = 1; i <= nBulbs + 1; i++) {
      const t = i / (nBulbs + 1);
      const cur = a.clone().lerp(b, t);
      cur.y -= 4 * sag * t * (1 - t);
      wireVerts.push(prev.x, prev.y, prev.z, cur.x, cur.y, cur.z);
      if (i <= nBulbs) bulbInstances.push({ x: cur.x, y: cur.y - .13, z: cur.z, sx: .125, sy: .145, sz: .125 });
      prev = cur;
    }
  };
  // A) Lantern Quay Market promenade festoon strings (along lake wall + across market plaza!)
  for (let i = 0; i < 14; i++) {
    const a0 = LANTERN_MARKET.from + (LANTERN_MARKET.to - LANTERN_MARKET.from) * (i / 14);
    const a1 = LANTERN_MARKET.from + (LANTERN_MARKET.to - LANTERN_MARKET.from) * ((i + 1) / 14);
    const p0 = shorePoint(a0, 3.2), p1 = shorePoint(a1, 3.2);
    const q0 = shorePoint(a0, 12.2), q1 = shorePoint(a1, 12.2);
    const topY = LANTERN_MARKET.deck + 4.35;
    addString({ ...p0, y: topY }, { ...p1, y: topY }, .65, 8, true);
    if (i % 2 === 0) addString({ ...p0, y: topY }, { ...q1, y: topY + .35 }, .85, 9, false);
    addString({ ...q0, y: topY + .35 }, { ...q1, y: topY + .35 }, .55, 7, true);
  }
  // B) Komorebi Yokocho Market zigzag catenary string lights above the damp cobble alley
  const yk = YOKOCHO_MARKET;
  for (let d = 8; d < 46; d += 6) {
    const s = (d / 6) % 2 ? 1 : -1;
    const pL = yk.at(d, -s * 5.2), pR = yk.at(d + 5.5, s * 5.2);
    addString({ ...pL, y: heightAt(pL.x, pL.z) + 4.4 }, { ...pR, y: heightAt(pR.x, pR.z) + 4.4 }, .62, 8, false);
  }
  // C) Lakeside promenade bank festoon strings (Cedar Bay bank, West Esplanade, Pine Cove bank, Highmere mouth)
  for (const [startA, endA, steps] of [[0.24, 0.54, 8], [2.04, 2.24, 6], [-1.25, -0.88, 10], [-2.40, -2.26, 4]]) {
    for (let i = 0; i < steps; i++) {
      const a0 = startA + (endA - startA) * (i / steps), a1 = startA + (endA - startA) * ((i + 1) / steps);
      const p0 = shorePoint(a0, 11.1), p1 = shorePoint(a1, 11.1);
      if (marketArc(a0) || marketArc(a1)) continue;
      addString({ ...p0, y: walkHeightAt(p0.x, p0.z) + 4.05 }, { ...p1, y: walkHeightAt(p1.x, p1.z) + 4.05 }, .58, 7, true);
    }
  }
  instances(festoonGroup, cyl, darkIron, poleInstances, false);
  instances(festoonGroup, sphere, festoonBulbMat, bulbInstances, false);
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wireVerts, 3));
  festoonGroup.add(new THREE.LineSegments(wireGeo, festoonCableMat));

  function animate(t, power, game) {
    waterTex.offset.y = -(t * .42) % 1;
    for (const k of koiFish) {
      const a = k.a0 + t * k.sp;
      k.g.position.set(kp.x + Math.cos(a) * k.r, EAST_STREAM.pondY + .09, kp.z + Math.sin(a) * k.r);
      k.g.rotation.y = -a;
    }
    const night = !game?.life ? .85 : game.life.festival ? 1.15 : .55;
    festoonBulbMat.emissiveIntensity = (.35 + night * .9) * (power ? 1 : .15);
    shojiMat.emissiveIntensity = (.28 + night * .52) * (power ? 1 : .08);
  }

  return { root, animate };
}
