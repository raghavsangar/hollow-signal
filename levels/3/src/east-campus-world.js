import * as THREE from 'three';
import {
  EAST_CAMPUS, EAST_STREAM, HIGH_SCHOOL, SAKURA_HOUSE,
  LANTERN_MARKET, YOKOCHO_MARKET, TERRAIN_STEP, WATER_LEVEL, heightAt, walkHeightAt,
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
    piece(g, box, riserMat, 0, yc / 2 - 1.2, zc, width - .14, Math.max(.2, yc) + 2.4, run + .02);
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

export function buildEastCampusWorld(scene, materials, plaster, ribbon, foliageTex) {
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
  const deciduousTex = (hue1, hue2, leafCol1, leafCol2) => canvasTexture(256, (ctx, s) => {
    ctx.strokeStyle = '#3b281c'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(s / 2, s * .95); ctx.lineTo(s / 2, s * .35);
    ctx.moveTo(s / 2, s * .58); ctx.lineTo(s * .24, s * .32);
    ctx.moveTo(s / 2, s * .52); ctx.lineTo(s * .76, s * .28); ctx.stroke();
    for (let i = 0; i < 420; i++) {
      const a = random() * pi * 2, r = Math.sqrt(random()) * s * .36;
      const x = s / 2 + Math.cos(a) * r * 1.15, y = s * .40 + Math.sin(a) * r * .85;
      ctx.fillStyle = i % 3 ? leafCol1 : leafCol2;
      ctx.beginPath(); ctx.ellipse(x, y, 4 + random() * 6, 3 + random() * 5, a, 0, pi * 2); ctx.fill();
    }
  });
  const sakuraLeafMat = new THREE.MeshStandardMaterial({ map: deciduousTex(0, 0, '#f5a9c0', '#fce0ea'), alphaTest: .35, side: THREE.DoubleSide, roughness: .9, emissive: 0x3b1824, emissiveIntensity: .14 });
  const greenLeafMat = new THREE.MeshStandardMaterial({ map: deciduousTex(0, 0, '#446539', '#61824a'), alphaTest: .35, side: THREE.DoubleSide, roughness: .9, emissive: 0x101c10, emissiveIntensity: .12 });
  const shoeRackTex = canvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#755033'; ctx.fillRect(0, 0, s, s);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) {
      const x = c * (s / 6) + 4, y = r * (s / 6) + 4, cw = s / 6 - 8, ch = s / 6 - 8;
      ctx.fillStyle = '#332114'; ctx.fillRect(x, y, cw, ch);
      if ((r + c) % 3 !== 0) {
        ctx.fillStyle = (r + c) % 2 ? '#eef0f5' : '#4a7ab0';
        ctx.fillRect(x + 4, y + ch - 11, cw * .38, 9);
        ctx.fillRect(x + cw * .54, y + ch - 11, cw * .38, 9);
      }
    }
  });
  const shoeRackMat = new THREE.MeshStandardMaterial({ map: shoeRackTex, roughness: .76 });
  const bambooMat = new THREE.MeshStandardMaterial({ color: 0x628043, roughness: .76 });
  const mossyMat = materials.rock.clone(); mossyMat.color.set(0x636b5c);

  const naturalTree = (p, x, y, z, mat, s = 1) => {
    const g = frame(p, x, y, z); g.scale.setScalar(s);
    piece(g, cyl, materials.bark, 0, 1.4, 0, .20, 2.8, .20);
    for (let i = 0; i < 4; i++) {
      const card = piece(g, plane, mat, 0, 3.6 + (i % 2) * .3, 0, 5.4, 5.4, 1);
      card.rotation.y = i * pi / 4;
    }
  };

  // ── 1. HUGE STILLWATER HIGH SCHOOL (48m Wing + Genkan Shoe Rack Hall + 46m Corridor + Classrooms + Huge Gym) ──
  const hs = HIGH_SCHOOL;
  const schoolDrive = ribbon(hs.entryPath.slice(0, 3), 12.0, materials.asphalt, .04);
  schoolDrive.name = 'high-school-driveway';
  const schoolGroup = frame(root, hs.x, hs.level, hs.z, hs.yaw);
  schoolGroup.name = 'stillwater-high-school';

  // Gate pillars welcoming visitors at the driveway top (v = 18.0)
  for (const gx of [-6.8, 6.8]) {
    block(schoolGroup, concrete, gx, 1.35, 18.0, 1.1, 2.7, 1.1, 0x9e8c78);
    block(schoolGroup, shojiMat, gx, 2.8, 18.0, .7, .4, .7);
  }
  const gateSign = new THREE.MeshStandardMaterial({ map: signTexture('STILLWATER HIGH', 'PUBLIC SCHOOL', '#1d2d2c', '#f4e3be', 3.4), roughness: .72 });
  const gsMesh = piece(schoolGroup, plane, gateSign, -6.8, 1.5, 18.6, 1.9, .58, 1);
  gsMesh.name = 'school-gate-plaque';

  // Wide Campus Apron grounded deeply into plateau (zero overhanging thin-air slab!) & Sports Baseball Ground
  block(schoolGroup, concrete, 7.5, -.72, -4.5, 72.0, 1.6, 50.0);
  block(schoolGroup, dirtMat, -4.5, .09, 9.2, 42.0, .06, 17.5);
  for (const [bx, bz] of [[-22.5, 15.6], [-13.5, 15.6], [-13.5, 6.6], [-22.5, 6.6]]) {
    block(schoolGroup, chalkMat, bx, .15, bz, .6, .04, .6);
  }
  rod(schoolGroup, [-22.5, .14, 15.6], [-13.5, .14, 15.6], .09, chalkMat);
  rod(schoolGroup, [-22.5, .14, 15.6], [-22.5, .14, 6.6], .09, chalkMat);
  rod(schoolGroup, [-13.5, .14, 15.6], [-13.5, .14, 6.6], .09, chalkMat);
  rod(schoolGroup, [-22.5, .14, 6.6], [-13.5, .14, 6.6], .09, chalkMat);
  block(schoolGroup, chalkMat, -18.0, .15, 11.1, 1.6, .04, 1.6);

  // Backstop net corner + Floodlights
  const f1 = piece(schoolGroup, plane, netMat, -26.5, 1.95, 10.0, 14.0, 3.8, 1); f1.rotation.y = pi / 2;
  const f2 = piece(schoolGroup, plane, netMat, -20.5, 1.95, 17.2, 12.2, 3.8, 1);
  for (const [px, pz] of [[-26.5, 3.0], [-26.5, 10.0], [-26.5, 17.2], [-20.5, 17.2], [-14.4, 17.2]]) {
    piece(schoolGroup, cyl, darkIron, px, 2.0, pz, .08, 4.0, .08);
  }
  for (const [fx, fz] of [[-25.5, 16.6], [22.0, 16.6]]) {
    piece(schoolGroup, cyl, darkIron, fx, 6.0, fz, .16, 12.0, .16);
    block(schoolGroup, darkIron, fx, 11.9, fz, 2.0, .75, .4);
    block(schoolGroup, shojiMat, fx, 11.9, fz - .22, 1.6, .52, .08);
  }

  // Huge 3-Story Main School Building (48m wide: u=-24..+24, v=-22..-5, 13.4m tall!)
  block(schoolGroup, schoolWallMat, -24.0, 6.7, -13.5, .45, 13.4, 17.4);
  block(schoolGroup, schoolWallMat, 24.0, 6.7, -13.5, .45, 13.4, 17.4);
  block(schoolGroup, schoolWallMat, 0, 6.7, -22.0, 48.4, 13.4, .45);
  // 1F–3F front walls flanking wide 10.6m opening into Entrance Hall
  block(schoolGroup, schoolWallMat, -14.65, 6.7, -5.0, 18.7, 13.4, .45);
  block(schoolGroup, schoolWallMat, 14.65, 6.7, -5.0, 18.7, 13.4, .45);
  block(schoolGroup, schoolWallMat, 0, 9.0, -5.0, 10.8, 8.8, .45); // upper 2F-3F center span above Genkan!
  // 3 Full Window Bands across 1F, 2F & 3F (exterior + corridor sunlit glass!)
  for (const fy of [2.1, 6.1, 10.4]) {
    block(schoolGroup, schoolWinMat, -15.0, fy, -4.74, 16.5, 2.1, .08);
    block(schoolGroup, schoolWinMat, 15.0, fy, -4.74, 16.5, 2.1, .08);
    block(schoolGroup, schoolWinMat, 0, fy, -22.25, 44.0, 2.1, .08);
  }
  for (const fy of [6.1, 10.4]) block(schoolGroup, schoolWinMat, 0, fy, -4.74, 11.0, 2.1, .08);
  // Vertical concrete pilasters & roof slab
  for (let px = -24; px <= 24; px += 8) block(schoolGroup, concrete, px, 6.7, -4.7, .55, 13.4, .55);
  block(schoolGroup, concrete, 0, 13.45, -13.5, 49.4, .4, 18.2);
  block(schoolGroup, concrete, 0, 4.4, -13.5, 47.6, .24, 16.8);

  // Grand Projecting Entrance Hall (Genkan: u=-7.5..+7.5, v=-5..+0.5) + Japanese Shoe Racks (Getabako)!
  block(schoolGroup, schoolWallMat, -7.5, 2.3, -2.25, .4, 4.6, 5.8);
  block(schoolGroup, schoolWallMat, 7.5, 2.3, -2.25, .4, 4.6, 5.8);
  block(schoolGroup, schoolWallMat, -4.9, 2.3, .5, 5.2, 4.6, .4);
  block(schoolGroup, schoolWallMat, 4.9, 2.3, .5, 5.2, 4.6, .4);
  block(schoolGroup, schoolWallMat, 0, 3.9, .5, 4.8, 1.4, .4); // doorway header
  block(schoolGroup, concrete, 0, 4.75, -2.0, 16.2, .35, 6.8); // wide entrance portico canopy
  block(schoolGroup, concrete, 0, .09, -2.2, 14.8, .12, 5.4, 0xcac3b3); // polished terrazzo genkan floor
  const hsSign = new THREE.MeshStandardMaterial({ map: signTexture('STILLWATER HIGH SCHOOL', 'MAIN ENTRANCE HALL', '#1f3633', '#f6e7c2', 5.0), roughness: .72 });
  piece(schoolGroup, plane, hsSign, 0, 4.15, .74, 5.6, 1.1, 1);
  // Left & Right Japanese Wooden Shoe Racks (Getabako) + lobby ceiling lights!
  for (const sx of [-5.6, 5.6]) {
    block(schoolGroup, warmWood, sx, .85, -2.2, 2.5, 1.65, 3.3);
    const face = piece(schoolGroup, plane, shoeRackMat, sx + (sx < 0 ? 1.27 : -1.27), .85, -2.2, 3.2, 1.55, 1);
    face.rotation.y = sx < 0 ? pi / 2 : -pi / 2;
  }
  block(schoolGroup, shojiMat, 0, 4.3, -2.2, 2.8, .12, 3.2);

  // 46m Sunlit Interior Corridor (u=-23.5..+23.5, v=-10.2..-5.2) + 3 Large Furnished Classrooms (full 4.4m walls meeting clean ceiling!)
  const whiteCeilMat = new THREE.MeshStandardMaterial({ color: 0xf0ede6, roughness: .85 });
  block(schoolGroup, warmWood, 0, .10, -13.5, 47.4, .12, 16.8, 0xb88f60);
  block(schoolGroup, whiteCeilMat, 0, 4.28, -13.5, 47.4, .08, 16.8);
  block(schoolGroup, whiteCeilMat, 0, 4.28, -2.2, 14.8, .08, 5.4);
  block(schoolGroup, schoolWallMat, -20.9, 2.2, -10.2, 6.2, 4.4, .32);
  block(schoolGroup, schoolWallMat, -8.0, 2.2, -10.2, 12.6, 4.4, .32);
  block(schoolGroup, schoolWallMat, 8.0, 2.2, -10.2, 12.6, 4.4, .32);
  block(schoolGroup, schoolWallMat, 20.9, 2.2, -10.2, 6.2, 4.4, .32);
  for (const du of [-16, 0, 16]) block(schoolGroup, schoolWallMat, du, 3.65, -10.2, 3.6, 1.5, .32); // clean doorway lintels
  block(schoolGroup, schoolWallMat, -8.0, 2.2, -16.1, .32, 4.4, 11.6);
  block(schoolGroup, schoolWallMat, 8.0, 2.2, -16.1, .32, 4.4, 11.6);
  // Corridor ceiling light bars & lockers
  for (let lu = -20; lu <= 20; lu += 8) block(schoolGroup, shojiMat, lu, 4.22, -7.6, 3.4, .06, .55);
  for (let lu = -21; lu <= -13; lu += 1.0) block(schoolGroup, slate, lu, .95, -5.6, .85, 1.85, .5, 0x7b8c94);
  for (let lu = 13; lu <= 21; lu += 1.0) block(schoolGroup, slate, lu, .95, -5.6, .85, 1.85, .5, 0x7b8c94);
  // 3 Classrooms: green chalkboards, teacher podiums & 3x3 desk clusters
  for (const cu of [-16, 0, 16]) {
    block(schoolGroup, warmWood, cu, 1.95, -21.82, 6.5, 1.72, .08);
    block(schoolGroup, solid, cu, 1.95, -21.74, 6.2, 1.5, .10, 0x224833);
    block(schoolGroup, warmWood, cu, .55, -19.8, 1.8, .9, .8);
    for (const du of [-3.6, 3.6]) for (const dv of [-17.4, -15.8, -14.2]) {
      block(schoolGroup, warmWood, cu + du, .72, dv, 1.8, .07, .62);
      block(schoolGroup, darkIron, cu + du, .36, dv, 1.6, .7, .52);
    }
    block(schoolGroup, shojiMat, cu, 4.18, -16.0, 3.8, .08, 1.2);
  }

  // 3F Walkable Rooftop Terrace Wing behind building (v=-28.5..-22.2, y=+13.4 flush with school roof!)
  const rY = 13.4;
  block(schoolGroup, concrete, 2.4, rY - .22, -25.35, 49.0, .44, 6.6);
  block(schoolGroup, concrete, 2.4, rY / 2 - .2, -25.35, 48.2, rY, 6.0);
  block(schoolGroup, concrete, -22.0, rY + .65, -25.35, .28, 1.3, 6.4);
  block(schoolGroup, concrete, 2.4, rY + .65, -28.4, 48.8, 1.3, .28);
  block(schoolGroup, concrete, 26.7, rY + .65, -25.35, .28, 1.3, 6.4);
  block(schoolGroup, concrete, -.5, rY + .65, -22.3, 43.0, 1.3, .28);
  block(schoolGroup, schoolWallMat, 6.0, rY + 1.4, -25.6, 5.0, 2.8, 2.6);
  block(schoolGroup, slate, 6.0, rY + 2.9, -25.6, 5.4, .24, 2.9);
  for (const tx of [-13.0, -11.0]) {
    block(schoolGroup, concrete, tx, rY + .4, -25.5, 1.5, .8, 2.4);
    block(schoolGroup, solid, tx, rY + 1.6, -25.5, 1.55, 1.7, 2.3, 0xd4ba8a);
  }
  stairMesh(root, hs.stair.a, hs.stair.b, hs.stair.width, hs.stair.steps, concrete, concrete, darkIron);

  // Huge Curved-Roof Basketball Gymnasium (u=+28.5..+43.5, v=-18..+4, 15m x 22m!)
  block(schoolGroup, courtMat, 36.0, .10, -7.0, 14.6, .08, 21.6);
  block(schoolGroup, schoolWallMat, 43.5, 4.1, -7.0, .45, 8.2, 22.2);
  block(schoolGroup, schoolWallMat, 36.0, 4.1, -18.0, 15.4, 8.2, .45);
  block(schoolGroup, schoolWallMat, 36.0, 4.1, 4.0, 15.4, 8.2, .45);
  block(schoolGroup, schoolWallMat, 28.5, 4.1, -11.2, .45, 8.2, 13.6);
  block(schoolGroup, schoolWallMat, 28.5, 4.1, 1.9, .45, 8.2, 4.2);
  block(schoolGroup, schoolWallMat, 28.5, 6.2, -2.3, .45, 4.0, 4.6);
  for (const gx of [28.25, 43.75]) block(schoolGroup, schoolWinMat, gx, 6.4, -7.0, .08, 1.6, 18.0);
  const archShape = new THREE.Shape();
  archShape.absarc(0, 0, 7.8, 0, pi, false);
  archShape.absarc(0, 0, 7.45, pi, 0, true);
  const vaultGeo = new THREE.ExtrudeGeometry(archShape, { depth: 23.0, bevelEnabled: false, curveSegments: 18 });
  vaultGeo.translate(0, 0, -11.5);
  const vault = new THREE.Mesh(vaultGeo, kawaraMat);
  vault.position.set(36.0, 8.1, -7.0);
  vault.scale.set(1.03, .46, 1);
  schoolGroup.add(vault);
  const gableFill = new THREE.Shape();
  gableFill.absarc(0, 0, 7.5, 0, pi, false);
  gableFill.closePath();
  const gableCap = new THREE.ExtrudeGeometry(gableFill, { depth: .42, bevelEnabled: false, curveSegments: 18 });
  gableCap.translate(0, 0, -.21);
  for (const gz of [-18.0, 4.0]) {
    const cap = new THREE.Mesh(gableCap, schoolWallMat);
    cap.position.set(36.0, 8.1, gz);
    cap.scale.set(1.0, .46, 1);
    schoolGroup.add(cap);
  }
  for (const hz of [-16.6, 2.6]) {
    const dir = hz < 0 ? 1 : -1;
    piece(schoolGroup, cyl, darkIron, 36.0, 1.9, hz, .12, 3.8, .12);
    block(schoolGroup, chalkMat, 36.0, 3.45, hz + dir * .48, 1.8, 1.1, .08);
    piece(schoolGroup, new THREE.TorusGeometry(.28, .038, 6, 14), solid, 36.0, 3.1, hz + dir * .9, 1, 1, 1, 0xc84c28).rotation.x = pi / 2;
  }
  // Real foliage campus trees (NO plastic cones!)
  for (const [cx, cz, m, s] of [[-24, 18.2, greenLeafMat, 1.1], [-12, 18.2, sakuraLeafMat, 1.05], [12, 18.2, sakuraLeafMat, 1.05], [24, 18.2, greenLeafMat, 1.1], [38, 8.5, greenLeafMat, 1.15]]) {
    naturalTree(schoolGroup, cx, 0, cz, m, s);
  }
  batch(schoolGroup);

  // ── 2. EAST STREAM + 2-TIER STEPPED WATERFALL + STONE CULVERTS + BRIDGES + SAKURA VILLA ──
  const eastGroup = frame(root);
  eastGroup.name = 'east-stream-and-sakura-house';
  const esPts = EAST_STREAM.points;

  // Build East Stream 3D water mesh directly from subdivided esPts so every waterfall drop curves gracefully over rock shelves!
  const subPts = [];
  for (let i = 0; i < esPts.length; i++) {
    const p = esPts[i];
    if (i > 0) {
      const a = esPts[i - 1], dy = a.y - p.y;
      if (dy > 0.65 && Math.abs(p.s - a.s) < 6) {
        for (let k = 1; k < 4; k++) {
          const t = k / 4, st = t * t * (3 - 2 * t);
          subPts.push({ x: a.x + (p.x - a.x) * t, z: a.z + (p.z - a.z) * t, y: a.y - dy * st, s: a.s + (p.s - a.s) * t });
        }
      }
    }
    subPts.push(p);
  }
  const esPos = [], esUV = [], esIdx = [], esTint = [];
  let esAlong = 0;
  for (let i = 0; i < subPts.length; i++) {
    const p = subPts[i], a = subPts[Math.max(0, i - 1)], b = subPts[Math.min(subPts.length - 1, i + 1)];
    const d = distance(a, b) || 1, nx = (b.z - a.z) / d, nz = (a.x - b.x) / d;
    const width = (p.s <= 70.5 && p.s >= 56) ? 4.4 : (p.s <= 9 ? 2.8 : 1.95);
    if (i) esAlong += Math.hypot(distance(p, a), p.y - a.y);
    const fall = i > 0 && a.y - p.y > distance(a, p) * .45;
    for (const side of [-1, 1]) {
      esPos.push(p.x + nx * width * side, p.y, p.z + nz * width * side);
      esUV.push((side + 1) / 2, esAlong / 3.8);
      esTint.push(...(fall ? [.88, .96, .98] : [.34, .64, .70]));
    }
    if (i) { const k = i * 2; esIdx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const esGeo = new THREE.BufferGeometry();
  esGeo.setAttribute('position', new THREE.Float32BufferAttribute(esPos, 3));
  esGeo.setAttribute('uv', new THREE.Float32BufferAttribute(esUV, 2));
  esGeo.setAttribute('color', new THREE.Float32BufferAttribute(esTint, 3));
  esGeo.setIndex(esIdx); esGeo.computeVertexNormals();
  const esWaterMat = new THREE.MeshStandardMaterial({
    map: waterTex, emissiveMap: waterTex, emissive: 0x0c242c, emissiveIntensity: .14,
    color: 0x266570, roughness: .14, metalness: .22, vertexColors: true, side: THREE.DoubleSide,
  });
  const wFlow = new THREE.Mesh(esGeo, esWaterMat);
  wFlow.name = 'east-stream-water'; wFlow.receiveShadow = true;
  eastGroup.add(wFlow);

  // Craggy wet rock skin on true steep cliff ledges along the stream (no checkerboard grass patching!)
  {
    const cragPos = [], cragUV = [];
    for (let x = 320; x < 520; x += TERRAIN_STEP) {
      for (let z = 125; z < 225; z += TERRAIN_STEP) {
        for (const tri of [[[x, z], [x, z + TERRAIN_STEP], [x + TERRAIN_STEP, z]], [[x + TERRAIN_STEP, z], [x, z + TERRAIN_STEP], [x + TERRAIN_STEP, z + TERRAIN_STEP]]]) {
          const pts = tri.map(([xx, zz]) => [xx, heightAt(xx, zz) + .04, zz]), ys = pts.map(q => q[1]);
          if (Math.max(...ys) - Math.min(...ys) < 1.35) continue;
          for (const q of pts) { cragPos.push(...q); cragUV.push((q[0] + q[2] * .7) / 3.6, q[1] / 3.6); }
        }
      }
    }
    if (cragPos.length) {
      const cragGeo = new THREE.BufferGeometry();
      cragGeo.setAttribute('position', new THREE.Float32BufferAttribute(cragPos, 3));
      cragGeo.setAttribute('uv', new THREE.Float32BufferAttribute(cragUV, 2));
      cragGeo.computeVertexNormals();
      const cliff = materials.rock.clone(); cliff.color.set(0x525a54); cliff.emissive.set(0x1f282a); cliff.emissiveIntensity = .28;
      eastGroup.add(new THREE.Mesh(cragGeo, cliff));
    }
  }

  // Terrain-anchored mossy canyon boulders flanking ALL stepped waterfall tiers & creek bends (strictly outside water!)
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const mossCapMat = new THREE.MeshStandardMaterial({ color: 0x426b2c, roughness: .92 });
  const softMistMat = new THREE.MeshBasicMaterial({ color: 0xcbe8ee, transparent: true, opacity: .34 });
  for (let s = 156; s <= 194; s += 2.6) {
    for (const side of [-1, 1]) {
      const bp = shorePoint(0.41 + side * .0092, s), by = heightAt(bp.x, bp.z);
      piece(eastGroup, rockGeo, mossyMat, bp.x, by + .18, bp.z, 1.35, .95, 1.35).rotation.set(.2, s, .1);
      if (Math.round(s) % 2 === 0) piece(eastGroup, rockGeo, mossCapMat, bp.x, by + .58, bp.z, 1.0, .42, 1.0);
    }
  }
  // Real Stepped Waterfall Detail along BOTH Upper Gorge & Sakura Courtyard Cascade (weir shelves, moss boulders, mist, bamboo, Tōrō!)
  for (const [dropS, lipS] of [[181.5, 185], [172.5, 175.5], [163.5, 166.5], [80.3, 82], [75.3, 77], [70.2, 72]]) {
    const pBot = esPts.find(q => Math.abs(q.s - dropS) < .4), pTop = esPts.find(q => Math.abs(q.s - lipS) < .4);
    if (!pBot || !pTop) continue;
    const yaw = Math.atan2(pTop.x - pBot.x, pTop.z - pBot.z);
    const wg = frame(eastGroup, pBot.x, pBot.y, pBot.z, yaw);
    // Granite bedrock weir shelf sitting cleanly behind & below each curved water cascade
    block(wg, mossyMat, 0, -.15, 1.15, 4.4, 1.4, 1.1);
    for (const sx of [-2.6, 2.6]) {
      piece(wg, rockGeo, mossyMat, sx, .75, .6, 1.35, 1.25, 1.25).rotation.set(.2, sx, .1);
      piece(wg, rockGeo, mossCapMat, sx, 1.32, .6, 1.05, .48, 1.05);
    }
    piece(wg, new THREE.RingGeometry(.25, 1.75, 18), softMistMat, 0, .06, -.45).rotation.x = -pi / 2;
  }
  // Waterfall flanking walkable bamboo-railed mossy stone stairs
  for (const fl of EAST_STREAM.waterfall.flights) {
    stairMesh(eastGroup, fl.a, fl.b, fl.width, fl.steps, mossyMat, materials.stone, bambooMat);
  }
  // Slender olive-bamboo grove clear of the staircase & waterfall water
  const bambooCaneMat = new THREE.MeshStandardMaterial({ color: 0x4d6833, roughness: .78 });
  for (let i = 0; i < 30; i++) {
    const t = i / 30, side = i % 2 ? 1 : -1;
    const da = side > 0 ? (.022 + random() * .016) : -(.034 + random() * .016);
    const bp = shorePoint(0.41 + da, 153 + t * 32);
    const by = heightAt(bp.x, bp.z), bh = 6.2 + random() * 4.0;
    piece(eastGroup, cyl, bambooCaneMat, bp.x, by + bh / 2, bp.z, .08, bh, .08);
    const bl = piece(eastGroup, plane, greenLeafMat, bp.x, by + bh - .4, bp.z, 1.8, 2.2, 1);
    bl.rotation.set(-.3, random() * pi, 0);
  }

  // Dynamic West-Stream style Stone Arch Culvert Portals placed flush at EVERY road bank entry & exit!
  const cSpan = 4.6, cH = 2.4, cWall = .72, cDepth = 2.6;
  function stoneArchGeo(span, h, sideW, depth) {
    const s = new THREE.Shape(), r = span / 2, k = h - r;
    s.moveTo(-r - sideW, -3.2); s.lineTo(-r, -3.2); s.lineTo(-r, k);
    s.absarc(0, k, r, pi, 0, true); s.lineTo(r, -3.2); s.lineTo(r + sideW, -3.2);
    s.lineTo(r + sideW, h + sideW); s.lineTo(-r - sideW, h + sideW); s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 14 });
  }
  function archShapeGeo(w, h) {
    const s = new THREE.Shape(), r = w / 2;
    s.moveTo(-r, -.6); s.lineTo(r, -.6); s.lineTo(r, h - r); s.absarc(0, h - r, r, 0, pi, false); s.closePath();
    return new THREE.ShapeGeometry(s);
  }
  const culvertPortal = stoneArchGeo(cSpan, cH, cWall, cDepth);
  const voidMat = new THREE.MeshStandardMaterial({ color: 0x070b0e, roughness: .98, side: THREE.DoubleSide });
  const tunnelCap = archShapeGeo(cSpan - .04, cH - .02);
  function addEastCulvert(px, pz, py, yaw) {
    const roadTop = heightAt(px - Math.sin(yaw) * 2.5, pz - Math.cos(yaw) * 2.5);
    const maxHead = Math.min(cH + cWall, Math.max(1.65, roadTop - py + .18));
    const sy = maxHead / (cH + cWall);
    const g = frame(eastGroup, px, py - .32, pz, yaw);
    piece(g, culvertPortal, mossyMat, 0, 0, -cDepth + .35, 1, sy, 1);
    piece(g, tunnelCap, voidMat, 0, 0, .26, 1, sy, 1);
    block(g, mossyMat, 0, -.12, .15, cSpan + .6, .6, 1.2);
    block(g, cedar, 0, (cH + cWall) * sy + .08, 0, cSpan + cWall * 2 + .22, .22, .78);
    for (const s of [-1, 1]) {
      const wing = block(g, mossyMat, s * (cSpan / 2 + .65), .28 * sy, 1.3, .55, 3.4 * sy, 2.8);
      wing.rotation.y = s * .32;
    }
  }
  let wasUnder = false, entryPt = null;
  for (let i = 1; i < esPts.length; i++) {
    const a = esPts[i - 1], b = esPts[i], length = distance(a, b), count = Math.ceil(length / .35);
    for (let j = 1; j <= count; j++) {
      const t = j / count, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = a.y + (b.y - a.y) * t;
      const under = heightAt(x, z) >= y - .08 && b.s > 16;
      if (under && !wasUnder) entryPt = { x, z, y, yaw: Math.atan2(a.x - b.x, a.z - b.z) };
      if (!under && wasUnder && entryPt) {
        addEastCulvert(entryPt.x, entryPt.z, entryPt.y, entryPt.yaw);
        addEastCulvert(x, z, y, Math.atan2(b.x - a.x, b.z - a.z));
        entryPt = null;
      }
      wasUnder = under;
    }
  }

  // Arched Cedar & Stone Promenade Footbridge carrying non-road Marine Drive Promenade over East Stream mouth (s = 9)
  {
    const pb = EAST_STREAM.promBridge, pg = frame(eastGroup, pb.x, pb.y, pb.z, pb.yaw);
    for (let i = 0; i < 20; i++) {
      const u0 = -1 + i / 10, u1 = u0 + .10, z0 = u0 * (pb.len / 2), z1 = u1 * (pb.len / 2);
      const y0 = pb.arch * (1 - u0 * u0), y1 = pb.arch * (1 - u1 * u1);
      const deck = block(pg, warmWood, 0, (y0 + y1) / 2, (z0 + z1) / 2, pb.width, .20, Math.hypot(z1 - z0, y1 - y0) + .04);
      deck.rotation.x = -Math.atan2(y1 - y0, z1 - z0);
    }
    for (const s of [-1, 1]) {
      const rx = s * (pb.width / 2 - .14);
      for (let i = 0; i <= 8; i++) {
        const u = -1 + i / 4, z = u * (pb.len / 2), y = pb.arch * (1 - u * u);
        block(pg, cedar, rx, y + .55, z, .16, 1.1, .16);
        if (i < 8) {
          const uN = -1 + (i + 1) / 4, zN = uN * (pb.len / 2), yN = pb.arch * (1 - uN * uN);
          rod(pg, [rx, y + 1.02, z], [rx, yN + 1.02, zN], .065, cedar);
        }
      }
      block(pg, materials.stone, rx, -3.4, -pb.len / 2 + 1.2, 1.2, 6.8, 3.2);
      block(pg, materials.stone, rx, -3.4, pb.len / 2 - 1.2, 1.2, 6.8, 3.2);
    }
    // Stone canal retaining walls flanking the stream banks cleanly under promBridge into Stillwater Lake
    for (const side of [-1, 1]) {
      block(pg, materials.stone, 0, -5.2, side * 4.4, 18.0, 5.8, 1.4);
    }
  }

  // Terrain-anchored stream bank boulders + arched cedar footbridge (`eastStream.bridge` at s = 49)
  for (let i = 6; i < esPts.length - 1; i++) for (const s of [-1, 1]) {
    if (random() > .68) continue;
    const p = esPts[i];
    if (Math.abs(p.s - 150) < 9 || Math.abs(p.s - 90) < 9 || Math.abs(p.s - 32) < 9 || Math.abs(p.s - 9) < 9) continue;
    const bx = p.x + s * (2.3 + random() * .9), bz = p.z + (random() - .5) * 1.4;
    piece(eastGroup, rockGeo, mossyMat, bx, heightAt(bx, bz) + .1, bz, .95 + random() * .55, .62, .95 + random() * .55).rotation.y = bx;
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
  // Sakura Courtyard Koi Pond natural boulders, lotuses, lily pads, Tōrō stone lanterns, bamboo grove & warm garden lighting!
  const kp = EAST_STREAM.pond;
  const pondL = frame(eastGroup, kp.x, EAST_STREAM.pondY, kp.z);
  pondL.name = 'sakura-house-koi-pond';
  const padMat = new THREE.MeshStandardMaterial({ color: 0x38662e, roughness: .85 });
  const lotusPink = new THREE.MeshStandardMaterial({ color: 0xf4a9c2, roughness: .6 });
  const lotusWhite = new THREE.MeshStandardMaterial({ color: 0xf6efe6, roughness: .6 });
  const lanternGlow = new THREE.MeshStandardMaterial({ color: 0xffe09d, emissive: 0xffa83e, emissiveIntensity: 1.05, roughness: .42 });
  const toroLantern = (p, x, y, z) => {
    block(p, materials.stone, x, y + .12, z, .52, .24, .52);
    piece(p, cyl, materials.stone, x, y + .54, z, .14, .62, .14);
    block(p, materials.stone, x, y + .88, z, .46, .12, .46);
    block(p, lanternGlow, x, y + 1.08, z, .28, .28, .28);
    piece(p, new THREE.ConeGeometry(.42, .26, 4), kawaraMat, x, y + 1.32, z).rotation.y = pi / 4;
  };
  for (let s = 56; s <= 71; s += 2.2) {
    for (const side of [-1, 1]) {
      const ang = side < 0 ? 0.400 : 0.431;
      const bp = shorePoint(ang, s), by = heightAt(bp.x, bp.z);
      piece(eastGroup, rockGeo, mossyMat, bp.x, by + .15, bp.z, .95, .62, .95).rotation.y = s;
      if (Math.round(s) % 3 === 0) piece(eastGroup, rockGeo, mossCapMat, bp.x, by + .42, bp.z, .75, .32, .75);
    }
  }
  for (const [lx, lz, hasFl, isW] of [[-1.8, -1.5, true, false], [1.4, -2.2, true, true], [-.8, 1.8, true, false], [2.1, 1.2, true, true], [0, -3.1, false, false]]) {
    piece(pondL, new THREE.CircleGeometry(.36, 12), padMat, lx, .05, lz).rotation.x = -pi / 2;
    if (hasFl) piece(pondL, new THREE.ConeGeometry(.14, .18, 6), isW ? lotusWhite : lotusPink, lx, .14, lz);
  }
  for (const [a, s] of [[0.396, 61], [0.395, 73], [0.394, 83], [0.433, 66], [0.431, 78]]) {
    const lp = shorePoint(a, s);
    toroLantern(eastGroup, lp.x, heightAt(lp.x, lp.z), lp.z);
  }
  const gardenLight = new THREE.PointLight(0xffbd72, 16, 34, 1.4);
  const gLp = shorePoint(0.410, 72);
  gardenLight.position.set(gLp.x, 17.5, gLp.z);
  root.add(gardenLight);

  const koiFish = [];
  for (let k = 0; k < 8; k++) {
    const kf = frame(eastGroup, kp.x, EAST_STREAM.pondY + .06, kp.z);
    oval(kf, solid, 0, 0, 0, .14, .10, .42, k % 2 ? 0xe8612b : 0xf2ece1);
    koiFish.push({ g: kf, r: 1.5 + (k % 3) * 1.1, a0: k * .9, sp: .42 + (k % 3) * .12 });
  }

  // ── 3. TRADITIONAL TWO-STORY JAPANESE SAKURA HOUSE (`SAKURA_HOUSE`) ──
  const sh = SAKURA_HOUSE;
  const houseGroup = frame(eastGroup, sh.x, sh.level, sh.z, sh.yaw);
  houseGroup.name = 'traditional-sakura-house';
  // Deep granite retaining plinth extending down into slope (never floating!) + cedar engawa & koi jetty
  block(houseGroup, materials.stone, 0, -1.0, -.2, 11.2, 2.5, 9.8);
  block(houseGroup, warmWood, 0, .27, .2, 10.4, .08, 9.2);
  block(houseGroup, warmWood, 0, sh.jetty.y - sh.level, 6.3, 3.6, .16, 3.1);
  for (const sx of [-1.5, 1.5]) block(houseGroup, cedar, sx, sh.jetty.y - sh.level - 1.2, 7.5, .24, 2.4, .24);
  block(houseGroup, plaster, -4.4, 3.6, -.8, .35, 6.8, 7.4, 0xf2ead9);
  block(houseGroup, plaster, 4.4, 3.6, -.8, .35, 6.8, 7.4, 0xf2ead9);
  block(houseGroup, plaster, 0, 3.6, -4.4, 9.0, 6.8, .35, 0xf2ead9);
  block(houseGroup, plaster, -2.9, 3.6, 2.8, 3.2, 6.8, .35, 0xf2ead9);
  block(houseGroup, plaster, 2.9, 3.6, 2.8, 3.2, 6.8, .35, 0xf2ead9);
  block(houseGroup, plaster, 0, 4.8, 2.8, 2.8, 4.4, .35, 0xf2ead9);
  for (const x of [-2.9, 2.9]) {
    block(houseGroup, shojiMat, x, 1.55, 2.98, 2.1, 1.9, .08);
    block(houseGroup, shojiMat, x, 5.1, 2.98, 2.2, 1.6, .08);
  }
  block(houseGroup, shojiMat, 0, 5.1, 2.98, 2.1, 1.6, .08);
  block(houseGroup, solid, 0, .30, -.8, 8.4, .06, 6.8, 0xb2aa7e);
  block(houseGroup, cedar, -2.4, .58, -.5, 1.15, .42, 1.15);
  for (const [cx, cz] of [[-2.4, .4], [-2.4, -1.4]]) block(houseGroup, solid, cx, .38, cz, .55, .08, .55, 0x9b3135);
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

  for (let i = 1; i < sh.stepPath.length; i++) {
    const a = sh.stepPath[i - 1], b = sh.stepPath[i], n = Math.ceil(distance(a, b) / 1.6);
    for (let j = 0; j < n; j++) {
      const t = j / n, sx = a.x + (b.x - a.x) * t + Math.sin(j * 1.7) * .25, sz = a.z + (b.z - a.z) * t;
      if (Math.hypot(sx - eb.x, sz - eb.z) < eb.len / 2 + 1.0) continue;
      const sy = walkHeightAt(sx, sz);
      piece(eastGroup, cyl, materials.stone, sx, sy + .03, sz, .58 + (j % 2) * .16, .10, .48);
    }
  }
  // Dense Bamboo Grove & Lush Sunlit Canopy framing the Courtyard Stepped Waterfall (s = 62..87, a = 0.382..0.436)
  const sunLeafMat = new THREE.MeshStandardMaterial({ map: deciduousTex(0, 0, '#78a63c', '#b6d14c'), alphaTest: .35, side: THREE.DoubleSide, roughness: .88, emissive: 0x202e10, emissiveIntensity: .14 });
  for (let i = 0; i < 42; i++) {
    const side = i % 2 ? 1 : -1;
    const s = 61 + (i / 42) * 26 + (random() - .5) * 1.2;
    const da = side < 0 ? -(.022 + random() * .014) : (.018 + random() * .012);
    const bp = shorePoint(0.412 + da, s), by = heightAt(bp.x, bp.z), bh = 8.5 + (i % 4) * 2.2;
    const cane = piece(eastGroup, cyl, bambooCaneMat, bp.x, by + bh / 2, bp.z, .085, bh, .085);
    cane.rotation.z = -side * (.03 + (i % 3) * .02);
    const leafC = piece(eastGroup, plane, i % 3 ? greenLeafMat : sunLeafMat, bp.x, by + bh - .5, bp.z, 2.4, 2.6, 1);
    leafC.rotation.set(-.25, i * .9, 0);
  }
  for (const [a, s, m, sc] of [[0.382, 74, sunLeafMat, 1.3], [0.436, 76, greenLeafMat, 1.35], [0.386, 84, greenLeafMat, 1.25]]) {
    const tp = shorePoint(a, s);
    naturalTree(eastGroup, tp.x, heightAt(tp.x, tp.z), tp.z, m, sc);
  }
  // Ground-hugging winding mossy granite flagstone steps along right bank (s = 62..87, a = 0.391 — ZERO floating stairs!)
  for (let i = 1; i < sh.courtyardSteps.length; i++) {
    const a = sh.courtyardSteps[i - 1], b = sh.courtyardSteps[i], count = Math.ceil(distance(a, b) / .85);
    for (let j = 0; j <= count; j++) {
      const t = j / count, sx = a.x + (b.x - a.x) * t + Math.sin(j * .7) * .22, sz = a.z + (b.z - a.z) * t;
      const sy = heightAt(sx, sz);
      piece(eastGroup, cyl, materials.stone, sx, sy + .04, sz, .95 + (j % 2) * .18, .16, .68);
      if (j % 3 === 0) {
        const bp = shorePoint(0.388, 62 + ((i - 1 + t) / 3) * 25);
        piece(eastGroup, cyl, bambooMat, bp.x, heightAt(bp.x, bp.z) + .45, bp.z, .06, .95, .06);
      }
    }
  }
  // Real foliage pastel-pink Sakura trees framing the Sakura Villa & Koi Pond!
  for (const [tu, tv, sc] of [[-7.2, 2.5, 1.25], [6.8, -1.5, 1.35], [-6.5, -5.8, 1.15], [5.8, 5.4, 1.05]]) {
    naturalTree(houseGroup, tu, 0, tv, sakuraLeafMat, sc);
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
    gardenLight.intensity = power ? (10 + night * 8) : 0;
    lanternGlow.emissiveIntensity = (.30 + night * .8) * (power ? 1 : .12);
    festoonBulbMat.emissiveIntensity = (.35 + night * .9) * (power ? 1 : .15);
    shojiMat.emissiveIntensity = (.28 + night * .52) * (power ? 1 : .08);
  }

  return { root, animate };
}
